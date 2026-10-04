import { z } from "zod";
import { Prisma } from "@/generated/prisma/client";
import { AccessError, type AccessContext } from "@/server/access/access";
import { prisma } from "@/server/db/prisma";

export class VisitError extends Error {
  constructor(message: string, public readonly status: 400 | 404 | 409 = 400) { super(message); }
}

const idSchema = z.string().min(1).max(100);
const dateSchema = z.iso.date();
export const createVisitSchema = z.object({ appointmentId: idSchema });
export const listVisitsSchema = z.object({
  branchId: idSchema.optional(),
  patientId: idSchema.optional(),
  date: dateSchema.optional(),
});
export const updateVisitSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("start") }),
  z.object({ action: z.literal("complete") }),
]);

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

export async function listVisits(access: AccessContext, input: z.infer<typeof listVisitsSchema>) {
  const rows = await prisma.visit.findMany({
    where: {
      ...(access.branchId ? { branchId: access.branchId } : {}),
      ...(input.patientId ? { patientId: input.patientId } : {}),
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

export async function createVisit(access: AccessContext, input: z.infer<typeof createVisitSchema>) {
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
    // The unique appointment link is the concurrency boundary for retries.
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      const row = await prisma.visit.findUnique({ where: { appointmentId: appointment.id }, select: visitSelect });
      if (row) return serializeVisit(row);
    }
    throw error;
  }
}

export async function updateVisit(access: AccessContext, id: string, input: z.infer<typeof updateVisitSchema>) {
  const visit = await prisma.visit.findUnique({ where: { id } });
  if (!visit) throw new VisitError("Visit not found.", 404);
  assertBranch(access, visit.branchId);
  if (!visit.appointmentId) throw new VisitError("This visit has no linked appointment.", 409);
  if (input.action === "start" && (visit.startedAt || visit.completedAt)) {
    throw new VisitError("Only a checked-in visit can be started.", 409);
  }
  if (input.action === "complete" && (!visit.startedAt || visit.completedAt)) {
    throw new VisitError("Start the visit before completing it.", 409);
  }
  const expectedAppointmentStatus = input.action === "start" ? "CHECKED_IN" : "IN_TREATMENT";
  const nextAppointmentStatus = input.action === "start" ? "IN_TREATMENT" : "COMPLETED";
  return prisma.$transaction(async (tx) => {
    const appointment = await tx.appointment.updateMany({
      where: { id: visit.appointmentId!, branchId: visit.branchId, patientId: visit.patientId,
        doctorId: visit.doctorId, status: expectedAppointmentStatus },
      data: { status: nextAppointmentStatus },
    });
    if (appointment.count !== 1) throw new VisitError("The appointment changed. Refresh and try again.", 409);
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
