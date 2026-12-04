import type { Prisma } from "@/generated/prisma/client";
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
  age: z.coerce.number().int().min(0).max(130).optional().nullable(),
  gender: z.string().trim().max(30).optional().nullable(),
  address: z.string().trim().max(200).optional().nullable(),
  emergencyContact: z.string().trim().max(100).optional().nullable(),
  medicalAlerts: z.string().trim().max(500).optional().nullable(),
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

    if (input.phone) await lockPatientPhone(tx, input.phone);
    const possibleDuplicate = await tx.patient.findFirst({
      where: {

        OR: [
          { name: { equals: input.name, mode: "insensitive" } },
          ...(input.phone ? [{ phone: input.phone }] : []),
        ],
      },
      select: { patientNumber: true },
    });
    if (possibleDuplicate && !input.confirmPossibleDuplicate) {
      throw new PatientInputError(
        "Possible existing patient. Verify the patient card and register its ID at this branch, or confirm this is a different person.",
        409,
      );
    }

    return createRegisteredPatient(tx, access.userId, branchId, input);
  });
}

export async function createRegisteredPatient(tx: Prisma.TransactionClient, actorId: string, branchId: string, input: RegisterPatientInput) {
  const [{ number }] = await tx.$queryRaw<{ number: bigint }[]>`
    SELECT nextval('patient_number_seq') AS number
  `;
  const patientNumber = `ALE-${number.toString().padStart(6, "0")}`;
  const patient = await tx.patient.create({
    data: {
      patientNumber,
      name: input.name,
      phone: input.phone,
      age: input.age ?? null,
      gender: input.gender ?? null,
      address: input.address ?? null,
      emergencyContact: input.emergencyContact ?? null,
      medicalAlerts: input.medicalAlerts ?? null,
      registrations: { create: { branchId } },
    },
    select: {
      id: true,
      patientNumber: true,
      name: true,
      phone: true,
      age: true,
      gender: true,
      address: true,
      emergencyContact: true,
      medicalAlerts: true,
    },
  });
  await tx.auditEvent.create({
    data: {
      actorId,
      branchId,
      action: "patient.created",
      subject: "patient",
      subjectId: patient.id,
    },
  });
  return patient;
}

export async function lockPatientPhone(tx: Prisma.TransactionClient, phone: string) {
  await tx.$queryRaw`SELECT 1 AS locked FROM pg_advisory_xact_lock(hashtextextended(${"patient-phone:" + phone}, 0))`;
}
