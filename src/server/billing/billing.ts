import { randomUUID } from "node:crypto";
import { Prisma } from "@/generated/prisma/client";
import { z } from "zod";
import { nepalToday } from "@/lib/dates";
import { MAX_PAISA, parseNpr, paymentMethods } from "@/lib/money";
import { AccessError, type AccessContext } from "@/server/access/access";
import { prisma } from "@/server/db/prisma";

export class BillingError extends Error {
  constructor(message: string, public readonly status: 400 | 404 | 409 = 400) { super(message); }
}

const id = z.string().min(1).max(100);
export const branchQuery = z.object({ branchId: id.optional(), patientId: id.optional() }).strict();
export const createInvoiceSchema = z.object({
  visitId: id,
  idempotencyKey: z.uuid(),
  lines: z.array(z.object({ serviceId: id, quantity: z.number().int().min(1).max(20), treatmentItemId: id.optional() }).strict()).min(1).max(20),
}).strict();
export const createPaymentSchema = z.object({ invoiceId: id, idempotencyKey: z.uuid(), amountNpr: z.string().trim().min(1).max(20), method: z.enum(paymentMethods) }).strict();

const invoiceInclude = {
  visit: { select: { id: true, visitDate: true } },
  registration: { select: { patient: { select: { name: true, patientNumber: true } } } },
  branch: { select: { name: true, code: true } },
  creator: { select: { name: true } },
  lines: { select: { id: true, serviceId: true, treatmentItemId: true, serviceCode: true, description: true, quantity: true, unitPricePaisa: true, totalPaisa: true } },
  allocations: { include: { payment: { include: { receiver: { select: { name: true } } } } } },
} satisfies Prisma.InvoiceInclude;
type InvoiceRow = Prisma.InvoiceGetPayload<{ include: typeof invoiceInclude }>;

