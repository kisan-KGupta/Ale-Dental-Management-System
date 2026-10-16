"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition, type ComponentType } from "react";
import {
  ArrowUpRight,
  Building2,
  CalendarDays,
  ChartNoAxesCombined,
  ChevronRight,
  ClipboardPlus,
  LayoutDashboard,
  LogOut,
  Menu,
  ReceiptText,
  Stethoscope,
  UserCog,
  Users,
  Wallet,
  X,
} from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { authClient } from "@/lib/auth-client";
import { AppointmentNotificationBell, AppointmentRequestInbox } from "./appointment-requests";
import "./workspace.css";
import "./live-dashboard.css";

type Summary = {
  scope: { date: string; branchId: string | null };
  branches: { id: string; code: string; name: string }[];
  counts: {
    patients: number;
    activeStaff: number;
    activeDoctors: number;
    appointments: number;
    pendingAppointments: number;
    checkedInAppointments: number;
    completedAppointments: number;
    completedVisits: number;
  };
  finance: { collectedTodayPaisa: string; outstandingPaisa: string } | null;
  appointments: {
    id: string;
    patientNumber: string;
    patientName: string;
    doctorName: string;
    serviceName: string | null;
    branchName: string;
    startTime: string;
    endTime: string;
    status: string;
  }[];
};

type NavItem = { name: string; href: string; icon: ComponentType<{ size?: number }>; permission?: string };
const navigation: NavItem[] = [
  { name: "Dashboard", href: "/app/live-dashboard", icon: LayoutDashboard },
  { name: "Patients", href: "/app/live-patients", icon: Users, permission: "patients.read" },
  { name: "Doctors", href: "/app/live-doctors", icon: Stethoscope, permission: "patients.read" },
  { name: "Appointments", href: "/app/live-appointments", icon: CalendarDays, permission: "appointments.read" },
  { name: "Calendar", href: "/app/live-calendar", icon: CalendarDays, permission: "appointments.read" },
  { name: "Lab", href: "/app/live-lab", icon: ClipboardPlus, permission: "lab.read" },
  { name: "Visits", href: "/app/live-visits", icon: Stethoscope, permission: "clinical.read" },
  { name: "Billing", href: "/app/live-billing", icon: ReceiptText, permission: "billing.read" },
  { name: "Reports", href: "/app/live-reports", icon: ChartNoAxesCombined, permission: "reports.read" },
  { name: "Manage staff", href: "/app/live-staff", icon: UserCog, permission: "staff.manage" },
  { name: "Branches", href: "/app/live-branches", icon: Building2, permission: "settings.manage" },
];

const money = (paisa: string) => new Intl.NumberFormat("en-NP", {
  style: "currency",
  currency: "NPR",
  maximumFractionDigits: 2,
}).format(Number(BigInt(paisa)) / 100);

const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join("").toUpperCase();

