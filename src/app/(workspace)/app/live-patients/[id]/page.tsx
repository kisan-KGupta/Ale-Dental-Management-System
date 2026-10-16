import Link from "next/link";
import { headers } from "next/headers";
import { redirect, notFound } from "next/navigation";
import QRCode from "qrcode";
import { AccessError, requireAccess } from "@/server/access/access";
import { SchedulingError } from "@/server/scheduling/appointments";
import { patientSummary } from "@/server/patients/summary";
import { SavedWorkspaceHeader } from "@/features/workspace/saved-workspace-header";
import { PatientQr } from "@/features/workspace/patient-qr";
import "@/features/workspace/live-patients.css";
import "@/features/workspace/foundation.css";
export default async function PatientSummaryPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  let access;
  try { access = await requireAccess(await headers(), "patients.read"); }
  catch (error) { if (error instanceof AccessError && error.status === 401) redirect("/login"); throw error; }
  let summary;
  try { summary = await patientSummary(access, id); } catch (error) { if (error instanceof SchedulingError && error.status === 404) notFound(); throw error; }
  const { patient, appointments, visits } = summary;
  const scanPath = `/patients/scan/${patient.qrToken}`;
  const baseUrl = process.env.BETTER_AUTH_URL;
  const svg = baseUrl ? await QRCode.toString(new URL(scanPath, baseUrl).toString(), { type: "svg", errorCorrectionLevel: "M", margin: 4 }) : null;
  return <main className="live-patients-page"><SavedWorkspaceHeader permissions={[...access.permissions]} /><div className="live-patients-content foundation-content">
    <Link href="/app/live-patients">Back to patients</Link><h1>{patient.name}</h1><p>{patient.patientNumber} · {patient.phone || "No phone recorded"}</p>
    <section className="live-patients-card"><h2>Branch registrations</h2>{patient.registrations.map(item => <p key={item.branchId}>{item.branch.name}: <strong>{item.registerNumber}</strong></p>)}</section>
    {svg ? <PatientQr image={`data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`} scanPath={scanPath} /> : <p role="alert">Configure the application URL before printing patient QR codes.</p>}
    {access.permissions.has("appointments.read") && <section className="live-patients-card no-print"><h2>Recent appointments</h2>{appointments.length ? appointments.map(item => <p key={item.id}>{item.date.toISOString().slice(0,10)} · {item.doctor.user.name} · {item.status}</p>) : <p>No appointments in your permitted branches.</p>}</section>}
    {access.permissions.has("clinical.read") && <section className="live-patients-card no-print"><h2>Visits and clinical history</h2><p>Open a visit to see prescriptions, lab results and treatment history. Editing follows your existing permissions.</p>{visits.length ? visits.map(item => <p key={item.id}><Link href={`/app/live-visits?patientId=${id}&branchId=${item.branchId}&visitId=${item.id}`}>{item.visitDate.toISOString().slice(0,10)} · {item.doctor.user.name} · {item.completedAt ? "Completed" : item.startedAt ? "In treatment" : "Waiting"}</Link></p>) : <p>No visits in your permitted branches.</p>}</section>}
  </div></main>;
}
