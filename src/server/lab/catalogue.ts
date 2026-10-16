import { z } from "zod";
import { prisma } from "@/server/db/prisma";
import { AccessError, type AccessContext } from "@/server/access/access";
import { SchedulingError } from "@/server/scheduling/appointments";

export const labDepartments = ["Haematology", "Biochemistry", "Radiology/Imaging", "Dental Lab Work", "Other"] as const;
export const labTestSchema = z.object({ id: z.string().optional(), branchId: z.string().min(1).max(100), name: z.string().trim().min(2).max(120), department: z.enum(labDepartments), unit: z.string().trim().max(60), referenceRange: z.string().trim().max(160), method: z.string().trim().max(120), price: z.string().regex(/^(?:\d{1,8}(?:\.\d{1,2})?)?$/, "Enter a non-negative NPR amount with up to two decimal places."), active: z.boolean(), expectedUpdatedAt: z.iso.datetime().optional() }).strict();
export async function listLabTests(access: AccessContext) {
  if (!access.permissions.has("lab.read")) throw new AccessError(403, "Lab access is required.");
  const rows = await prisma.labTest.findMany({ where: access.branchId ? { branchId: access.branchId } : {}, include: { branch: { select: { name: true } } }, orderBy: [{ department: "asc" }, { name: "asc" }], take: 500 });
  return rows.map(row => ({ ...row, pricePaisa: row.pricePaisa?.toString() ?? null, updatedAt: row.updatedAt.toISOString() }));
}
export async function saveLabTest(access: AccessContext, input: z.infer<typeof labTestSchema>) {
  if (!access.permissions.has("lab.write") || (!access.isCentral && access.branchId !== input.branchId) || (access.branchId && access.branchId !== input.branchId)) throw new AccessError(403, "This lab catalogue is outside your access.");
  const [whole, fraction = ""] = input.price.split(".");
  const pricePaisa = input.price ? BigInt(whole) * BigInt(100) + BigInt(fraction.padEnd(2, "0")) : null;
  return prisma.$transaction(async tx => {
    if (!(await tx.branch.findFirst({ where: { id: input.branchId, active: true } }))) throw new SchedulingError("Choose an active branch.");
    const { id, expectedUpdatedAt, price: _price, ...fields } = input;
    void _price;
    const data = { ...fields, pricePaisa };
    if (id) {
      const current = await tx.labTest.findUnique({ where: { id } });
      if (!current || current.branchId !== input.branchId) throw new AccessError(403, "This lab test is outside your branch.");
      if (!expectedUpdatedAt) throw new SchedulingError("Refresh this test before editing.");
      const result = await tx.labTest.updateMany({ where: { id, updatedAt: new Date(expectedUpdatedAt) }, data });
      if (!result.count) throw new SchedulingError("Test changed. Refresh before saving.", 409);
    }
    const row = id ? await tx.labTest.findUniqueOrThrow({ where: { id } }) : await tx.labTest.create({ data });
    await tx.auditEvent.create({ data: { actorId: access.userId, branchId: row.branchId, subject: "lab-test", subjectId: row.id, action: id ? "lab-test.updated" : "lab-test.created" } });
    return { id: row.id };
  });
}
