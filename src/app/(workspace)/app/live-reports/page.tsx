import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { AccessError, requireAccess } from "@/server/access/access";
import { prisma } from "@/server/db/prisma";
import { auditEvents, operationalReports, reportOptions, reportQuerySchema } from "@/server/reports/reports";
import { LiveReports } from "@/features/workspace/live-reports";
import { UnifiedWorkspaceShell } from "@/features/workspace/unified-shell";
import { nepalToday } from "@/lib/dates";

export const metadata: Metadata = { title: "Operational reports" };
function defaultFrom(to: string) { const value = new Date(`${to}T00:00:00Z`); value.setUTCDate(value.getUTCDate() - 30); return value.toISOString().slice(0, 10); }

export default async function LiveReportsPage({ searchParams }: { searchParams: Promise<{ from?: string; to?: string; branchId?: string; doctorId?: string; actorId?: string; action?: string; subject?: string }> }) {
  let access;
  try { access = await requireAccess(await headers(), "reports.read"); }
  catch (error) {
    if (error instanceof AccessError && error.status === 401) redirect("/login");
    if (error instanceof AccessError) return <main className="container" style={{ paddingBlock: 80 }}><h1>Access unavailable</h1><p>{error.message}</p></main>;
    throw error;
  }
  const query = await searchParams, to = query.to ?? nepalToday();
  const input = reportQuerySchema.parse({ from: query.from ?? defaultFrom(to), to, ...(query.branchId ? { branchId: query.branchId } : {}), ...(query.doctorId ? { doctorId: query.doctorId } : {}) });
  const scopedAccess = await requireAccess(await headers(), "reports.read", input.branchId);
  const canAudit = access.permissions.has("staff.manage");
  const auditFilters = { ...(query.actorId ? { actorId: query.actorId } : {}), ...(query.action ? { action: query.action } : {}), ...(query.subject ? { subject: query.subject } : {}) };
  const [options, reports, events, viewer] = await Promise.all([
    reportOptions(access),
    operationalReports(scopedAccess, input),
    canAudit ? auditEvents(scopedAccess, { from: input.from, to: input.to, ...(input.branchId ? { branchId: input.branchId } : {}), ...auditFilters }) : Promise.resolve([]),
    prisma.user.findUnique({
      where: { id: access.userId },
      select: { name: true, role: { select: { name: true } } },
    }),
  ]);
  return (
    <UnifiedWorkspaceShell
      title="Reports"
      subtitle="Operational performance, appointment volumes, revenue collections, and audit logs."
      breadcrumb={[{ label: "Administration", href: "/app/live-reports" }]}
      permissions={[...access.permissions]}
      branches={options.branches}
      currentBranchId={input.branchId}
      isCentral={access.isCentral}
      viewer={viewer ?? undefined}
    >
      <LiveReports
        options={options}
        reports={reports}
        events={events}
        canAudit={canAudit}
        auditFilters={auditFilters}
        navigationPermissions={[...access.permissions]}
      />
    </UnifiedWorkspaceShell>
  );
}
