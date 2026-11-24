import { z } from "zod";
import { requireAccess } from "@/server/access/access";
import { errorResponse } from "@/server/http/errors";
import { prisma } from "@/server/db/prisma";
import { permittedPatient, patientFullProfile } from "@/server/patients/summary";

export const runtime = "nodejs";

const updatePatientSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  phone: z
    .string()
    .trim()
    .optional()
    .nullable()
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
  active: z.boolean().optional(),
});

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const access = await requireAccess(request.headers, "patients.read");

    let profileData: any = null;
    let patient: any = null;

    if (process.env.DATABASE_URL) {
      try {
        profileData = await patientFullProfile(access, id);
        patient = profileData.patient;
      } catch {
        patient = await permittedPatient(access, id);
        profileData = {
          patient,
          appointments: [],
          visits: [],
          permissions: [...access.permissions],
        };
      }
    } else {
      const { workspaceStore } = await import("@/data/adapters/mock/workspace-store");
      const mockPatient = workspaceStore.getPatientById(id);
      if (mockPatient) {
        patient = {
          id: mockPatient.id,
          name: mockPatient.name,
          patientNumber: mockPatient.id,
          phone: mockPatient.phone,
          age: mockPatient.age ?? null,
          gender: mockPatient.gender ?? null,
          address: mockPatient.address ?? null,
          emergencyContact: null,
          medicalAlerts: mockPatient.medicalAlerts ?? null,
          qrToken: "mock-qr-token",
          registrations: (mockPatient.branches || ["B1"]).map((b) => ({
            branchId: b,
            registerNumber: mockPatient.id,
            branch: { name: b === "B1" ? "Butwal Head Office" : "Branch " + b },
          })),
        };
        profileData = {
          patient,
          appointments: [],
          visits: [],
          treatmentPlans: [],
          prescriptions: [],
          invoices: [],
          labOrders: [],
          permissions: [...access.permissions],
        };
      }
    }

    if (!patient) {
      return Response.json({ error: "Patient not found." }, { status: 404 });
    }

    return Response.json(
      {
        patient,
        profileData: profileData ?? {
          patient,
          appointments: [],
          visits: [],
          permissions: [...access.permissions],
        },
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    return errorResponse(error);
  }
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const input = updatePatientSchema.parse(await request.json());
    const access = await requireAccess(request.headers, "patients.write");

    // Ensure patient is in permitted scope
    await permittedPatient(access, id);

    const updated = await prisma.$transaction(async (tx) => {
      const patient = await tx.patient.update({
        where: { id },
        data: {
          ...(input.name !== undefined ? { name: input.name } : {}),
          ...(input.phone !== undefined ? { phone: input.phone } : {}),
          ...(input.age !== undefined ? { age: input.age } : {}),
          ...(input.gender !== undefined ? { gender: input.gender } : {}),
          ...(input.address !== undefined ? { address: input.address } : {}),
          ...(input.emergencyContact !== undefined ? { emergencyContact: input.emergencyContact } : {}),
          ...(input.medicalAlerts !== undefined ? { medicalAlerts: input.medicalAlerts } : {}),
          ...(input.active !== undefined ? { active: input.active } : {}),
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
          active: true,
          registrations: {
            select: { branchId: true, registerNumber: true },
          },
        },
      });

      await tx.auditEvent.create({
        data: {
          actorId: access.userId,
          branchId: access.branchId,
          action: "patient.updated",
          subject: "patient",
          subjectId: patient.id,
        },
      });

      return patient;
    });

    return Response.json({ patient: updated }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const access = await requireAccess(request.headers, "patients.write");
    await permittedPatient(access, id);

    await prisma.$transaction(async (tx) => {
      await tx.patient.update({
        where: { id },
        data: { active: false },
      });

      await tx.auditEvent.create({
        data: {
          actorId: access.userId,
          branchId: access.branchId,
          action: "patient.deactivated",
          subject: "patient",
          subjectId: id,
        },
      });
    });

    return Response.json({ success: true }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return errorResponse(error);
  }
}
