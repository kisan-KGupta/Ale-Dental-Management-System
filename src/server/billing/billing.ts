import { randomUUID } from "node:crypto";
import { Prisma } from "@/generated/prisma/client";
import { z } from "zod";
import { nepalToday } from "@/lib/dates";
import { MAX_PAISA, parseNpr, paymentMethods } from "@/lib/money";
import { AccessError, type AccessContext } from "@/server/access/access";
import { prisma } from "@/server/db/prisma";
import { OFFICIAL_MEDIMASTER_PRICE_LIST } from "@/features/workspace/medimaster-test-catalog";
import { invoiceProcedureDescription, scopeFromInvoiceDescription, validateToothScope } from "@/lib/tooth-scope";

function resolveLabItemPricePaisa(testName: string, dbPricePaisa: bigint | null): bigint | null {
  if (dbPricePaisa !== null) return dbPricePaisa;
  const key = testName.trim().toLowerCase();
  const match = OFFICIAL_MEDIMASTER_PRICE_LIST.find(
    (entry) =>
      entry.productName.trim().toLowerCase() === key ||
      entry.altName.trim().toLowerCase() === key
  );
  return match ? BigInt(Math.round(match.rate * 100)) : null;
}

export class BillingError extends Error {
  constructor(message: string, public readonly status: 400 | 404 | 409 = 400) { super(message); }
}

const id = z.string().min(1).max(100);
const toothScope = z.string().trim().max(40).refine((value) => validateToothScope(value) === null, "Choose a valid tooth or mouth area.").optional();
export const branchQuery = z.object({ branchId: id.optional(), patientId: id.optional() }).strict();
export const createInvoiceSchema = z.object({
  visitId: id.optional(),
  branchId: id.optional(),
  patientId: id.optional(),
  idempotencyKey: z.uuid(),
  discountPaisa: z.number().int().min(0).max(MAX_PAISA).default(0),
  discountReason: z.string().trim().max(500).optional(),
  lines: z.array(z.object({ serviceId: id, quantity: z.number().int().min(1).max(20), treatmentItemId: id.optional(), toothScope }).strict()).min(1).max(20),
}).strict().refine((data) => data.visitId || (data.branchId && data.patientId), {
  message: "Provide either a visitId or branchId and patientId.",
});
const dentalLineSchema = z.object({ serviceId: id, quantity: z.number().int().min(1).max(20), treatmentItemId: id.optional(), toothScope }).strict();
export const createIntegratedInvoiceSchema = z.discriminatedUnion("category", [
  z.object({
    category: z.literal("LAB"),
    branchId: id,
    patientId: id,
    idempotencyKey: z.uuid(),
    discountPaisa: z.number().int().min(0).max(MAX_PAISA).default(0),
    discountReason: z.string().trim().max(500).optional(),
    labOrderItemIds: z.array(id).min(1).max(50),
  }).strict(),
  z.object({
    category: z.literal("COMBINED"),
    visitId: id.optional(),
    branchId: id.optional(),
    patientId: id.optional(),
    idempotencyKey: z.uuid(),
    discountPaisa: z.number().int().min(0).max(MAX_PAISA).default(0),
    discountReason: z.string().trim().max(500).optional(),
    lines: z.array(dentalLineSchema).min(1).max(20),
    labOrderItemIds: z.array(id).min(1).max(50),
  }).strict(),
  z.object({
    category: z.literal("DENTAL"),
    visitId: id.optional(),
    branchId: id,
    patientId: id,
    idempotencyKey: z.uuid(),
    discountPaisa: z.number().int().min(0).max(MAX_PAISA).default(0),
    discountReason: z.string().trim().max(500).optional(),
    lines: z.array(dentalLineSchema).min(1).max(20),
  }).strict(),
]);
export const createPaymentSchema = z.object({ invoiceId: id, idempotencyKey: z.uuid(), amountNpr: z.string().trim().min(1).max(20), method: z.enum(paymentMethods) }).strict();

