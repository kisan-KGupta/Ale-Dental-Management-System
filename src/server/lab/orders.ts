import { cbcNames } from "@/lib/cbc-report";
import { officialReportTests } from "./official-report-template";
import { labFlag } from "@/lib/lab-flag";
import { createHash, randomUUID } from "node:crypto";
import { Prisma } from "@/generated/prisma/client";
import { z } from "zod";
import { AccessError, type AccessContext } from "@/server/access/access";
import { prisma } from "@/server/db/prisma";

export class LabOrderError extends Error {
  constructor(message: string, public readonly status: 400 | 404 | 409 = 400) { super(message); }
}

const id = z.string().min(1).max(100);
const nullableText = (max: number) => z.string().trim().max(max).optional();
export const orderQuerySchema = z.object({ branchId: id.optional(), patientId: id.optional() }).strict();
export const createLabOrderSchema = z.object({
  idempotencyKey: z.uuid(), branchId: id, patientId: id, referringDoctorId: id,
  visitId: id.optional(), testIds: z.array(id).max(30).default([]), panelIds: z.array(id).max(10).default([]),
  sampleType: nullableText(100), plannedCollectionDate: z.iso.date().optional(), notes: nullableText(2000),
}).strict().refine(value => value.testIds.length + value.panelIds.length > 0, "Choose at least one test or panel.");
export const labStatusSchema = z.object({
  status: z.enum(["SAMPLE_COLLECTED", "IN_PROGRESS", "RESULTS_ENTERED", "VERIFIED", "RELEASED", "CANCELLED"]),
  collectedAt: z.iso.datetime({ offset: true }).optional(), sampleType: nullableText(100),
  reportNotes: nullableText(2000),
}).strict();
export const labResultSchema = z.object({
  itemId: id, value: z.string().trim().min(1).max(500), unit: nullableText(60),
  referenceRange: nullableText(160), flag: z.enum(["NORMAL", "HIGH", "LOW", "ABNORMAL", "CRITICAL"]).nullable().optional(),
  method: nullableText(120), notes: nullableText(2000),
}).strict();

function requirePermission(access: AccessContext, permission: string | string[]) {
  const list = Array.isArray(permission) ? permission : [permission];
  if (!list.some((p) => access.permissions.has(p))) {
    throw new AccessError(403, "This lab action is not permitted.");
  }
}
function requireBranch(access: AccessContext, branchId: string) {
  if (access.branchId && access.branchId !== branchId) throw new AccessError(403, "This branch is outside your access.");
  if (!access.isCentral && !access.branchId) throw new AccessError(403, "A branch assignment is required.");
}

const detailInclude = {
  branch: { select: { id: true, code: true, name: true, address: true, phone: true } },
  registration: { select: { registerNumber: true, patient: { select: { id: true, patientNumber: true, name: true, age: true, address: true, birthDate: true, gender: true } } } },
  referringDoctor: { select: { id: true, user: { select: { name: true } } } },
  requestedBy: { select: { name: true } }, verifier: { select: { name: true } },
  items: { include: { results: { include: { enteredBy: { select: { name: true } } }, orderBy: { revision: "desc" as const } }, invoiceLine: { select: { id: true, invoiceId: true } } }, orderBy: [{ position: "asc" as const }, { testName: "asc" as const }] },
  events: { include: { actor: { select: { name: true } } }, orderBy: { createdAt: "asc" as const } },
} satisfies Prisma.LabOrderInclude;
type DetailedOrder = Prisma.LabOrderGetPayload<{ include: typeof detailInclude }>;

