import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { AccessError, requireAccess } from "@/server/access/access";
import { prisma } from "@/server/db/prisma";
import { billingOptions, listInvoices } from "@/server/billing/billing";
import { LiveBilling } from "@/features/workspace/live-billing";
import { UnifiedWorkspaceShell } from "@/features/workspace/unified-shell";

export const metadata: Metadata = { title: "Saved billing" };

export default async function LiveBillingPage({ searchParams }: { searchParams: Promise<{ branchId?: string; category?: string; visitId?: string; patientId?: string }> }) {
  let access;
  try { access = await requireAccess(await headers(), "billing.read"); }
  catch (error) {
    if (error instanceof AccessError && error.status === 401) redirect("/login");
    if (error instanceof AccessError) return <main className="container" style={{ paddingBlock: 80 }}><h1>Access unavailable</h1><p>{error.message}</p></main>;
    throw error;
  }
  const query = await searchParams;
  const branches = await prisma.branch.findMany({ where: access.isCentral ? { active: true } : { id: access.branchId ?? undefined, active: true }, select: { id: true, code: true, name: true }, orderBy: { code: "asc" } });
  const requestedPatient = query.patientId ? await prisma.branchPatient.findFirst({
    where: { patientId: query.patientId, branchId: { in: branches.filter(b => !query.branchId || b.id === query.branchId).map(b => b.id) }, patient: { active: true } },
    select: { branchId: true, registerNumber: true, patient: { select: { id: true, name: true, phone: true, patientNumber: true } } },
    orderBy: { registeredAt: "desc" },
  }) : null;
  const branchId = access.isCentral && branches.some((branch) => branch.id === query.branchId) ? query.branchId! : requestedPatient?.branchId ?? branches[0]?.id;
  if (!branchId) return <main className="container" style={{ paddingBlock: 80 }}><h1>No active branch</h1></main>;
  const scopedAccess = { ...access, branchId };
  const [options, invoices, viewer] = await Promise.all([
    billingOptions(scopedAccess, branchId),
    listInvoices(scopedAccess, branchId),
    prisma.user.findUnique({
      where: { id: access.userId },
      select: { name: true, role: { select: { name: true } } },
    }),
  ]);
  if (requestedPatient && !options.patients.some(p => p.id === requestedPatient.patient.id)) options.patients.unshift({ ...requestedPatient.patient, registerNumber: requestedPatient.registerNumber });
  return (
    <UnifiedWorkspaceShell
      title="Billing"
      subtitle="Invoices, partial payments, receipts, dental and lab billing statements."
      breadcrumb={[{ label: "Billing", href: "/app/live-billing" }]}
      permissions={[...access.permissions]}
      branches={branches}
      currentBranchId={branchId}
      isCentral={access.isCentral}
      viewer={viewer ?? undefined}
    >
      <LiveBilling
        key={branchId}
        branches={branches}
        initialOptions={options}
        initialBranchId={branchId}
        initialPatientId={options.patients.find(p => p.id === query.patientId)?.id ?? options.visits.find(v => v.id === query.visitId)?.patientId}
        initialInvoices={invoices}
        initialCategory={query.category === "LAB" ? "LAB" : "DENTAL"}
        initialVisitId={query.visitId ?? ""}
        canWrite={access.permissions.has("billing.write")}
        isCentral={access.isCentral}
        navigationPermissions={[...access.permissions]}
      />
    </UnifiedWorkspaceShell>
  );
}
