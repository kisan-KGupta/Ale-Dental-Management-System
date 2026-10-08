import { z } from "zod";
import type { AccessContext } from "@/server/access/access";
import { AccessError } from "@/server/access/access";
import { prisma } from "@/server/db/prisma";

export class ReportError extends Error {
  constructor(message: string, public readonly status: 400 | 404 = 400) { super(message); }
}

const date = z.iso.date();
export const reportQuerySchema = z.object({
  from: date,
  to: date,
  branchId: z.string().min(1).max(100).optional(),
  doctorId: z.string().min(1).max(100).optional(),
}).strict().superRefine((value, context) => {
  const from = new Date(`${value.from}T00:00:00Z`), to = new Date(`${value.to}T00:00:00Z`);
  if (from > to) context.addIssue({ code: "custom", path: ["to"], message: "End date must be on or after start date." });
  if ((to.getTime() - from.getTime()) / 86_400_000 > 366) context.addIssue({ code: "custom", path: ["to"], message: "Choose a period of 366 days or less." });
});
export const auditQuerySchema = z.object({
  from: date,
  to: date,
  branchId: z.string().min(1).max(100).optional(),
  actorId: z.string().min(1).max(100).optional(),
  action: z.string().trim().max(100).optional(),
  subject: z.string().trim().max(100).optional(),
}).strict().superRefine((value, context) => {
  if (new Date(`${value.from}T00:00:00Z`) > new Date(`${value.to}T00:00:00Z`)) context.addIssue({ code: "custom", path: ["to"], message: "End date must be on or after start date." });
});

function range(from: string, to: string) {
  return { gte: new Date(`${from}T00:00:00Z`), lte: new Date(`${to}T23:59:59.999Z`) };
}
async function scope(access: AccessContext, requested?: string) {
  const branchId = access.isCentral ? requested : access.branchId ?? undefined;
  if (!access.isCentral && requested && requested !== access.branchId) throw new AccessError(403, "This branch is outside your access.");
  if (branchId && !(await prisma.branch.findFirst({ where: { id: branchId, active: true }, select: { id: true } }))) throw new ReportError("Branch not found.", 404);
  return branchId;
}
const add = (values: bigint[]) => values.reduce((sum, value) => sum + value, BigInt(0));

export async function reportOptions(access: AccessContext) {
  const branchWhere = access.isCentral ? { active: true } : { id: access.branchId ?? undefined, active: true };
  const [branches, doctors, actors] = await Promise.all([
    prisma.branch.findMany({ where: branchWhere, select: { id: true, code: true, name: true }, orderBy: { code: "asc" } }),
    prisma.staffProfile.findMany({ where: { active: true, branch: branchWhere, user: { active: true, role: { code: "DENTIST" } } }, select: { id: true, branchId: true, user: { select: { name: true } } }, orderBy: { user: { name: "asc" } } }),
    prisma.user.findMany({ where: access.isCentral ? { active: true } : { branchId: access.branchId ?? undefined, active: true }, select: { id: true, name: true }, orderBy: { name: "asc" }, take: 200 }),
  ]);
  return { branches, doctors: doctors.map((doctor) => ({ id: doctor.id, branchId: doctor.branchId, name: doctor.user.name })), actors };
}

