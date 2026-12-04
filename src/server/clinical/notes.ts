import { z } from "zod";
import { Prisma } from "@/generated/prisma/client";
import { AccessError, type AccessContext } from "@/server/access/access";
import { prisma } from "@/server/db/prisma";

export class ClinicalNoteError extends Error {
  constructor(message: string, public readonly status: 404 | 409 = 404) { super(message); }
}

const id = z.string().min(1).max(100);
const field = z.string().trim().min(1, "This field is required.").max(4000);
export const readClinicalNotesSchema = z.object({ visitId: id });
export const createClinicalNoteSchema = z.object({
  visitId: id,
  chiefComplaint: field.optional(),
  clinicalFindings: field.optional(),
  diagnosis: field.optional(),
  noteText: field,
}).strict();

const noteSelect = {
  id: true, visitId: true, patientId: true, branchId: true, doctorId: true,
  authorId: true, chiefComplaint: true, clinicalFindings: true, diagnosis: true,
  noteText: true, createdAt: true, updatedAt: true,
  author: { select: { name: true } },
} satisfies Prisma.ClinicalNoteSelect;

function serializeNote(row: Prisma.ClinicalNoteGetPayload<{ select: typeof noteSelect }>) {
  return {
    id: row.id, visitId: row.visitId, patientId: row.patientId, branchId: row.branchId,
    doctorId: row.doctorId, authorId: row.authorId, authorName: row.author.name,
    chiefComplaint: row.chiefComplaint, clinicalFindings: row.clinicalFindings,
    diagnosis: row.diagnosis, noteText: row.noteText,
    createdAt: row.createdAt.toISOString(), updatedAt: row.updatedAt.toISOString(),
  };
}

async function permittedVisit(access: AccessContext, visitId: string) {
  const visit = await prisma.visit.findUnique({
    where: { id: visitId }, select: { id: true, branchId: true, patientId: true, doctorId: true, visitDate: true },
  });
  if (!visit) throw new ClinicalNoteError("Visit not found.");
  if (!access.isCentral && access.branchId !== visit.branchId) {
    throw new AccessError(403, "This branch is outside your access.");
  }
  return visit;
}

export async function readClinicalNotes(access: AccessContext, visitId: string) {
  const visit = await permittedVisit(access, visitId);
  const rows = await prisma.clinicalNote.findMany({
    where: { branchId: visit.branchId, patientId: visit.patientId },
    select: noteSelect, orderBy: [{ createdAt: "desc" }, { id: "desc" }], take: 50,
  });
  return {
    notes: rows.filter((row) => row.visitId === visitId).map(serializeNote),
    history: rows.filter((row) => row.visitId !== visitId).map(serializeNote),
  };
}

export async function createClinicalNote(access: AccessContext, input: z.infer<typeof createClinicalNoteSchema>) {
  const visit = await permittedVisit(access, input.visitId);
  return prisma.$transaction(async (tx) => {
    const current = await tx.visit.findUnique({ where: { id: visit.id }, select: { branchId: true, patientId: true, doctorId: true, visitDate: true } });
    if (!current || current.branchId !== visit.branchId || current.patientId !== visit.patientId || current.doctorId !== visit.doctorId) {
      throw new ClinicalNoteError("Visit changed. Refresh and try again.", 409);
    }
    const row = await tx.clinicalNote.create({
      data: {
        visitId: visit.id, branchId: visit.branchId, patientId: visit.patientId,
        doctorId: visit.doctorId, authorId: access.userId, date: visit.visitDate,
        title: "Clinical note", chiefComplaint: input.chiefComplaint,
        clinicalFindings: input.clinicalFindings, diagnosis: input.diagnosis,
        noteText: input.noteText,
      }, select: noteSelect,
    });
    await tx.auditEvent.create({ data: {
      actorId: access.userId, branchId: visit.branchId,
      action: "clinical_note.created", subject: "clinical_note", subjectId: row.id,
    } });
    return serializeNote(row);
  });
}
