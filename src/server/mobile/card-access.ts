import { randomBytes, randomUUID } from "node:crypto";
import { z } from "zod";
import { AccessError, type AccessContext } from "@/server/access/access";
import { prisma } from "@/server/db/prisma";
import { permittedPatient } from "@/server/patients/summary";
import { hashOtp, MobileAuthError } from "./patient-auth-utils";

const pendingId = (id: string) => "card-pair:" + id;
const deviceId = (id: string) => "card-device:" + id;
const secret = () => randomBytes(32).toString("base64url");
export const cardLoginSchema = z.object({
  cardId: z.string().trim().min(1, "Enter your patient Card ID.").max(64),
});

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
  const patient = await prisma.patient.findFirst({
    where: {
      active: true,
      OR: [
        { patientNumber: { equals: input.cardId, mode: "insensitive" } },
        { qrToken: input.cardId },
      ],
    },
    select: { id: true },
  });
  if (!patient) {
    throw new MobileAuthError(401, "Patient Card ID not found. Check your card or contact reception.");
  }
  return { id: patient.id, version: "direct" };
}

export async function checkCardSession(id: string, version: string) {
  const device = await prisma.verification.findUnique({ where: { id: deviceId(id) } });
  if (!device || device.value !== version || device.expiresAt.getTime() <= Date.now()) {
    throw new MobileAuthError(401, "This phone is no longer linked. Ask reception to link it again.");
  }
}
