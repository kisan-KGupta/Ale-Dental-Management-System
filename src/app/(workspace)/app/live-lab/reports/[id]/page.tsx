import Image from "next/image";
import Link from "next/link";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import QRCode from "qrcode";
import { AccessError, requireAccess } from "@/server/access/access";
import { LabOrderError, readLabOrder } from "@/server/lab/orders";
import { prisma } from "@/server/db/prisma";
import { SavedWorkspaceHeader } from "@/features/workspace/saved-workspace-header";
import { LabReportPrint } from "@/features/workspace/lab-report-print";
import "@/features/workspace/live-patients.css";
import "@/features/workspace/live-print.css";
import "@/features/workspace/lab-report.css";

export default async function LabReportPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  let access;
  try { access = await requireAccess(await headers(), "lab.read"); }
  catch (error) { if (error instanceof AccessError && error.status === 401) redirect("/login"); throw error; }
  let order;
  try { order = await readLabOrder(access, id); }
  catch (error) { if (error instanceof LabOrderError && error.status === 404) notFound(); throw error; }
  if (order.status !== "RELEASED") notFound();
  const token = await prisma.labOrder.findUniqueOrThrow({ where: { id }, select: { qrToken: true } });
  const scanPath = `/lab/reports/scan/${token.qrToken}`;
  const baseUrl = process.env.BETTER_AUTH_URL;
  const svg = baseUrl ? await QRCode.toString(new URL(scanPath, baseUrl).toString(), { type: "svg", errorCorrectionLevel: "M", margin: 4 }) : null;
  const departments = [...new Set(order.items.map(item => item.department))];
  return <main className="live-patients-page lab-report-page"><SavedWorkspaceHeader permissions={[...access.permissions]} branchId={order.branchId} />
    <div className="live-patients-content"><div className="no-print"><Link href={`/app/live-lab?branchId=${order.branchId}`}>Back to lab</Link><LabReportPrint /></div>
      <article className="lab-report-sheet"><header className="lab-report-header"><div className="lab-report-brand"><Image src="/brand/ale-dental-logo.jpg" alt="Ale Dental logo" width={58} height={58} /><div><strong>Ale Dental</strong><p>{order.branch.name}</p><p>{order.branch.address || "Address awaiting clinic confirmation"} · {order.branch.phone || "Phone not configured"}</p></div></div><div><strong>LABORATORY REPORT</strong><p>Internal report reference: {order.reference}</p></div></header>
        <dl className="lab-report-meta"><dt>Patient</dt><dd>{order.patientName}</dd><dt>Patient register number</dt><dd>{order.registerNumber || order.patientNumber}</dd><dt>Birth date / sex</dt><dd>{order.birthDate || "Not recorded"} / {order.gender || "Not recorded"}</dd><dt>Referred by</dt><dd>{order.referringDoctorName}</dd><dt>Collected</dt><dd>{order.collectedAt ? new Date(order.collectedAt).toLocaleString("en-NP", { timeZone: "Asia/Kathmandu" }) : "Not recorded"}</dd><dt>Released</dt><dd>{order.releasedAt ? new Date(order.releasedAt).toLocaleString("en-NP", { timeZone: "Asia/Kathmandu" }) : "Not recorded"}</dd></dl>
        {departments.map(department => <section key={department}><h2>{department}</h2><table><thead><tr><th>Test</th><th>Result</th><th>Flag</th><th>Unit</th><th>Reference range</th><th>Method</th></tr></thead><tbody>{order.items.filter(item => item.department === department).map(item => <tr key={item.id}><td>{item.testName}</td><td>{item.latestResult?.value || "—"}</td><td>{item.latestResult?.flag || "—"}</td><td>{item.latestResult?.unit || item.unit || "—"}</td><td>{item.latestResult?.referenceRange || item.referenceRange || "Not configured"}</td><td>{item.latestResult?.method || item.method || "—"}</td></tr>)}</tbody></table></section>)}
        <footer className="lab-report-footer"><div><p>{order.reportNotes || "No report notes."}</p><p>Verified by: {order.verifierName || "Not recorded"}</p><p>Status: RELEASED · Printed: {new Date().toLocaleString("en-NP", { timeZone: "Asia/Kathmandu" })}</p><p>Report QR requires staff login and branch permission.</p></div>{svg && <Image src={`data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`} alt="Protected report lookup QR" width={116} height={116} unoptimized />}</footer>
      </article>
    </div></main>;
}