const invoiceInclude = {
  visit: { select: { id: true, visitDate: true } },
  registration: { select: { patient: { select: { name: true, patientNumber: true } } } },
  branch: { select: { name: true, code: true } },
  creator: { select: { name: true } },
  lines: { select: { id: true, serviceId: true, treatmentItemId: true, labOrderItemId: true, serviceCode: true, description: true, quantity: true, unitPricePaisa: true, totalPaisa: true } },
  allocations: { include: { payment: { include: { receiver: { select: { name: true } } } } } },
} satisfies Prisma.InvoiceInclude;
type InvoiceRow = Prisma.InvoiceGetPayload<{ include: typeof invoiceInclude }>;

function serializeInvoice(row: InvoiceRow) {
  const paid = row.allocations.reduce((sum, allocation) => sum + allocation.amountPaisa, BigInt(0));
  return {
    id: row.id, reference: row.reference, branchId: row.branchId, branchName: row.branch.name, branchCode: row.branch.code,
    patientId: row.patientId, patientName: row.registration.patient.name, patientNumber: row.registration.patient.patientNumber,
    visitId: row.visitId, visitDate: row.visit?.visitDate.toISOString().slice(0, 10) ?? null, createdBy: row.creator.name,
    invoiceDate: row.invoiceDate.toISOString().slice(0, 10), status: row.status, category: row.category,
    subtotalPaisa: row.subtotalPaisa.toString(), discountPaisa: row.discountPaisa.toString(), totalPaisa: row.totalPaisa.toString(),
    paidPaisa: paid.toString(), outstandingPaisa: (row.totalPaisa - paid).toString(),
    lines: row.lines.map((line) => ({ ...line, unitPricePaisa: line.unitPricePaisa.toString(), totalPaisa: line.totalPaisa.toString() })),
    receipts: row.allocations.map((allocation) => ({ id: allocation.payment.id, reference: allocation.payment.reference,
      amountPaisa: allocation.amountPaisa.toString(), method: allocation.payment.method,
      paidDate: allocation.payment.paidDate.toISOString().slice(0, 10), receivedBy: allocation.payment.receiver.name,
      receivedAt: allocation.payment.createdAt.toISOString(), invoiceReference: row.reference, patientName: row.registration.patient.name,
      patientNumber: row.registration.patient.patientNumber, branchName: row.branch.name,
    })).sort((a, b) => a.receivedAt.localeCompare(b.receivedAt)),
  };
}

function ensureBranch(access: AccessContext, branchId: string) {
  if (!access.isCentral && access.branchId !== branchId) throw new AccessError(403, "This branch is outside your access.");
}

function selectedBranch(access: AccessContext, branchId?: string) {
  const selected = access.isCentral ? branchId : access.branchId;
  if (!selected) throw new BillingError("Select a branch.");
  ensureBranch(access, selected);
  return selected;
}

