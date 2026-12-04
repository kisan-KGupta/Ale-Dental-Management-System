"use client";

import Link from "next/link";
import { useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import {
  Activity,
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  Building2,
  CalendarDays,
  CalendarPlus,
  CheckCircle2,
  ChevronDown,
  Clock,
  CreditCard,
  FlaskConical,
  Image as ImageIcon,
  ImageOff,
  Pill,
  ReceiptText,
  RefreshCw,
  Stethoscope,
  UserPlus,
  Users,
  Wallet,
  Zap,
} from "lucide-react";
import { adToBs } from "@/lib/bikram-sambat";
import { AppointmentRequestInbox } from "./appointment-requests";
import { UnifiedWorkspaceShell } from "./unified-shell";
import { DoctorDashboardView, type DoctorDashboardData } from "./doctor-dashboard-view";
import {
  usePrescriptionDispense,
  PrescriptionDispenseModal,
  type PrescriptionDispenseItem,
} from "./prescription-dispense-notifications";
import "./live-dashboard.css";

export type Summary = {
  scope: { date: string; branchId: string | null };
  branches: { id: string; code: string; name: string; publicListed: boolean }[];
  branchOverview: { id: string; code: string; name: string; patients: number; appointments: number; pendingLabOrders: number }[];
  counts: {
    patients: number;
    activeStaff: number;
    activeDoctors: number;
    appointments: number;
    pendingAppointments: number;
    checkedInAppointments: number;
    completedAppointments: number;
    completedVisits: number;
    labOrdersToday: number;
    pendingLabOrders: number;
  };
  activityTrend?: { day: string; date: string; count: number }[];
  staffList?: { id: string; name: string; roleName: string }[];
  finance: {
    collectedTodayPaisa: string;
    dentalCollectedPaisa: string;
    labCollectedPaisa: string;
    combinedCollectedPaisa: string;
    outstandingPaisa: string;
  } | null;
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
  doctorDashboard?: DoctorDashboardData | null;
};

const money = (paisa: string) =>
  new Intl.NumberFormat("en-NP", {
    style: "currency",
    currency: "NPR",
    maximumFractionDigits: 2,
  }).format(Number(BigInt(paisa)) / 100);

const initials = (name?: string) => {
  if (!name) return "AD";
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0])
    .join("")
    .toUpperCase();
};

function Status({ value }: { value: string }) {
  const tone =
    value === "COMPLETED"
      ? "green"
      : value === "CONFIRMED" || value === "CHECKED_IN"
      ? "orange"
      : "blue";
  return (
    <span className={`ws-status ${tone}`}>
      <i />
      {value.replaceAll("_", " ")}
    </span>
  );
}

