import { z } from "zod";
import { prisma } from "@/server/db/prisma";
import { AccessError, type AccessContext } from "@/server/access/access";
import { SchedulingError } from "@/server/scheduling/appointments";
import { LabOrderError } from "@/server/lab/orders";

export const labDepartments = ["Haematology", "Biochemistry", "Clinical Pathology", "Endocrinology", "Immunology", "Microbiology", "Radiology/Imaging", "Dental Lab Work", "Other"] as const;
export const labTestSchema = z.object({ id: z.string().optional(), branchId: z.string().min(1).max(100), name: z.string().trim().min(2).max(120), code: z.string().trim().max(40).default(""), department: z.enum(labDepartments), sampleType: z.string().trim().max(100).default(""), unit: z.string().trim().max(60), referenceRange: z.string().trim().max(160), method: z.string().trim().max(120), price: z.string().regex(/^(?:\d{1,8}(?:\.\d{1,2})?)?$/, "Enter a non-negative NPR amount with up to two decimal places."), active: z.boolean(), expectedUpdatedAt: z.iso.datetime().optional() }).strict();
export const labPanelSchema = z.object({ id: z.string().optional(), branchId: z.string().min(1).max(100), name: z.string().trim().min(2).max(120), code: z.string().trim().max(40), testIds: z.array(z.string().min(1)).min(1).max(50), subheadings: z.record(z.string(), z.string().trim().max(100)).optional(), active: z.boolean(), expectedUpdatedAt: z.iso.datetime().optional() }).strict();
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
    const data = { ...fields, code: fields.code || null, sampleType: fields.sampleType || null, pricePaisa };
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

export async function listLabPanels(access: AccessContext) {
  if (!access.permissions.has("lab.read")) throw new AccessError(403, "Lab access is required.");
  const rows = await prisma.labPanel.findMany({ where: access.branchId ? { branchId: access.branchId } : {}, include: { tests: { orderBy: [{ position: "asc" }, { labTestId: "asc" }], include: { labTest: { select: { name: true } } } } }, orderBy: { name: "asc" }, take: 200 });
  return rows.map(row => ({ id: row.id, branchId: row.branchId, name: row.name, code: row.code, active: row.active,
    subheadings: Object.fromEntries(row.tests.map(item => [item.labTestId, item.subheading ?? ""])),
    testIds: row.tests.map(item => item.labTestId), testNames: row.tests.map(item => item.labTest.name), updatedAt: row.updatedAt.toISOString() }));
}

export async function saveLabPanel(access: AccessContext, input: z.infer<typeof labPanelSchema>) {
  if (!access.permissions.has("lab.write") || (access.branchId && access.branchId !== input.branchId)) throw new AccessError(403, "This lab catalogue is outside your access.");
  if (new Set(input.testIds).size !== input.testIds.length) throw new LabOrderError("Choose each panel test only once.");
  return prisma.$transaction(async tx => {
    if (!(await tx.branch.findFirst({ where: { id: input.branchId, active: true } }))) throw new LabOrderError("Choose an active branch.");
    const count = await tx.labTest.count({ where: { id: { in: input.testIds }, branchId: input.branchId, active: true } });
    if (count !== input.testIds.length) throw new LabOrderError("Choose active tests from this branch.");
    let panelId = input.id;
    let subheadings = input.subheadings;
    if (panelId) {
      const current = await tx.labPanel.findUnique({ where: { id: panelId } });
      if (!current || current.branchId !== input.branchId) throw new LabOrderError("Panel not found at this branch.", 404);
      if (!input.expectedUpdatedAt) throw new LabOrderError("Refresh this panel before editing.", 409);
      const updated = await tx.labPanel.updateMany({ where: { id: panelId, updatedAt: new Date(input.expectedUpdatedAt) }, data: { name: input.name, code: input.code || null, active: input.active } });
      if (!updated.count) throw new LabOrderError("Panel changed. Refresh before saving.", 409);
      if (!subheadings) {
        const members = await tx.labPanelTest.findMany({ where: { panelId } });
        subheadings = Object.fromEntries(members.map(item => [item.labTestId, item.subheading ?? ""]));
      }
      await tx.labPanelTest.deleteMany({ where: { panelId } });
    } else {
      const panel = await tx.labPanel.create({ data: { branchId: input.branchId, name: input.name, code: input.code || null, active: input.active } });
      panelId = panel.id;
    }
    await tx.labPanelTest.createMany({ data: input.testIds.map((labTestId, position) => ({ position, subheading: subheadings?.[labTestId] || null, branchId: input.branchId, panelId: panelId!, labTestId })) });
    await tx.auditEvent.create({ data: { actorId: access.userId, branchId: input.branchId, action: input.id ? "lab.panel_updated" : "lab.panel_created", subject: "lab-panel", subjectId: panelId! } });
    return { id: panelId };
  });
}
