import { z } from "zod";
import { Prisma } from "@/generated/prisma/client";
import { AccessError, type AccessContext } from "@/server/access/access";
import { prisma } from "@/server/db/prisma";

export class StaffAdminError extends Error {
  constructor(message: string, public readonly status: 400 | 404 | 409 = 400) { super(message); }
}
export const profileSchema = z.object({
  designation: z.string().trim().min(1).max(100),
  specialty: z.string().trim().max(150).optional(),
  licenseNumber: z.string().trim().max(100).optional(),
}).strict();
export const updateStaffSchema = z.object({
  name: z.string().trim().min(2).max(80), roleCode: z.string().min(1).max(60),
  phone: z.string().trim().max(30).optional(),
  branchId: z.string().min(1).max(100).nullable(), active: z.boolean(),
  expectedUpdatedAt: z.iso.datetime(), profile: profileSchema.optional(),
}).strict();

export function checkStaffScope(access: AccessContext, staff: { branchId: string | null; role: { scope: string } }) {
  if (!access.isCentral && (staff.role.scope !== "BRANCH" || staff.branchId !== access.branchId)) throw new AccessError(403, "This staff account is outside your access.");
}

export async function assignment(access: AccessContext, roleCode: string, branchId: string | null, db: Prisma.TransactionClient = prisma) {
  const role = await db.role.findUnique({ where: { code: roleCode }, include: { permissions: { include: { permission: true } } } });
  if (!role?.active) throw new StaffAdminError("Choose an active role.");
  if (role.scope === "CENTRAL" && branchId) throw new StaffAdminError("Central staff cannot have a branch assignment.");
  if (role.scope === "BRANCH" && !branchId) throw new StaffAdminError("Choose a branch for this role.");
  if (!access.isCentral && (role.scope !== "BRANCH" || branchId !== access.branchId || role.permissions.some(({ permission }) => !access.permissions.has(permission.code)))) throw new AccessError(403, "You cannot grant this role or branch assignment.");
  if (branchId && !(await db.branch.findFirst({ where: { id: branchId, active: true }, select: { id: true } }))) throw new StaffAdminError("Choose an active branch.");
  return role;
}

const staffSelect = {
  id: true, name: true, email: true, phone: true, isTraining: true, active: true, branchId: true, updatedAt: true,
  branch: { select: { name: true } }, role: { select: { code: true, name: true, scope: true } },
  homeBranch: { select: { name: true } },
  staffProfile: { select: { designation: true, specialty: true, licenseNumber: true } },
  accounts: { where: { providerId: "credential" }, select: { id: true } },
  setupTokens: { where: { usedAt: null }, select: { expiresAt: true }, orderBy: { createdAt: "desc" }, take: 1 },
} satisfies Prisma.UserSelect;
function serialize(row: Prisma.UserGetPayload<{ select: typeof staffSelect }>) {
  return { id: row.id, name: row.name, email: row.email, phone: row.phone, isTraining: row.isTraining, active: row.active, branchId: row.branchId,
    branchName: row.branch?.name ?? (row.role.code === "SUPER_ADMIN" && row.id === process.env.ALE_OWNER_USER_ID?.trim() ? "All branches" : "Branch assignment required"), role: row.role, profile: row.staffProfile,
    updatedAt: row.updatedAt.toISOString(), setupStatus: row.accounts.length ? "READY" : row.setupTokens[0] ? (row.setupTokens[0].expiresAt > new Date() ? "PENDING" : "EXPIRED") : "NOT_ISSUED" };
}
export async function listStaff(access: AccessContext) {
  const rows = await prisma.user.findMany({ where: access.isCentral ? {} : { branchId: access.branchId, role: { scope: "BRANCH" } }, select: staffSelect, orderBy: [{ name: "asc" }, { id: "asc" }], take: 200 });
  return rows.map(serialize);
}
export async function staffDetails(access: AccessContext, id: string) {
  const row = await prisma.user.findUnique({ where: { id }, select: staffSelect });
  if (!row) throw new StaffAdminError("Staff account not found.", 404);
  checkStaffScope(access, row);
  const audit = await prisma.auditEvent.findMany({ where: { subject: "user", subjectId: id, action: { startsWith: "staff." }, ...(access.isCentral ? {} : { branchId: access.branchId }) }, select: { id: true, action: true, createdAt: true, actor: { select: { name: true } } }, orderBy: { createdAt: "desc" }, take: 20 });
  return { staff: serialize(row), audit: audit.map((event) => ({ id: event.id, action: event.action, createdAt: event.createdAt.toISOString(), actorName: event.actor?.name ?? "System" })), passwordRecoveryAvailable: access.isCentral && access.roleCode==="SUPER_ADMIN" && access.userId!==id && row.active && !!row.accounts.length };
}

