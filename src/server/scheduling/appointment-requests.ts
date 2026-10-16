import { randomUUID } from "node:crypto";
import { z } from "zod";
import { prisma } from "@/server/db/prisma";
import { AccessError, type AccessContext } from "@/server/access/access";
import { SchedulingError } from "./appointments";
import { nepalToday } from "@/lib/dates";
import { normalizePhone } from "@/lib/booking-validation";

export const publicRequestSchema = z.object({
  branch: z.string().min(1).max(100),
  service: z.string().min(1).max(100),
  date: z.iso.date(),
  time: z.enum(["morning", "afternoon", "flexible"]),
  name: z.string().trim().min(2).max(80),
  phone: z.string().max(24).transform(normalizePhone).refine((value) => /^9[78]\d{8}$/.test(value), "Enter a valid Nepal mobile number."),
  note: z.string().trim().max(300).default(""),
  acknowledged: z.literal(true),
  idempotencyKey: z.uuid(),
  website: z.string().max(0).optional(),
}).strict();

export async function publicBookingOptions() {
  const [branches, services] = await Promise.all([
    prisma.branch.findMany({ where: { active: true, publicListed: true }, select: { id: true, code: true, name: true, district: true }, orderBy: { code: "asc" } }),
    prisma.service.findMany({ where: { active: true }, select: { id: true, code: true, name: true }, orderBy: { name: "asc" } }),
  ]);
  return { branches, services };
}

export async function submitPublicRequest(input: z.infer<typeof publicRequestSchema>) {
  const today = nepalToday();
  if (input.date < today || input.date > `${Number(today.slice(0, 4)) + 1}${today.slice(4)}`) {
    throw new SchedulingError("Choose today or a date within the next year.");
  }
  return prisma.$transaction(async (tx) => {
    // Serialize retries and per-phone abuse checks across application instances.
    await tx.$queryRaw`SELECT 1 AS locked FROM pg_advisory_xact_lock(hashtextextended(${`public-request:${input.idempotencyKey}`}, 0))`;
    const existing = await tx.appointmentRequest.findUnique({ where: { idempotencyKey: input.idempotencyKey } });
    if (existing) {
      if (existing.branchId !== input.branch || existing.serviceId !== input.service ||
          existing.preferredDate.toISOString().slice(0, 10) !== input.date || existing.timePreference !== input.time ||
          existing.patientName !== input.name || existing.patientPhone !== input.phone || (existing.note ?? "") !== input.note) {
        throw new SchedulingError("This request reference was already used with different details. Start a new request.", 409);
      }
      return { reference: existing.reference, createdAt: existing.createdAt.toISOString(), status: "pending" as const };
    }
    const [branch, service] = await Promise.all([
      tx.branch.findFirst({ where: { id: input.branch, active: true, publicListed: true }, select: { id: true } }),
      tx.service.findFirst({ where: { id: input.service, active: true }, select: { id: true } }),
    ]);
    if (!branch || !service) throw new SchedulingError("Choose an available branch and service.");
    await tx.$queryRaw`SELECT 1 AS locked FROM pg_advisory_xact_lock(hashtextextended(${`public-phone:${input.phone}`}, 0))`;
    const recent = await tx.appointmentRequest.count({ where: { patientPhone: input.phone, createdAt: { gte: new Date(Date.now() - 3600000) } } });
    if (recent >= 5) throw new SchedulingError("Too many requests for this phone number. Please contact the clinic or try again later.", 429);
    const row = await tx.appointmentRequest.create({ data: {
      reference: `REQ-${randomUUID().toUpperCase()}`, idempotencyKey: input.idempotencyKey,
      branchId: input.branch, serviceId: input.service, preferredDate: new Date(`${input.date}T00:00:00Z`),
      timePreference: input.time, patientName: input.name, patientPhone: input.phone, note: input.note || null,
    } });
    await tx.auditEvent.create({ data: { branchId: row.branchId, action: "appointment-request.submitted", subject: "appointment-request", subjectId: row.id } });
    // Anonymous callers receive no database IDs or other request records.
    return { reference: row.reference, createdAt: row.createdAt.toISOString(), status: "pending" as const };
  });
}

export async function listPendingRequests(access: AccessContext) {
  if (!access.permissions.has("appointments.write")) throw new AccessError(403, "This action is not permitted.");
  if (!access.isCentral && !access.branchId) throw new AccessError(403, "An assigned branch is required.");
  const where = { status: "PENDING" as const, ...(access.branchId ? { branchId: access.branchId } : {}) };
  const [total, rows] = await Promise.all([
    prisma.appointmentRequest.count({ where }),
    prisma.appointmentRequest.findMany({ where, include: { branch: { select: { name: true } }, service: { select: { name: true } } }, orderBy: [{ createdAt: "desc" }, { id: "desc" }], take: 100 }),
  ]);
  return { total, requests: rows.map((row) => ({ id: row.id, reference: row.reference, branchId: row.branchId, branchName: row.branch.name,
    serviceId: row.serviceId, serviceName: row.service?.name ?? "Service no longer available", date: row.preferredDate.toISOString().slice(0, 10),
    timePreference: row.timePreference, name: row.patientName, phone: row.patientPhone, note: row.note,
    createdAt: row.createdAt.toISOString() })) };
}

export async function declineRequest(access: AccessContext, id: string) {
  if (!access.permissions.has("appointments.write")) throw new AccessError(403, "This action is not permitted.");
  return prisma.$transaction(async (tx) => {
    const row = await tx.appointmentRequest.findUnique({ where: { id } });
    if (!row) throw new SchedulingError("Request not found.", 404);
    if ((!access.isCentral || access.branchId) && access.branchId !== row.branchId) throw new AccessError(403, "This branch is outside your access.");
    const result = await tx.appointmentRequest.updateMany({ where: { id, status: "PENDING" }, data: { status: "DECLINED", reviewedAt: new Date() } });
    if (!result.count) throw new SchedulingError("This request has already been reviewed. Refresh the queue.", 409);
    await tx.auditEvent.create({ data: { actorId: access.userId, branchId: row.branchId, action: "appointment-request.declined", subject: "appointment-request", subjectId: id } });
    return { status: "DECLINED" };
  });
}
