import { randomBytes, timingSafeEqual } from "node:crypto";
import { createOTP } from "@better-auth/utils/otp";
import { symmetricDecrypt, symmetricEncrypt } from "better-auth/crypto";
import { prisma } from "@/server/db/prisma";
import { getSecret, hashOtp, MobileAuthError } from "./patient-auth-utils";

export async function startEnrollment(patientId: string) {
  const patient = await prisma.patient.findUniqueOrThrow({ where: { id: patientId }, select: { patientNumber: true } });
  const secret = randomBytes(24).toString("base64url");
  const backupCodes = Array.from({ length: 8 }, () => randomBytes(8).toString("hex"));
  const data = {
    secret: await symmetricEncrypt({ key: getSecret(), data: secret }),
    recoveryHashes: backupCodes.map(code => hashOtp(code, patientId)),
  };
  await prisma.$transaction(async tx => {
    await tx.$queryRaw`SELECT id FROM "Patient" WHERE id = ${patientId} FOR UPDATE`;
    const existing = await tx.patientAuthenticator.findUnique({ where: { patientId } });
    if (existing?.enabled) throw new MobileAuthError(400, "Your authenticator is already active.");
    await tx.patientAuthenticator.upsert({ where: { patientId }, create: { patientId, ...data }, update: data });
  });
  const uri = createOTP(secret).url("Ale Dental", patient.patientNumber);
  return { key: new URL(uri).searchParams.get("secret"), backupCodes };
}

export async function verifyPatientFactor(patientId: string, code: string, enrolling: boolean) {
  const valid = await prisma.$transaction(async tx => {
    await tx.$queryRaw`SELECT "patientId" FROM "PatientAuthenticator" WHERE "patientId" = ${patientId} FOR UPDATE`;
    const row = await tx.patientAuthenticator.findUnique({ where: { patientId } });
    if (!row || row.enabled === enrolling) return false;
    if (row.lockedUntil && row.lockedUntil.getTime() > Date.now()) {
      throw new MobileAuthError(429, "Too many attempts. Try again in five minutes.");
    }
    const secret = await symmetricDecrypt({ key: getSecret(), data: row.secret });
    const otp = createOTP(secret);
    const current = Math.floor(Date.now() / 30_000);
    let step: number | undefined;
    if (/^\d{6}$/.test(code)) {
      for (const candidate of [current, current - 1, current + 1]) {
        const match = timingSafeEqual(Buffer.from(code), Buffer.from(await otp.hotp(candidate)));
        if (match && BigInt(candidate) > row.lastStep) step = candidate;
      }
    }
    const recovery = hashOtp(code.toLowerCase(), patientId);
    const useRecovery = !enrolling && row.recoveryHashes.includes(recovery);
    if (step === undefined && !useRecovery) {
      const failures = row.failures + 1;
      await tx.patientAuthenticator.update({ where: { patientId }, data: failures >= 5
        ? { failures: 0, lockedUntil: new Date(Date.now() + 300_000) } : { failures } });
      return false;
    }
    await tx.patientAuthenticator.update({ where: { patientId }, data: {
      enabled: true, failures: 0, lockedUntil: null,
      lastStep: step === undefined ? row.lastStep : BigInt(step),
      recoveryHashes: row.recoveryHashes.filter(hash => hash !== recovery),
    } });
    return true;
  });
  if (!valid) throw new MobileAuthError(401, "Enter a new authenticator code or an unused recovery code.");
}