export async function billingOptions(access: AccessContext, branchId?: string, patientQuery?: string) {
  const selected = selectedBranch(access, branchId);
  const branch = await prisma.branch.findUnique({ where: { id: selected }, select: { id: true, name: true, active: true } });
  if (!branch?.active) throw new BillingError("Branch not found.", 404);
  const [registrations, visits, prices, labItems, cbcPrice] = await Promise.all([
    prisma.branchPatient.findMany({
      where: {
        branchId: selected,
        patient: { active: true },
        ...(patientQuery?.trim() ? {
          patient: {
            active: true,
            OR: [
              { name: { contains: patientQuery.trim(), mode: "insensitive" } },
              { patientNumber: { contains: patientQuery.trim(), mode: "insensitive" } },
              { phone: { contains: patientQuery.trim() } },
            ],
          },
        } : {}),
      },
      select: {
        registerNumber: true,
        patient: { select: { id: true, patientNumber: true, name: true, phone: true } },
      },
      orderBy: { registeredAt: "desc" },
      take: 200,
    }),
    prisma.visit.findMany({ where: { branchId: selected }, select: { id: true, patientId: true, visitDate: true, treatmentPlans: { select: { items: { where: { status: "COMPLETED" }, select: { id: true, serviceId: true, procedure: true, invoiceLine: { select: { id: true } } } } } } }, orderBy: { visitDate: "desc" }, take: 100 }),
    prisma.branchPrice.findMany({
      where: { branchId: selected, service: { active: true } },
      select: {
        serviceId: true,
        amountPaisa: true,
        service: {
          select: {
            code: true,
            name: true,
            category: { select: { name: true } },
          },
        },
      },
      orderBy: [
        { service: { category: { name: "asc" } } },
        { service: { name: "asc" } },
      ],
    }),
    prisma.labOrderItem.findMany({ where: { branchId: selected, OR: [{ panelBillingRole: null }, { panelBillingRole: "CHARGE" }], invoiceLine: null, order: { status: { not: "CANCELLED" } } }, select: { panelBillingRole: true, panelHeading: true, id: true, orderId: true, testName: true, branchId: true, order: { select: { reference: true, patientId: true } }, labTest: { select: { pricePaisa: true } } }, take: 200 }),
    prisma.labTest.findUnique({ where: { branchId_name: { branchId: selected, name: "CBC" } }, select: { pricePaisa: true } }),
  ]);

  const today = nepalToday();
  const date = new Date(today + "T00:00:00Z");
  const [payments, issued] = await Promise.all([
    prisma.payment.groupBy({ by: ["method"], where: { branchId: selected, paidDate: date }, _sum: { amountPaisa: true }, _count: true }),
    prisma.invoice.findMany({ where: { branchId: selected, invoiceDate: date, status: "ISSUED" }, select: { totalPaisa: true, allocations: { select: { amountPaisa: true } } } }),
  ]);
  const dayClose = {
    today, invoiceCount: issued.length,
    due: issued.reduce((sum, inv) => sum + inv.totalPaisa - inv.allocations.reduce((n, a) => n + a.amountPaisa, BigInt(0)), BigInt(0)).toString(),
    payments: payments.map(row => ({ method: row.method, count: row._count, amount: String(row._sum.amountPaisa ?? 0) })),
  };
  return {
    branch, dayClose,
    patients: registrations.map((item) => ({ ...item.patient, registerNumber: item.registerNumber })),
    visits: visits.map((visit) => ({ id: visit.id, patientId: visit.patientId, date: visit.visitDate.toISOString().slice(0, 10),
      procedures: visit.treatmentPlans.flatMap((plan) => plan.items).map((item) => ({ id: item.id, serviceId: item.serviceId, procedure: item.procedure, billed: !!item.invoiceLine })) })),
    prices: prices.map((price) => ({
      serviceId: price.serviceId,
      code: price.service.code,
      name: price.service.name,
      categoryName: price.service.category?.name ?? "General Dental Care",
      amountPaisa: price.amountPaisa.toString(),
    })),
    labItems: labItems.map(item => {
      const isPanel = item.panelBillingRole === "CHARGE";
      const name = isPanel ? "CBC" : item.testName;
      const resolved = resolveLabItemPricePaisa(name, isPanel ? cbcPrice?.pricePaisa ?? null : item.labTest.pricePaisa);
      return {
        id: item.id,
        orderId: item.orderId,
        orderReference: item.order.reference,
        patientId: item.order.patientId,
        testName: name,
        pricePaisa: resolved?.toString() ?? null,
      };
    })
  };
}

