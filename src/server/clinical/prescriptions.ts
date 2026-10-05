import { z } from "zod";
import { Prisma } from "@/generated/prisma/client";
import { nepalToday } from "@/lib/dates";
import { AccessError, type AccessContext } from "@/server/access/access";
import { prisma } from "@/server/db/prisma";

export class PrescriptionError extends Error {
  constructor(message: string, public readonly status: 404 | 409 = 404) { super(message); }
}

const id = z.string().min(1).max(100);
const required = z.string().trim().min(1, "This field is required.").max(500);
export const readPrescriptionsSchema = z.object({ visitId: id });
export const createPrescriptionSchema = z.object({
  visitId: id,
  notes: z.string().trim().max(4000).optional(),
  medicines: z.array(z.object({
    name: required, dosage: required, frequency: required, duration: required,
    instructions: z.string().trim().max(2000).optional(),
  }).strict()).min(1).max(20),
}).strict();

const prescriptionSelect = {
  id: true, visitId: true, branchId: true, patientId: true, doctorId: true, authorId: true,
  date: true, notes: true, createdAt: true, updatedAt: true,
  author: { select: { name: true } },
  doctor: { select: { user: { select: { name: true } } } },
  medicines: { select: { id: true, name: true, dosage: true, frequency: true, duration: true, instructions: true }, orderBy: { id: "asc" } },
} satisfies Prisma.PrescriptionSelect;

type Row = Prisma.PrescriptionGetPayload<{ select: typeof prescriptionSelect }>;
function serialize(row: Row) {
  return {
    id: row.id, visitId: row.visitId, branchId: row.branchId, patientId: row.patientId,
    doctorId: row.doctorId, doctorName: row.doctor.user.name,
    authorId: row.authorId, authorName: row.author.name,
    date: row.date.toISOString().slice(0, 10), notes: row.notes,
    createdAt: row.createdAt.toISOString(), updatedAt: row.updatedAt.toISOString(),
    medicines: row.medicines,
  };
}

async function permittedVisit(access: AccessContext, visitId: string) {
  const visit = await prisma.visit.findUnique({
    where: { id: visitId }, select: { id: true, branchId: true, patientId: true, doctorId: true },
  });
  if (!visit) throw new PrescriptionError("Visit not found.");
  if (!access.isCentral && access.branchId !== visit.branchId) throw new AccessError(403, "This branch is outside your access.");
  return visit;
}

export async function readPrescriptions(access: AccessContext, visitId: string) {
  const visit = await permittedVisit(access, visitId);
  const rows = await prisma.prescription.findMany({
    where: { branchId: visit.branchId, patientId: visit.patientId },
    select: prescriptionSelect, orderBy: [{ createdAt: "desc" }, { id: "desc" }], take: 50,
  });
  return {
    prescriptions: rows.filter((row) => row.visitId === visitId).map(serialize),
    history: rows.filter((row) => row.visitId !== visitId).map(serialize),
  };
}

export async function createPrescription(access: AccessContext, input: z.infer<typeof createPrescriptionSchema>) {
  const visit = await permittedVisit(access, input.visitId);
  if (!access.isCentral) {
    const staff = access.roleCode === "DENTIST"
      ? await prisma.staffProfile.findUnique({ where: { userId: access.userId }, select: { id: true, active: true, branchId: true } })
      : null;
    if (!staff?.active || staff.branchId !== visit.branchId || staff.id !== visit.doctorId) {
      throw new AccessError(403, "Only the visit dentist or central clinical staff may save a prescription.");
    }
  }
  const row = await prisma.$transaction(async (tx) => {
    const prescription = await tx.prescription.create({
      data: {
        visitId: visit.id, branchId: visit.branchId, patientId: visit.patientId,
        doctorId: visit.doctorId, authorId: access.userId,
        date: new Date(`${nepalToday()}T00:00:00.000Z`), notes: input.notes || null,
        medicines: { create: input.medicines.map((medicine) => ({
          name: medicine.name, dosage: medicine.dosage, frequency: medicine.frequency,
          duration: medicine.duration, instructions: medicine.instructions || null,
        })) },
      }, select: prescriptionSelect,
    });
    await tx.auditEvent.create({ data: {
      actorId: access.userId, branchId: visit.branchId,
      action: "prescription.created", subject: "prescription", subjectId: prescription.id,
    } });
    return prescription;
  });
  return serialize(row);
}