export async function operationalReports(access: AccessContext, input: z.infer<typeof reportQuerySchema>) {
  const branchId = await scope(access, input.branchId);
  const branch = branchId ? { branchId } : {};
  const period = range(input.from, input.to);
  if (input.doctorId) {
    const doctor = await prisma.staffProfile.findFirst({ where: { id: input.doctorId, ...(branchId ? { branchId } : {}) }, select: { id: true } });
    if (!doctor) throw new ReportError("Dentist not found in this report scope.", 404);
  }
  const doctor = input.doctorId ? { doctorId: input.doctorId } : {};
  const [registrations, visits, appointments, treatmentItems, invoices, payments, branches] = await Promise.all([
    prisma.branchPatient.findMany({ where: { ...branch, registeredAt: period }, select: { branchId: true, registeredAt: true, branch: { select: { name: true } }, patient: { select: { id: true, patientNumber: true, name: true } }, visits: { select: { visitDate: true } }, invoices: { where: { status: "ISSUED" }, select: { totalPaisa: true, allocations: { select: { amountPaisa: true } } } } }, orderBy: { registeredAt: "desc" }, take: 500 }),
    prisma.visit.findMany({ where: { ...branch, ...doctor, visitDate: period }, select: { branchId: true, doctorId: true, completedAt: true } }),
    prisma.appointment.findMany({ where: { ...branch, ...doctor, date: period }, select: { branchId: true, doctorId: true, status: true } }),
    prisma.treatmentItem.findMany({ where: { status: "COMPLETED", plan: { ...branch, visit: { ...doctor, visitDate: period } } }, select: { plan: { select: { branchId: true, doctorId: true } } } }),
    prisma.invoice.findMany({ where: { ...branch, invoiceDate: period, status: "ISSUED" }, select: { branchId: true, patientId: true, totalPaisa: true, registration: { select: { patient: { select: { patientNumber: true, name: true } } } }, allocations: { select: { amountPaisa: true } } } }),
    prisma.payment.findMany({ where: { ...branch, paidDate: period }, select: { branchId: true, amountPaisa: true } }),
    prisma.branch.findMany({ where: access.isCentral ? { active: true, ...(branchId ? { id: branchId } : {}) } : { id: access.branchId ?? undefined, active: true }, select: { id: true, code: true, name: true }, orderBy: { code: "asc" } }),
  ]);
  const doctorProfiles = await prisma.staffProfile.findMany({ where: { ...(branchId ? { branchId } : {}), ...(input.doctorId ? { id: input.doctorId } : {}), user: { role: { code: "DENTIST" } } }, select: { id: true, branchId: true, branch: { select: { name: true } }, user: { select: { name: true } } } });
  const statusCount = (status: string) => appointments.filter((item) => item.status === status).length;
  const patientOutstanding = new Map<string, { patientId: string; patientNumber: string; name: string; outstanding: bigint }>();
  for (const invoice of invoices) {
    const current = patientOutstanding.get(invoice.patientId) ?? { patientId: invoice.patientId, patientNumber: invoice.registration.patient.patientNumber, name: invoice.registration.patient.name, outstanding: BigInt(0) };
    current.outstanding += invoice.totalPaisa - add(invoice.allocations.map((allocation) => allocation.amountPaisa));
    patientOutstanding.set(invoice.patientId, current);
  }
  const branchRows = branches.map((item) => {
    const branchInvoices = invoices.filter((row) => row.branchId === item.id);
    return { id: item.id, code: item.code, name: item.name,
      patientCount: registrations.filter((row) => row.branchId === item.id).length,
      appointmentCount: appointments.filter((row) => row.branchId === item.id).length,
      completedVisits: visits.filter((row) => row.branchId === item.id && row.completedAt).length,
      invoicedPaisa: add(branchInvoices.map((row) => row.totalPaisa)).toString(),
      collectedPaisa: add(payments.filter((row) => row.branchId === item.id).map((row) => row.amountPaisa)).toString(),
      outstandingPaisa: add(branchInvoices.map((row) => row.totalPaisa - add(row.allocations.map((allocation) => allocation.amountPaisa)))).toString(),
    };
  });
  return {
    scope: { from: input.from, to: input.to, branchId: branchId ?? null, doctorId: input.doctorId ?? null },
    patients: registrations.map((row) => ({ patientId: row.patient.id, patientNumber: row.patient.patientNumber, name: row.patient.name, branchId: row.branchId, branchName: row.branch.name, registeredAt: row.registeredAt.toISOString(), visitCount: row.visits.length, lastVisitDate: row.visits.map((visit) => visit.visitDate.toISOString().slice(0, 10)).sort().at(-1) ?? null, outstandingPaisa: add(row.invoices.map((invoice) => invoice.totalPaisa - add(invoice.allocations.map((allocation) => allocation.amountPaisa)))).toString() })),
    doctors: doctorProfiles.map((row) => ({ id: row.id, name: row.user.name, branchId: row.branchId, branchName: row.branch.name, appointmentCount: appointments.filter((item) => item.doctorId === row.id).length, completedVisits: visits.filter((item) => item.doctorId === row.id && item.completedAt).length, proceduresPerformed: treatmentItems.filter((item) => item.plan.doctorId === row.id).length })),
    branches: branchRows,
    appointments: { booked: appointments.length, completed: statusCount("COMPLETED"), cancelled: statusCount("CANCELLED"), noShow: statusCount("NO_SHOW"), completedVisits: visits.filter((visit) => visit.completedAt).length },
    finance: { invoicedPaisa: add(invoices.map((row) => row.totalPaisa)).toString(), collectedPaisa: add(payments.map((row) => row.amountPaisa)).toString(), outstandingPaisa: add(invoices.map((row) => row.totalPaisa - add(row.allocations.map((allocation) => allocation.amountPaisa)))).toString(), patients: [...patientOutstanding.values()].filter((row) => row.outstanding > 0).map((row) => ({ patientId: row.patientId, patientNumber: row.patientNumber, name: row.name, outstandingPaisa: row.outstanding.toString() })) },
  };
}

export async function auditEvents(access: AccessContext, input: z.infer<typeof auditQuerySchema>) {
  const branchId = await scope(access, input.branchId);
  const events = await prisma.auditEvent.findMany({ where: { ...(branchId ? { branchId } : {}), createdAt: range(input.from, input.to), ...(input.actorId ? { actorId: input.actorId } : {}), ...(input.action ? { action: { contains: input.action, mode: "insensitive" } } : {}), ...(input.subject ? { subject: input.subject } : {}) }, select: { id: true, action: true, subject: true, subjectId: true, createdAt: true, actor: { select: { id: true, name: true } }, branch: { select: { id: true, name: true } } }, orderBy: { createdAt: "desc" }, take: 500 });
  return events.map((event) => ({ id: event.id, actorId: event.actor?.id ?? null, actorName: event.actor?.name ?? "System", action: event.action, subject: event.subject, subjectId: event.subjectId, branchId: event.branch?.id ?? null, branchName: event.branch?.name ?? "Central", createdAt: event.createdAt.toISOString() }));
}