export async function patientBillingStatement(access: AccessContext, branchId: string, patientId: string) {
  ensureBranch(access, branchId);
  const registered = await prisma.branchPatient.findUnique({ where: { branchId_patientId: { branchId, patientId } }, select: { patientId: true } });
  if (!registered) throw new BillingError("Patient is not registered at this branch.", 404);
  const invoices = await prisma.invoice.findMany({ where: { branchId, patientId, status: "ISSUED" }, include: invoiceInclude, orderBy: { invoiceDate: "desc" } });
  const rows = invoices.map(serializeInvoice);
  const nextFollowUp = await prisma.followUp.findFirst({
    where: { branchId, patientId, status: "SCHEDULED", date: { gte: new Date(nepalToday()) } },
    orderBy: { date: "asc" },
    select: { date: true },
  });
  return { branchId, patientId, nextFollowUpDate: nextFollowUp?.date.toISOString().slice(0, 10) ?? null, invoices: rows, totalPaisa: invoices.reduce((sum, row) => sum + row.totalPaisa, BigInt(0)).toString(),
    paidPaisa: rows.reduce((sum, row) => sum + BigInt(row.paidPaisa), BigInt(0)).toString(),
    outstandingPaisa: rows.reduce((sum, row) => sum + BigInt(row.outstandingPaisa), BigInt(0)).toString() };
}

export async function listInvoices(access: AccessContext, branchId?: string, patientId?: string, from?: string, through?: string) {
  const selected = selectedBranch(access, branchId);
  if (patientId && !(await prisma.branchPatient.findUnique({ where: { branchId_patientId: { branchId: selected, patientId } }, select: { patientId: true } }))) throw new BillingError("Patient is not registered at this branch.", 404);
  if (from && through && from > through) throw new BillingError("From date must precede through date.");
  const rows = await prisma.invoice.findMany({ where: { branchId: selected, ...(patientId ? { patientId } : {}), invoiceDate: { gte: from ? new Date(from) : undefined, lte: through ? new Date(through) : undefined } }, include: invoiceInclude, orderBy: { createdAt: "desc" }, take: from || through ? undefined : 100 });
  return rows.map(serializeInvoice);
}

export async function readInvoice(access: AccessContext, invoiceId: string) {
  const row = await prisma.invoice.findUnique({ where: { id: invoiceId }, include: invoiceInclude });
  if (!row) throw new BillingError("Invoice not found.", 404);
  ensureBranch(access, row.branchId);
  return serializeInvoice(row);
}

function sameInvoiceRequest(row: InvoiceRow, input: z.infer<typeof createInvoiceSchema>) {
  if (row.category !== "DENTAL" || row.visitId !== input.visitId || row.lines.length !== input.lines.length) return false;
  const expected = input.lines.map((line) => `${line.serviceId}:${line.quantity}:${line.treatmentItemId ?? ""}:${line.toothScope || ""}`).sort();
  const actual = row.lines.map((line) => `${line.serviceId}:${line.quantity}:${line.treatmentItemId ?? ""}:${scopeFromInvoiceDescription(line.description) || ""}`).sort();
  return expected.every((item, index) => item === actual[index]);
}

function sameIntegratedRequest(row: InvoiceRow, input: z.infer<typeof createIntegratedInvoiceSchema>) {
  if (row.category !== input.category || row.discountPaisa !== BigInt(input.discountPaisa) || row.discountReason !== (input.discountReason?.trim() || null)) return false;
  if ((input.patientId && row.patientId !== input.patientId) || (input.branchId && row.branchId !== input.branchId)) return false;
  if (input.category !== "LAB" && row.visitId !== (input.visitId ?? null)) return false;
  if (input.category === "LAB") {
    if (row.lines.length !== input.labOrderItemIds.length) return false;
    if (row.branchId !== input.branchId || row.patientId !== input.patientId || row.visitId !== null) return false;
    const actualLab = row.lines.map(line => line.labOrderItemId).filter((value): value is string => !!value).sort();
    return actualLab.join(":") === [...input.labOrderItemIds].sort().join(":");
  }
  if (input.category === "DENTAL") {
    if (row.lines.length !== input.lines.length) return false;
    const actualDental = row.lines.map(line => `${line.serviceId}:${line.quantity}:${line.treatmentItemId ?? ""}:${scopeFromInvoiceDescription(line.description) || ""}`).sort();
    const expectedDental = input.lines.map(line => `${line.serviceId}:${line.quantity}:${line.treatmentItemId ?? ""}:${line.toothScope || ""}`).sort();
    return actualDental.every((line, index) => line === expectedDental[index]);
  }
  // COMBINED
  if (row.lines.length !== input.labOrderItemIds.length + input.lines.length) return false;
  const actualLab = row.lines.map(line => line.labOrderItemId).filter((value): value is string => !!value).sort();
  if (actualLab.join(":") !== [...input.labOrderItemIds].sort().join(":")) return false;
  const actualDental = row.lines.filter(line => !line.labOrderItemId).map(line => `${line.serviceId}:${line.quantity}:${line.treatmentItemId ?? ""}:${scopeFromInvoiceDescription(line.description) || ""}`).sort();
  const expectedDental = input.lines.map(line => `${line.serviceId}:${line.quantity}:${line.treatmentItemId ?? ""}:${line.toothScope || ""}`).sort();
  return actualDental.every((line, index) => line === expectedDental[index]);
}

