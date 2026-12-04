import { Prisma } from "@/generated/prisma/client";
import { AccessError, type AccessContext } from "@/server/access/access";
import { prisma } from "@/server/db/prisma";
import {
  createVisitSchema,
  listVisitsSchema,
  updateVisitSchema,
  type CreateVisitInput,
  type ListVisitsQuery,
  type UpdateVisitInput,
} from "./visits-schema";

export {
  createVisitSchema,
  listVisitsSchema,
  updateVisitSchema,
  type CreateVisitInput,
  type ListVisitsQuery,
  type UpdateVisitInput,
};

export class VisitError extends Error {
  constructor(message: string, public readonly status: 400 | 404 | 409 = 400) { super(message); }
}

const visitSelect = {
  id: true, branchId: true, patientId: true, doctorId: true, appointmentId: true,
  visitDate: true, startedAt: true, completedAt: true,
  branch: { select: { name: true } },
  registration: { select: { patient: { select: { name: true, patientNumber: true } } } },
  doctor: { select: { user: { select: { name: true } } } },
  appointment: { select: { startTime: true, endTime: true, status: true } },
} satisfies Prisma.VisitSelect;

type VisitRow = Prisma.VisitGetPayload<{ select: typeof visitSelect }>;
export function serializeVisit(row: VisitRow) {
  const status: "CHECKED_IN" | "IN_PROGRESS" | "COMPLETED" =
    row.completedAt ? "COMPLETED" : row.startedAt ? "IN_PROGRESS" : "CHECKED_IN";
  return {
    id: row.id, branchId: row.branchId, branchName: row.branch.name,
    patientId: row.patientId, patientNumber: row.registration.patient.patientNumber,
    patientName: row.registration.patient.name,
    doctorId: row.doctorId, doctorName: row.doctor.user.name,
    appointmentId: row.appointmentId,
    type: row.appointmentId ? ("APPOINTMENT" as const) : ("WALK_IN" as const),
    date: row.visitDate.toISOString().slice(0, 10),
    startTime: row.appointment?.startTime.toISOString().slice(11, 16) ?? null,
    endTime: row.appointment?.endTime.toISOString().slice(11, 16) ?? null,
    status,
    startedAt: row.startedAt?.toISOString() ?? null,
    completedAt: row.completedAt?.toISOString() ?? null,
  };
}

function assertBranch(access: AccessContext, branchId: string) {
  if (!access.isCentral && access.branchId !== branchId) {
    throw new AccessError(403, "This branch is outside your access.");
  }
}

export async function listVisits(access: AccessContext, input: ListVisitsQuery) {
  const branchId = input.branchId ? input.branchId : access.branchId ?? undefined;
  if (branchId) assertBranch(access, branchId);
  const rows = await prisma.visit.findMany({
    where: {
      ...(branchId ? { branchId } : {}),
      ...(input.patientId ? { patientId: input.patientId } : {}),
      ...(input.doctorId ? { doctorId: input.doctorId } : {}),
      ...(input.date ? { visitDate: new Date(`${input.date}T00:00:00.000Z`) } : {}),
    },
    select: visitSelect,
    orderBy: [{ visitDate: "desc" }, { startedAt: "desc" }],
    take: 100,
  });
  return rows.map(serializeVisit);
}

export async function getVisit(access: AccessContext, id: string) {
  const row = await prisma.visit.findUnique({ where: { id }, select: visitSelect });
  if (!row) throw new VisitError("Visit not found.", 404);
  assertBranch(access, row.branchId);
  return serializeVisit(row);
}

export async function createVisit(access: AccessContext, input: CreateVisitInput) {
  if ("appointmentId" in input) {
    const appointment = await prisma.appointment.findUnique({ where: { id: input.appointmentId } });
    if (!appointment) throw new VisitError("Appointment not found.", 404);
    assertBranch(access, appointment.branchId);
    const existing = await prisma.visit.findUnique({ where: { appointmentId: appointment.id }, select: visitSelect });
    if (existing) return serializeVisit(existing);
    if (appointment.status !== "CHECKED_IN") {
      throw new VisitError("Only a checked-in appointment can open a new visit.", 409);
    }
    try {
      const row = await prisma.$transaction(async (tx) => {
        const created = await tx.visit.create({
          data: {
            appointmentId: appointment.id, branchId: appointment.branchId,
            patientId: appointment.patientId, doctorId: appointment.doctorId,
            visitDate: appointment.date,
          }, select: visitSelect,
        });
        await tx.auditEvent.create({ data: {
          actorId: access.userId, branchId: appointment.branchId,
          action: "visit.created", subject: "visit", subjectId: created.id,
        } });
        return created;
      });
      return serializeVisit(row);
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
        const row = await prisma.visit.findUnique({ where: { appointmentId: appointment.id }, select: visitSelect });
        if (row) return serializeVisit(row);
      }
      throw error;
    }
  }

  // Walk-in visit flow
  const branchId = input.branchId ?? access.branchId;
  if (!branchId) throw new VisitError("Choose an active branch for the walk-in visit.", 400);
  assertBranch(access, branchId);

  const registration = await prisma.branchPatient.findUnique({
    where: { branchId_patientId: { branchId, patientId: input.patientId }, patient: { active: true } },
  });
  if (!registration) throw new VisitError("Patient is not registered at this branch.", 404);

  const doctor = await prisma.staffProfile.findFirst({
    where: { id: input.doctorId, branchId, active: true },
    select: { id: true },
  });
  if (!doctor) throw new VisitError("Dentist is not assigned to this branch.", 400);

  const visitDate = input.visitDate
    ? new Date(`${input.visitDate}T00:00:00.000Z`)
    : new Date(`${new Date().toISOString().slice(0, 10)}T00:00:00.000Z`);

  // Idempotency: return active uncompleted walk-in visit if one already exists for this patient & doctor today
  const existingWalkIn = await prisma.visit.findFirst({
    where: {
      branchId,
      patientId: input.patientId,
      doctorId: input.doctorId,
      appointmentId: null,
      visitDate,
      completedAt: null,
    },
    select: visitSelect,
  });
  if (existingWalkIn) return serializeVisit(existingWalkIn);

  const row = await prisma.$transaction(async (tx) => {
    const created = await tx.visit.create({
      data: {
        branchId,
        patientId: input.patientId,
        doctorId: input.doctorId,
        appointmentId: null,
        visitDate,
      },
      select: visitSelect,
    });
    await tx.auditEvent.create({
      data: {
        actorId: access.userId,
        branchId,
        action: "visit.created",
        subject: "visit",
        subjectId: created.id,
      },
    });
    return created;
  });
  return serializeVisit(row);
}

