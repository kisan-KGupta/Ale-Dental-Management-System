import { randomBytes, randomUUID } from "node:crypto";
import { z } from "zod";
import { AccessError, type AccessContext } from "@/server/access/access";
import { prisma } from "@/server/db/prisma";
import { permittedPatient } from "@/server/patients/summary";
import { hashOtp, MobileAuthError } from "./patient-auth-utils";

const pendingId = (id: string) => "card-pair:" + id;
const deviceId = (id: string) => "card-device:" + id;
const secret = () => randomBytes(32).toString("base64url");
const key = z.string().regex(/^[A-Za-z0-9_-]{43}$/);
export const cardLoginSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("link"), ticket: key, cardId: z.string().trim().min(1).max(64) }).strict(),
  z.object({ action: z.literal("login"), deviceKey: key, cardId: z.string().trim().min(1).max(64) }).strict(),
]);

export async function manageCardAccess(access: AccessContext, id: string, action: "issue" | "revoke") {
  if (!access.permissions.has("patients.write") || (!access.isCentral && !["RECEPTIONIST", "BRANCH_ADMIN"].includes(access.roleCode))) {
    throw new AccessError(403, "Only authorised reception staff or administrators can link phones.");
  }
  const patient = await permittedPatient(access, id);
  const ticket = secret();
  const now = new Date();
  const expiresAt = new Date(now.getTime() + 5 * 60_000);
  await prisma.$transaction(async tx => {
    const data = { identifier: "card-ticket:" + hashOtp(ticket, "card-ticket"), value: id, createdAt: now, expiresAt };
    if (action === "issue") {
      await tx.verification.upsert({ where: { id: pendingId(id) }, create: { id: pendingId(id), ...data }, update: data });
    } else {
      await tx.verification.deleteMany({ where: { id: pendingId(id) } });
      await tx.verification.deleteMany({ where: { id: deviceId(id) } });
    }
    await tx.auditEvent.create({ data: {
      actorId: access.userId, branchId: access.branchId ?? patient.registrations[0].branchId,
      action: action === "issue" ? "patient.card_link_issued" : "patient.card_access_revoked", subject: "patient", subjectId: id,
    } });
  });
  return action === "issue" ? { ticket, expiresAt } : { revoked: true };
}

export async function authorizeCard(input: z.infer<typeof cardLoginSchema>) {
  const link = input.action === "link";
  const identifier = link ? "card-ticket:" + hashOtp(input.ticket, "card-ticket") : "card-key:" + hashOtp(input.deviceKey, "card-key");
  const invalid = () => new MobileAuthError(401, "Check your Card ID or ask reception to link this phone again.");
  const row = await prisma.verification.findFirst({ where: { identifier, expiresAt: { gt: new Date() } } });
  if (!row) throw invalid();
  const id = link ? row.value : row.id.slice("card-device:".length);
  if (row.id !== (link ? pendingId(id) : deviceId(id))) throw invalid();
  const patient = await prisma.patient.findFirst({
    where: { id, active: true, OR: [
      { patientNumber: { equals: input.cardId, mode: "insensitive" } }, { qrToken: input.cardId },
    ] },
    select: { id: true },
  });
  if (!patient) throw invalid();
  if (!link) return { id, version: row.value };

  const deviceKey = secret();
  const version = randomUUID();
  await prisma.$transaction(async tx => {
    const used = await tx.verification.deleteMany({ where: { id: row.id, identifier, expiresAt: { gt: new Date() } } });
    if (used.count !== 1) throw invalid();
    const data = { identifier: "card-key:" + hashOtp(deviceKey, "card-key"), value: version,
      createdAt: new Date(), expiresAt: new Date(Date.now() + 365 * 86400_000) };
    await tx.verification.upsert({ where: { id: deviceId(id) }, create: { id: deviceId(id), ...data }, update: data });
  });
  return { id, version, deviceKey };
}

export async function checkCardSession(id: string, version: string) {
  const device = await prisma.verification.findUnique({ where: { id: deviceId(id) } });
  if (!device || device.value !== version || device.expiresAt.getTime() <= Date.now()) {
    throw new MobileAuthError(401, "This phone is no longer linked. Ask reception to link it again.");
  }
}