export async function createIntegratedInvoice(access: AccessContext, input: z.infer<typeof createIntegratedInvoiceSchema>) {
  const previous = await prisma.invoice.findUnique({ where: { idempotencyKey: input.idempotencyKey }, include: invoiceInclude });
  if (previous) {
    ensureBranch(access, previous.branchId);
    if (!sameIntegratedRequest(previous, input)) throw new BillingError("This request key was used for a different invoice.", 409);
    return serializeInvoice(previous);
  }
  if (input.category !== "DENTAL" && new Set(input.labOrderItemIds).size !== input.labOrderItemIds.length) throw new BillingError("Select each lab test once.");
  if (input.category !== "LAB" && new Set(input.lines.map(line => line.treatmentItemId).filter(Boolean)).size !== input.lines.filter(line => line.treatmentItemId).length) throw new BillingError("A procedure can appear only once on an invoice.");
  const inputVisitId = "visitId" in input ? input.visitId : undefined;
  const visit = inputVisitId ? await prisma.visit.findUnique({ where: { id: inputVisitId }, select: { id: true, branchId: true, patientId: true } }) : null;
  if (inputVisitId && !visit) throw new BillingError("Visit not found.", 404);
  if ("visitId" in input && input.visitId && (!visit || (input.patientId && input.patientId !== visit.patientId) || (input.branchId && input.branchId !== visit.branchId))) throw new BillingError("Choose a visit for the selected patient and branch.");
  const branchId = input.branchId ?? visit?.branchId;
  const patientId = input.patientId ?? visit?.patientId;
  if (!branchId || !patientId) throw new BillingError("Branch and patient are required.", 400);
  ensureBranch(access, branchId);
  try {
    const row = await prisma.$transaction(async tx => {
      const registration = await tx.branchPatient.findUnique({ where: { branchId_patientId: { branchId, patientId } }, select: { patientId: true } });
      if (!registration) throw new BillingError("Patient is not registered at this branch.", 404);
      const selectedLab = input.category !== "DENTAL" ? await tx.labOrderItem.findMany({ where: { id: { in: input.labOrderItemIds }, branchId }, include: { order: { select: { patientId: true, status: true } }, labTest: { select: { pricePaisa: true } }, invoiceLine: { select: { id: true } } } }) : [];
      if (input.category !== "DENTAL") {
        if (selectedLab.length !== input.labOrderItemIds.length || selectedLab.some(item => item.panelBillingRole === "INCLUDED" || item.order.patientId !== patientId || item.order.status === "CANCELLED" || item.invoiceLine)) throw new BillingError("A selected lab test is unavailable, belongs to another patient, or is already invoiced.", 409);
      }
      const panelPrice = selectedLab.some(item => item.panelBillingRole === "CHARGE") ? await tx.labTest.findUnique({ where: { branchId_name: { branchId, name: "CBC" } }, select: { pricePaisa: true } }) : null;
      const labLines = selectedLab.map(item => {
        const isPanel = item.panelBillingRole === "CHARGE";
        const name = isPanel ? "CBC" : item.testName;
        const unitPrice = resolveLabItemPricePaisa(name, isPanel ? panelPrice?.pricePaisa ?? null : item.labTest.pricePaisa);
        if (unitPrice === null) throw new BillingError("Configure a branch price for every selected lab test before invoicing.", 409);
        return { labOrderItemId: item.id, serviceCode: isPanel ? "CBC" : item.testCode ?? item.labTestId, description: name, quantity: 1, unitPricePaisa: unitPrice, totalPaisa: unitPrice };
      });
      const dentalLines = [];
      if (input.category !== "LAB") for (const line of input.lines) {
        const price = await tx.branchPrice.findUnique({ where: { branchId_serviceId: { branchId, serviceId: line.serviceId } }, select: { amountPaisa: true, service: { select: { active: true, code: true, name: true } } } });
        if (!price?.service.active) throw new BillingError("A selected service has no active branch price.", 409);
        if (line.treatmentItemId && !visit) throw new BillingError("Choose the visit for this procedure.");
        if (line.treatmentItemId && visit) {
          if (line.quantity !== 1) throw new BillingError("A performed procedure must have quantity one.");
          const item = await tx.treatmentItem.findUnique({ where: { id: line.treatmentItemId }, select: { serviceId: true, status: true, plan: { select: { visitId: true, branchId: true, patientId: true } } } });
          if (!item || item.plan.visitId !== visit.id || item.plan.branchId !== branchId || item.plan.patientId !== patientId || item.serviceId !== line.serviceId || item.status !== "COMPLETED") throw new BillingError("Selected procedure does not belong to this completed visit work.", 409);
        }
        dentalLines.push({ serviceId: line.serviceId, treatmentItemId: line.treatmentItemId ?? null, serviceCode: price.service.code, description: invoiceProcedureDescription(price.service.name, line.toothScope), quantity: line.quantity, unitPricePaisa: price.amountPaisa, totalPaisa: price.amountPaisa * BigInt(line.quantity) });
      }
      const subtotal = [...labLines, ...dentalLines].reduce((sum, line) => sum + line.totalPaisa, BigInt(0));
      if (subtotal > BigInt(MAX_PAISA)) throw new BillingError("Invoice total exceeds the supported limit.");
      const discountPaisa = BigInt(input.discountPaisa ?? 0);
      const totalPaisa = subtotal > discountPaisa ? subtotal - discountPaisa : BigInt(0);
      const invoice = await tx.invoice.create({
        data: {
          category: input.category,
          reference: `INV-${randomUUID().slice(0, 12).toUpperCase()}`,
          idempotencyKey: input.idempotencyKey,
          branchId,
          patientId,
          visitId: visit?.id ?? null,
          createdById: access.userId,
          invoiceDate: new Date(`${nepalToday()}T00:00:00Z`),
          status: "ISSUED",
          subtotalPaisa: subtotal,
          discountPaisa,
          totalPaisa,
          discountReason: input.discountReason?.trim() || null,
          lines: { create: [...labLines, ...dentalLines] }
        },
        include: invoiceInclude
      });
      await tx.auditEvent.create({ data: { actorId: access.userId, branchId, action: "invoice.created", subject: "invoice", subjectId: invoice.id } });
      return invoice;
    });
    return serializeInvoice(row);
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      const duplicate = await prisma.invoice.findUnique({ where: { idempotencyKey: input.idempotencyKey }, include: invoiceInclude });
      if (duplicate) { ensureBranch(access, duplicate.branchId); if (!sameIntegratedRequest(duplicate, input)) throw new BillingError("This request key was used for a different invoice.", 409); return serializeInvoice(duplicate); }
      throw new BillingError("A selected lab test or procedure has already been invoiced.", 409);
    }
    throw error;
  }
}

