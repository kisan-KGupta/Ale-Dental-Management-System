import { promises as fs } from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import type { AccessContext } from "@/data/contracts/access";
import { AccessError } from "@/data/contracts/access";
import { loadSystemSettings } from "@/server/settings/settings";
import {
  type PatientNotificationRecord,
  type SendPatientNotificationInput,
  sendPatientNotificationSchema,
} from "@/data/contracts/notifications";

const notificationsFile = () => process.env.ALE_NOTIFICATIONS_PATH || path.join(
  process.cwd(),
  "private/patient-notifications.json"
);

let memoryStore: PatientNotificationRecord[] | null = null;

async function ensureStore(): Promise<PatientNotificationRecord[]> {
  if (memoryStore !== null) return memoryStore;
  try {
    const raw = await fs.readFile(notificationsFile(), "utf-8");
    memoryStore = JSON.parse(raw);
    return memoryStore!;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
    memoryStore = [];
    return memoryStore;
  }
}

async function persist(): Promise<void> {
  if (!memoryStore) return;
  try {
    await fs.mkdir(path.dirname(notificationsFile()), { recursive: true });
    const temporary = notificationsFile() + "." + randomUUID() + ".tmp";
    await fs.writeFile(temporary, JSON.stringify(memoryStore, null, 2), "utf-8");
    await fs.rename(temporary, notificationsFile());
  } catch (err) {
    memoryStore = null;
    throw err;
  }
}

export function checkNotificationPermission(access: AccessContext): void {
  const allowed = [
    "patients.write",
    "appointments.write",
    "billing.write",
    "lab.order",
    "settings.manage",
  ];
  const hasPerm = allowed.some((perm) => access.permissions.has(perm));
  if (!hasPerm) {
    throw new AccessError(
      403,
      "You do not have permission to send patient communications."
    );
  }
}

export async function listPatientNotifications(
  access: AccessContext,
  filters?: { patientId?: string; branchId?: string }
): Promise<PatientNotificationRecord[]> {
  const list = await ensureStore();
  let result = [...list];

  if (filters?.patientId) {
    result = result.filter((n) => n.patientId === filters.patientId);
  }

  if (!access.isCentral) result = result.filter((n) => n.branchId === access.branchId);
  else if (filters?.branchId) result = result.filter((n) => n.branchId === filters.branchId);

  // Sort newest first
  return result.sort(
    (a, b) => new Date(b.sentAt).getTime() - new Date(a.sentAt).getTime()
  );
}

export async function listNotificationsForPatient(
  patientId: string
): Promise<PatientNotificationRecord[]> {
  const list = await ensureStore();
  return list
    .filter((n) => n.patientId === patientId)
    .sort((a, b) => new Date(b.sentAt).getTime() - new Date(a.sentAt).getTime());
}

export async function sendPatientNotification(
  access: AccessContext,
  input: SendPatientNotificationInput
): Promise<PatientNotificationRecord> {
  checkNotificationPermission(access);
  const data = sendPatientNotificationSchema.parse(input);
  if (!access.isCentral && access.branchId !== data.branchId) throw new AccessError(403, "This branch is outside your access.");

  // Load centralized configuration
  const settings = await loadSystemSettings();
  const notifSettings = settings.notifications;

  // Validate recipient format based on channel
  let isValidRecipient = true;
  let validationError: string | null = null;

  if (data.channel === "EMAIL") {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(data.recipient.trim())) {
      isValidRecipient = false;
      validationError = "Invalid email format.";
    }
  } else {
    // SMS / WhatsApp phone validation
    const digitsOnly = data.recipient.replace(/\D/g, "");
    if (digitsOnly.length < 7) {
      isValidRecipient = false;
      validationError = "Phone number must have at least 7 digits.";
    }
  }

  // Determine delivery status
  let status: "SENT" | "FAILED" = "SENT";
  let failedReason: string | null = null;

  if (data.simulateFailure) {
    status = "FAILED";
    failedReason = "Simulated delivery failure (Gateway Timeout).";
  } else if (!isValidRecipient) {
    status = "FAILED";
    failedReason = validationError;
  } else if (data.channel === "EMAIL" && notifSettings?.email?.enabled === false) {
    status = "FAILED";
    failedReason = "Email channel is disabled in System Settings.";
  } else if (data.channel === "SMS" && notifSettings?.sms?.enabled === false) {
    status = "FAILED";
    failedReason = "SMS channel is disabled in System Settings.";
  } else if (data.channel === "WHATSAPP" && notifSettings?.whatsapp?.enabled === false) {
    status = "FAILED";
    failedReason = "WhatsApp channel is disabled in System Settings.";
  }

  // Find sender name from DB if available
  let senderName = "Staff User";
  let branchName = data.branchId;

  if (process.env.DATABASE_URL) {
    try {
      const { prisma } = await import("@/server/db/prisma");
      const [user, branch] = await Promise.all([
        prisma.user.findUnique({
          where: { id: access.userId },
          select: { name: true },
        }),
        prisma.branch.findUnique({
          where: { id: data.branchId },
          select: { name: true },
        }),
      ]);
      if (user?.name) senderName = user.name;
      if (branch?.name) branchName = branch.name;
    } catch {
      // Use fallback
    }
  }

  const record: PatientNotificationRecord = {
    id: `ntf-${randomUUID()}`,
    patientId: data.patientId,
    patientName: data.patientName,
    channel: data.channel,
    recipient: data.recipient.trim(),
    templateType: data.templateType,
    subject: data.subject || `${data.templateType} Notification`,
    message: data.message.trim(),
    status,
    sentAt: new Date().toISOString(),
    failedReason,
    relatedType: data.relatedType,
    relatedId: data.relatedId,
    branchId: data.branchId,
    branchName,
    senderId: access.userId,
    senderName,
  };

  const store = await ensureStore();
  store.unshift(record);
  await persist();

  // Create audit event in DB if possible
  if (process.env.DATABASE_URL) {
    try {
      const { prisma } = await import("@/server/db/prisma");
      await prisma.auditEvent.create({
        data: {
          actorId: access.userId,
          branchId: data.branchId,
          action: "patient.notification_sent",
          subject: "patient_notification",
          subjectId: record.id,
        },
      });
    } catch {
      // Safely ignore audit event failure
    }
  }

  return record;
}
