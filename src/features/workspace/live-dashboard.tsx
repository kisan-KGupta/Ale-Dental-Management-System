"use client";

import Link from "next/link";
import { ArrowUpRight, Building2, CalendarDays, ClipboardPlus, FlaskConical, ReceiptText, UserCog, Users, Wallet } from "lucide-react";
import { adToBs } from "@/lib/bikram-sambat";
import { AppointmentRequestInbox } from "./appointment-requests";
import { UnifiedWorkspaceShell } from "./unified-shell";
import "./live-dashboard.css";

type Summary = {
  scope: { date: string; branchId: string | null };
  branches: { id: string; code: string; name: string; publicListed: boolean }[];
  branchOverview: { id: string; code: string; name: string; patients: number; appointments: number; pendingLabOrders: number }[];
  counts: {
    patients: number; activeStaff: number; activeDoctors: number; appointments: number;
    pendingAppointments: number; checkedInAppointments: number; completedAppointments: number;
    completedVisits: number; labOrdersToday: number; pendingLabOrders: number;
  };
  finance: {
    collectedTodayPaisa: string; dentalCollectedPaisa: string; labCollectedPaisa: string;
    combinedCollectedPaisa: string; outstandingPaisa: string;
  } | null;
  appointments: {
    id: string; patientNumber: string; patientName: string; doctorName: string;
    serviceName: string | null; branchName: string; startTime: string; endTime: string; status: string;
  }[];
};

const money = (paisa: string) => new Intl.NumberFormat("en-NP", {
  style: "currency", currency: "NPR", maximumFractionDigits: 2,
}).format(Number(BigInt(paisa)) / 100);

function Metric({ label, value, note, icon }: { label: string; value: string; note: string; icon: React.ReactNode }) {
  return <article className="ws-metric"><div><span>{label}</span><i>{icon}</i></div><strong>{value}</strong><p>{note}</p></article>;
}

function Status({ value }: { value: string }) {
  const tone = value === "COMPLETED" ? "green" : value === "CONFIRMED" || value === "CHECKED_IN" ? "orange" : "blue";
  return <span className={`ws-status ${tone}`}><i />{value.replaceAll("_", " ")}</span>;
}

