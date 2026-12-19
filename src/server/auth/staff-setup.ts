import { createHash, randomBytes, randomUUID } from "node:crypto";
import { hashPassword } from "better-auth/crypto";
import { z } from "zod";
import { prisma } from "@/server/db/prisma";
import type { AccessContext } from "@/server/access/access";
import { AccessError } from "@/server/access/access";

export class StaffSetupError extends Error {
  constructor(message: string, public readonly status: 400 | 409 = 400) {
    super(message);
  }
}

export const createStaffSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.email().trim().toLowerCase().max(254),
  phone: z.string().trim().max(30).optional(),
  isTraining: z.boolean().optional(),
  roleCode: z.string().min(1).max(60),
  branchId: z.string().min(1).max(100).optional(),
  doctorId: z.string().min(1).max(100).optional(),
}).strict();

export const setPasswordSchema = z.object({
  token: z.string().regex(/^[A-Za-z0-9_-]{43}$/),
  password: z.string().min(12).max(128),
}).strict();

type CreateStaffInput = z.infer<typeof createStaffSchema>;
type SetPasswordInput = z.infer<typeof setPasswordSchema>;

function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export async function reissueStaffSetup(access: AccessContext, email: string, reset = false) {
  if(reset && (!access.isCentral || access.roleCode!=="SUPER_ADMIN" || !access.permissions.has("staff.manage"))) throw new AccessError(403,"Only the superadmin can reset passwords.");
  const staff = await prisma.user.findUnique({
    where: { email },
    include: { accounts: true, role: true },
  });
  if (
    !staff?.active || (reset ? staff.id===access.userId || !staff.accounts.some(a=>a.providerId==="credential") : staff.accounts.length) ||
    (staff.role.code === "DENTIST" && (!access.isCentral || staff.email.endsWith("@aledental.invalid"))) ||
    (!access.isCentral &&
      (staff.branchId !== access.branchId || staff.role.scope !== "BRANCH"))
  ) {
    throw new StaffSetupError("No pending staff account was found for this email.");
  }
  const token = randomBytes(32).toString("base64url");
  await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT "id" FROM "User" WHERE "id" = ${staff.id} FOR UPDATE`;
    const current = await tx.user.findUnique({ where: { id: staff.id }, include: { role: true, branch: true, accounts: { select: { id: true } } } });
    if (!current?.active || !current.role.active || current.branch?.active === false || current.email !== email || (reset ? !current.accounts.length : current.accounts.length) ||
      (!access.isCentral && (current.branchId !== access.branchId || current.role.scope !== "BRANCH" || current.role.code === "DENTIST"))) {
      throw new StaffSetupError("No pending staff account was found for this email.");
    }
    await tx.staffSetupToken.deleteMany({ where: { userId: staff.id } });
    await tx.staffSetupToken.create({
      data: {
        userId: staff.id,
        tokenHash: (reset?"reset:":"")+hashToken(token),
        expiresAt: new Date(Date.now() + 30 * 60 * 1000),
      },
    });
    await tx.auditEvent.create({
      data: {
        actorId: access.userId,
        branchId: staff.branchId,
        action: reset?"staff.reset_issued":"staff.setup_reissued",
        subject: "user",
        subjectId: staff.id,
      },
    });
  });
  return { setupPath: `/setup-password?token=${token}` };
}

export async function createStaff(access: AccessContext, input: CreateStaffInput) {
  const role = await prisma.role.findUnique({ where: { code: input.roleCode }, include: { permissions: { include: { permission: true } } } });
  if (!role?.active) throw new StaffSetupError("Choose an active role.");
  if (role.scope === "CENTRAL") throw new StaffSetupError("Choose a branch role for this account.");
  if (role.code === "DENTIST" && !access.isCentral) throw new AccessError(403, "Only the clinic owner can invite doctors.");
  if (input.doctorId && role.code !== "DENTIST") throw new StaffSetupError("Choose the dentist role for this profile.");
  if (role.code === "DENTIST" && input.email.endsWith("@aledental.invalid")) throw new StaffSetupError("Enter the doctor's personal email.");
  if (role.code === "CASHIER") throw new StaffSetupError("Use Receptionist for new reception and billing accounts.");
  if (role.scope === "BRANCH" && !input.branchId) {
    throw new StaffSetupError("Choose a branch for this role.");
  }
  if (!access.isCentral && (role.scope !== "BRANCH" || input.branchId !== access.branchId)) {
    throw new StaffSetupError("You can only create staff for your branch.");
  }
  if (!access.isCentral && role.permissions.some(({ permission }) => !access.permissions.has(permission.code))) {
    throw new AccessError(403, "You cannot grant this role.");
  }
  const branch = input.branchId
    ? await prisma.branch.findUnique({ where: { id: input.branchId } })
    : null;
  if (input.branchId && !branch?.active) {
    throw new StaffSetupError("Choose an active branch.");
  }
  if (await prisma.user.findUnique({ where: { email: input.email } })) {
    throw new StaffSetupError("This email already has a staff account.", 409);
  }

  const token = randomBytes(32).toString("base64url");
  const id = randomUUID();
  try {
    const staff = await prisma.$transaction(async (tx) => {
      const setup = { tokenHash: hashToken(token), expiresAt: new Date(Date.now() + 30 * 60 * 1000) };
      // Give the existing roster profile a personal login, retaining appointment history.
      // Serialize invitations from both Portfolios and Manage staff for the same profile.
      if (role.code === "DENTIST") {
        if (input.doctorId) await tx.$queryRaw`SELECT "id" FROM "DoctorDirectory" WHERE "id" = ${input.doctorId} FOR UPDATE`;
        else await tx.$queryRaw`SELECT "id" FROM "DoctorDirectory" WHERE "fullName" = ${input.name} FOR UPDATE`;
      }
      const directory = role.code === "DENTIST" ? await tx.doctorDirectory.findUnique({
        where: input.doctorId ? { id: input.doctorId } : { fullName: input.name },
        include: { branches: true, staffProfile: { include: { user: true } } },
      }) : null;
      if (input.doctorId && (!directory?.active || directory.fullName !== input.name)) {
        throw new StaffSetupError("Doctor profile changed. Refresh and select the doctor again.", 409);
      }
      if (directory?.branches.length && !directory.branches.some(b => b.branchId === branch?.id)) {
        throw new StaffSetupError("Choose the doctor's assigned clinic.");
      }
      const linked = directory?.staffProfile;
      if (linked) {
        if (linked.branchId !== branch?.id || !linked.active || !linked.user.active ||
            !linked.user.email.endsWith("@aledental.invalid") || linked.user.roleId !== role.id) {
          throw new StaffSetupError("Review the existing dentist account in the doctor directory.", 409);
        }
        const claimed = await tx.user.updateMany({ where: { id: linked.userId,
          email: linked.user.email, accounts: { none: {} }, active: true },
          data: { email: input.email, ...(input.phone ? { phone: input.phone } : {}) } });
        if (!claimed.count) throw new StaffSetupError("This doctor already has a sign-in account.", 409);
        await tx.staffSetupToken.deleteMany({ where: { userId: linked.userId } });
        await tx.staffSetupToken.create({ data: { userId: linked.userId, ...setup } });
        if (!directory.branches.length) {
          await tx.doctorAffiliation.create({ data: { doctorId: directory.id, branchId: linked.branchId } });
        }
        await tx.auditEvent.create({ data: { actorId: access.userId, branchId: linked.branchId,
          action: "staff.invited", subject: "user", subjectId: linked.userId } });
        return { id: linked.userId, name: input.name, email: input.email };
      }
      const user = await tx.user.create({
        data: {
          id,
          name: input.name,
          email: input.email,
          phone: input.phone || null,
          isTraining: input.isTraining ?? false,
          roleId: role.id,
          branchId: branch?.id ?? null,
          setupTokens: { create: setup },
        },
        select: { id: true, name: true, email: true },
      });
      if (branch && role.code === "DENTIST") {
        const profile = await tx.staffProfile.create({ data: { userId: user.id, branchId: branch.id, designation: role.name } });
        if (directory) {
          await tx.doctorDirectory.update({ where: { id: directory.id }, data: { staffProfileId: profile.id } });
          await tx.doctorAffiliation.upsert({ where: { doctorId_branchId: { doctorId: directory.id, branchId: branch.id } },
            update: {}, create: { doctorId: directory.id, branchId: branch.id } });
        }
      }
      await tx.auditEvent.create({
        data: {
          actorId: access.userId,
          branchId: branch?.id ?? null,
          action: "staff.created",
          subject: "user",
          subjectId: user.id,
        },
      });
      return user;
    });
    return { staff, setupPath: `/setup-password?token=${token}` };
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error && error.code === "P2002") {
      throw new StaffSetupError("This email already has a staff account.", 409);
    }
    throw error;
  }
}

export async function setStaffPassword(input: SetPasswordInput) {
  const now = new Date();
  const tokenHash = hashToken(input.token);
  const candidate = await prisma.staffSetupToken.findFirst({
    where: { tokenHash:{in:[tokenHash, 'reset:'+tokenHash]} },
    select: { tokenHash:true,userId: true, usedAt: true, expiresAt: true },
  });
  if (!candidate || candidate.usedAt || candidate.expiresAt <= now) {
    throw new StaffSetupError("This setup link is invalid or expired.");
  }
  const passwordHash = await hashPassword(input.password);
  await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT "id" FROM "User" WHERE "id" = ${candidate.userId} FOR UPDATE`;
    const setup = await tx.staffSetupToken.findUnique({
      where: { tokenHash:candidate.tokenHash },
      include: { user: { include: { role: true, branch: true, accounts: true } } },
    });
    const reset=candidate.tokenHash.startsWith("reset:");
    const account=setup?.user.accounts.find(a=>a.providerId==="credential");
    if (
      !setup || setup.usedAt || setup.expiresAt <= now ||
      !setup.user.active || !setup.user.role.active ||
      (setup.user.branch && !setup.user.branch.active) ||
      (reset ? !account : setup.user.accounts.length)
    ) {
      throw new StaffSetupError("This setup link is invalid or expired.");
    }
    const claimed = await tx.staffSetupToken.updateMany({
      where: { id: setup.id, usedAt: null, expiresAt: { gt: now } },
      data: { usedAt: now },
    });
    if (claimed.count !== 1) {
      throw new StaffSetupError("This setup link is invalid or expired.");
    }
    if(reset && account){
      await tx.account.update({where:{id:account.id},data:{password:passwordHash}});
      await tx.session.deleteMany({where:{userId:setup.userId}});
    } else await tx.account.create({
      data: {
        id: randomUUID(),
        providerId: "credential",
        accountId: setup.userId,
        userId: setup.userId,
        password: passwordHash,
      },
    });
    await tx.auditEvent.create({
      data: {
        actorId: setup.userId,
        branchId: setup.user.branchId,
        action: reset?"staff.password_reset":"staff.password_set",
        subject: "user",
        subjectId: setup.userId,
      },
    });
  });
}
