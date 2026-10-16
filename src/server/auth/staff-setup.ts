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
  name: z.string().trim().min(2).max(80),
  email: z.email().trim().toLowerCase().max(254),
  phone: z.string().trim().max(30).optional(),
  isTraining: z.boolean().optional(),
  roleCode: z.string().min(1).max(60),
  branchId: z.string().min(1).max(100).optional(),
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

export async function reissueStaffSetup(access: AccessContext, email: string) {
  const staff = await prisma.user.findUnique({
    where: { email },
    include: { accounts: true, role: true },
  });
  if (
    !staff?.active || staff.accounts.length ||
    (!access.isCentral &&
      (staff.branchId !== access.branchId || staff.role.scope !== "BRANCH"))
  ) {
    throw new StaffSetupError("No pending staff account was found for this email.");
  }
  const token = randomBytes(32).toString("base64url");
  await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT "id" FROM "User" WHERE "id" = ${staff.id} FOR UPDATE`;
    const current = await tx.user.findUnique({ where: { id: staff.id }, include: { role: true, branch: true, accounts: { select: { id: true } } } });
    if (!current?.active || !current.role.active || current.branch?.active === false || current.accounts.length ||
      (!access.isCentral && (current.branchId !== access.branchId || current.role.scope !== "BRANCH"))) {
      throw new StaffSetupError("No pending staff account was found for this email.");
    }
    await tx.staffSetupToken.deleteMany({ where: { userId: staff.id } });
    await tx.staffSetupToken.create({
      data: {
        userId: staff.id,
        tokenHash: hashToken(token),
        expiresAt: new Date(Date.now() + 30 * 60 * 1000),
      },
    });
    await tx.auditEvent.create({
      data: {
        actorId: access.userId,
        branchId: staff.branchId,
        action: "staff.setup_reissued",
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
  if (role.code === "CASHIER") throw new StaffSetupError("Use Receptionist for new reception and billing accounts.");
  if (role.scope === "CENTRAL" && input.branchId) {
    throw new StaffSetupError("Central staff cannot have a branch assignment.");
  }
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
      const user = await tx.user.create({
        data: {
          id,
          name: input.name,
          email: input.email,
          phone: input.phone || null,
          isTraining: input.isTraining ?? false,
          roleId: role.id,
          branchId: branch?.id ?? null,
          homeBranchId: role.scope === "CENTRAL" ? (await tx.branch.findFirst({ where: { isHead: true, active: true }, select: { id: true } }))?.id : null,
          setupTokens: {
            create: {
              tokenHash: hashToken(token),
              expiresAt: new Date(Date.now() + 30 * 60 * 1000),
            },
          },
        },
        select: { id: true, name: true, email: true },
      });
      if (branch && role.code === "DENTIST") {
        await tx.staffProfile.create({ data: { userId: user.id, branchId: branch.id, designation: role.name } });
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
  const candidate = await prisma.staffSetupToken.findUnique({
    where: { tokenHash },
    select: { userId: true, usedAt: true, expiresAt: true },
  });
  if (!candidate || candidate.usedAt || candidate.expiresAt <= now) {
    throw new StaffSetupError("This setup link is invalid or expired.");
  }
  const passwordHash = await hashPassword(input.password);
  await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT "id" FROM "User" WHERE "id" = ${candidate.userId} FOR UPDATE`;
    const setup = await tx.staffSetupToken.findUnique({
      where: { tokenHash },
      include: { user: { include: { role: true, branch: true, accounts: true } } },
    });
    if (
      !setup || setup.usedAt || setup.expiresAt <= now ||
      !setup.user.active || !setup.user.role.active ||
      (setup.user.branch && !setup.user.branch.active) ||
      setup.user.accounts.length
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
    await tx.account.create({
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
        action: "staff.password_set",
        subject: "user",
        subjectId: setup.userId,
      },
    });
  });
}
