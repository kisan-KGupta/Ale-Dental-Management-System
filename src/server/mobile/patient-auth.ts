import { randomInt, randomUUID, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { prisma } from "@/server/db/prisma";
import { errorResponse } from "@/server/http/errors";
import { loadSystemSettings } from "@/server/settings/settings";
import {
  MobileAuthError,
  hashOtp,
  maskPhone,
  normalizePhone,
  requestOtpSchema,
  selectProfileSchema,
  signToken,
  verifyOtpSchema,
  verifySignedToken,
} from "./patient-auth-utils";

export {
  MobileAuthError,
  maskPhone,
  normalizePhone,
  requestOtpSchema,
  selectProfileSchema,
  verifyOtpSchema,
};

const OTP_TTL_MS = 10 * 60 * 1000;
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;

export function mobileErrorResponse(error: unknown): Response {
  if (error instanceof MobileAuthError) {
    return Response.json({ error: error.message }, { status: error.status });
  }
  return errorResponse(error);
}

interface OtpChallengePayload {
  attempts: number;
  otpHash: string;
  patientIds: string[];
  phone: string;
}

export interface PatientSessionPayload {
  authenticator?: boolean;
  smsVerifiedAt?: number;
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

async function fetchProfilesByIds(ids: string[], authenticator = false): Promise<MobilePatientProfile[]> {
  if (ids.length === 0) return [];
  const rows = await prisma.patient.findMany({
    where: { id: { in: ids }, active: true, ...(authenticator ? { authenticator: { enabled: true } } : { NOT: { authenticator: { enabled: true } } }) },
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

export async function requestPatientOtp(input: z.infer<typeof requestOtpSchema>) {
  let matchedPatients: Array<{ id: string; phone: string | null }> = [];

  if (input.identifierType === "cardId") {
    const normalizedCard = input.identifier.trim().toUpperCase();
    matchedPatients = await prisma.patient.findMany({
      where: {
        active: true,
        OR: [
          { patientNumber: { equals: normalizedCard, mode: "insensitive" } },
          { qrToken: input.identifier.trim() },
        ],
      },
      select: { id: true, phone: true },
      take: 5,
    });
  } else {
    const phone = normalizePhone(input.identifier);
    if (!/^9\d{9}$/.test(phone)) throw new MobileAuthError(400, "Enter a full Nepal mobile number.");
    // Older registration forms accepted punctuation and an optional country prefix.
    matchedPatients = await prisma.$queryRaw`
      SELECT id, phone FROM "Patient"
      WHERE active AND regexp_replace(phone, '[^0-9]', '', 'g') IN (${phone}, ${"977" + phone})
      ORDER BY id
    `;
  }

  const enrolled = await prisma.patientAuthenticator.findMany({
    where: { patientId: { in: matchedPatients.map(p => p.id) }, enabled: true }, select: { patientId: true },
  });
  matchedPatients = matchedPatients.filter(p => !enrolled.some(row => row.patientId === p.id));
  // Keep the same response shape for an enrolled or unknown identifier.
  const phone = normalizePhone(matchedPatients[0]?.phone ?? "");
  const challengeToken = randomUUID();
  const response = { challengeToken, maskedPhone: "your registered phone", expiresInSeconds: OTP_TTL_MS / 1000 };
  if (!/^9\d{9}$/.test(phone) || (input.identifierType === "cardId" && matchedPatients.length !== 1)) {
    return response;
  }

  const { notifications } = await loadSystemSettings();
  const simulated = process.env.NODE_ENV !== "production" && notifications.providerMode === "SIMULATED";
  const smsToken = process.env.SPARROW_SMS_TOKEN;
  if (!simulated && (notifications.providerMode !== "LIVE" || !notifications.sms.enabled || !smsToken)) {
    throw new MobileAuthError(503, "SMS sign-in is unavailable. Please contact reception.");
  }

  const code = String(randomInt(100000, 1000000));
  const id = "patient-otp:" + hashOtp(phone, "phone");
  const identifier = "patient-otp:" + challengeToken;
  const value = JSON.stringify({
    otpHash: hashOtp(code, challengeToken), attempts: 0, phone,
    patientIds: matchedPatients.map(patient => patient.id),
  } satisfies OtpChallengePayload);
  await prisma.$transaction(async tx => {
    await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${id}))::text`;
    const previous = await tx.verification.findUnique({ where: { id } });
    if (previous && previous.createdAt.getTime() > Date.now() - 60_000) {
      throw new MobileAuthError(429, "Please wait a minute before requesting another code.");
    }
    const createdAt = new Date();
    const data = { identifier, value, createdAt, expiresAt: new Date(createdAt.getTime() + OTP_TTL_MS) };
    await tx.verification.upsert({ where: { id }, create: { id, ...data }, update: data });
  });
  if (simulated) return { ...response, maskedPhone: maskPhone(phone), simulatedOtp: code };

  try {
    const sent = await fetch("https://api.sparrowsms.com/v2/sms/", {
      method: "POST", redirect: "error", signal: AbortSignal.timeout(8000),
      body: new URLSearchParams({ token: smsToken!, from: notifications.sms.senderId, to: phone,
        text: `Your Ale Dental sign-in code is ${code}. It expires in 10 minutes.` }),
    });
    if (!sent.ok || (await sent.json()).response_code !== 200) throw new Error("SMS was not accepted");
  } catch {
    await prisma.verification.updateMany({ where: { id, identifier }, data: { value: "" } });
    throw new MobileAuthError(503, "SMS delivery is unavailable. Please try again in a minute.");
  }
  return response;
}

export async function verifyPatientOtp(input: z.infer<typeof verifyOtpSchema>) {
  const identifier = "patient-otp:" + input.challengeToken;
  const challenge = await prisma.$transaction(async tx => {
    const [locked] = await tx.$queryRaw<Array<{ id: string }>>`
      SELECT id FROM "Verification" WHERE identifier = ${identifier} FOR UPDATE
    `;
    if (!locked) return null;
    const row = await tx.verification.findUniqueOrThrow({ where: { id: locked.id } });
    if (!row.value || row.expiresAt.getTime() <= Date.now()) return null;
    const data: OtpChallengePayload = JSON.parse(row.value);
    const valid = timingSafeEqual(Buffer.from(hashOtp(input.code, input.challengeToken), "hex"), Buffer.from(data.otpHash, "hex"));
    data.attempts += 1;
    await tx.verification.update({ where: { id: row.id }, data: {
      value: valid || data.attempts >= 5 ? "" : JSON.stringify(data),
    } });
    return valid ? data : null;
  });
  if (!challenge) throw new MobileAuthError(401, "Invalid or expired code. Try again or request a new code.");

  const profiles = (await fetchProfilesByIds(challenge.patientIds)).filter(p => normalizePhone(p.phone ?? "") === challenge.phone);
  if (profiles.length === 0) {
    throw new MobileAuthError(404, "No active patient profile found.");
  }

  const chosen =
    (input.selectedPatientId
      ? profiles.find((p) => p.id === input.selectedPatientId)
      : undefined) ?? profiles[0];

  const token = signToken({
    kind: "patient-v2",
    patientId: chosen.id,
    allowedPatientIds: profiles.map((p) => p.id),
    phone: challenge.phone,
    smsVerifiedAt: Date.now(),
    exp: Date.now() + SESSION_TTL_MS,
  } satisfies PatientSessionPayload);

  return {
    token,
    patient: chosen,
    profiles,
  };
}

export async function patientLogin(patientId: string, phone: string) {
  const profiles = await fetchProfilesByIds([patientId], true);
  if (!profiles.length || normalizePhone(profiles[0].phone ?? "") !== normalizePhone(phone))
    throw new MobileAuthError(401, "Verify your patient account again.");
  const token = signToken({
    kind: "patient-v2", authenticator: true, patientId, allowedPatientIds: [patientId],
    phone: normalizePhone(phone), exp: Date.now() + SESSION_TTL_MS,
  } satisfies PatientSessionPayload);
  const patient = { ...profiles[0], authenticatorEnabled: true };
  return { token, patient, profiles: [patient] };
}

export async function switchPatientProfile(
  session: PatientSessionPayload,
  patientId: string
) {
  if (!session.allowedPatientIds.includes(patientId)) {
    throw new MobileAuthError(403, "You cannot switch to that patient profile.");
  }
  const profiles = (await fetchProfilesByIds(session.allowedPatientIds, session.authenticator)).filter(p => normalizePhone(p.phone ?? "") === session.phone);
  const chosen = profiles.find((p) => p.id === patientId);
  if (!chosen) {
    throw new MobileAuthError(404, "Patient profile not found.");
  }

  const token = signToken({
    kind: "patient-v2",
    patientId: chosen.id,
    allowedPatientIds: profiles.map((p) => p.id),
    phone: session.phone,
    authenticator: session.authenticator,
    smsVerifiedAt: session.smsVerifiedAt,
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
  const patient = await prisma.patient.findFirst({ where: { id: payload.patientId, active: true }, select: { phone: true, authenticator: { select: { enabled: true } } } });
  if (Boolean(patient?.authenticator?.enabled) !== Boolean(payload.authenticator)) throw new MobileAuthError(401, "Sign in again with your authenticator.");
  if (!patient?.phone || normalizePhone(patient.phone) !== payload.phone) throw new MobileAuthError(401, "Please verify your registered phone again.");
  return payload;
}
