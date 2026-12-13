import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { AccessError, requireAccess } from "@/server/access/access";
import { prisma } from "@/server/db/prisma";
import { loadSystemSettings } from "@/server/settings/settings";
import { LiveSettings } from "@/features/workspace/live-settings";
import { UnifiedWorkspaceShell } from "@/features/workspace/unified-shell";
import "@/features/workspace/live-patients.css";

export const metadata: Metadata = { title: "System Settings — Ale Dental" };

export default async function LiveSettingsPage({
  searchParams,
}: {
  searchParams?: Promise<{ branchId?: string }>;
}) {
  const query = searchParams ? await searchParams : {};
  let access;
  try {
    access = await requireAccess(await headers(), "settings.manage", query.branchId);
  } catch (error) {
    if (error instanceof AccessError && error.status === 401) redirect("/login");
    if (error instanceof AccessError) {
      return (
        <main className="container" style={{ paddingBlock: 80 }}>
          <h1>Access unavailable</h1>
          <p>{error.message}</p>
        </main>
      );
    }
    throw error;
  }

  const [settings, branches, viewer] = await Promise.all([
    loadSystemSettings(),
    prisma.branch.findMany({ where: { active: true }, orderBy: [{ isHead: "desc" }, { code: "asc" }] }),
    prisma.user.findUnique({
      where: { id: access.userId },
      select: { name: true, role: { select: { name: true } } },
    }),
  ]);

  return (
    <UnifiedWorkspaceShell
      title="System Settings"
      subtitle="Centralized management of clinic rules, patient ID formats, barcode parameters, and workflows."
      breadcrumb={[{ label: "System Settings", href: "/app/live-settings" }]}
      permissions={[...access.permissions]}
      branches={branches}
      currentBranchId={access.branchId}
      isCentral={access.isCentral}
      viewer={viewer ? { name: viewer.name, role: viewer.role?.name } : undefined}
    >
      <LiveSettings
        smsTokenPresent={access.isCentral && Boolean(process.env.SPARROW_SMS_TOKEN?.trim())}
        initialSettings={settings}
        isCentral={access.isCentral}
        canManage={access.isCentral && access.permissions.has("settings.manage")}
        canInstallReportTemplate={access.roleCode === "SUPER_ADMIN"}
        canManageProcedures={access.isCentral && access.permissions.has("settings.manage")}
      />
    </UnifiedWorkspaceShell>
  );
}
