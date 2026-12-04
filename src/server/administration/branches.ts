import { addMissingLabTests } from "@/server/lab/branch-price-list";
import { z } from "zod";
import { prisma } from "@/server/db/prisma";
import { AccessError, type AccessContext } from "@/server/access/access";
import { SchedulingError } from "@/server/scheduling/appointments";

export const branchSchema = z.object({ id: z.string().optional(), code: z.string().regex(/^[A-Z0-9-]{2,30}$/), name: z.string().trim().min(2).max(100), district: z.string().trim().max(100), address: z.string().trim().max(300), phone: z.string().trim().max(30), active: z.boolean(), publicListed: z.boolean(), expectedUpdatedAt: z.iso.datetime().optional() }).strict();
export function requireBranchManager(access: AccessContext) {
  if (!access.isCentral || !access.permissions.has("settings.manage")) throw new AccessError(403, "Central branch management permission is required.");
}
export async function saveBranch(access: AccessContext, input: z.infer<typeof branchSchema>) {
  requireBranchManager(access);
  return prisma.$transaction(async tx => {
    const { id, expectedUpdatedAt, ...data } = input;
    if (id) {
      const current = await tx.branch.findUnique({ where: { id } });
      if (!current) throw new SchedulingError("Branch not found.", 404);
      if (current.code !== data.code) throw new SchedulingError("Branch codes cannot be changed after creation.");
      if (current.isHead && !data.active) throw new SchedulingError("The head branch must remain active.");
      if (!expectedUpdatedAt || current.updatedAt.toISOString() !== expectedUpdatedAt) throw new SchedulingError("Branch changed. Refresh before saving.", 409);
      const result = await tx.branch.updateMany({ where: { id, updatedAt: new Date(expectedUpdatedAt) }, data });
      if (!result.count) throw new SchedulingError("Branch changed. Refresh before saving.", 409);
    } else if (await tx.branch.findUnique({ where: { code: data.code } })) throw new SchedulingError("Branch code already exists.", 409);
    const branch = id ? await tx.branch.findUniqueOrThrow({ where: { id } }) : await tx.branch.create({ data });
    if (!id) await addMissingLabTests(tx, branch.id);
    await tx.auditEvent.create({ data: { actorId: access.userId, branchId: branch.id, subject: "branch", subjectId: branch.id, action: id ? "branch.updated" : "branch.created" } });
    return branch;
  });
}