export async function updateStaff(access: AccessContext, id: string, input: z.infer<typeof updateStaffSchema>) {
  try {
    await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT "id" FROM "User" WHERE "id" = ${id} FOR UPDATE`;
      await tx.$queryRaw`SELECT "id" FROM "StaffProfile" WHERE "userId" = ${id} FOR UPDATE`;
      const current = await tx.user.findUnique({ where: { id }, include: { role: true, staffProfile: { include: { _count: { select: { appointments: true, visits: true, clinicalNotes: true, treatmentPlans: true, prescriptions: true, followUps: true, testRequests: true } } } } } });
      if (!current) throw new StaffAdminError("Staff account not found.", 404);
      checkStaffScope(access, current);
      if (!access.isCentral && (current.role.code === "DENTIST" || input.roleCode === "DENTIST")) throw new AccessError(403, "Only the clinic owner can manage doctors.");
      if (input.roleCode !== current.role.code && ["SUPER_ADMIN", "ADMIN_ASSISTANT"].includes(input.roleCode)) throw new StaffAdminError("Choose a branch role for this account.");
      if (current.updatedAt.toISOString() !== input.expectedUpdatedAt) throw new StaffAdminError("This account changed. Refresh and try again.", 409);
      const role = await assignment(access, input.roleCode, input.branchId, tx);
      const roleChanged = current.roleId !== role.id, branchChanged = current.branchId !== input.branchId, activeChanged = current.active !== input.active;
      if (id === access.userId && (roleChanged || branchChanged || activeChanged)) throw new AccessError(403, "Ask another administrator to change your own access.");
      if (branchChanged && current.staffProfile && Object.values(current.staffProfile._count).some((count) => count > 0)) throw new StaffAdminError("This staff member has clinical history or appointments. Branch reassignment requires a clinic transfer policy; existing records cannot be moved.", 409);
      if (role.scope === "CENTRAL" && input.profile) throw new StaffAdminError("Central accounts do not have a branch staff profile.");
      // An unused profile may be removed when a branch account becomes central.
      // Never cascade a branch change through existing clinical history.
      if (!input.branchId && current.staffProfile) await tx.staffProfile.delete({ where: { id: current.staffProfile.id } });
      await tx.user.update({ where: { id }, data: { name: input.name, ...(input.phone !== undefined ? { phone: input.phone || null } : {}), roleId: role.id, branchId: input.branchId, active: input.active } });
      if (input.branchId) await tx.staffProfile.upsert({ where: { userId: id }, create: { userId: id, branchId: input.branchId, designation: input.profile?.designation ?? role.name, specialty: input.profile?.specialty || null, licenseNumber: input.profile?.licenseNumber || null, active: input.active }, update: { active: input.active, ...(input.profile ? { designation: input.profile.designation, specialty: input.profile.specialty || null, licenseNumber: input.profile.licenseNumber || null } : {}) } });
      if (roleChanged || branchChanged || activeChanged) {
        if (current.staffProfile && current.role.code === "DENTIST") {
          const directory = await tx.doctorDirectory.findUnique({ where: { staffProfileId: current.staffProfile.id } });
          if (directory && roleChanged) {
            await tx.doctorDirectory.update({ where: { id: directory.id }, data: {
              staffProfileId: null, appointmentEligible: false, consultationAvailable: false,
            } });
          } else if (directory && branchChanged && input.branchId) {
            await tx.doctorAffiliation.deleteMany({ where: { doctorId: directory.id } });
            await tx.doctorAffiliation.create({ data: { doctorId: directory.id, branchId: input.branchId } });
          }
          if (directory && !input.active) {
            await tx.doctorDirectory.update({ where: { id: directory.id }, data: {
              appointmentEligible: false, consultationAvailable: false,
            } });
          }
        }
        await tx.session.deleteMany({ where: { userId: id } });
        await tx.staffSetupToken.deleteMany({ where: { userId: id, usedAt: null } });
      }
      const actions = ["staff.profile_updated", ...(roleChanged ? ["staff.role_changed"] : []), ...(branchChanged ? ["staff.branch_changed"] : []), ...(activeChanged ? [input.active ? "staff.activated" : "staff.deactivated"] : [])];
      await tx.auditEvent.createMany({ data: actions.map((action) => ({ actorId: access.userId, branchId: input.branchId, action, subject: "user", subjectId: id })) });
    });
    return staffDetails(access, id);
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2003") throw new StaffAdminError("This account has related records that prevent reassignment.", 409);
    throw error;
  }
}