export async function createInvoice(access: AccessContext, input: z.infer<typeof createInvoiceSchema>) {
  const existing = await prisma.invoice.findUnique({ where: { idempotencyKey: input.idempotencyKey }, include: invoiceInclude });
  if (existing) { ensureBranch(access, existing.branchId); if (!sameInvoiceRequest(existing, input)) throw new BillingError("This request key was used for a different invoice.", 409); return serializeInvoice(existing); }
  const visit = input.visitId ? await prisma.visit.findUnique({ where: { id: input.visitId }, select: { id: true, branchId: true, patientId: true } }) : null;
  if (input.visitId && !visit) throw new BillingError("Visit not found.", 404);
  if (visit && ((input.patientId && input.patientId !== visit.patientId) || (input.branchId && input.branchId !== visit.branchId))) throw new BillingError("Choose the matching visit.");
  const branchId = input.branchId ?? visit?.branchId;
  const patientId = input.patientId ?? visit?.patientId;
  if (!branchId || !patientId) throw new BillingError("Branch and patient are required.", 400);
  ensureBranch(access, branchId);
  if (new Set(input.lines.map((line) => line.treatmentItemId).filter(Boolean)).size !== input.lines.filter((line) => line.treatmentItemId).length) throw new BillingError("A procedure can appear only once on an invoice.");
  try {
    const row = await prisma.$transaction(async (tx) => {
      const lines = [];
      for (const inputLine of input.lines) {
        const price = await tx.branchPrice.findUnique({ where: { branchId_serviceId: { branchId, serviceId: inputLine.serviceId } }, select: { amountPaisa: true, service: { select: { active: true, code: true, name: true } } } });
        if (!price?.service.active) throw new BillingError("A selected service has no active branch price.", 409);
        if (inputLine.treatmentItemId && visit) {
          if (inputLine.quantity !== 1) throw new BillingError("A performed procedure must have quantity one.");
          const item = await tx.treatmentItem.findUnique({ where: { id: inputLine.treatmentItemId }, select: { serviceId: true, status: true, plan: { select: { visitId: true, branchId: true, patientId: true } } } });
          if (!item || item.plan.visitId !== visit.id || item.plan.branchId !== branchId || item.plan.patientId !== patientId || item.serviceId !== inputLine.serviceId || item.status !== "COMPLETED") throw new BillingError("Selected procedure does not belong to this completed visit work.", 409);
        }
        const total = price.amountPaisa * BigInt(inputLine.quantity);
        lines.push({ serviceId: inputLine.serviceId, treatmentItemId: inputLine.treatmentItemId ?? null, serviceCode: price.service.code, description: invoiceProcedureDescription(price.service.name, inputLine.toothScope), quantity: inputLine.quantity, unitPricePaisa: price.amountPaisa, totalPaisa: total });
      }
      const subtotal = lines.reduce((sum, line) => sum + line.totalPaisa, BigInt(0));
      if (subtotal > BigInt(MAX_PAISA)) throw new BillingError("Invoice total exceeds the supported limit.");
      const discountPaisa = BigInt(input.discountPaisa ?? 0);
      const totalPaisa = subtotal > discountPaisa ? subtotal - discountPaisa : BigInt(0);
      const invoice = await tx.invoice.create({
        data: {
          category: "DENTAL",
          reference: `INV-${randomUUID().slice(0, 12).toUpperCase()}`,
          idempotencyKey: input.idempotencyKey,
          branchId,
          patientId,
          visitId: visit?.id ?? null,
          createdById: access.userId,
          invoiceDate: new Date(`${nepalToday()}T00:00:00Z`),
          status: "ISSUED",
          subtotalPaisa: subtotal,
          discountPaisa,
          totalPaisa,
          discountReason: input.discountReason?.trim() || null,
          lines: { create: lines }
        },
        include: invoiceInclude
      });
      await tx.auditEvent.create({ data: { actorId: access.userId, branchId, action: "invoice.created", subject: "invoice", subjectId: invoice.id } });
      return invoice;
    });
    return serializeInvoice(row);
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      const duplicate = await prisma.invoice.findUnique({ where: { idempotencyKey: input.idempotencyKey }, include: invoiceInclude });
      if (duplicate) { ensureBranch(access, duplicate.branchId); if (!sameInvoiceRequest(duplicate, input)) throw new BillingError("This request key was used for a different invoice.", 409); return serializeInvoice(duplicate); }
      throw new BillingError("A selected procedure has already been invoiced.", 409);
    }
    throw error;
  }
}
function samePaymentRequest(payment: { branchId: string; amountPaisa: bigint; method: string; allocations: { invoiceId: string }[] }, invoice: { id: string; branchId: string }, amount: bigint, method: string) {
  return payment.branchId === invoice.branchId && payment.amountPaisa === amount && payment.method === method && payment.allocations.length === 1 && payment.allocations[0].invoiceId === invoice.id;
}

