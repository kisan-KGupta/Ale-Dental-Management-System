import { promises as fs } from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import type { AccessContext } from "@/data/contracts/access";
import { AccessError } from "@/data/contracts/access";
import { loadSystemSettings } from "@/server/settings/settings";
import type { NoticeItem, NoticeFormInput } from "@/data/contracts/notices";

const noticesFile = () => process.env.ALE_NOTICES_PATH || path.join(process.cwd(), "src/data/notices.json");

let memoryStore: NoticeItem[] | null = null;

const INITIAL_NOTICES: NoticeItem[] = [
  {
    id: "notice-cerec-launch",
    title: "New Service Announcement: CeRec Same-Day Ceramic Restorations Now Available in Butwal",
    content:
      "Ale Dental is proud to announce the availability of state-of-the-art CeRec CAD/CAM technology at our Butwal Head Clinic. Patients can now receive precision custom ceramic crowns, inlays, and veneers designed, milled, and bonded in a single visit without messy silicone impressions or temporary caps. Book your consultation online today or speak with our front desk staff.",
    status: "PUBLISHED",
    isImportant: true,
    showAsPopup: true,
    scope: "GLOBAL",
    branchId: null,
    branchName: "All Branches",
    publishedAt: new Date(Date.now() - 3600000 * 48).toISOString(),
    expiresAt: null,
    createdAt: new Date(Date.now() - 3600000 * 72).toISOString(),
    updatedAt: new Date(Date.now() - 3600000 * 48).toISOString(),
    authorId: "admin-super",
    authorName: "Clinical Operations",
  },
  {
    id: "notice-dental-camp",
    title: "Community Dental Health & Screening Camp — Free Oral Checkups",
    content:
      "Join our senior dental surgeons this Saturday at the Butwal Clinic for a comprehensive oral health screening, preventative fluoride guidance, and digital diagnostics. Walk-ins are welcome between 10:00 AM and 3:00 PM.",
    status: "PUBLISHED",
    isImportant: false,
    showAsPopup: false,
    scope: "BRANCH",
    branchId: "cmv6dt87z0009s8v9pfsjn9v6",
    branchName: "Butwal Head Office",
    publishedAt: new Date(Date.now() - 3600000 * 24).toISOString(),
    expiresAt: new Date(Date.now() + 3600000 * 24 * 14).toISOString(),
    createdAt: new Date(Date.now() - 3600000 * 24).toISOString(),
    updatedAt: new Date(Date.now() - 3600000 * 24).toISOString(),
    authorId: "admin-super",
    authorName: "Public Relations",
  },
  {
    id: "notice-holiday-hours",
    title: "Clinic Public Holiday & Emergency Dental Care Hours",
    content:
      "During the upcoming national holidays, our outpatient clinics will operate on morning shifts from 9:00 AM to 1:00 PM. Our emergency dental trauma desk remains on standby. Please call our 24/7 helpline at 9857012345 for acute emergencies.",
    status: "PUBLISHED",
    isImportant: true,
    showAsPopup: false,
    scope: "GLOBAL",
    branchId: null,
    branchName: "All Branches",
    publishedAt: new Date(Date.now() - 3600000 * 12).toISOString(),
    expiresAt: new Date(Date.now() + 3600000 * 24 * 30).toISOString(),
    createdAt: new Date(Date.now() - 3600000 * 12).toISOString(),
    updatedAt: new Date(Date.now() - 3600000 * 12).toISOString(),
    authorId: "admin-super",
    authorName: "Super Admin",
  },
];

async function ensureStore(): Promise<NoticeItem[]> {
  if (memoryStore !== null) return memoryStore;
  try {
    const raw = await fs.readFile(noticesFile(), "utf-8");
    memoryStore = JSON.parse(raw);
    return memoryStore!;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
    memoryStore = [...INITIAL_NOTICES];
    await persist();
    return memoryStore;
  }
}

async function persist(): Promise<void> {
  if (!memoryStore) return;
  try {
    await fs.mkdir(path.dirname(noticesFile()), { recursive: true });
    const temporary = noticesFile() + "." + randomUUID() + ".tmp";
    await fs.writeFile(temporary, JSON.stringify(memoryStore, null, 2), "utf-8");
    await fs.rename(temporary, noticesFile());
  } catch (err) {
    memoryStore = null;
    throw err;
  }
}

export function checkNoticeAdminPermission(access: AccessContext): void {
  const allowed = ["settings.manage", "staff.manage"];
  const hasPerm = allowed.some((perm) => access.permissions.has(perm));
  if (!hasPerm && access.roleCode !== "SUPER_ADMIN" && access.roleCode !== "ADMIN_ASSISTANT") {
    throw new AccessError(
      403,
      "You do not have permission to publish or manage public notices."
    );
  }
}