function serialize(row: DetailedOrder) {
  return {
    id: row.id, reference: row.reference, branchId: row.branchId, branch: row.branch,
    patientId: row.patientId, patientNumber: row.registration.patient.patientNumber,
    registerNumber: row.registration.registerNumber, patientName: row.registration.patient.name,
    age: row.registration.patient.age, patientAddress: row.registration.patient.address,
    birthDate: row.registration.patient.birthDate?.toISOString().slice(0, 10) ?? null,
    gender: row.registration.patient.gender, referringDoctorId: row.referringDoctorId,
    referringDoctorName: row.referringDoctor.user.name, requestedBy: row.requestedBy.name,
    visitId: row.visitId, status: row.status, sampleType: row.sampleType,
    plannedCollectionDate: row.plannedCollectionDate?.toISOString().slice(0, 10) ?? null,
    collectedAt: row.collectedAt?.toISOString() ?? null, requestedAt: row.requestedAt.toISOString(),
    verifiedAt: row.verifiedAt?.toISOString() ?? null, releasedAt: row.releasedAt?.toISOString() ?? null,
    verifierName: row.verifier?.name ?? null, notes: row.notes, reportNotes: row.reportNotes,
    items: row.items.map(item => ({ id: item.id, labTestId: item.labTestId, testCode: item.testCode,
      testName: item.testName, panelHeading: item.panelHeading, subheading: item.subheading, department: item.department, sampleType: item.sampleType,
      unit: item.unit, method: item.method, referenceRange: item.referenceRange,
      billed: !!item.invoiceLine, invoiceId: item.invoiceLine?.invoiceId ?? null,
      latestResult: item.results[0] ? { ...item.results[0], enteredAt: item.results[0].enteredAt.toISOString(), enteredByName: item.results[0].enteredBy.name } : null,
      resultHistory: item.results.map(result => ({ ...result, enteredAt: result.enteredAt.toISOString(), enteredByName: result.enteredBy.name })),
    })),
    events: row.events.map(event => ({ id: event.id, fromStatus: event.fromStatus, toStatus: event.toStatus,
      actorName: event.actor.name, createdAt: event.createdAt.toISOString() })),
  };
}

export async function labOrderOptions(access: AccessContext, branchId: string) {
  requirePermission(access, "lab.read"); requireBranch(access, branchId);
  const branch = await prisma.branch.findFirst({ where: { id: branchId, active: true }, select: { id: true, name: true } });
  if (!branch) throw new LabOrderError("Branch not found.", 404);
  const [registrations, doctors, tests, panels] = await Promise.all([
    prisma.branchPatient.findMany({ where: { branchId, patient: { active: true } }, select: { patient: { select: { id: true, name: true, patientNumber: true } }, registerNumber: true }, orderBy: { registeredAt: "desc" }, take: 200 }),
    prisma.staffProfile.findMany({ where: { branchId, active: true, user: { active: true, role: { code: { in: ["DENTIST", "DOCTOR", "SUPER_ADMIN"] } } } }, select: { id: true, user: { select: { name: true } } }, orderBy: { user: { name: "asc" } } }),
    prisma.labTest.findMany({ where: { branchId, active: true }, select: { id: true, name: true, code: true, department: true, pricePaisa: true }, orderBy: [{ department: "asc" }, { name: "asc" }] }),
    prisma.labPanel.findMany({ where: { branchId, active: true }, include: { tests: { select: { labTestId: true } } }, orderBy: { name: "asc" } }),
  ]);
  return { branch, patients: registrations.map(row => ({ ...row.patient, registerNumber: row.registerNumber })),
    doctors: doctors.map(row => ({ id: row.id, name: row.user.name })),
    tests: tests.map(row => ({ ...row, pricePaisa: row.pricePaisa?.toString() ?? null })),
    panels: panels.map(row => ({ id: row.id, name: row.name, code: row.code, testIds: row.tests.map(test => test.labTestId) })) };
}

export async function listLabOrders(access: AccessContext, branchId?: string, patientId?: string) {
  requirePermission(access, "lab.read");
  if (branchId) requireBranch(access, branchId);
  const scope = access.isCentral ? branchId : access.branchId;
  const rows = await prisma.labOrder.findMany({ where: { ...(scope ? { branchId: scope } : {}), ...(patientId ? { patientId } : {}) },
    include: detailInclude, orderBy: { requestedAt: "desc" }, take: 100 });
  return rows.map(serialize);
}

const printableOrders = {
  status: { in: ["RESULTS_ENTERED", "VERIFIED", "RELEASED"] },
  items: { some: {}, every: { results: { some: {} } } },
} satisfies Prisma.LabOrderWhereInput;