function serializeInvoice(row: InvoiceRow) {
  const paid = row.allocations.reduce((sum, allocation) => sum + allocation.amountPaisa, BigInt(0));
  return {
    id: row.id, reference: row.reference, branchId: row.branchId, branchName: row.branch.name, branchCode: row.branch.code,
    patientId: row.patientId, patientName: row.registration.patient.name, patientNumber: row.registration.patient.patientNumber,
    visitId: row.visitId, visitDate: row.visit.visitDate.toISOString().slice(0, 10), createdBy: row.creator.name,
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

export async function billingOptions(access: AccessContext, branchId?: string) {
  const selected = selectedBranch(access, branchId);
  const branch = await prisma.branch.findUnique({ where: { id: selected }, select: { id: true, name: true, active: true } });
  if (!branch?.active) throw new BillingError("Branch not found.", 404);
  const [registrations, visits, prices] = await Promise.all([
    prisma.branchPatient.findMany({ where: { branchId: selected }, select: { patient: { select: { id: true, patientNumber: true, name: true } } }, orderBy: { registeredAt: "desc" }, take: 100 }),
    prisma.visit.findMany({ where: { branchId: selected }, select: { id: true, patientId: true, visitDate: true, treatmentPlans: { select: { items: { where: { status: "COMPLETED" }, select: { id: true, serviceId: true, procedure: true, invoiceLine: { select: { id: true } } } } } } }, orderBy: { visitDate: "desc" }, take: 100 }),
    prisma.branchPrice.findMany({ where: { branchId: selected, service: { active: true } }, select: { serviceId: true, amountPaisa: true, service: { select: { code: true, name: true } } }, orderBy: { service: { name: "asc" } } }),
  ]);
  return { branch, patients: registrations.map((item) => item.patient),
    visits: visits.map((visit) => ({ id: visit.id, patientId: visit.patientId, date: visit.visitDate.toISOString().slice(0, 10),
      procedures: visit.treatmentPlans.flatMap((plan) => plan.items).map((item) => ({ id: item.id, serviceId: item.serviceId, procedure: item.procedure, billed: !!item.invoiceLine })) })),
    prices: prices.map((price) => ({ serviceId: price.serviceId, code: price.service.code, name: price.service.name, amountPaisa: price.amountPaisa.toString() })) };
}

export async function listInvoices(access: AccessContext, branchId?: string, patientId?: string) {
  const selected = selectedBranch(access, branchId);
  if (patientId && !(await prisma.branchPatient.findUnique({ where: { branchId_patientId: { branchId: selected, patientId } }, select: { patientId: true } }))) throw new BillingError("Patient is not registered at this branch.", 404);
  const rows = await prisma.invoice.findMany({ where: { branchId: selected, ...(patientId ? { patientId } : {}) }, include: invoiceInclude, orderBy: { createdAt: "desc" }, take: 100 });
  return rows.map(serializeInvoice);
}

export async function readInvoice(access: AccessContext, invoiceId: string) {
  const row = await prisma.invoice.findUnique({ where: { id: invoiceId }, include: invoiceInclude });
  if (!row) throw new BillingError("Invoice not found.", 404);
  ensureBranch(access, row.branchId);
  return serializeInvoice(row);
}

function sameInvoiceRequest(row: InvoiceRow, input: z.infer<typeof createInvoiceSchema>) {
  if (row.visitId !== input.visitId || row.lines.length !== input.lines.length) return false;
  const expected = input.lines.map((line) => `${line.serviceId}:${line.quantity}:${line.treatmentItemId ?? ""}`).sort();
  const actual = row.lines.map((line) => `${line.serviceId}:${line.quantity}:${line.treatmentItemId ?? ""}`).sort();
  return expected.every((item, index) => item === actual[index]);
}

export async function createInvoice(access: AccessContext, input: z.infer<typeof createInvoiceSchema>) {
  const existing = await prisma.invoice.findUnique({ where: { idempotencyKey: input.idempotencyKey }, include: invoiceInclude });
  if (existing) { ensureBranch(access, existing.branchId); if (!sameInvoiceRequest(existing, input)) throw new BillingError("This request key was used for a different invoice.", 409); return serializeInvoice(existing); }
  const visit = await prisma.visit.findUnique({ where: { id: input.visitId }, select: { id: true, branchId: true, patientId: true } });
  if (!visit) throw new BillingError("Visit not found.", 404);
  ensureBranch(access, visit.branchId);
  if (new Set(input.lines.map((line) => line.treatmentItemId).filter(Boolean)).size !== input.lines.filter((line) => line.treatmentItemId).length) throw new BillingError("A procedure can appear only once on an invoice.");
  try {
    const row = await prisma.$transaction(async (tx) => {
      const lines = [];
      for (const inputLine of input.lines) {
        const price = await tx.branchPrice.findUnique({ where: { branchId_serviceId: { branchId: visit.branchId, serviceId: inputLine.serviceId } }, select: { amountPaisa: true, service: { select: { active: true, code: true, name: true } } } });
        if (!price?.service.active) throw new BillingError("A selected service has no active branch price.", 409);
        if (inputLine.treatmentItemId) {
          if (inputLine.quantity !== 1) throw new BillingError("A performed procedure must have quantity one.");
          const item = await tx.treatmentItem.findUnique({ where: { id: inputLine.treatmentItemId }, select: { serviceId: true, status: true, plan: { select: { visitId: true, branchId: true, patientId: true } } } });
          if (!item || item.plan.visitId !== visit.id || item.plan.branchId !== visit.branchId || item.plan.patientId !== visit.patientId || item.serviceId !== inputLine.serviceId || item.status !== "COMPLETED") throw new BillingError("Selected procedure does not belong to this completed visit work.", 409);
        }
        const total = price.amountPaisa * BigInt(inputLine.quantity);
        lines.push({ serviceId: inputLine.serviceId, treatmentItemId: inputLine.treatmentItemId ?? null, serviceCode: price.service.code, description: price.service.name, quantity: inputLine.quantity, unitPricePaisa: price.amountPaisa, totalPaisa: total });
      }
      const subtotal = lines.reduce((sum, line) => sum + line.totalPaisa, BigInt(0));
      if (subtotal > BigInt(MAX_PAISA)) throw new BillingError("Invoice total exceeds the supported limit.");
      const invoice = await tx.invoice.create({ data: { reference: `INV-${randomUUID().slice(0, 12).toUpperCase()}`, idempotencyKey: input.idempotencyKey, branchId: visit.branchId, patientId: visit.patientId, visitId: visit.id, createdById: access.userId, invoiceDate: new Date(`${nepalToday()}T00:00:00Z`), status: "ISSUED", subtotalPaisa: subtotal, discountPaisa: BigInt(0), totalPaisa: subtotal, lines: { create: lines } }, include: invoiceInclude });
      await tx.auditEvent.create({ data: { actorId: access.userId, branchId: visit.branchId, action: "invoice.created", subject: "invoice", subjectId: invoice.id } });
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
