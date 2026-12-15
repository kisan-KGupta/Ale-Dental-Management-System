import { z } from "zod";
import { prisma } from "@/server/db/prisma";
import { errorResponse } from "@/server/http/errors";
import { authorizeCard, checkCardSession, type cardLoginSchema } from "./card-access";
import {
  MobileAuthError,
  normalizePhone,
  selectProfileSchema,
  signToken,
  verifySignedToken,
} from "./patient-auth-utils";

export { MobileAuthError, normalizePhone, selectProfileSchema };

const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;

export function mobileErrorResponse(error: unknown): Response {
  if (error instanceof MobileAuthError) {
    return Response.json({ error: error.message }, { status: error.status });
  }
  return errorResponse(error);
}

export interface PatientSessionPayload {
  cardVersion?: string;
  kind: "patient-v2";
  patientId: string;
  allowedPatientIds: string[];
  phone: string;
  exp: number;
}

export interface MobilePatientProfile {
  id: string;
  patientNumber: string;
  name: string;
  phone: string | null;
  age: number | null;
  gender: string | null;
  branchId: string | null;
  branchName: string;
}

async function fetchProfilesByIds(ids: string[]): Promise<MobilePatientProfile[]> {
  if (ids.length === 0) return [];
  const rows = await prisma.patient.findMany({
    where: { id: { in: ids }, active: true },
    select: {
      id: true,
      patientNumber: true,
      name: true,
      phone: true,
      age: true,
      gender: true,
      registrations: {
        orderBy: { registeredAt: "desc" },
        take: 1,
        select: {
          branchId: true,
          branch: { select: { name: true } },
        },
      },
    },
  });

  return rows.map((row) => ({
    id: row.id,
    patientNumber: row.patientNumber,
    name: row.name,
    phone: row.phone,
    age: row.age,
    gender: row.gender,
    branchId: row.registrations[0]?.branchId ?? null,
    branchName: row.registrations[0]?.branch.name ?? "Ale Dental Clinic",
  }));
}

export async function loginPatientCard(input: z.infer<typeof cardLoginSchema>) {
  const { id, version, deviceKey } = await authorizeCard(input);
  const [patient] = await fetchProfilesByIds([id]);
  if (!patient) throw new MobileAuthError(401, "Patient unavailable.");
  const token = signToken({
    kind: "patient-v2", patientId: id, allowedPatientIds: [id], cardVersion: version,
    phone: normalizePhone(patient.phone ?? ""), exp: Date.now() + SESSION_TTL_MS,
  } satisfies PatientSessionPayload);
  return { token, patient, profiles: [patient], ...(deviceKey && { deviceKey }) };
}

export async function switchPatientProfile(
  session: PatientSessionPayload,
  patientId: string
) {
  if (!session.allowedPatientIds.includes(patientId)) {
    throw new MobileAuthError(403, "You cannot switch to that patient profile.");
  }
  const profiles = (await fetchProfilesByIds(session.allowedPatientIds)).filter(p => normalizePhone(p.phone ?? "") === session.phone);
  const chosen = profiles.find((p) => p.id === patientId);
  if (!chosen) {
    throw new MobileAuthError(404, "Patient profile not found.");
  }

  const token = signToken({
    kind: "patient-v2",
    patientId: chosen.id,
    allowedPatientIds: profiles.map((p) => p.id),
    phone: session.phone,
    cardVersion: session.cardVersion,
    exp: session.exp,
  } satisfies PatientSessionPayload);

  return { token, patient: chosen, profiles };
}

export async function requirePatientSession(headers: Headers): Promise<PatientSessionPayload> {
  const authHeader = headers.get("authorization") || headers.get("Authorization");
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    throw new MobileAuthError(401, "Patient sign in is required.");
  }
  const token = authHeader.slice("Bearer ".length).trim();
  const payload = verifySignedToken<PatientSessionPayload>(token);
  if (payload.kind !== "patient-v2" || !payload.patientId || Date.now() >= payload.exp) {
    throw new MobileAuthError(401, "Patient session expired. Please sign in again.");
  }
  const patient = await prisma.patient.findFirst({ where: { id: payload.patientId, active: true }, select: { phone: true } });
  if (!payload.cardVersion || !patient) {
    throw new MobileAuthError(401, "Please sign in with your linked Patient Card ID.");
  }
  await checkCardSession(payload.patientId, payload.cardVersion);
  return { ...payload, allowedPatientIds: [payload.patientId], phone: normalizePhone(patient.phone ?? "") };
}