export async function listPrintableOrders(access: AccessContext, branchId: string, search: string, page: number) {
  requirePermission(access, "lab.read");
  requireBranch(access, branchId);
  const contains = { contains: search, mode: "insensitive" as const };
  return prisma.labOrder.findMany({
    where: { ...printableOrders, branchId, ...(search && { OR: [
      { reference: contains }, { registration: { patient: { name: contains } } },
      { registration: { patient: { patientNumber: contains } } },
    ] }) },
    select: { id: true, reference: true, requestedAt: true, registration: { select: { patient: { select: { name: true, patientNumber: true } } } } },
    orderBy: [{ requestedAt: "desc" }, { id: "desc" }], skip: (page-1)*50, take: 51,
  });
}

export async function readLabOrder(access: AccessContext, orderId: string) {
  requirePermission(access, "lab.read");
  const row = await prisma.labOrder.findUnique({ where: { id: orderId }, include: detailInclude });
  if (!row) throw new LabOrderError("Lab order not found.", 404);
  requireBranch(access, row.branchId);
  return serialize(row);
}

export async function resolveLabReportQr(access: AccessContext, token: string) {
  requirePermission(access, "lab.read");
  if (!/^[a-f0-9]{64}$/.test(token)) throw new LabOrderError("Report not found.", 404);
  const row = await prisma.labOrder.findFirst({ where: { qrToken: token, ...printableOrders }, select: { id: true, branchId: true, status: true } });
  if (!row) throw new LabOrderError("Released report not found.", 404);
  requireBranch(access, row.branchId);
  await prisma.auditEvent.create({ data: { actorId: access.userId, branchId: row.branchId, action: "lab.report_qr_opened", subject: "lab-order", subjectId: row.id } });
  return row.id;
}

