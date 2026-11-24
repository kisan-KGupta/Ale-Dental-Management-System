import { promises as fs } from "node:fs";
import path from "node:path";
import { z } from "zod";
import type { AccessContext } from "@/server/access/access";

export const systemSettingsSchema = z.object({
  clinic: z.object({
    name: z.string().trim().min(1).max(100),
    legalName: z.string().trim().max(120).default("Ale Dental Private Limited"),
    tagline: z.string().trim().max(200).default("Modern Multi-Branch Dental Clinic"),
    panNumber: z.string().trim().max(30).default("609823412"),
    registrationNumber: z.string().trim().max(30).default("DENT-NP-2024"),
    headOfficeAddress: z.string().trim().max(200).default("Traffic Chowk, Butwal / Kathmandu Central"),
    primaryPhone: z.string().trim().max(30).default("071-540123 / 9857012345"),
    supportEmail: z.string().trim().email().default("info@aledental.com"),
    currency: z.string().trim().max(10).default("NPR"),
    timezone: z.string().trim().max(50).default("Asia/Kathmandu"),
  }),
  patientId: z.object({
    prefix: z.string().trim().min(1).max(10).default("P-"),
    paddingLength: z.number().int().min(3).max(8).default(5),
    duplicateDetectionPhone: z.boolean().default(true),
    duplicateDetectionName: z.boolean().default(true),
  }),
  barcode: z.object({
    standard: z.enum(["CODE_128", "QR_CODE"]).default("CODE_128"),
    stickerWidthMm: z.number().min(20).max(100).default(50),
    stickerHeightMm: z.number().min(15).max(80).default(25),
    showClinicName: z.boolean().default(true),
    showPatientName: z.boolean().default(true),
    showDemographics: z.boolean().default(true),
    showRegistrationDate: z.boolean().default(true),
  }),
  scheduling: z.object({
    defaultSlotDurationMinutes: z.number().int().min(10).max(120).default(30),
    workingHoursStart: z.string().trim().default("09:00"),
    workingHoursEnd: z.string().trim().default("18:00"),
    autoConvertArrivalToVisit: z.boolean().default(true),
    allowDirectWalkInVisits: z.boolean().default(true),
  }),
  clinical: z.object({
    requireChairsideConfirmation: z.boolean().default(true),
    prescriptionMode: z.enum(["PHYSICAL_CARD_PHOTO", "DIGITAL_TYPED", "HYBRID"]).default("PHYSICAL_CARD_PHOTO"),
    allowDoctorTransfer: z.boolean().default(true),
  }),
  laboratory: z.object({
    defaultTurnaroundHours: z.number().int().min(1).max(168).default(24),
    autoNotifyReceptionOnResult: z.boolean().default(true),
    specimenLabelTubePrint: z.boolean().default(true),
  }),
  billing: z.object({
    taxRatePercent: z.number().min(0).max(25).default(0),
    taxExemptHealthcare: z.boolean().default(true),
    paymentMethodsEnabled: z.array(z.string()).default(["CASH", "FONEPAY", "ESEWA", "CARD", "BANK_TRANSFER"]),
    invoiceFooterNote: z.string().trim().max(500).default("Thank you for trusting Ale Dental with your oral health."),
  }),
  localization: z.object({
    defaultLanguage: z.enum(["en", "ne"]).default("en"),
    bilingualToggleEnabled: z.boolean().default(true),
    bikramSambatCalendarEnabled: z.boolean().default(true),
    realtimeNotificationPollingSeconds: z.number().int().min(5).max(60).default(10),
  }),
});

export type SystemSettings = z.infer<typeof systemSettingsSchema>;

export const DEFAULT_SYSTEM_SETTINGS: SystemSettings = {
  clinic: {
    name: "Ale Dental",
    legalName: "Ale Dental Private Limited",
    tagline: "Quality Dental Care Across Nepal",
    panNumber: "609823412",
    registrationNumber: "DENT-NP-2024",
    headOfficeAddress: "Traffic Chowk, Butwal / New Baneshwor, Kathmandu",
    primaryPhone: "071-540123 / 9857012345",
    supportEmail: "info@aledental.com",
    currency: "NPR",
    timezone: "Asia/Kathmandu",
  },
  patientId: {
    prefix: "P-",
    paddingLength: 5,
    duplicateDetectionPhone: true,
    duplicateDetectionName: true,
  },
  barcode: {
    standard: "CODE_128",
    stickerWidthMm: 50,
    stickerHeightMm: 25,
    showClinicName: true,
    showPatientName: true,
    showDemographics: true,
    showRegistrationDate: true,
  },
  scheduling: {
    defaultSlotDurationMinutes: 30,
    workingHoursStart: "09:00",
    workingHoursEnd: "18:00",
    autoConvertArrivalToVisit: true,
    allowDirectWalkInVisits: true,
  },
  clinical: {
    requireChairsideConfirmation: true,
    prescriptionMode: "PHYSICAL_CARD_PHOTO",
    allowDoctorTransfer: true,
  },
  laboratory: {
    defaultTurnaroundHours: 24,
    autoNotifyReceptionOnResult: true,
    specimenLabelTubePrint: true,
  },
  billing: {
    taxRatePercent: 0,
    taxExemptHealthcare: true,
    paymentMethodsEnabled: ["CASH", "FONEPAY", "ESEWA", "CARD", "BANK_TRANSFER"],
    invoiceFooterNote: "Thank you for trusting Ale Dental with your oral healthcare.",
  },
  localization: {
    defaultLanguage: "en",
    bilingualToggleEnabled: true,
    bikramSambatCalendarEnabled: true,
    realtimeNotificationPollingSeconds: 10,
  },
};

const SETTINGS_FILE_PATH = path.join(process.cwd(), "src/data/system-settings.json");

export async function loadSystemSettings(): Promise<SystemSettings> {
  try {
    const raw = await fs.readFile(SETTINGS_FILE_PATH, "utf8");
    const parsed = JSON.parse(raw);
    return systemSettingsSchema.parse(parsed);
  } catch {
    return DEFAULT_SYSTEM_SETTINGS;
  }
}

export async function saveSystemSettings(
  access: AccessContext,
  settingsInput: unknown
): Promise<SystemSettings> {
  if (!access.isCentral || !access.permissions.has("settings.manage")) {
    throw new Error("Central administrator permission is required to modify system settings.");
  }
  const validated = systemSettingsSchema.parse(settingsInput);

  await fs.mkdir(path.dirname(SETTINGS_FILE_PATH), { recursive: true });
  await fs.writeFile(SETTINGS_FILE_PATH, JSON.stringify(validated, null, 2), "utf8");

  if (process.env.DATABASE_URL) {
    try {
      const { prisma } = await import("@/server/db/prisma");
      await prisma.auditEvent.create({
        data: {
          actorId: access.userId,
          branchId: access.branchId || "central",
          action: "settings.updated",
          subject: "system-settings",
          subjectId: "global-settings",
        },
      });
    } catch {
      // Non-fatal audit log failure when DB is unavailable
    }
  }

  return validated;
}
