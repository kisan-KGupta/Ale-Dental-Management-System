import { z } from "zod";
import { prisma } from "@/server/db/prisma";
import type { AccessContext } from "@/server/access/access";

export const registerPatientSchema = z.object({
  branchId: z.string().min(1).max(100).optional(),
  name: z.string().trim().min(2).max(80),
  confirmPossibleDuplicate: z.boolean().optional().default(false),
  phone: z
    .string()
    .trim()
    .optional()
    .transform((value) => {
      if (!value) return null;
      const normalized = value
        .replace(/[\s()-]/g, "")
        .replace(/^(\+977|00977)/, "");
      return normalized;
    })
    .refine((value) => value === null || /^9[78]\d{8}$/.test(value), {
      message: "Enter a valid 10-digit Nepal mobile number.",
    }),
});

export type RegisterPatientInput = z.infer<typeof registerPatientSchema>;

export class PatientInputError extends Error {
  constructor(message: string, public readonly status: 400 | 409 = 400) {
    super(message);
  }
}

export async function registerPatient(
  access: AccessContext,
  input: RegisterPatientInput,
) {
  const branchId = access.branchId;
  if (!branchId) throw new PatientInputError("Choose a branch.");

  return prisma.$transaction(async (tx) => {
    const branch = await tx.branch.findUnique({ where: { id: branchId } });
    if (!branch?.active)
      throw new PatientInputError("Choose an active branch.");

    const possibleDuplicate = await tx.patient.findFirst({
      where: {
        registrations: { some: { branchId } },
        OR: [
          { name: { equals: input.name, mode: "insensitive" } },
          ...(input.phone ? [{ phone: input.phone }] : []),
        ],
      },
      select: { patientNumber: true },
    });
    if (possibleDuplicate && !input.confirmPossibleDuplicate) {
      throw new PatientInputError(
        `Possible existing patient ${possibleDuplicate.patientNumber} at this branch. Check the record or confirm that this is a different person.`,
        409,
      );
    }

    const [{ number }] = await tx.$queryRaw<{ number: bigint }[]>`
      SELECT nextval('patient_number_seq') AS number
    `;
    const patientNumber = `ALE-${number.toString().padStart(6, "0")}`;
    const patient = await tx.patient.create({
      data: {
        patientNumber,
        name: input.name,
        phone: input.phone,
        registrations: { create: { branchId } },
      },
      select: { id: true, patientNumber: true, name: true, phone: true },
    });
    await tx.auditEvent.create({
      data: {
        actorId: access.userId,
        branchId,
        action: "patient.created",
        subject: "patient",
        subjectId: patient.id,
      },
    });
    return patient;
  });
}
