import { z } from "zod";
import type { Prisma } from "@/generated/prisma/client";
import { AccessError, type AccessContext } from "@/server/access/access";
import { prisma } from "@/server/db/prisma";
import { nepalToday } from "@/lib/dates";

export class SchedulingError extends Error {
  constructor(message: string, public readonly status: 400 | 404 | 409 | 429 = 400) {
    super(message);
  }
}

const dateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD.").refine(
  (value) => !Number.isNaN(Date.parse(`${value}T00:00:00.000Z`)) &&
    new Date(`${value}T00:00:00.000Z`).toISOString().slice(0, 10) === value,
  "Choose a valid date.",
);
const timeSchema = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Use 24-hour HH:mm time.");
const slotSchema = z.object({
  date: dateSchema,
  startTime: timeSchema,
  endTime: timeSchema,
}).refine((slot) => slot.startTime < slot.endTime, {
  message: "End time must be after start time.",
  path: ["endTime"],
});

export const createAppointmentSchema = slotSchema.safeExtend({
  branchId: z.string().min(1).max(100).optional(),
  patientId: z.string().min(1).max(100),
  doctorId: z.string().min(1).max(100),
  serviceId: z.string().min(1).max(100).optional(),
  requestId: z.string().min(1).max(100).optional(),
  confirmPatientMatch: z.literal(true).optional(),
});
export const listAppointmentsSchema = z.object({
  branchId: z.string().min(1).max(100).optional(),
  date: dateSchema.optional(),
});
export const schedulingOptionsSchema = z.object({
  branchId: z.string().min(1).max(100).optional(),
  patientQuery: z.string().trim().max(80).optional(),
});
export const updateAppointmentSchema = z.discriminatedUnion("action", [
  slotSchema.safeExtend({
    action: z.literal("reschedule"),
    doctorId: z.string().min(1).max(100),
    expectedUpdatedAt: z.iso.datetime(),
  }),
  z.object({
    action: z.literal("status"),
    status: z.enum(["CHECKED_IN", "NO_SHOW"]),
    expectedUpdatedAt: z.iso.datetime(),
  }),
  z.object({
    action: z.literal("cancel"),
    expectedUpdatedAt: z.iso.datetime(),
  }),
]);

type CreateInput = z.infer<typeof createAppointmentSchema>;
type UpdateInput = z.infer<typeof updateAppointmentSchema>;
type ListInput = z.infer<typeof listAppointmentsSchema>;
type OptionsInput = z.infer<typeof schedulingOptionsSchema>;

const activeStatuses = ["CONFIRMED", "CHECKED_IN", "IN_TREATMENT"] as const;
const appointmentSelect = {
  id: true,
  branchId: true,
  patientId: true,
  doctorId: true,
  date: true,
  startTime: true,
  endTime: true,
  status: true,
  updatedAt: true,
  branch: { select: { name: true } },
  registration: { select: { patient: { select: { name: true, patientNumber: true } } } },
  doctor: { select: { user: { select: { name: true } } } },
  service: { select: { name: true } },
  visit: { select: { id: true } },
} satisfies Prisma.AppointmentSelect;

type AppointmentRow = Prisma.AppointmentGetPayload<{ select: typeof appointmentSelect }>;

function toDate(value: string) {
  return new Date(`${value}T00:00:00.000Z`);
}
function toTime(value: string) {
  return new Date(`1970-01-01T${value}:00.000Z`);
}
function serialize(row: AppointmentRow) {
  return {
    id: row.id,
    branchId: row.branchId,
    branchName: row.branch.name,
    patientId: row.patientId,
    patientNumber: row.registration.patient.patientNumber,
    patientName: row.registration.patient.name,
    doctorId: row.doctorId,
    doctorName: row.doctor.user.name,
    serviceName: row.service?.name ?? null,
    visitId: row.visit?.id ?? null,
    date: row.date.toISOString().slice(0, 10),
    startTime: row.startTime.toISOString().slice(11, 16),
    endTime: row.endTime.toISOString().slice(11, 16),
    status: row.status,
    updatedAt: row.updatedAt.toISOString(),
  };
}

function assertBranch(access: AccessContext, branchId: string) {
  if (!access.isCentral && access.branchId !== branchId) {
    throw new AccessError(403, "This branch is outside your access.");
  }
}

async function validateDoctor(branchId: string, doctorId: string) {
  const doctor = await prisma.staffProfile.findFirst({
    where: {
      id: doctorId,
      branchId,
      active: true,
      user: { active: true, role: { code: "DENTIST", active: true } },
    },
    select: { id: true },
  });
  if (!doctor) throw new SchedulingError("Choose an active dentist at this branch.");
}