export async function updateVisit(access: AccessContext, id: string, input: UpdateVisitInput) {
  const visit = await prisma.visit.findUnique({ where: { id } });
  if (!visit) throw new VisitError("Visit not found.", 404);
  assertBranch(access, visit.branchId);

  if (input.action === "transfer") {
    if (visit.completedAt) {
      throw new VisitError("Completed visits cannot be transferred.", 409);
    }
    if (visit.doctorId === input.targetDoctorId) {
      throw new VisitError("Select a different doctor to transfer this visit to.", 400);
    }
    const targetDoctor = await prisma.staffProfile.findFirst({
      where: { id: input.targetDoctorId, branchId: visit.branchId, active: true, user: { active: true, role: { active: true, code: { in: ["DOCTOR", "DENTIST", "SUPER_ADMIN"] } } } },
      include: { user: { select: { name: true } } },
    });
    if (!targetDoctor) {
      throw new VisitError("Target doctor is not active at this branch.", 404);
    }
    return prisma.$transaction(async (tx) => {
      const moved = await tx.visit.updateMany({
        where: { id, doctorId: visit.doctorId, completedAt: null },
        data: { doctorId: targetDoctor.id },
      });
      if (moved.count !== 1) throw new VisitError("Visit changed. Refresh before transferring.", 409);
      await tx.clinicalNote.create({ data: {
        visitId: id, branchId: visit.branchId, patientId: visit.patientId, date: visit.visitDate,
        doctorId: visit.doctorId, authorId: access.userId, title: "Doctor handover",
        noteText: ["Transferred to " + targetDoctor.user.name, input.notes].filter(Boolean).join("\n"),
      } });
      if (visit.appointmentId) {
        await tx.appointment.update({
          where: { id: visit.appointmentId },
          data: { doctorId: targetDoctor.id },
        });
      }
      await tx.auditEvent.create({
        data: {
          actorId: access.userId,
          branchId: visit.branchId,
          action: "visit.transferred",
          subject: "visit",
          subjectId: id,
        },
      });
      return serializeVisit(await tx.visit.findUniqueOrThrow({ where: { id }, select: visitSelect }));
    });
  }

  if (input.action === "start" && (visit.startedAt || visit.completedAt)) {
    throw new VisitError("Only a checked-in visit can be started.", 409);
  }
  if (input.action === "complete" && (!visit.startedAt || visit.completedAt)) {
    throw new VisitError("Start the visit before completing it.", 409);
  }
  const expectedAppointmentStatus = input.action === "start" ? "CHECKED_IN" : "IN_TREATMENT";
  const nextAppointmentStatus = input.action === "start" ? "IN_TREATMENT" : "COMPLETED";
  return prisma.$transaction(async (tx) => {
    if (visit.appointmentId) {
      const appointment = await tx.appointment.updateMany({
        where: { id: visit.appointmentId, branchId: visit.branchId, patientId: visit.patientId,
          doctorId: visit.doctorId, status: expectedAppointmentStatus },
        data: { status: nextAppointmentStatus },
      });
      if (appointment.count !== 1) throw new VisitError("The appointment changed. Refresh and try again.", 409);
    }
    const changed = await tx.visit.updateMany({
      where: { id, branchId: visit.branchId,
        ...(input.action === "start" ? { startedAt: null, completedAt: null } : { startedAt: { not: null }, completedAt: null }) },
      data: input.action === "start" ? { startedAt: new Date() } : { completedAt: new Date() },
    });
    if (changed.count !== 1) throw new VisitError("The visit changed. Refresh and try again.", 409);
    await tx.auditEvent.create({ data: {
      actorId: access.userId, branchId: visit.branchId,
      action: input.action === "start" ? "visit.started" : "visit.completed",
      subject: "visit", subjectId: id,
    } });
    return serializeVisit(await tx.visit.findUniqueOrThrow({ where: { id }, select: visitSelect }));
  });
}
