"use client";

import Link from "next/link";
import "./live-patients.css";
import "./live-reports.css";

type Options = { branches: { id: string; code: string; name: string }[]; doctors: { id: string; branchId: string; name: string }[]; actors: { id: string; name: string }[] };
type Reports = {
  scope: { from: string; to: string; branchId: string | null; doctorId: string | null };
  patients: { patientId: string; patientNumber: string; name: string; branchId: string; branchName: string; registeredAt: string; visitCount: number; lastVisitDate: string | null; outstandingPaisa: string }[];
  doctors: { id: string; name: string; branchId: string; branchName: string; appointmentCount: number; completedVisits: number; proceduresPerformed: number }[];
  branches: { id: string; code: string; name: string; patientCount: number; appointmentCount: number; completedVisits: number; invoicedPaisa: string; collectedPaisa: string; outstandingPaisa: string }[];
  appointments: { booked: number; completed: number; cancelled: number; noShow: number; completedVisits: number };
  finance: { invoicedPaisa: string; collectedPaisa: string; outstandingPaisa: string; patients: { patientId: string; patientNumber: string; name: string; outstandingPaisa: string }[] };
};
type AuditEvent = { id: string; actorName: string; action: string; subject: string; subjectId: string; branchName: string; createdAt: string };
const money = (paisa: string) => new Intl.NumberFormat("en-NP", { style: "currency", currency: "NPR", maximumFractionDigits: 2 }).format(Number(BigInt(paisa)) / 100);

export function LiveReports({ options, reports, events, canAudit, auditFilters }: { options: Options; reports: Reports; events: AuditEvent[]; canAudit: boolean; auditFilters: { actorId?: string; action?: string; subject?: string } }) {
  const selectedBranch = reports.scope.branchId ?? "";
  const doctors = options.doctors.filter((doctor) => !selectedBranch || doctor.branchId === selectedBranch);
  return <main className="live-patients-page live-reports-page">
    <header className="live-patients-bar"><Link href="/" className="live-patients-brand">Ale Dental</Link><nav><Link href="/app/live-dashboard">Dashboard</Link><Link href="/app/live-patients">Patients</Link><Link href="/app/live-appointments">Appointments</Link><Link href="/app/live-billing">Billing</Link></nav></header>
    <div className="live-patients-content live-reports-content">
      <div className="live-patients-heading"><div><p className="live-patients-kicker">PERSISTENT WORKSPACE · OPERATIONAL REPORTS</p><h1>Reports and audit</h1><p>Authoritative records for the selected branch and period. Money is shown as invoiced, collected, and outstanding separately.</p></div></div>
      <form className="live-patients-card live-report-filters" method="get">
        <label>From<input name="from" type="date" defaultValue={reports.scope.from} required /></label>
        <label>To<input name="to" type="date" defaultValue={reports.scope.to} required /></label>
        <label>Branch<select name="branchId" defaultValue={selectedBranch}><option value="">All permitted branches</option>{options.branches.map((branch) => <option key={branch.id} value={branch.id}>{branch.name}</option>)}</select></label>
        <label>Dentist<select name="doctorId" defaultValue={reports.scope.doctorId ?? ""}><option value="">All dentists</option>{doctors.map((doctor) => <option key={doctor.id} value={doctor.id}>{doctor.name}</option>)}</select></label>
        {canAudit && <><label>Audit actor<select name="actorId" defaultValue={auditFilters.actorId ?? ""}><option value="">All actors</option>{options.actors.map((actor) => <option key={actor.id} value={actor.id}>{actor.name}</option>)}</select></label><label>Audit action<input name="action" defaultValue={auditFilters.action ?? ""} placeholder="e.g. payment" /></label><label>Audit entity<select name="subject" defaultValue={auditFilters.subject ?? ""}><option value="">All entities</option>{["patient", "appointment", "visit", "invoice", "payment", "user"].map((subject) => <option key={subject}>{subject}</option>)}</select></label></>}
        <button>Apply filters</button>
      </form>

      <section className="live-report-metrics" aria-label="Appointment and finance summary">
        <article><span>Booked appointments</span><strong>{reports.appointments.booked}</strong></article><article><span>Completed visits</span><strong>{reports.appointments.completedVisits}</strong></article><article><span>Cancelled / no-show</span><strong>{reports.appointments.cancelled} / {reports.appointments.noShow}</strong></article>
        <article><span>Invoiced</span><strong>{money(reports.finance.invoicedPaisa)}</strong></article><article><span>Collected</span><strong>{money(reports.finance.collectedPaisa)}</strong></article><article><span>Outstanding</span><strong>{money(reports.finance.outstandingPaisa)}</strong></article>
      </section>

      <ReportTable title="Patient report" empty="No patients were registered in this period." headers={["Patient ID", "Patient", "Branch registration", "Visits", "Last visit", "Outstanding"]} rows={reports.patients.map((row) => [row.patientNumber, row.name, `${row.branchName} · ${row.registeredAt.slice(0, 10)}`, String(row.visitCount), row.lastVisitDate ?? "—", money(row.outstandingPaisa)])} />
      <ReportTable title="Doctor activity" empty="No dentists are available in this scope." headers={["Doctor", "Branch", "Appointments", "Completed visits", "Completed procedures"]} rows={reports.doctors.map((row) => [row.name, row.branchName, String(row.appointmentCount), String(row.completedVisits), String(row.proceduresPerformed)])} />
      <ReportTable title="Branch summary" empty="No branches are available." headers={["Branch", "Patients", "Appointments", "Completed visits", "Invoiced", "Collected", "Outstanding"]} rows={reports.branches.map((row) => [row.name, String(row.patientCount), String(row.appointmentCount), String(row.completedVisits), money(row.invoicedPaisa), money(row.collectedPaisa), money(row.outstandingPaisa)])} />
      <ReportTable title="Patient outstanding balances" empty="No outstanding issued invoices in this period." headers={["Patient ID", "Patient", "Outstanding"]} rows={reports.finance.patients.map((row) => [row.patientNumber, row.name, money(row.outstandingPaisa)])} />
      {canAudit && <section className="live-patients-card live-report-table" aria-labelledby="audit-title"><h2 id="audit-title">Audit events</h2><p>Read-only administrative activity for the same period and branch filter.</p><div className="live-report-scroll"><table><thead><tr><th>Time</th><th>Actor</th><th>Action</th><th>Entity</th><th>Branch</th></tr></thead><tbody>{events.map((event) => <tr key={event.id}><td>{new Date(event.createdAt).toLocaleString()}</td><td>{event.actorName}</td><td>{event.action}</td><td>{event.subject} · {event.subjectId}</td><td>{event.branchName}</td></tr>)}{events.length === 0 && <tr><td colSpan={5}>No audit events match these filters.</td></tr>}</tbody></table></div></section>}
    </div>
  </main>;
}

function ReportTable({ title, empty, headers, rows }: { title: string; empty: string; headers: string[]; rows: string[][] }) {
  return <section className="live-patients-card live-report-table"><h2>{title}</h2><div className="live-report-scroll"><table><thead><tr>{headers.map((header) => <th key={header}>{header}</th>)}</tr></thead><tbody>{rows.map((row, index) => <tr key={`${row[0]}:${index}`}>{row.map((cell, cellIndex) => <td key={cellIndex}>{cell}</td>)}</tr>)}{rows.length === 0 && <tr><td colSpan={headers.length}>{empty}</td></tr>}</tbody></table></div></section>;
}
