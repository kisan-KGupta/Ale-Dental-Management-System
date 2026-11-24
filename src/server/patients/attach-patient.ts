import { z } from "zod";
import { prisma } from "@/server/db/prisma";
import type { AccessContext } from "@/server/access/access";
import { PatientInputError } from "@/server/patients/register-patient";

export const attachPatientSchema = z.object({
  branchId: z.string().min(1).max(100).optional(),
  patientNumber: z.string().trim().min(4).max(40),
  name: z.string().trim().min(2).max(80),
  identityConfirmed: z.literal(true),
});

type AttachPatientInput = z.infer<typeof attachPatientSchema>;

export async function attachPatient(access: AccessContext, input: AttachPatientInput) {
  const branchId = access.branchId;
  if (!branchId) throw new PatientInputError("Choose a branch.");
  try {
    return await prisma.$transaction(async (tx) => {
      const branch = await tx.branch.findUnique({ where: { id: branchId } });
      if (!branch?.active) throw new PatientInputError("Choose an active branch.");
      const patient = await tx.patient.findUnique({
        where: { patientNumber: input.patientNumber, active: true },
        select: { id: true, patientNumber: true, name: true, phone: true },
      });
      if (!patient || patient.name.trim().toLowerCase() !== input.name.toLowerCase()) {
        throw new PatientInputError("The patient ID and name do not match.");
      }
      if (await tx.branchPatient.findUnique({
        where: { branchId_patientId: { branchId, patientId: patient.id } },
      })) {
        throw new PatientInputError("This patient is already registered at this branch.", 409);
      }
      await tx.branchPatient.create({
        data: { branchId, patientId: patient.id, identityCheckedAt: new Date() },
      });
      await tx.auditEvent.create({
        data: {
          actorId: access.userId,
          branchId,
          action: "patient.branch_attached",
          subject: "patient",
          subjectId: patient.id,
        },
      });
      return patient;
    });
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error && error.code === "P2002") {
      throw new PatientInputError("This patient is already registered at this branch.", 409);
    }
    throw error;
  }
}