export async function createLabOrder(access: AccessContext, input: z.infer<typeof createLabOrderSchema>) {
  requirePermission(access, "lab.order"); requireBranch(access, input.branchId);
  const requestHash = createHash("sha256").update(JSON.stringify({ ...input, testIds: [...input.testIds].sort(), panelIds: [...input.panelIds].sort() })).digest("hex");
  const existing = await prisma.labOrder.findUnique({ where: { idempotencyKey: input.idempotencyKey }, include: { items: true } });
  if (existing) {
    requireBranch(access, existing.branchId);
    if (existing.requestHash !== requestHash) throw new LabOrderError("This request key belongs to another lab order.", 409);
    return readLabOrder(access, existing.id);
  }
  if (new Set(input.testIds).size !== input.testIds.length || new Set(input.panelIds).size !== input.panelIds.length) throw new LabOrderError("Select each test or panel once.");
  try {
    const orderId = await prisma.$transaction(async tx => {
      const legacyCBC = input.testIds.length ? await tx.labTest.findMany({ where: { id: { in: input.testIds }, branchId: input.branchId, active: true, name: { in: cbcNames, mode: "insensitive" } }, select: { id: true } }) : [];
      const standaloneIds = input.testIds.filter(id => !legacyCBC.some(test => test.id === id));
      const [branch, registration, doctor, visit, panels] = await Promise.all([
        tx.branch.findFirst({ where: { id: input.branchId, active: true } }),
        tx.branchPatient.findUnique({ where: { branchId_patientId: { branchId: input.branchId, patientId: input.patientId } }, include: { patient: { select: { active: true } } } }),
        tx.staffProfile.findUnique({ where: { id: input.referringDoctorId }, include: { user: { include: { role: true } } } }),
        input.visitId ? tx.visit.findUnique({ where: { id: input.visitId } }) : Promise.resolve(null),
        tx.labPanel.findMany({ where: { OR: [{ id: { in: input.panelIds } }, ...(legacyCBC.length ? [{ name: "CBC" }] : [])], branchId: input.branchId, active: true }, orderBy: { id: "asc" }, include: { tests: { orderBy: [{ position: "asc" }, { labTestId: "asc" }] } } }),
      ]);
      if (!branch || !registration?.patient.active) throw new LabOrderError("Choose an active patient registered at this branch.", 404);
      if (!doctor || !doctor.active || !doctor.user.active || !["DENTIST", "DOCTOR", "SUPER_ADMIN"].includes(doctor.user.role.code) || doctor.branchId !== input.branchId) throw new LabOrderError("Choose an active dentist or doctor at this branch.");
      if (input.visitId && (!visit || visit.branchId !== input.branchId || visit.patientId !== input.patientId || visit.doctorId !== doctor.id)) throw new LabOrderError("The visit does not match this patient, branch and dentist.");
      if (legacyCBC.length && !panels.some(panel => panel.name === "CBC")) throw new LabOrderError("Install the official CBC panel in System Settings before ordering this test.");
      if (input.panelIds.some(id => !panels.some(panel => panel.id === id)) || panels.some(panel => !panel.tests.length)) throw new LabOrderError("Choose configured active panels.");
      const sections = new Map<string, { panelHeading: string; subheading: string | null }>();
      const cbc = panels.find(panel => panel.name === "CBC");
      for (const panel of cbc ? [cbc, ...panels.filter(panel => panel !== cbc)] : panels) {
        for (const member of panel.tests) {
          if (!sections.has(member.labTestId)) sections.set(member.labTestId, { panelHeading: panel.name, subheading: member.subheading });
        }
      }
      const testIds = [...new Set([...sections.keys(), ...standaloneIds])];
      if (!testIds.length || testIds.length > 50) throw new LabOrderError("Choose between one and fifty tests.");
      const tests = await tx.labTest.findMany({ where: { id: { in: testIds }, branchId: input.branchId, active: true } });
      if (tests.length !== testIds.length) throw new LabOrderError("A selected test is inactive or outside this branch.");
      const order = await tx.labOrder.create({ data: {
        reference: `LAB-${randomUUID().slice(0, 12).toUpperCase()}`, idempotencyKey: input.idempotencyKey, requestHash,
        branchId: input.branchId, patientId: input.patientId, referringDoctorId: doctor.id,
        visitId: input.visitId ?? null, requestedById: access.userId, sampleType: input.sampleType || null,
        plannedCollectionDate: input.plannedCollectionDate ? new Date(`${input.plannedCollectionDate}T00:00:00Z`) : null,
        notes: input.notes || null,
      } });
      await tx.labOrderItem.createMany({ data: tests.map(test => {
        const template = sections.get(test.id)?.panelHeading === "CBC" ? officialReportTests.find(item => item.name === test.name) : undefined;
        const unit = test.unit || template?.unit || null;
        const range = test.referenceRange || (unit === (template?.unit ?? null) ? template?.referenceRange : null);
        return { orderId: order.id, branchId: input.branchId, labTestId: test.id,
        panelBillingRole: sections.get(test.id)?.panelHeading === "CBC" ? (test.id === cbc?.tests[0]?.labTestId ? "CHARGE" : "INCLUDED") : null,
        position: testIds.indexOf(test.id), ...sections.get(test.id),
        testCode: test.code, testName: test.name, department: test.department,
        sampleType: test.sampleType, unit, method: test.method, referenceRange: range };
      }) });
      await tx.labOrderEvent.create({ data: { orderId: order.id, branchId: order.branchId, actorId: access.userId, toStatus: "REQUESTED" } });
      await tx.auditEvent.create({ data: { actorId: access.userId, branchId: order.branchId, action: "lab.order_created", subject: "lab-order", subjectId: order.id } });
      return order.id;
    });
    return readLabOrder(access, orderId);
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      const duplicate = await prisma.labOrder.findUnique({ where: { idempotencyKey: input.idempotencyKey } });
      if (duplicate) { requireBranch(access, duplicate.branchId); if (duplicate.requestHash !== requestHash) throw new LabOrderError("This request key belongs to another lab order.", 409); return readLabOrder(access, duplicate.id); }
      throw new LabOrderError("Lab order reference conflicted. Try again.", 409);
    }
    throw error;
  }
}

const transitions = {
  REQUESTED: ["SAMPLE_COLLECTED", "IN_PROGRESS", "CANCELLED"],
  SAMPLE_COLLECTED: ["IN_PROGRESS", "CANCELLED"],
  IN_PROGRESS: ["RESULTS_ENTERED", "VERIFIED", "RELEASED", "CANCELLED"],
  RESULTS_ENTERED: ["VERIFIED", "RELEASED"],
  VERIFIED: ["RELEASED"],
  RELEASED: [],
  CANCELLED: [],
} as const;

