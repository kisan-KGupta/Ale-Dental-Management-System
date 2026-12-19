import { readOperations } from "@/server/operations/store";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { prisma } from "@/server/db/prisma";
import { AccessError, type AccessContext } from "@/server/access/access";
import { SchedulingError } from "./appointments";
import { nepalToday } from "@/lib/dates";
import { createRegisteredPatient, lockPatientPhone } from "@/server/patients/register-patient";
import { normalizePhone } from "@/lib/booking-validation";

export const publicRequestSchema = z.object({
  branch: z.string().min(1).max(100),
  doctor: z.string().min(1).max(100).optional(),
  service: z.string().min(1).max(100),
  date: z.iso.date(),
  time: z.enum(["morning", "afternoon", "flexible"]),
  name: z.string().trim().min(2).max(80),
  phone: z.string().max(24).transform(normalizePhone).refine((value) => /^9[78]\d{8}$/.test(value), "Enter a valid Nepal mobile number."),
  age: z.union([z.literal(""), z.string().regex(/^\d{1,3}$/).refine(v=>Number(v)<=130)]).optional().transform(v=>v ? Number(v):null),
  address: z.string().trim().max(200).optional().transform(v=>v||null),
  note: z.string().trim().max(300).default(""),
  acknowledged: z.literal(true),
  idempotencyKey: z.uuid(),
  website: z.string().max(0).optional(),
}).strict();

export async function publicBookingOptions() {
  const [branches, services, directory, store] = await Promise.all([
    prisma.branch.findMany({ where: { active: true, publicListed: true }, select: { id: true, code: true, name: true, district: true, address: true, phone: true }, orderBy: { code: "asc" } }),
    prisma.service.findMany({ where: { active: true }, select: { id: true, code: true, name: true }, orderBy: { name: "asc" } }),
    prisma.doctorDirectory.findMany({
      where: { active: true, appointmentEligible: true, consultationAvailable: true,
        staffProfile: { active: true, user: { active: true, role: { active: true, code: "DENTIST" } } } },
      select: { id: true, fullName: true, branches: { select: { branchId: true } },
        staffProfile: { select: { branchId: true } } }, orderBy: { fullName: "asc" },
    }),
    readOperations(),
  ]);
  const doctors = directory.flatMap(row => {
    const branchId = row.staffProfile?.branchId;
    if (!branchId || !branches.some(b => b.id === branchId) || !row.branches.some(b => b.branchId === branchId)
      || store.doctorPortfolios[row.id]?.showOnWebsite === false) return [];
    return [{ id: row.id, name: row.fullName, branchId }];
  });
  return { branches, services, doctors };
}

export async function submitPublicRequest(input: z.infer<typeof publicRequestSchema>) {
  const today = nepalToday();
  if (input.date < today || input.date > `${Number(today.slice(0, 4)) + 1}${today.slice(4)}`) {
    throw new SchedulingError("Choose today or a date within the next year.");
  }
  return prisma.$transaction(async (tx) => {
    // Serialize retries and per-phone abuse checks across application instances.
    await tx.$queryRaw`SELECT 1 AS locked FROM pg_advisory_xact_lock(hashtextextended(${`public-request:${input.idempotencyKey}`}, 0))`;
    const doctor = input.doctor ? await tx.doctorDirectory.findFirst({
      where: { id: input.doctor, active: true, appointmentEligible: true, consultationAvailable: true,
        branches: { some: { branchId: input.branch } },
        staffProfile: { branchId: input.branch, active: true, user: { active: true, role: { active: true, code: "DENTIST" } } } },
      select: { staffProfileId: true },
    }) : null;
    if (input.doctor && (!doctor?.staffProfileId || (await readOperations()).doctorPortfolios[input.doctor]?.showOnWebsite === false))
      throw new SchedulingError("This dentist is unavailable at the selected branch. Choose another dentist.");
    const doctorId = doctor?.staffProfileId ?? null;
    const existing = await tx.appointmentRequest.findUnique({ where: { idempotencyKey: input.idempotencyKey } });
    if (existing) {
      if (existing.doctorId !== doctorId || existing.branchId !== input.branch || existing.serviceId !== input.service ||
          existing.preferredDate.toISOString().slice(0, 10) !== input.date || existing.timePreference !== input.time ||
          existing.age !== input.age || existing.address !== input.address || existing.patientName !== input.name || existing.patientPhone !== input.phone || (existing.note ?? "") !== input.note) {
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
      branchId: input.branch, doctorId, serviceId: input.service, preferredDate: new Date(`${input.date}T00:00:00Z`),
      timePreference: input.time, patientName: input.name, patientPhone: input.phone, age:input.age,address:input.address, note: input.note || null,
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
    prisma.appointmentRequest.findMany({ where, include: { doctor: { select: { user: { select: { name: true } } } }, branch: { select: { name: true } }, service: { select: { name: true } } }, orderBy: [{ createdAt: "desc" }, { id: "desc" }], take: 100 }),
  ]);
  return { total, requests: rows.map((row) => ({ id: row.id, reference: row.reference, branchId: row.branchId, branchName: row.branch.name,
    doctorId: row.doctorId, doctorName: row.doctor?.user.name ?? null, serviceId: row.serviceId, serviceName: row.service?.name ?? "Service no longer available", date: row.preferredDate.toISOString().slice(0, 10),
    timePreference: row.timePreference, name: row.patientName, phone: row.patientPhone, age:row.age,address:row.address, note: row.note,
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

export async function reviewRequestPatient(access: AccessContext, id: string) {
  if (!access.permissions.has("appointments.write") || !access.permissions.has("patients.write")) throw new AccessError(403, "Patient and appointment access required.");
  return prisma.$transaction(async (tx) => {
    const request = await tx.appointmentRequest.findFirst({
      where: { id, branch: { active: true }, ...(access.branchId ? { branchId: access.branchId } : {}) },
    });
    if (!request || (!access.isCentral && access.branchId !== request.branchId)) throw new SchedulingError("Request unavailable.", 404);
    await lockPatientPhone(tx, request.patientPhone);
    const pending = await tx.appointmentRequest.updateMany({ where: { id, status: "PENDING" }, data: { reviewedAt: new Date() } });
    if (!pending.count) throw new SchedulingError("This request has already been closed.", 409);
    const matches = await tx.patient.findMany({
      where: { phone: request.patientPhone, name: { equals: request.patientName, mode: "insensitive" } },
      select: { id: true, active: true, registrations: { where: { branchId: request.branchId }, select: { branchId: true } } }, take: 2,
    });
    if (matches.length === 1 && matches[0].active) {
      const patientId = matches[0].id;
      if (!matches[0].registrations.length) {
        await tx.branchPatient.create({ data: { branchId: request.branchId, patientId } });
        await tx.auditEvent.create({ data: { actorId: access.userId, branchId: request.branchId, action: "patient.registered_from_request", subject: "patient", subjectId: patientId } });
      }
      return { patientId };
    }
    const possible = matches.length || await tx.patient.count({ where: { OR: [{ phone: request.patientPhone }, { name: { equals: request.patientName, mode: "insensitive" } }] } });
    if (possible) throw new SchedulingError("Possible existing patient. Verify the patient card in Patients and link the correct record to this branch before booking.", 409);
    const patient = await createRegisteredPatient(tx, access.userId, request.branchId, { name: request.patientName, phone: request.patientPhone, age:request.age,address:request.address, confirmPossibleDuplicate: false });
    return { patientId: patient.id };
  });
}