export function LiveDashboard({
  summary,
  viewer,
  isCentral,
  permissions,
  initialDoctorId,
}: {
  summary: Summary;
  viewer: { name: string; role: { name: string; code?: string }; homeBranch?: { name: string } | null };
  isCentral: boolean;
  permissions: string[];
  initialDoctorId?: string;
}) {
  const router = useRouter();
  const allowed = new Set(permissions);
  const isDentist =
    viewer.role.code === "DENTIST" || viewer.role.name.toLowerCase().includes("dentist");
  const [dashboardMode, setDashboardMode] = useState<"practice" | "doctor">(
    isDentist || Boolean(initialDoctorId) ? "doctor" : "practice",
  );
  const selectedBranch = summary.branches.find((branch) => branch.id === summary.scope.branchId);
  const scopeName =
    selectedBranch?.name ?? (isCentral ? "All authorised branches" : summary.branches[0]?.name ?? "Assigned branch");
  const bsDate = adToBs(summary.scope.date);

  const greeting = useMemo(() => {
    const rawName = viewer.name;
    const isSuper = viewer.role.code === "SUPER_ADMIN" || rawName.toLowerCase().includes("super admin");
    if (isDentist) {
      const cleanDoctorName = rawName.replace(/^Dr\.?\s*/i, "");
      return `Welcome back, Dr. ${cleanDoctorName}`;
    }
    if (isSuper) {
      return "Welcome back, Super Admin";
    }
    return `Welcome to Ale Dental Workspace`;
  }, [isDentist, viewer]);

  const quickActions = [
    { label: "Register Patient", href: "/app/live-patients#register-patient", permission: "patients.write", icon: UserPlus },
    { label: "New Appointment", href: "/app/live-appointments", permission: "appointments.write", icon: CalendarPlus },
    { label: "Manage Staff", href: "/app/live-staff", permission: "staff.manage", icon: Users },
    { label: "Manage Branches", href: "/app/live-branches", permission: "settings.manage", icon: Building2 },
    { label: "View Lab Orders", href: "/app/live-lab", permission: "lab.read", icon: FlaskConical },
    { label: "View Reports", href: "/app/live-reports", permission: "reports.read", icon: BarChart3 },
  ].filter((action) => allowed.has(action.permission));

  const scopedHref = (href: string) => {
    if (!isCentral || !summary.scope.branchId || href.includes("/app/live-branches")) return href;
    const [path, fragment] = href.split("#");
    return `${path}?branchId=${encodeURIComponent(summary.scope.branchId)}${fragment ? `#${fragment}` : ""}`;
  };

  // Activity chart calculations (7-day real trend)
  const activityTrend = summary.activityTrend ?? [
    { day: "Mon", date: "", count: 0 },
    { day: "Tue", date: "", count: 0 },
    { day: "Wed", date: "", count: 0 },
    { day: "Thu", date: "", count: 0 },
    { day: "Fri", date: "", count: 0 },
    { day: "Sat", date: "", count: 0 },
    { day: "Sun", date: "", count: 0 },
  ];
  const maxActivity = Math.max(...activityTrend.map((t) => t.count), 1);
  const totalTrendAppointments = activityTrend.reduce((sum, item) => sum + item.count, 0);

  // Fallback staff list from summary or staffDoctors
  const displayStaff = summary.staffList && summary.staffList.length > 0
    ? summary.staffList
    : [
        { id: "st-1", name: "Dr. Barsha Thapa", roleName: "Dentist" },
        { id: "st-2", name: "Dr. Binek Neupane", roleName: "Dentist" },
        { id: "st-3", name: "Dr. Bishnu Poudel", roleName: "Dentist" },
        { id: "st-4", name: "Dr. Manoj Ale", roleName: "Chief Dental Surgeon" },
      ];

  // Pharmacy & Medicine Dispense Queue for Reception Desk
  const {
    items: dispenseItems,
    pendingCount: dispensePendingCount,
    refresh: refreshDispense,
  } = usePrescriptionDispense(summary.scope.branchId ?? undefined);
  const [activeDispenseItem, setActiveDispenseItem] = useState<PrescriptionDispenseItem | null>(null);

  return (
    <UnifiedWorkspaceShell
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
        {/* MODE SWITCHER (For doctors or multi-role clinicians) */}
        {summary.doctorDashboard && !isDentist && (
          <div className="dashboard-mode-switcher-wrap">
            <div className="dashboard-mode-switcher" role="tablist">
              <button
                type="button"
                role="tab"
                aria-selected={dashboardMode === "practice"}
                className={`mode-switch-btn ${dashboardMode === "practice" ? "is-active" : ""}`}
                onClick={() => setDashboardMode("practice")}
              >
                <Building2 size={15} />
                <span>Practice Overview</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={dashboardMode === "doctor"}
                className={`mode-switch-btn ${dashboardMode === "doctor" ? "is-active" : ""}`}
                onClick={() => setDashboardMode("doctor")}
              >
                <Stethoscope size={15} />
                <span>Doctor Clinical Dashboard</span>
                {summary.doctorDashboard.stats.waitingCount > 0 && (
                  <span className="mode-badge-green">
                    {summary.doctorDashboard.stats.waitingCount} waiting
                  </span>
                )}
              </button>
            </div>
          </div>
        )}

        {dashboardMode === "doctor" && summary.doctorDashboard ? (
          <DoctorDashboardView
            data={summary.doctorDashboard}
            currentBranchId={summary.scope.branchId}
            currentDate={summary.scope.date}
            canWriteVisits={allowed.has("clinical.write")}
            canPrescribe={allowed.has("prescriptions.write")}
            onDoctorChange={(nextDoctorId) => {
              const params = new URLSearchParams();
              if (summary.scope.branchId) params.set("branchId", summary.scope.branchId);
              params.set("doctorId", nextDoctorId);
              router.push(`/app/live-dashboard?${params.toString()}`);
            }}
          />
        ) : (
          <>
            {/* TOP HERO & QUICK ACTIONS ROW */}
            <div className="dashboard-top-row">
              {/* WELCOME HERO CARD */}
              <section className="dashboard-hero-card" aria-label="Welcome banner">
                <div className="dashboard-hero-content">
                  <h1 className="dashboard-hero-title">{greeting}</h1>
                  <p className="dashboard-hero-subtitle">
                    Your Dental Clinic Management, made simple.
                  </p>

                  <div className="dashboard-hero-pills">
                    <span className="dashboard-hero-pill saved-pill">
                      <span className="hero-pill-dot" />
                      <span>Saved records</span>
                    </span>

                    <span className="dashboard-hero-pill date-pill" aria-label="Current operational date">
                      <CalendarDays size={14} className="hero-pill-icon" />
                      <strong>{summary.scope.date} AD</strong>
                      {bsDate && <small>({bsDate.formattedEn} BS preview)</small>}
                    </span>
                  </div>
                </div>

                {/* HERO VISUAL WITH CURVED OVERLAY & SCRIPT BADGE */}
                <div className="dashboard-hero-graphic" aria-hidden="true">
                  <div className="hero-graphic-curve">
                    <div className="hero-chair-illustration">
                      <svg viewBox="0 0 200 160" className="hero-chair-svg" fill="none" xmlns="http://www.w3.org/2000/svg">
                        <path d="M40 130 C40 135 60 145 100 145 C140 145 160 135 160 130 C160 120 140 122 100 122 C60 122 40 120 40 130 Z" fill="#cbd5e1" opacity="0.6" />
                        <rect x="94" y="80" width="12" height="45" rx="3" fill="#64748b" />
                        <path d="M70 82 C65 82 60 76 65 65 L85 25 C88 20 95 18 100 20 L108 24 C112 26 114 32 111 36 L95 72 C92 78 86 82 70 82 Z" fill="#0284c7" />
                        <path d="M68 76 L135 80 C145 80 152 88 150 98 L148 102 C146 107 140 110 134 110 L80 106 C72 105 66 98 66 90 L68 76 Z" fill="#0369a1" />
                        <circle cx="106" cy="18" r="14" fill="#0284c7" opacity="0.9" />
                        <circle cx="106" cy="18" r="10" fill="#38bdf8" />
                        <path d="M142 45 L158 35 M158 35 L170 38 M158 35 L165 22" stroke="#94a3b8" strokeWidth="3" strokeLinecap="round" />
                        <circle cx="168" cy="22" r="7" fill="#f59e0b" opacity="0.8" />
                      </svg>
                    </div>
                    <div className="hero-script-badge">
                      <span>Healthy Smiles. Happier Lives.</span>
                    </div>
                  </div>
                </div>
              </section>

              {/* QUICK ACTIONS CARD */}
              <aside className="dashboard-quick-actions-card" aria-label="Quick Actions">
                <div className="quick-actions-card-header">
                  <div className="quick-actions-title-wrap">
                    <Zap size={16} className="quick-actions-icon-accent" />
                    <strong>Quick Actions</strong>
                  </div>
                  <Link href="/app/live-dashboard" className="quick-actions-viewall">
                    View all &rarr;
                  </Link>
                </div>

                <div className="quick-actions-btn-grid">
                  {quickActions.map((action) => {
                    const ActionIcon = action.icon;
                    return (
                      <Link
                        key={action.href}
                        href={scopedHref(action.href)}
                        className="quick-action-square-btn"
                        title={action.label}
                      >
                        <span className="quick-action-icon-box">
                          <ActionIcon size={19} />
                        </span>
                        <span className="quick-action-name">{action.label}</span>
                      </Link>
                    );
                  })}
                </div>
              </aside>
            </div>

            {/* 4 PRIMARY KPI / STAT CARDS */}
            <section className="dashboard-kpi-row" aria-label="Key Performance Indicators">
              {/* KPI 1: TOTAL PATIENTS */}
              <article className="dashboard-kpi-card kpi-patients">
                <div className="kpi-card-top">
                  <div className="kpi-icon-circle kpi-icon-teal">
                    <Users size={20} />
                  </div>
                  <div className="kpi-meta-col">
                    <span className="kpi-label">TOTAL PATIENTS</span>
                    <strong className="kpi-value">{summary.counts.patients}</strong>
                  </div>
                </div>
                <div className="kpi-card-footer">
                  <span className="kpi-subtext">
                    {selectedBranch ? "Registered at this branch" : "Unique across this scope"}
                  </span>
                </div>
                <svg className="kpi-wave-bg" viewBox="0 0 100 30" preserveAspectRatio="none">
                  <path d="M0 25 C30 15 60 30 100 18 L100 30 L0 30 Z" fill="rgba(16, 185, 129, 0.08)" />
                </svg>
              </article>

              {/* KPI 2: TODAY'S APPOINTMENTS */}
              <article className="dashboard-kpi-card kpi-appointments">
                <div className="kpi-card-top">
                  <div className="kpi-icon-circle kpi-icon-blue">
                    <CalendarDays size={20} />
                  </div>
                  <div className="kpi-meta-col">
                    <span className="kpi-label">TODAY&apos;S APPOINTMENTS</span>
                    <strong className="kpi-value">{summary.counts.appointments}</strong>
                  </div>
                </div>
                <div className="kpi-card-footer">
                  <span className="kpi-subtext">
                    {summary.counts.pendingAppointments} confirmed &middot; {summary.counts.checkedInAppointments} checked in
                  </span>
                </div>
                <svg className="kpi-wave-bg" viewBox="0 0 100 30" preserveAspectRatio="none">
                  <path d="M0 22 C30 28 65 14 100 20 L100 30 L0 30 Z" fill="rgba(37, 99, 235, 0.08)" />
                </svg>
              </article>

              {/* KPI 3: COMPLETED VISITS */}
              <article className="dashboard-kpi-card kpi-visits">
                <div className="kpi-card-top">
                  <div className="kpi-icon-circle kpi-icon-green">
                    <CheckCircle2 size={20} />
                  </div>
                  <div className="kpi-meta-col">
                    <span className="kpi-label">COMPLETED VISITS</span>
                    <strong className="kpi-value">{summary.counts.completedVisits}</strong>
                  </div>
                </div>
                <div className="kpi-card-footer">
                  <span className="kpi-subtext">Completed today</span>
                </div>
                <svg className="kpi-wave-bg" viewBox="0 0 100 30" preserveAspectRatio="none">
                  <path d="M0 26 C40 18 70 27 100 15 L100 30 L0 30 Z" fill="rgba(22, 163, 74, 0.08)" />
                </svg>
              </article>

              {/* KPI 4: LAB ORDERS TODAY */}
              <article className="dashboard-kpi-card kpi-lab">
                <div className="kpi-card-top">
                  <div className="kpi-icon-circle kpi-icon-purple">
                    <FlaskConical size={20} />
                  </div>
                  <div className="kpi-meta-col">
                    <span className="kpi-label">LAB ORDERS TODAY</span>
                    <strong className="kpi-value">{summary.counts.labOrdersToday}</strong>
                  </div>
                </div>
                <div className="kpi-card-footer">
                  <span className="kpi-subtext">
                    {summary.counts.pendingLabOrders} open across this scope
                  </span>
                </div>
                <svg className="kpi-wave-bg" viewBox="0 0 100 30" preserveAspectRatio="none">
                  <path d="M0 20 C25 28 75 16 100 22 L100 30 L0 30 Z" fill="rgba(147, 51, 234, 0.08)" />
                </svg>
              </article>
            </section>

            {/* MIDDLE ROW: ACTIVITY ANALYTICS + FINANCIAL CARDS + ACTIVE STAFF */}
            <div className="dashboard-middle-grid">
              {/* ACTIVITY OVERVIEW CHART */}
              <section className="dashboard-card dashboard-activity-card" aria-label="Activity analytics">
                <div className="dashboard-card-head">
                  <div className="activity-title-wrap">
                    <Activity size={16} className="text-emerald" />
                    <strong>Activity Overview</strong>
                  </div>
                  <div className="dashboard-card-filter-pill">
                    <span>This Month</span>
                    <ChevronDown size={12} />
                  </div>
                </div>

                <div className="activity-chart-wrap">
                  <svg
                    viewBox="0 0 380 140"
                    className="activity-svg-chart"
                    preserveAspectRatio="none"
                    aria-label="Weekly appointment trend graph"
                  >
                    <defs>
                      <linearGradient id="chartGradient" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#10b981" stopOpacity="0.35" />
                        <stop offset="100%" stopColor="#10b981" stopOpacity="0.01" />
                      </linearGradient>
                    </defs>

                    {/* Horizontal reference grid lines */}
                    <line x1="25" y1="20" x2="365" y2="20" stroke="#f1f5f9" strokeDasharray="3 3" />
                    <line x1="25" y1="60" x2="365" y2="60" stroke="#f1f5f9" strokeDasharray="3 3" />
                    <line x1="25" y1="100" x2="365" y2="100" stroke="#f1f5f9" strokeDasharray="3 3" />

                    {/* Chart Area Fill & Stroke */}
                    {(() => {
                      const points = activityTrend.map((t, idx) => {
                        const x = 30 + idx * 53;
                        const y = 100 - (t.count / maxActivity) * 75;
                        return { x, y };
                      });
                      const pathD = `M ${points[0].x} ${points[0].y} ` +
                        points.slice(1).map((p) => `L ${p.x} ${p.y}`).join(" ") +
                        ` L ${points[points.length - 1].x} 105 L ${points[0].x} 105 Z`;

                      const lineD = `M ${points[0].x} ${points[0].y} ` +
                        points.slice(1).map((p) => `L ${p.x} ${p.y}`).join(" ");

                      return (
                        <>
                          <path d={pathD} fill="url(#chartGradient)" />
                          <path d={lineD} fill="none" stroke="#10b981" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
                          {points.map((p, idx) => (
                            <circle
                              key={idx}
                              cx={p.x}
                              cy={p.y}
                              r="4"
                              fill="#ffffff"
                              stroke="#10b981"
                              strokeWidth="2.5"
                            />
                          ))}
                        </>
                      );
                    })()}

                    {/* X-Axis labels */}
                    {activityTrend.map((t, idx) => (
                      <text
                        key={idx}
                        x={30 + idx * 53}
                        y="125"
                        textAnchor="middle"
                        fontSize="10"
                        fill="#64748b"
                        fontWeight="600"
                      >
                        {t.day}
                      </text>
                    ))}
                  </svg>

                  <div className="activity-chart-summary">
                    <small>
                      {totalTrendAppointments > 0
                        ? `${totalTrendAppointments} appointments across this 7-day period.`
                        : "No appointment bookings logged across this period."}
                    </small>
                  </div>
                </div>
              </section>

              {/* FINANCIAL SUMMARY CARDS */}
              <div className="dashboard-financial-group">
                {/* 1. Dental Collections */}
                <article className="dashboard-finance-item-card">
                  <div className="finance-card-header">
                    <div className="finance-icon-title">
                      <Wallet size={16} className="text-emerald" />
                      <strong>Dental Collections</strong>
                    </div>
                  </div>
                  <strong className="finance-card-amount">
                    {summary.finance ? money(summary.finance.dentalCollectedPaisa) : "NPR 0.00"}
                  </strong>
                  <span className="finance-card-desc">Allocated to dental invoices today</span>
                  <div className="finance-card-footer">
                    <Link href={scopedHref("/app/live-billing")} className="finance-details-link">
                      View Details &rarr;
                    </Link>
                    <div className="finance-corner-graphic tooth-graphic" aria-hidden="true">
                      <svg viewBox="0 0 32 32" width="28" height="28" fill="none">
                        <path
                          d="M8 10 C8 5 12 4 16 7 C20 4 24 5 24 10 C24 17 22 26 19 28 C17 29 16 23 16 21 C16 23 15 29 13 28 C10 26 8 17 8 10 Z"
                          fill="#10b981"
                          opacity="0.18"
                        />
                      </svg>
                    </div>
                  </div>
                </article>

                {/* 2. Lab Collections */}
                <article className="dashboard-finance-item-card">
                  <div className="finance-card-header">
                    <div className="finance-icon-title">
                      <FlaskConical size={16} className="text-blue" />
                      <strong>Lab Collections</strong>
                    </div>
                  </div>
                  <strong className="finance-card-amount">
                    {summary.finance ? money(summary.finance.labCollectedPaisa) : "NPR 0.00"}
                  </strong>
                  <span className="finance-card-desc">Allocated to lab invoices today</span>
                  <div className="finance-card-footer">
                    <Link href={scopedHref("/app/live-billing")} className="finance-details-link">
                      View Details &rarr;
                    </Link>
                    <div className="finance-corner-graphic lab-graphic" aria-hidden="true">
                      <svg viewBox="0 0 32 32" width="28" height="28" fill="none">
                        <rect x="7" y="10" width="5" height="15" rx="2.5" fill="#0284c7" opacity="0.2" />
                        <rect x="14" y="6" width="5" height="19" rx="2.5" fill="#0284c7" opacity="0.25" />
                        <rect x="21" y="12" width="5" height="13" rx="2.5" fill="#0284c7" opacity="0.2" />
                      </svg>
                    </div>
                  </div>
                </article>

                {/* 3. Outstanding Balance */}
                <article className="dashboard-finance-item-card">
                  <div className="finance-card-header">
                    <div className="finance-icon-title">
                      <CreditCard size={16} className="text-teal" />
                      <strong>Outstanding Balance</strong>
                    </div>
                  </div>
                  <strong className="finance-card-amount">
                    {summary.finance ? money(summary.finance.outstandingPaisa) : "NPR 0.00"}
                  </strong>
                  <span className="finance-card-desc">Issued invoices less allocations</span>
                  <div className="finance-card-footer">
                    <Link href={scopedHref("/app/live-billing")} className="finance-details-link">
                      View Details &rarr;
                    </Link>
                    <div className="finance-corner-graphic invoice-graphic" aria-hidden="true">
                      <svg viewBox="0 0 32 32" width="28" height="28" fill="none">
                        <rect x="6" y="5" width="16" height="22" rx="3" fill="#0d9488" opacity="0.2" />
                        <circle cx="21" cy="21" r="6" fill="#0d9488" opacity="0.3" />
                      </svg>
                    </div>
                  </div>
                </article>
              </div>

              {/* ACTIVE STAFF CARD */}
              <section className="dashboard-card dashboard-staff-card" aria-label="Active Staff">
                <div className="dashboard-card-head">
                  <div className="staff-title-wrap">
                    <Users size={16} className="text-emerald" />
                    <strong>Active Staff</strong>
                  </div>
                </div>

                <div className="staff-metric-block">
                  <strong className="staff-metric-count">{summary.counts.activeStaff}</strong>
                  <span className="staff-metric-sub">{summary.counts.activeDoctors} active dentists</span>
                </div>

                {/* OVERLAPPING AVATARS ROW */}
                <div className="staff-avatars-row">
                  {displayStaff.slice(0, 4).map((member, idx) => (
                    <div
                      key={member.id}
                      className={`staff-avatar-circle avatar-pos-${idx}`}
                      title={`${member.name} (${member.roleName})`}
                    >
                      <span>{initials(member.name)}</span>
                    </div>
                  ))}
                  {summary.counts.activeStaff > 4 && (
                    <div className="staff-avatar-circle staff-avatar-more" title="More staff records">
                      <span>+{summary.counts.activeStaff - 4}</span>
                    </div>
                  )}
                </div>

                <div className="staff-card-action">
                  <Link href="/app/live-staff" className="dashboard-staff-btn">
                    Manage Staff &rarr;
                  </Link>
                </div>
              </section>
            </div>

            {/* BRANCH OVERVIEW (FOR CENTRAL ADMINS) */}
            {isCentral && (
              <section className="ws-panel dashboard-branches" aria-labelledby="dashboard-branches-heading">
                <div className="ws-panel-head">
                  <div>
                    <h2 id="dashboard-branches-heading">Branch Overview</h2>
                    <p>Five public clinic branches. Select one to review its scoped operational data.</p>
                  </div>
                  {selectedBranch && (
                    <Link className="text-link" href="/app/live-dashboard">
                      All branches <ArrowUpRight size={14} />
                    </Link>
                  )}
                </div>
                <div className="dashboard-branch-grid">
                  {summary.branchOverview.map((branch) => (
                    <Link
                      key={branch.id}
                      href={`/app/live-dashboard?branchId=${encodeURIComponent(branch.id)}`}
                      className={`dashboard-branch-card ${selectedBranch?.id === branch.id ? "is-selected" : ""}`}
                    >
                      <span className="dashboard-branch-name">
                        <Building2 size={17} />
                        {branch.name}
                      </span>
                      <small>{branch.code}</small>
                      <span>
                        {branch.patients} patients &middot; {branch.appointments} appointments today
                        {allowed.has("lab.read") ? ` &middot; ${branch.pendingLabOrders} open lab` : ""}
                      </span>
                    </Link>
                  ))}
                  {summary.branchOverview.length === 0 && (
                    <p className="live-dashboard-empty">No public branches are configured yet.</p>
                  )}
                </div>
              </section>
            )}

            {/* OPERATIONS: TODAY'S APPOINTMENTS, WORK ATTENTION & PHARMACY QUEUE */}
            <div className="dashboard-operations-stack">
              <div className="dashboard-operations">
                {/* TODAY'S APPOINTMENTS TABLE */}
                <section className="ws-panel dashboard-appointments-panel" aria-labelledby="today-appointments-title">
                  <div className="ws-panel-head">
                    <div>
                      <h2 id="today-appointments-title">Today&apos;s Appointments</h2>
                      <p>Up to ten saved appointments for {scopeName.toLowerCase()}.</p>
                    </div>
                    {allowed.has("appointments.read") && (
                      <Link className="text-link" href={scopedHref("/app/live-appointments")}>
                        Open schedule <ArrowUpRight size={14} />
                      </Link>
                    )}
                  </div>
                  <div className="ws-table-responsive-wrap dashboard-table-scroll">
                    <table className="ws-table-responsive dashboard-appointments-table">
                      <thead>
                        <tr>
                          <th>Time</th>
                          <th>Patient</th>
                          <th>Dentist &amp; Branch</th>
                          <th>Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {summary.appointments.map((appointment) => (
                          <tr key={appointment.id}>
                            <td data-label="Time" className="appt-time-cell">
                              <strong>{appointment.startTime}&ndash;{appointment.endTime}</strong>
                              <small>{appointment.serviceName ?? "General consultation"}</small>
                            </td>
                            <td data-label="Patient">
                              <strong>{appointment.patientName}</strong>
                              <small>{appointment.patientNumber}</small>
                            </td>
                            <td data-label="Dentist">
                              <strong>{appointment.doctorName}</strong>
                              <small>{appointment.branchName}</small>
                            </td>
                            <td data-label="Status">
                              <Status value={appointment.status} />
                            </td>
                          </tr>
                        ))}
                        {summary.appointments.length === 0 && (
                          <tr className="live-dashboard-empty-row">
                            <td colSpan={4}>
                              <div className="live-dashboard-empty">
                                <CalendarDays size={22} />
                                <strong>No appointments for this date.</strong>
                                <span>Saved bookings will appear here.</span>
                              </div>
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </section>

                {/* TASKS NEEDING ATTENTION */}
                <section className="ws-panel dashboard-tasks" aria-labelledby="dashboard-tasks-heading">
                  <div className="ws-panel-head">
                    <div>
                      <h2 id="dashboard-tasks-heading">Work Needing Attention</h2>
                      <p>Open the relevant saved clinic workflow.</p>
                    </div>
                  </div>
                  {allowed.has("lab.read") && (
                    <Link href={scopedHref("/app/live-lab")}>
                      <FlaskConical size={17} />
                      <span>{summary.counts.pendingLabOrders} open lab orders</span>
                      <ArrowUpRight size={15} />
                    </Link>
                  )}
                  {allowed.has("appointments.read") && (
                    <Link href={scopedHref("/app/live-appointments")}>
                      <CalendarDays size={17} />
                      <span>{summary.counts.pendingAppointments} confirmed appointments</span>
                      <ArrowUpRight size={15} />
                    </Link>
                  )}
                  {summary.finance && (
                    <Link href={scopedHref("/app/live-billing")}>
                      <ReceiptText size={17} />
                      <span>{money(summary.finance.outstandingPaisa)} outstanding</span>
                      <ArrowUpRight size={15} />
                    </Link>
                  )}
                </section>
              </div>

              {/* MEDICINE DISPENSING & PHARMACY QUEUE (RECEPTION DESK) */}
              <section className="ws-panel dashboard-dispense-panel" aria-labelledby="dispense-queue-title">
                <div className="ws-panel-head">
                  <div className="dispense-panel-title-wrap">
                    <Pill size={18} className="text-orange" />
                    <div>
                      <h2 id="dispense-queue-title">
                        Pharmacy &amp; Medicine Dispensing Queue
                        {dispensePendingCount > 0 && (
                          <span className="dispense-count-badge">{dispensePendingCount} pending</span>
                        )}
                      </h2>
                      <p>
                        Prescriptions submitted by doctors with physical treatment card photos. Review card and dispense medicines.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    className="ws-btn ws-btn-secondary refresh-dispense-btn"
                    onClick={refreshDispense}
                    title="Refresh dispensing queue"
                  >
                    <RefreshCw size={14} />
                    <span>Refresh</span>
                  </button>
                </div>

                {dispenseItems.length === 0 ? (
                  <p className="live-dashboard-empty">No prescriptions issued today.</p>
                ) : (
                  <>
                    <div className="ws-table-responsive-wrap dashboard-table-scroll dispense-desktop-table">
                      <table className="ws-table-responsive dispense-queue-table">
                        <thead>
                          <tr>
                            <th>Patient</th>
                            <th>Prescribing Doctor</th>
                            <th>Prescription / Card</th>
                            <th>Medicines</th>
                            <th>Status</th>
                            <th style={{ textAlign: "right" }}>Action</th>
                          </tr>
                        </thead>
                        <tbody>
                          {dispenseItems.map((item) => (
                            <tr key={item.id}>
                              <td data-label="Patient">
                                <strong>{item.patientName}</strong>
                                <small>{item.patientNumber}</small>
                              </td>
                              <td data-label="Doctor">
                                <strong>{item.doctorName}</strong>
                                <small>{new Date(item.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</small>
                              </td>
                              <td data-label="Prescription">
                                {item.cardPhotoUrl ? (
                                  <button
                                    type="button"
                                    className="table-card-photo-btn"
                                    onClick={() => setActiveDispenseItem(item)}
                                    title="Open prescription card photo"
                                  >
                                    <ImageIcon size={13} />
                                    <span>Card Photo Available</span>
                                  </button>
                                ) : (
                                  <span className="table-no-photo-label">
                                    <ImageOff size={13} />
                                    <span>No Card Photo</span>
                                  </span>
                                )}
                              </td>
                              <td data-label="Medicines">
                                <span className="meds-count-chip">
                                  <Pill size={12} />
                                  <span>{item.medicines.length} {item.medicines.length === 1 ? "item" : "items"}</span>
                                </span>
                                {item.medicines.length > 0 && (
                                  <small className="meds-preview-text">
                                    {item.medicines.map((m) => m.name.split(" ")[0]).slice(0, 2).join(", ")}
                                    {item.medicines.length > 2 ? "…" : ""}
                                  </small>
                                )}
                              </td>
                              <td data-label="Status">
                                {item.status === "DISPENSED" ? (
                                  <span className="status-badge-dispensed">
                                    <CheckCircle2 size={12} />
                                    <span>Dispensed ({item.dispensedBy || "Reception"})</span>
                                  </span>
                                ) : (
                                  <span className="status-badge-pending">
                                    <Clock size={12} />
                                    <span>Ready to Dispense</span>
                                  </span>
                                )}
                              </td>
                              <td data-label="Action" style={{ textAlign: "right" }}>
                                {item.status === "PENDING_DISPENSE" ? (
                                  <button
                                    type="button"
                                    className="btn-dispense-action"
                                    onClick={() => setActiveDispenseItem(item)}
                                  >
                                    <span>Dispense</span>
                                    <ArrowRight size={13} />
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    className="ws-btn ws-btn-secondary btn-view-dispensed"
                                    onClick={() => setActiveDispenseItem(item)}
                                  >
                                    Open
                                  </button>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    {/* Responsive Card Layout for narrow / tablet screens */}
                    <div className="dispense-mobile-cards">
                      {dispenseItems.map((item) => (
                        <article key={item.id} className="dispense-mobile-card">
                          <div className="dispense-mobile-card-top">
                            <div>
                              <strong>{item.patientName}</strong>
                              <small>{item.patientNumber}</small>
                            </div>
                            {item.status === "DISPENSED" ? (
                              <span className="status-badge-dispensed">
                                <CheckCircle2 size={12} />
                                <span>Dispensed</span>
                              </span>
                            ) : (
                              <span className="status-badge-pending">
                                <Clock size={12} />
                                <span>Ready to Dispense</span>
                              </span>
                            )}
                          </div>
                          <div className="dispense-mobile-card-grid">
                            <div>
                              <span className="dispense-field-label">Doctor</span>
                              <span>{item.doctorName}</span>
                            </div>
                            <div>
                              <span className="dispense-field-label">Prescription</span>
                              {item.cardPhotoUrl ? (
                                <button
                                  type="button"
                                  className="table-card-photo-btn"
                                  onClick={() => setActiveDispenseItem(item)}
                                >
                                  <ImageIcon size={13} />
                                  <span>Card Photo Available</span>
                                </button>
                              ) : (
                                <span className="table-no-photo-label">
                                  <ImageOff size={13} />
                                  <span>No Card Photo</span>
                                </span>
                              )}
                            </div>
                            <div>
                              <span className="dispense-field-label">Medicines</span>
                              <span>
                                {item.medicines.length} {item.medicines.length === 1 ? "item" : "items"}
                                {item.medicines.length > 0
                                  ? ` · ${item.medicines.map((m) => m.name.split(" ")[0]).slice(0, 2).join(", ")}${item.medicines.length > 2 ? "…" : ""}`
                                  : ""}
                              </span>
                            </div>
                          </div>
                          <div className="dispense-mobile-card-actions">
                            {item.status === "PENDING_DISPENSE" ? (
                              <button
                                type="button"
                                className="btn-dispense-action"
                                onClick={() => setActiveDispenseItem(item)}
                              >
                                <span>Dispense Medicine</span>
                                <ArrowRight size={13} />
                              </button>
                            ) : (
                              <button
                                type="button"
                                className="ws-btn ws-btn-secondary btn-view-dispensed"
                                onClick={() => setActiveDispenseItem(item)}
                              >
                                Open
                              </button>
                            )}
                          </div>
                        </article>
                      ))}
                    </div>
                  </>
                )}
              </section>
            </div>

            {/* APPOINTMENT REQUESTS INBOX */}
            {allowed.has("appointments.write") && (
              <AppointmentRequestInbox
                key={summary.scope.branchId ?? "all"}
                branchId={summary.scope.branchId ?? undefined}
              />
            )}

            {/* FULL DISPENSE MODAL */}
            {activeDispenseItem && (
              <PrescriptionDispenseModal
                item={activeDispenseItem}
                onClose={() => setActiveDispenseItem(null)}
                onDispensed={() => {
                  setActiveDispenseItem(null);
                  refreshDispense();
                }}
              />
            )}
          </>
        )}
      </div>
    </UnifiedWorkspaceShell>
  );
}