export async function changeLabStatus(access: AccessContext, orderId: string, input: z.infer<typeof labStatusSchema>) {
  requirePermission(access, input.status === "VERIFIED" ? "lab.verify" : input.status === "RELEASED" ? ["lab.result", "lab.write", "lab.verify"] : input.status === "SAMPLE_COLLECTED" ? "lab.collect" : input.status === "CANCELLED" ? "lab.order" : ["lab.result", "lab.write"]);
  await prisma.$transaction(async tx => {
    await tx.$queryRaw`SELECT id FROM "LabOrder" WHERE id = ${orderId} FOR UPDATE`;
    const current = await tx.labOrder.findUnique({ where: { id: orderId }, include: { items: { include: { results: { select: { id: true }, take: 1 }, invoiceLine: { select: { id: true } } } } } });
    if (!current) throw new LabOrderError("Lab order not found.", 404);
    requireBranch(access, current.branchId);
    if (!(transitions[current.status] as readonly string[]).includes(input.status)) throw new LabOrderError("This lab status change is not allowed.", 409);
    if (input.status === "CANCELLED" && current.items.some(item => item.invoiceLine)) throw new LabOrderError("An invoiced order cannot be cancelled without an approved correction and refund process.", 409);
    if ((input.status === "RESULTS_ENTERED" || input.status === "VERIFIED" || input.status === "RELEASED") && (!current.items.length || current.items.some(item => !item.results.length))) throw new LabOrderError("Enter a result for every requested test first.", 409);
    const now = new Date();
    const collectedAt = input.status === "SAMPLE_COLLECTED" || (input.status === "IN_PROGRESS" && !current.collectedAt) ? input.collectedAt ? new Date(input.collectedAt) : now : null;
    if (collectedAt && collectedAt > now) throw new LabOrderError("Collection time cannot be in the future.");
    await tx.labOrder.update({ where: { id: orderId }, data: { status: input.status,
      ...(collectedAt ? { collectedAt, collectedById: access.userId, sampleType: input.sampleType || current.sampleType } : {}),
      ...(input.status === "VERIFIED" ? { verifiedAt: now, verifierId: access.userId, reportNotes: input.reportNotes || null } : {}),
      ...(input.status === "RELEASED" ? { releasedAt: now, ...(input.reportNotes && { reportNotes: input.reportNotes }) } : {}),
    } });
    await tx.labOrderEvent.create({ data: { orderId, branchId: current.branchId, actorId: access.userId, fromStatus: current.status, toStatus: input.status } });
    await tx.auditEvent.create({ data: { actorId: access.userId, branchId: current.branchId, action: `lab.${input.status.toLowerCase()}`, subject: "lab-order", subjectId: orderId } });
  });
  return readLabOrder(access, orderId);
}

export async function recordLabResult(access: AccessContext, orderId: string, input: z.infer<typeof labResultSchema>) {
  requirePermission(access, ["lab.result", "lab.write"]);
  await prisma.$transaction(async tx => {
    await tx.$queryRaw`SELECT id FROM "LabOrder" WHERE id = ${orderId} FOR UPDATE`;
    const order = await tx.labOrder.findUnique({ where: { id: orderId }, select: { branchId: true, status: true } });
    if (!order) throw new LabOrderError("Lab order not found.", 404);
    requireBranch(access, order.branchId);
    if (order.status === "SAMPLE_COLLECTED" || order.status === "REQUESTED") {
      await tx.labOrder.update({ where: { id: orderId }, data: { status: "IN_PROGRESS" } });
    } else if (order.status !== "IN_PROGRESS" && order.status !== "RESULTS_ENTERED") {
      throw new LabOrderError("Results can be edited only before verification.", 409);
    }
    const item = await tx.labOrderItem.findFirst({ where: { id: input.itemId, orderId, branchId: order.branchId }, include: { results: { orderBy: { revision: "desc" }, take: 1 } } });
    if (!item) throw new LabOrderError("Test item not found on this order.", 404);
    const range = input.referenceRange ?? item.results[0]?.referenceRange ?? item.referenceRange;
    const result = await tx.labResultEntry.create({ data: { itemId: item.id, revision: (item.results[0]?.revision ?? 0) + 1,
      value: input.value, unit: input.unit || item.unit, referenceRange: range,
      flag: input.flag ?? labFlag(input.value, range), method: input.method || item.method, notes: input.notes || null, enteredById: access.userId } });
    await tx.auditEvent.create({ data: { actorId: access.userId, branchId: order.branchId, action: "lab.result_entered", subject: "lab-result", subjectId: result.id } });
  });
  return readLabOrder(access, orderId);
}
