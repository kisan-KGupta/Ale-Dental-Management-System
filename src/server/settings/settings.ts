import { promises as fs } from "node:fs";
import { randomUUID } from "node:crypto";
import path from "node:path";
import type { AccessContext } from "@/server/access/access";
import {
  systemSettingsSchema,
  DEFAULT_SYSTEM_SETTINGS,
  type SystemSettings,
} from "@/data/contracts/settings";

export { systemSettingsSchema, DEFAULT_SYSTEM_SETTINGS, type SystemSettings };

const legacySettings = path.join(process.cwd(), "src/data/system-settings.json");
const privateSettings = () => process.env.ALE_SETTINGS_PATH || path.join(process.cwd(), "private", "system-settings.json");

export async function loadSystemSettings(): Promise<SystemSettings> {
  try {
    const raw = await fs.readFile(privateSettings(), "utf8").catch(error => {
      if (error.code !== "ENOENT") throw error;
      return fs.readFile(legacySettings, "utf8");
    });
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

  const destination = privateSettings();
  await fs.mkdir(path.dirname(destination), { recursive: true });
  const temporary = destination + "." + randomUUID() + ".tmp";
  try {
    await fs.writeFile(temporary, JSON.stringify(validated, null, 2), { mode: 0o600 });
    await fs.rename(temporary, destination);
  } finally {
    await fs.rm(temporary, { force: true });
  }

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