export async function listPublicNotices(branchId?: string): Promise<{
  notices: NoticeItem[];
  popupNotice: NoticeItem | null;
  enabled: boolean;
}> {
  const settings = await loadSystemSettings();
  if (settings.notices?.publicNoticeBoardEnabled === false) {
    return { notices: [], popupNotice: null, enabled: false };
  }

  const all = await ensureStore();
  const now = new Date().getTime();

  const active = all.filter((n) => {
    if (n.status !== "PUBLISHED") return false;
    if (n.publishedAt && new Date(n.publishedAt).getTime() > now) return false;
    if (n.expiresAt && new Date(n.expiresAt).getTime() < now) return false;
    if (branchId && n.scope === "BRANCH" && n.branchId && n.branchId !== branchId) {
      return false;
    }
    return true;
  });

  // Sort: Important first, then newest published
  const sorted = active.sort((a, b) => {
    if (a.isImportant && !b.isImportant) return -1;
    if (!a.isImportant && b.isImportant) return 1;
    return new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime();
  });

  // Popup notice: First matching notice with showAsPopup = true
  let popupNotice: NoticeItem | null = null;
  if (settings.notices?.popupEnabled !== false) {
    popupNotice = sorted.find((n) => n.showAsPopup) ?? null;
  }

  return { notices: sorted, popupNotice, enabled: true };
}

export async function listAdminNotices(
  access: AccessContext,
  branchId?: string
): Promise<NoticeItem[]> {
  checkNoticeAdminPermission(access);
  const all = await ensureStore();
  let result = [...all];

  const visibleBranch = access.isCentral ? branchId : access.branchId;
  if (!access.isCentral || visibleBranch) {
    result = result.filter((n) => n.scope === "GLOBAL" || Boolean(visibleBranch && n.branchId === visibleBranch));
  }

  return result.sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
}

export function checkNoticeScope(access: AccessContext, notice: Pick<NoticeItem, "scope" | "branchId">) {
  if (!access.isCentral && (!access.branchId || notice.scope !== "BRANCH" || notice.branchId !== access.branchId)) {
    throw new AccessError(403, "This notice is outside your branch access.");
  }
}

export async function createNotice(
  access: AccessContext,
  input: NoticeFormInput
): Promise<NoticeItem> {
  checkNoticeAdminPermission(access);

  checkNoticeScope(access, { scope: input.scope, branchId: input.branchId ?? access.branchId });
  let authorName = "Authorized Administrator";
  if (process.env.DATABASE_URL) {
    try {
      const { prisma } = await import("@/server/db/prisma");
      const user = await prisma.user.findUnique({
        where: { id: access.userId },
        select: { name: true },
      });
      if (user?.name) authorName = user.name;
    } catch {
      // Fallback
    }
  }

  const now = new Date().toISOString();
  const item: NoticeItem = {
    id: `notice-${randomUUID()}`,
    title: input.title.trim(),
    content: input.content.trim(),
    status: input.status,
    isImportant: input.isImportant,
    showAsPopup: input.showAsPopup,
    scope: input.scope,
    branchId: input.scope === "BRANCH" ? input.branchId ?? access.branchId : null,
    branchName: input.scope === "BRANCH" ? input.branchName ?? "Branch Specific" : "All Branches",
    publishedAt: input.status === "PUBLISHED" ? input.publishedAt || now : input.publishedAt || now,
    expiresAt: input.expiresAt || null,
    createdAt: now,
    updatedAt: now,
    authorId: access.userId,
    authorName,
  };

  const store = await ensureStore();
  store.unshift(item);
  await persist();

  return item;
}

export async function updateNotice(
  access: AccessContext,
  id: string,
  input: Partial<NoticeFormInput>
): Promise<NoticeItem> {
  checkNoticeAdminPermission(access);
  const store = await ensureStore();
  const index = store.findIndex((n) => n.id === id);
  if (index === -1) {
    throw new Error("Notice not found.");
  }

  const existing = store[index];
  checkNoticeScope(access, existing);
  const now = new Date().toISOString();

  const updated: NoticeItem = {
    ...existing,
    title: input.title !== undefined ? input.title.trim() : existing.title,
    content: input.content !== undefined ? input.content.trim() : existing.content,
    status: input.status !== undefined ? input.status : existing.status,
    isImportant: input.isImportant !== undefined ? input.isImportant : existing.isImportant,
    showAsPopup: input.showAsPopup !== undefined ? input.showAsPopup : existing.showAsPopup,
    scope: input.scope !== undefined ? input.scope : existing.scope,
    branchId: input.scope === "GLOBAL" ? null : input.branchId !== undefined ? input.branchId : existing.branchId,
    branchName: input.scope === "GLOBAL" ? "All Branches" : input.branchName !== undefined ? input.branchName : existing.branchName,
    publishedAt: input.publishedAt !== undefined ? input.publishedAt || existing.publishedAt : existing.publishedAt,
    expiresAt: input.expiresAt !== undefined ? input.expiresAt : existing.expiresAt,
    updatedAt: now,
  };

  checkNoticeScope(access, updated);
  store[index] = updated;
  await persist();
  return updated;
}

export async function deleteNotice(
  access: AccessContext,
  id: string
): Promise<{ success: boolean }> {
  checkNoticeAdminPermission(access);
  const store = await ensureStore();
  const index = store.findIndex((n) => n.id === id);
  if (index === -1) {
    throw new Error("Notice not found.");
  }

  checkNoticeScope(access, store[index]);
  store.splice(index, 1);
  await persist();
  return { success: true };
}
