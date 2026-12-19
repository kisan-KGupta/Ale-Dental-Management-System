import Link from "next/link";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { ReleasedLabSheet } from "@/features/workspace/released-lab-sheet";
import { AccessError, requireAccess } from "@/server/access/access";
import { LabOrderError, readLabOrder } from "@/server/lab/orders";
import { SavedWorkspaceHeader } from "@/features/workspace/saved-workspace-header";
import { LabReportPrint } from "@/features/workspace/lab-report-print";
import { loadSystemSettings } from "@/server/settings/settings";
import "@/features/workspace/live-patients.css";
import "@/features/workspace/live-print.css";
import "@/features/workspace/lab-report.css";

export default async function LabReportPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  let access;
  try {
    access = await requireAccess(await headers(), "lab.read");
  } catch (error) {
    if (error instanceof AccessError && error.status === 401) redirect("/login");
    throw error;
  }

  let order;
  try {
    order = await readLabOrder(access, id);
  } catch (error) {
    if (error instanceof AccessError) notFound();
    if (error instanceof LabOrderError && error.status === 404) notFound();
    throw error;
  }

  if (order.status !== "RELEASED" && order.status !== "RESULTS_ENTERED" && order.status !== "VERIFIED") notFound();
  if (!order.items.length || order.items.some(item => !item.latestResult)) notFound();
  const settings = await loadSystemSettings();

  return (
    <main className="lab-report-page">
      <SavedWorkspaceHeader permissions={[...access.permissions]} branchId={order.branchId} />
      <div className="live-patients-content">
        <div className="no-print report-top-nav">
          <Link href={`/app/live-lab/reports?branchId=${order.branchId}`} className="btn-back-lab">
            ← Lab Report Print
          </Link>
          <LabReportPrint defaultFormat={settings.laboratory.reportFormat} defaultHeader={settings.laboratory.printHeaderByDefault} />
        </div>

        <ReleasedLabSheet signature={settings.laboratory.signatureImage} order={order} />
      </div>
    </main>
  );
}