export function LiveDashboard({
  summary,
  viewer,
  isCentral,
  permissions,
}: {
  summary: Summary;
  viewer: { name: string; role: { name: string } };
  isCentral: boolean;
  permissions: string[];
}) {
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);
  const [isChangingBranch, startBranchChange] = useTransition();
  const [error, setError] = useState("");
  const allowed = new Set(permissions);
  const visibleNavigation = navigation.filter((item) => !item.permission || allowed.has(item.permission));
  const selectedBranch = summary.branches.find((branch) => branch.id === summary.scope.branchId);
  const workspaceName = selectedBranch?.name ?? (isCentral ? "All branches" : summary.branches[0]?.name ?? "Assigned branch");

  function changeBranch(branchId: string) {
    startBranchChange(() => {
      router.replace(branchId ? `/app/live-dashboard?branchId=${encodeURIComponent(branchId)}` : "/app/live-dashboard");
    });
  }

  return <div className={`workspace-shell live-dashboard-shell ${menuOpen ? "ws-menu-open" : ""}`}>
    <a href="#workspace-main" className="skip-link">Skip to workspace</a>
    {menuOpen && <button className="ws-menu-backdrop" type="button" onClick={() => setMenuOpen(false)} aria-label="Close navigation backdrop" />}
    <aside className="ws-sidebar" id="saved-workspace-navigation" aria-label="Saved workspace navigation">
      <div className="ws-sidebar-brand"><Logo /><button type="button" className="ws-mobile-close ws-icon-button" onClick={() => setMenuOpen(false)} aria-label="Close navigation"><X size={19} /></button></div>
      <div className="ws-organisation"><span className="ws-org-icon"><Building2 size={18} /></span><div><strong>Ale Dental network</strong><small>{workspaceName} workspace</small></div></div>
      <span className="ws-nav-label">SAVED WORKSPACE</span>
      <nav aria-label="Persistent workspace navigation">
        {visibleNavigation.map((item) => <Link key={item.name} href={item.href} aria-current={item.href === "/app/live-dashboard" ? "page" : undefined} onClick={() => setMenuOpen(false)}><item.icon size={18} />{item.name}{item.name === "Appointments" && summary.counts.pendingAppointments > 0 && <span className="ws-nav-count">{summary.counts.pendingAppointments}</span>}</Link>)}
      </nav>
      <div className="ws-sidebar-bottom">
        <div className="ws-account"><span className="ws-avatar">{initials(viewer.name)}</span><div><strong>{viewer.name}</strong><small>{viewer.role.name}</small></div><button type="button" className="ws-icon-button" aria-label="Sign out" onClick={async () => { const result = await authClient.signOut(); if (result.error) setError("Sign-out failed. Try again."); else router.replace("/login"); }}><LogOut size={17} /></button></div>
      </div>
    </aside>

    <div className="ws-main">
      <header className="ws-topbar">
        <div className="ws-topbar-left"><button type="button" className="ws-menu-toggle ws-icon-button" onClick={() => setMenuOpen(true)} aria-label="Open workspace navigation" aria-expanded={menuOpen} aria-controls="saved-workspace-navigation"><Menu size={20} /></button><span className="ws-breadcrumb"><span className="live-dashboard-breadcrumb-context">Saved workspace</span><ChevronRight size={13} /><strong>Dashboard</strong></span></div>
        <div className="ws-topbar-actions">
          <span className="live-dashboard-live-label"><span />Saved records</span>
          {allowed.has("appointments.write") && <AppointmentNotificationBell key={summary.scope.branchId ?? "all"} branchId={summary.scope.branchId ?? undefined} />}
          {isCentral ? <label className="ws-branch-picker"><Building2 size={15} /><span className="sr-only">Dashboard branch scope</span><select aria-label="Dashboard branch scope" value={summary.scope.branchId ?? ""} disabled={isChangingBranch} onChange={(event) => changeBranch(event.target.value)}><option value="">All branches</option>{summary.branches.map((branch) => <option key={branch.id} value={branch.id}>{branch.name}</option>)}</select></label> : <span className="ws-fixed-branch"><Building2 size={15} />{workspaceName}</span>}
          <span className="ws-avatar small">{initials(viewer.name)}</span>
        </div>
      </header>

      <main className="ws-content" id="workspace-main">
        {error && <p className="live-dashboard-error" role="alert">{error}</p>}
        <div className="ws-page-head"><div><span className="eyebrow">{isCentral ? "CLINIC NETWORK" : "BRANCH WORKSPACE"}</span><h1>Welcome back, {viewer.name.split(/\s+/)[0]}.</h1><p>Today&apos;s activity across your authorised clinics.</p><div className="live-dashboard-context"><span>{viewer.role.name}</span><span><Building2 size={14} />{workspaceName}</span></div></div><span className="ws-date-chip"><CalendarDays size={15} />{summary.scope.date}<span>Nepal date</span></span></div>
        <section className="ws-welcome-strip"><div><span className="ws-sun">✦</span><p><strong>Today&apos;s priorities</strong><span>Review requests, prepare arrivals and follow the day&apos;s collections.</span></p></div>{allowed.has("appointments.write") && <Link href="/app/live-appointments">Book an appointment <ArrowUpRight size={15} /></Link>}</section>
        {allowed.has("appointments.write") && <AppointmentRequestInbox key={summary.scope.branchId ?? "all"} branchId={summary.scope.branchId ?? undefined} />}

        <section className="ws-stats live-dashboard-stats" aria-label="Saved dashboard summary">
          <Metric label="Total patients" value={String(summary.counts.patients)} note={summary.scope.branchId ? "Registered at this branch" : "Unique patients across branches"} icon={<Users size={18} />} />
          <Metric label="Today's appointments" value={String(summary.counts.appointments)} note={`${summary.counts.pendingAppointments} confirmed · ${summary.counts.checkedInAppointments} checked in`} icon={<CalendarDays size={18} />} />
          <Metric label="Active team" value={String(summary.counts.activeStaff)} note={`${summary.counts.activeDoctors} active dentists`} icon={<UserCog size={18} />} />
          <Metric label="Completed visits" value={String(summary.counts.completedVisits)} note="Completed today" icon={<ClipboardPlus size={18} />} />
          {summary.finance && <><Metric label="Collected today" value={money(summary.finance.collectedTodayPaisa)} note="Saved payments received today" icon={<Wallet size={18} />} accent /><Metric label="Outstanding balance" value={money(summary.finance.outstandingPaisa)} note="Issued invoices less allocations" icon={<ReceiptText size={18} />} /></>}
        </section>

        <div className="live-dashboard-grid">
          <section className="ws-panel" aria-labelledby="today-appointments-title">
            <div className="ws-panel-head"><div><h2 id="today-appointments-title">Today&apos;s appointments</h2><p>Up to ten saved appointments for this scope.</p></div>{allowed.has("appointments.read") && <Link className="text-link" href="/app/live-appointments">Open schedule <ArrowUpRight size={14} /></Link>}</div>
            <div className="ws-table-wrap"><table className="ws-table"><thead><tr><th>Time</th><th>Patient</th><th>Dentist</th><th>Branch</th><th>Status</th></tr></thead><tbody>{summary.appointments.map((appointment) => <tr key={appointment.id}><td data-label="Time"><strong>{appointment.startTime}–{appointment.endTime}</strong><small>{appointment.serviceName ?? "No service selected"}</small></td><td data-label="Patient"><strong>{appointment.patientName}</strong><small>{appointment.patientNumber}</small></td><td data-label="Dentist">{appointment.doctorName}</td><td data-label="Branch">{appointment.branchName}</td><td data-label="Status"><Status value={appointment.status} /></td></tr>)}{summary.appointments.length === 0 && <tr className="live-dashboard-empty-row"><td colSpan={5}><div className="live-dashboard-empty"><CalendarDays size={23} /><strong>No appointments for this date.</strong><span>The schedule will appear here after a saved booking is created.</span></div></td></tr>}</tbody></table></div>
          </section>

          <section className="ws-panel live-dashboard-actions" aria-labelledby="quick-actions-title">
            <div className="ws-panel-head"><div><h2 id="quick-actions-title">Quick access</h2><p>Open a workspace area.</p></div></div>
            <div>{visibleNavigation.filter((item) => item.href !== "/app/live-dashboard").map((item) => <Link key={item.name} href={item.href}><span><item.icon size={17} />{item.name}</span><ArrowUpRight size={15} /></Link>)}</div>
          </section>
        </div>
      </main>
    </div>
  </div>;
}

function Metric({ label, value, note, icon, accent = false }: { label: string; value: string; note: string; icon: React.ReactNode; accent?: boolean }) {
  return <article className={`ws-metric ${accent ? "ws-metric-accent" : ""}`}><div><span>{label}</span><i>{icon}</i></div><strong>{value}</strong><p>{note}</p></article>;
}

function Status({ value }: { value: string }) {
  const tone = value === "COMPLETED" ? "green" : value === "CONFIRMED" || value === "CHECKED_IN" ? "orange" : "blue";
  return <span className={`ws-status ${tone}`}><i />{value.replaceAll("_", " ")}</span>;
}