async function checkConflict(
  doctorId: string,
  date: Date,
  startTime: Date,
  endTime: Date,
  excludeId?: string,
) {
  const conflict = await prisma.appointment.findFirst({
    where: {
      doctorId,
      date,
      status: { in: [...activeStatuses] },
      startTime: { lt: endTime },
      endTime: { gt: startTime },
      ...(excludeId ? { id: { not: excludeId } } : {}),
    },
    select: { id: true },
  });
  if (conflict) {
    throw new SchedulingError("This dentist already has an appointment during that time.", 409);
  }
}

function isOverlapError(error: unknown): boolean {
  if (typeof error !== "object" || error === null) return false;
  const value = error as { code?: unknown; message?: unknown; cause?: unknown };
  return value.code === "23P01" ||
    (typeof value.message === "string" && value.message.includes("Appointment_doctor_no_overlap")) ||
    (value.cause !== undefined && isOverlapError(value.cause));
}

export async function listAppointments(access: AccessContext, input: ListInput) {
  const rows = await prisma.appointment.findMany({
    where: {
      ...(access.branchId ? { branchId: access.branchId } : {}),
      ...(input.date ? { date: toDate(input.date) } : {}),
    },
    select: appointmentSelect,
    orderBy: [{ date: "asc" }, { startTime: "asc" }],
    take: 100,
  });
  return rows.map(serialize);
}

export async function getSchedulingOptions(access: AccessContext, input: OptionsInput) {
  const branchId = access.branchId;
  if (!branchId) throw new SchedulingError("Choose a branch.");
  const branch = await prisma.branch.findUnique({ where: { id: branchId } });
  if (!branch?.active) throw new SchedulingError("Choose an active branch.");
  const [registrations, doctors, services] = await Promise.all([
    prisma.branchPatient.findMany({
      where: {
        branchId,
        patient: { active: true },
        ...(input.patientQuery ? {
          patient: { active: true, OR: [
            { patientNumber: { contains: input.patientQuery, mode: "insensitive" as const } },
            { name: { contains: input.patientQuery, mode: "insensitive" as const } },
            { phone: { contains: input.patientQuery, mode: "insensitive" as const } },
          ] },
        } : {}),
      },
      select: {
        patient: {
          select: {
            id: true,
            name: true,
            patientNumber: true,
            phone: true,
            age: true,
            gender: true,
            medicalAlerts: true,
          },
        },
      },
      orderBy: { registeredAt: "desc" },
      take: 25,
    }),
    prisma.staffProfile.findMany({
      where: {
        branchId,
        active: true,
        user: { active: true, role: { code: "DENTIST", active: true } },
      },
      select: { id: true, user: { select: { name: true } } },
      orderBy: { user: { name: "asc" } },
    }),
    prisma.service.findMany({
      where: { active: true },
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    }),
  ]);
  return {
    patients: registrations.map(({ patient }) => patient),
    doctors: doctors.map((doctor) => ({ id: doctor.id, name: doctor.user.name })),
    services,
  };
}

export async function createAppointment(access: AccessContext, input: CreateInput) {
  if (!access.permissions.has("appointments.write")) throw new AccessError(403, "This action is not permitted.");
  if (input.requestId && input.date < nepalToday()) throw new SchedulingError("Choose today or a future date when confirming a website request.");
  const branchId = access.branchId;
  if (!branchId) throw new SchedulingError("Choose a branch.");
  const [branch, registration] = await Promise.all([
    prisma.branch.findUnique({ where: { id: branchId }, select: { active: true } }),
    prisma.branchPatient.findUnique({
      where: { branchId_patientId: { branchId, patientId: input.patientId }, patient: { active: true } },
      select: { patientId: true },
    }),
  ]);
  if (!branch?.active) throw new SchedulingError("Choose an active branch.");
  if (!registration) throw new SchedulingError("Select a patient registered at this branch.");
  await validateDoctor(branchId, input.doctorId);
  if (input.serviceId) {
    const service = await prisma.service.findUnique({ where: { id: input.serviceId } });
    if (!service?.active) throw new SchedulingError("Choose an active service.");
  }
  const date = toDate(input.date);
  const startTime = toTime(input.startTime);
  const endTime = toTime(input.endTime);
  await checkConflict(input.doctorId, date, startTime, endTime);
  try {
    const row = await prisma.$transaction(async (tx) => {
      if (input.requestId) {
        if (!input.confirmPatientMatch) throw new SchedulingError("Verify that the selected patient matches the website request.");
        const request = await tx.appointmentRequest.findUnique({ where: { id: input.requestId } });
        if (!request) throw new SchedulingError("Request not found.", 404);
        if (request.branchId !== branchId) throw new AccessError(403, "This request belongs to another branch.");
        if (request.doctorId && request.doctorId !== input.doctorId) throw new SchedulingError("Confirm the requested dentist or arrange a new request with the patient.");
        if (request.serviceId !== (input.serviceId ?? null)) throw new SchedulingError("Use the requested service, or decline this request and book separately.");
        const reviewed = await tx.appointmentRequest.updateMany({ where: { id: request.id, status: "PENDING" }, data: { status: "CONFIRMED", reviewedAt: new Date() } });
        if (!reviewed.count) throw new SchedulingError("This request has already been reviewed. Refresh the queue.", 409);
      }
      const created = await tx.appointment.create({
        data: {
          branchId,
          patientId: input.patientId,
          doctorId: input.doctorId,
          serviceId: input.serviceId,
          requestId: input.requestId,
          date,
          startTime,
          endTime,
        },
        select: appointmentSelect,
      });
      await tx.auditEvent.create({
        data: {
          actorId: access.userId,
          branchId,
          action: "appointment.created",
          subject: "appointment",
          subjectId: created.id,
        },
      });
      if (input.requestId) await tx.auditEvent.create({ data: { actorId: access.userId, branchId, action: "appointment-request.confirmed", subject: "appointment-request", subjectId: input.requestId } });
      return created;
    });
    return serialize(row);
  } catch (error) {
    if (isOverlapError(error)) {
      throw new SchedulingError("This dentist already has an appointment during that time.", 409);
    }
    throw error;
  }
}

