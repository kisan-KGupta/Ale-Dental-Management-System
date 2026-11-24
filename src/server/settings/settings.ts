import { promises as fs } from "node:fs";
import path from "node:path";
import type { AccessContext } from "@/server/access/access";
import {
  systemSettingsSchema,
  DEFAULT_SYSTEM_SETTINGS,
  type SystemSettings,
} from "@/data/contracts/settings";

export { systemSettingsSchema, DEFAULT_SYSTEM_SETTINGS, type SystemSettings };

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
