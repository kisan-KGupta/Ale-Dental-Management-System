import { z } from "zod";
import { Prisma } from "@/generated/prisma/client";
import { AccessError, type AccessContext } from "@/server/access/access";
import { prisma } from "@/server/db/prisma";

export class FollowUpError extends Error {
  constructor(message: string, public readonly status: 404 | 409 = 404) { super(message); }
}

const id = z.string().min(1).max(100);
export const readFollowUpsSchema = z.object({ visitId: id });
export const createFollowUpSchema = z.object({
  visitId: id, date: z.iso.date(),
  reason: z.string().trim().min(1).max(500),
  instructions: z.string().trim().max(4000).optional(),
}).strict();
export const updateFollowUpSchema = z.object({ status: z.enum(["COMPLETED", "CANCELLED"]) }).strict();

const followUpSelect = {
  id: true, visitId: true, branchId: true, patientId: true, doctorId: true, authorId: true,
  date: true, reason: true, instructions: true, status: true, createdAt: true, updatedAt: true,
  author: { select: { name: true } },
  doctor: { select: { user: { select: { name: true } } } },
} satisfies Prisma.FollowUpSelect;

type Row = Prisma.FollowUpGetPayload<{ select: typeof followUpSelect }>;
function serialize(row: Row) {
  return {
    id: row.id, visitId: row.visitId, branchId: row.branchId, patientId: row.patientId,
    doctorId: row.doctorId, doctorName: row.doctor.user.name,
    authorId: row.authorId, authorName: row.author.name,
    date: row.date.toISOString().slice(0, 10), reason: row.reason,
    instructions: row.instructions, status: row.status,
    createdAt: row.createdAt.toISOString(), updatedAt: row.updatedAt.toISOString(),
  };
}

async function permittedVisit(access: AccessContext, visitId: string) {
  const visit = await prisma.visit.findUnique({
    where: { id: visitId }, select: { id: true, branchId: true, patientId: true, doctorId: true },
  });
  if (!visit) throw new FollowUpError("Visit not found.");
  if (!access.isCentral && access.branchId !== visit.branchId) throw new AccessError(403, "This branch is outside your access.");
  return visit;
}

export async function readFollowUps(access: AccessContext, visitId: string) {
  const visit = await permittedVisit(access, visitId);
  const rows = await prisma.followUp.findMany({
    where: { branchId: visit.branchId, patientId: visit.patientId },
    select: followUpSelect, orderBy: [{ date: "desc" }, { id: "desc" }], take: 50,
  });
  return {
    followUps: rows.filter((row) => row.visitId === visitId).map(serialize),
    history: rows.filter((row) => row.visitId !== visitId).map(serialize),
  };
}

export async function createFollowUp(access: AccessContext, input: z.infer<typeof createFollowUpSchema>) {
  const visit = await permittedVisit(access, input.visitId);
  const row = await prisma.$transaction(async (tx) => {
    const followUp = await tx.followUp.create({ data: {
      visitId: visit.id, branchId: visit.branchId, patientId: visit.patientId,
      doctorId: visit.doctorId, authorId: access.userId,
      date: new Date(`${input.date}T00:00:00.000Z`),
      reason: input.reason, instructions: input.instructions || null,
    }, select: followUpSelect });
    await tx.auditEvent.create({ data: {
      actorId: access.userId, branchId: visit.branchId,
      action: "follow_up.created", subject: "follow_up", subjectId: followUp.id,
    } });
    return followUp;
  });
  return serialize(row);
}

export async function updateFollowUp(access: AccessContext, id: string, status: "COMPLETED" | "CANCELLED") {
  const current = await prisma.followUp.findUnique({ where: { id }, select: { branchId: true, status: true } });
  if (!current) throw new FollowUpError("Follow-up not found.");
  if (!access.isCentral && access.branchId !== current.branchId) throw new AccessError(403, "This branch is outside your access.");
  if (current.status !== "SCHEDULED") throw new FollowUpError("Only a scheduled follow-up can change status.", 409);
  return prisma.$transaction(async (tx) => {
    const changed = await tx.followUp.updateMany({ where: { id, branchId: current.branchId, status: "SCHEDULED" }, data: { status } });
    if (changed.count !== 1) throw new FollowUpError("Follow-up changed. Refresh and try again.", 409);
    await tx.auditEvent.create({ data: {
      actorId: access.userId, branchId: current.branchId,
      action: "follow_up.status_changed", subject: "follow_up", subjectId: id,
    } });
    return serialize(await tx.followUp.findUniqueOrThrow({ where: { id }, select: followUpSelect }));
  });
}