export async function updateAppointment(access: AccessContext, id: string, input: UpdateInput) {
  const existing = await prisma.appointment.findUnique({ where: { id } });
  if (!existing) throw new SchedulingError("Appointment not found.", 404);
  assertBranch(access, existing.branchId);
  if (input.action === "status" && input.status === "CHECKED_IN" && existing.status === "CHECKED_IN") {
    const visit = await prisma.visit.findUnique({ where: { appointmentId: id }, select: { id: true } });
    if (visit) return serialize(await prisma.appointment.findUniqueOrThrow({ where: { id }, select: appointmentSelect }));
  }
  if (existing.status !== "CONFIRMED") {
    throw new SchedulingError("Only confirmed appointments can be changed in scheduling.", 409);
  }
  const expectedUpdatedAt = new Date(input.expectedUpdatedAt);
  if (existing.updatedAt.getTime() !== expectedUpdatedAt.getTime()) {
    throw new SchedulingError("This appointment changed. Refresh and try again.", 409);
  }

  let data: Prisma.AppointmentUncheckedUpdateManyInput;
  let action: string;
  if (input.action === "reschedule") {
    await validateDoctor(existing.branchId, input.doctorId);
    const date = toDate(input.date);
    const startTime = toTime(input.startTime);
    const endTime = toTime(input.endTime);
    await checkConflict(input.doctorId, date, startTime, endTime, id);
    data = { doctorId: input.doctorId, date, startTime, endTime };
    action = "appointment.rescheduled";
  } else if (input.action === "cancel") {
    data = { status: "CANCELLED" };
    action = "appointment.cancelled";
  } else {
    data = { status: input.status };
    action = input.status === "CHECKED_IN" ? "appointment.checked_in" : "appointment.no_show";
  }

  try {
    const row = await prisma.$transaction(async (tx) => {
      const updated = await tx.appointment.updateMany({
        where: { id, branchId: existing.branchId, status: "CONFIRMED", updatedAt: expectedUpdatedAt },
        data,
      });
      if (updated.count !== 1) {
        throw new SchedulingError("This appointment changed. Refresh and try again.", 409);
      }
      const result = await tx.appointment.findUniqueOrThrow({ where: { id }, select: appointmentSelect });
      if (input.action === "status" && input.status === "CHECKED_IN") {
        const visit = await tx.visit.create({ data: {
          appointmentId: id, branchId: existing.branchId, patientId: existing.patientId,
          doctorId: existing.doctorId, visitDate: existing.date,
        } });
        await tx.auditEvent.create({ data: {
          actorId: access.userId, branchId: existing.branchId,
          action: "visit.created", subject: "visit", subjectId: visit.id,
        } });
      }
      await tx.auditEvent.create({
        data: {
          actorId: access.userId,
          branchId: existing.branchId,
          action,
          subject: "appointment",
          subjectId: id,
        },
      });
      return input.action === "status" && input.status === "CHECKED_IN"
        ? tx.appointment.findUniqueOrThrow({ where: { id }, select: appointmentSelect })
        : result;
    });
    return serialize(row);
  } catch (error) {
    if (input.action === "status" && input.status === "CHECKED_IN" && error instanceof SchedulingError && error.status === 409) {
      const latest = await prisma.appointment.findUnique({ where: { id }, select: appointmentSelect });
      if (latest?.status === "CHECKED_IN" && latest.visit) return serialize(latest);
    }
    if (isOverlapError(error)) {
      throw new SchedulingError("This dentist already has an appointment during that time.", 409);
    }
    throw error;
  }
}
