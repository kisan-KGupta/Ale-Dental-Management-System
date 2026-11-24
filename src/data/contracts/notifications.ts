import { z } from "zod";

export const notificationChannelSchema = z.enum(["EMAIL", "WHATSAPP", "SMS"]);
export type NotificationChannel = z.infer<typeof notificationChannelSchema>;

export const notificationStatusSchema = z.enum(["PENDING", "SENT", "FAILED"]);
export type NotificationStatus = z.infer<typeof notificationStatusSchema>;

export const notificationTemplateTypeSchema = z.enum([
  "GENERAL",
  "APPOINTMENT_REMINDER",
  "LAB_READY",
  "BILL_RECEIPT",
  "PRESCRIPTION_READY",
  "FOLLOW_UP",
]);
export type NotificationTemplateType = z.infer<typeof notificationTemplateTypeSchema>;

export const sendPatientNotificationSchema = z.object({
  patientId: z.string().trim().min(1, "Patient ID is required."),
  patientName: z.string().trim().min(1, "Patient name is required."),
  channel: notificationChannelSchema,
  recipient: z.string().trim().min(3, "Recipient contact details are required."),
  templateType: notificationTemplateTypeSchema.optional().default("GENERAL"),
  subject: z.string().trim().max(200).optional().default(""),
  message: z.string().trim().min(1, "Notification message cannot be empty.").max(2000),
  relatedType: z.enum(["appointment", "visit", "labOrder", "invoice", "prescription", "general"]).optional().default("general"),
  relatedId: z.string().trim().optional().nullable(),
  branchId: z.string().trim().min(1, "Branch ID is required."),
  simulateFailure: z.boolean().optional().default(false),
});

export type SendPatientNotificationInput = z.input<typeof sendPatientNotificationSchema>;

export interface PatientNotificationRecord {
  id: string;
  patientId: string;
  patientName: string;
  channel: NotificationChannel;
  recipient: string;
  templateType: NotificationTemplateType;
  subject: string;
  message: string;
  status: NotificationStatus;
  sentAt: string;
  failedReason?: string | null;
  relatedType?: "appointment" | "visit" | "labOrder" | "invoice" | "prescription" | "general" | null;
  relatedId?: string | null;
  branchId: string;
  branchName?: string;
  senderId: string;
  senderName: string;
}