export async function recordPayment(access: AccessContext, input: z.infer<typeof createPaymentSchema>) {
  const amountNumber = parseNpr(input.amountNpr);
  if (amountNumber === null || amountNumber <= 0) throw new BillingError("Enter a positive amount in NPR with up to two decimals.");
  const amount = BigInt(amountNumber);
  const invoice = await prisma.invoice.findUnique({ where: { id: input.invoiceId }, select: { id: true, branchId: true, patientId: true } });
  if (!invoice) throw new BillingError("Invoice not found.", 404);
  ensureBranch(access, invoice.branchId);
  const previous = await prisma.payment.findUnique({ where: { idempotencyKey: input.idempotencyKey }, include: { allocations: true } });
  if (previous) {
    ensureBranch(access, previous.branchId);
    if (!samePaymentRequest(previous, invoice, amount, input.method)) throw new BillingError("This request key was used for a different payment.", 409);
    return { invoice: await readInvoice(access, invoice.id), paymentId: previous.id };
  }
  try {
    const paymentId = await prisma.$transaction(async (tx) => {
      // PostgreSQL row lock serializes payments to the same invoice. Read the
      // balance only after acquiring it, inside this same transaction.
      await tx.$queryRaw`SELECT "id" FROM "Invoice" WHERE "id" = ${invoice.id} FOR UPDATE`;
      const locked = await tx.invoice.findUniqueOrThrow({ where: { id: invoice.id }, select: { status: true, totalPaisa: true, branchId: true, patientId: true, allocations: { select: { amountPaisa: true } } } });
      if (locked.status !== "ISSUED") throw new BillingError("Only issued invoices can receive payments.", 409);
      if (locked.branchId !== invoice.branchId || locked.patientId !== invoice.patientId) throw new BillingError("Invoice ownership changed.", 409);
      const outstanding = locked.totalPaisa - locked.allocations.reduce((sum, allocation) => sum + allocation.amountPaisa, BigInt(0));
      if (amount > outstanding) throw new BillingError("Payment exceeds the outstanding balance.", 409);
      const payment = await tx.payment.create({ data: { reference: `RCPT-${randomUUID().slice(0, 12).toUpperCase()}`, idempotencyKey: input.idempotencyKey, branchId: invoice.branchId, patientId: invoice.patientId, receivedById: access.userId, paidDate: new Date(`${nepalToday()}T00:00:00Z`), method: input.method, amountPaisa: amount } });
      const allocation = await tx.paymentAllocation.create({ data: { paymentId: payment.id, invoiceId: invoice.id, branchId: invoice.branchId, patientId: invoice.patientId, amountPaisa: amount } });
      await tx.auditEvent.createMany({ data: [
        { actorId: access.userId, branchId: invoice.branchId, action: "payment.recorded", subject: "payment", subjectId: payment.id },
        { actorId: access.userId, branchId: invoice.branchId, action: "payment.allocated", subject: "payment_allocation", subjectId: allocation.id },
      ] });
      return payment.id;
    });
    return { invoice: await readInvoice(access, invoice.id), paymentId };
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      const duplicate = await prisma.payment.findUnique({ where: { idempotencyKey: input.idempotencyKey }, include: { allocations: true } });
      if (duplicate) { ensureBranch(access, duplicate.branchId); if (!samePaymentRequest(duplicate, invoice, amount, input.method)) throw new BillingError("This request key was used for a different payment.", 409); return { invoice: await readInvoice(access, invoice.id), paymentId: duplicate.id }; }
    }
    throw error;
  }
}