export function LiveDashboard({ summary, viewer, isCentral, permissions }: {
  summary: Summary;
  viewer: { name: string; role: { name: string }; homeBranch?: { name: string } | null };
  isCentral: boolean;
  permissions: string[];
}) {
  const allowed = new Set(permissions);
  const selectedBranch = summary.branches.find((branch) => branch.id === summary.scope.branchId);
  const scopeName = selectedBranch?.name ?? (isCentral ? "All branches" : summary.branches[0]?.name ?? "Assigned branch");
  const bsDate = adToBs(summary.scope.date);
  const quickActions = [
    { label: "Register patient", href: "/app/live-patients#register-patient", permission: "patients.write" },
    { label: "New appointment", href: "/app/live-appointments", permission: "appointments.write" },
    { label: "Manage staff", href: "/app/live-staff", permission: "staff.manage" },
    { label: "Manage branches", href: "/app/live-branches", permission: "settings.manage" },
    { label: "View lab orders", href: "/app/live-lab", permission: "lab.read" },
    { label: "View reports", href: "/app/live-reports", permission: "reports.read" },
  ].filter((action) => allowed.has(action.permission));
  const scopedHref = (href: string) => {
    if (!isCentral || !summary.scope.branchId || href.includes("/app/live-branches")) return href;
    const [path, fragment] = href.split("#");
    return `${path}?branchId=${encodeURIComponent(summary.scope.branchId)}${fragment ? `#${fragment}` : ""}`;
  };

  return <UnifiedWorkspaceShell
    title="Dashboard"
    hidePageHeader
    subtitle="Today's saved activity across your authorised clinics."
    permissions={permissions}
    branches={summary.branches}
    currentBranchId={summary.scope.branchId}
    isCentral={isCentral}
    viewer={viewer}
  >
    <div className="live-dashboard-shell">
      <header className="dashboard-intro">
        <div className="dashboard-welcome-col">
          <div className="dashboard-welcome-pill-row">
            <span className="live-dashboard-live-label"><span />Saved records</span>
            <div className="dashboard-date" aria-label="Dashboard date"><CalendarDays size={15} /><span><strong>{summary.scope.date} AD</strong>{bsDate && <small>{bsDate.formattedEn} BS preview</small>}</span></div>
          </div>
          <h1>Welcome back, {viewer.name.split(/\s+/)[0]}.</h1>
          <p>{viewer.role.name} · {scopeName}{isCentral && !selectedBranch ? " · Central administration" : ""}{isCentral && viewer.homeBranch ? ` · ${viewer.homeBranch.name} affiliation` : ""}</p>
        </div>

        {quickActions.length > 0 && (
          <aside className="dashboard-top-quick-actions" aria-labelledby="top-quick-actions-heading">
            <div className="top-quick-actions-head">
              <strong id="top-quick-actions-heading">Quick actions</strong>
              <small>Start a common task</small>
            </div>
            <div className="top-quick-actions-grid">
              {quickActions.map((action) => (
                <Link key={action.href} href={scopedHref(action.href)} className="top-quick-action-btn">
                  <span>{action.label}</span>
                  <ArrowUpRight size={14} />
                </Link>
              ))}
            </div>
          </aside>
        )}
      </header>

      <section className="ws-stats live-dashboard-stats" aria-label="Saved dashboard summary">
        <Metric label="Total patients" value={String(summary.counts.patients)} note={selectedBranch ? "Registered at this branch" : "Unique across this scope"} icon={<Users size={18} />} />
        <Metric label="Today's appointments" value={String(summary.counts.appointments)} note={`${summary.counts.pendingAppointments} confirmed · ${summary.counts.checkedInAppointments} checked in`} icon={<CalendarDays size={18} />} />
        <Metric label="Completed visits" value={String(summary.counts.completedVisits)} note="Completed today" icon={<ClipboardPlus size={18} />} />
        {allowed.has("lab.read") && <Metric label="Lab orders today" value={String(summary.counts.labOrdersToday)} note={`${summary.counts.pendingLabOrders} open across this scope`} icon={<FlaskConical size={18} />} />}
        {summary.finance && <>
          <Metric label="Dental collections" value={money(summary.finance.dentalCollectedPaisa)} note="Allocated to dental invoices today" icon={<Wallet size={18} />} />
          <Metric label="Lab collections" value={money(summary.finance.labCollectedPaisa)} note="Allocated to lab invoices today" icon={<FlaskConical size={18} />} />
          <Metric label="Outstanding balance" value={money(summary.finance.outstandingPaisa)} note="Issued invoices less allocations" icon={<ReceiptText size={18} />} />
        </>}
        <Metric label="Active staff" value={String(summary.counts.activeStaff)} note={`${summary.counts.activeDoctors} active dentists`} icon={<UserCog size={18} />} />
      </section>
      {summary.finance && <p className="dashboard-finance-note">Total received today: {money(summary.finance.collectedTodayPaisa)}. Combined-invoice allocations: {money(summary.finance.combinedCollectedPaisa)}; these are kept separate from dental and lab totals.</p>}

      {isCentral && <section className="ws-panel dashboard-branches" aria-labelledby="dashboard-branches-heading">
        <div className="ws-panel-head"><div><h2 id="dashboard-branches-heading">Branch overview</h2><p>Five public clinic branches. Select one to review its saved activity.</p></div>{selectedBranch && <Link className="text-link" href="/app/live-dashboard">All branches <ArrowUpRight size={14} /></Link>}</div>
        <div className="dashboard-branch-grid">
          {summary.branchOverview.map((branch) => <Link key={branch.id} href={`/app/live-dashboard?branchId=${encodeURIComponent(branch.id)}`} className={`dashboard-branch-card ${selectedBranch?.id === branch.id ? "is-selected" : ""}`}>
            <span className="dashboard-branch-name"><Building2 size={17} />{branch.name}</span><small>{branch.code}</small>
            <span>{branch.patients} patients · {branch.appointments} appointments today{allowed.has("lab.read") ? ` · ${branch.pendingLabOrders} open lab` : ""}</span>
          </Link>)}
          {summary.branchOverview.length === 0 && <p className="live-dashboard-empty">No public branches are configured yet.</p>}
        </div>
      </section>}

      <div className="dashboard-operations">
        <section className="ws-panel" aria-labelledby="today-appointments-title">
          <div className="ws-panel-head"><div><h2 id="today-appointments-title">Today&apos;s appointments</h2><p>Up to ten saved appointments for {scopeName.toLowerCase()}.</p></div>{allowed.has("appointments.read") && <Link className="text-link" href={scopedHref("/app/live-appointments")}>Open schedule <ArrowUpRight size={14} /></Link>}</div>
          <div className="ws-table-wrap"><table className="ws-table"><thead><tr><th>Time</th><th>Patient</th><th>Dentist</th><th>Branch</th><th>Status</th></tr></thead><tbody>
            {summary.appointments.map((appointment) => <tr key={appointment.id}><td data-label="Time"><strong>{appointment.startTime}–{appointment.endTime}</strong><small>{appointment.serviceName ?? "No service selected"}</small></td><td data-label="Patient"><strong>{appointment.patientName}</strong><small>{appointment.patientNumber}</small></td><td data-label="Dentist">{appointment.doctorName}</td><td data-label="Branch">{appointment.branchName}</td><td data-label="Status"><Status value={appointment.status} /></td></tr>)}
            {summary.appointments.length === 0 && <tr className="live-dashboard-empty-row"><td colSpan={5}><div className="live-dashboard-empty"><CalendarDays size={23} /><strong>No appointments for this date.</strong><span>Saved bookings will appear here.</span></div></td></tr>}
          </tbody></table></div>
        </section>
        <section className="ws-panel dashboard-tasks" aria-labelledby="dashboard-tasks-heading">
          <div className="ws-panel-head"><div><h2 id="dashboard-tasks-heading">Work needing attention</h2><p>Open the relevant saved workflow.</p></div></div>
          {allowed.has("lab.read") && <Link href={scopedHref("/app/live-lab")}><FlaskConical size={17} />{summary.counts.pendingLabOrders} open lab orders <ArrowUpRight size={15} /></Link>}
          {allowed.has("appointments.read") && <Link href={scopedHref("/app/live-appointments")}><CalendarDays size={17} />{summary.counts.pendingAppointments} confirmed appointments <ArrowUpRight size={15} /></Link>}
          {summary.finance && <Link href={scopedHref("/app/live-billing")}><ReceiptText size={17} />{money(summary.finance.outstandingPaisa)} outstanding <ArrowUpRight size={15} /></Link>}
        </section>
      </div>

      {allowed.has("appointments.write") && <AppointmentRequestInbox key={summary.scope.branchId ?? "all"} branchId={summary.scope.branchId ?? undefined} />}
    </div>
  </UnifiedWorkspaceShell>;
}
