"use client";
import {BsDate} from "@/components/bs-date";


import { csvCell } from "@/lib/csv";
import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  LayoutDashboard,
  Users,
  CalendarDays,
  ReceiptText,
  ChartNoAxesCombined,
  Settings2,
  Building2,
  LogOut,
  ArrowUpRight,
  ChevronRight,
  Menu,
  X,
  Download,
  Wallet,
  Clock3,
  ShieldCheck,
  UserPlus,
  Pencil,
  AlertTriangle,
  CheckCircle2,
  RotateCcw,
  CalendarPlus,
  Stethoscope,
  Calendar,
  FileCheck,
  PlusCircle,
  UserCheck,
  Pill,
  Maximize2,
} from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { useDemoSession } from "./demo-session";
import {
  clinicBranches,
  demoDay,
  demoDoctors,
  demoRoles,
  type DemoAppointment,
  type DemoInvoice,
  type WorkspaceSection,
} from "@/data/fixtures/workspace";

import type { AppointmentRequestRecord, PatientRecord, CreatePrescriptionInput } from "@/data/contracts/workspace";
import { PrescriptionEditor } from "./prescriptions";
import { useWorkspaceStore } from "./use-workspace-store";
import { RegisterPatientModal, EditPatientModal } from "./patient-modals";
import { RequestReviewModal } from "./request-review-modal";
import { ScheduleAppointmentModal, RescheduleAppointmentModal } from "./schedule-modal";
import {
  AddClinicalNoteModal,
  AddTreatmentPlanModal,
  AddDocumentModal,
} from "./clinical-modals";
import {
  OrgUnitsView,
  SystemSecurityView,
  UserManagementView,
  FollowUpsView,
  PrescriptionsView,
  PatientsServicesBillingView,
  ServicesMgmtView,
  ExpensesView,
} from "./pdf-modules";
import {
  due,
  financeSummary,
  initials,
  invoiceStatus,
  npr,
  totalPaid,
  workspaceScope,
} from "@/lib/workspace";
import { formatDate } from "@/lib/dates";
import {
  AppointmentTable,
  DetailDialog,
  Empty,
  InvoiceTable,
  Metric,
  PageHead,
  PanelHead,
  Person,
  SearchToolbar,
  Status,
  branchName,
  doctorName,
  findPatient,
} from "./components";
import { Overview } from "./overview";
import "./workspace.css";

export type Selection =
  | { type: "patient"; value: PatientRecord }
  | { type: "appointment"; value: DemoAppointment }
  | { type: "invoice"; value: DemoInvoice };

const navigation = [
  { id: "overview", name: "Dashboard", icon: LayoutDashboard },
  { id: "org-units", name: "Organizational Units", icon: Building2 },
  { id: "system-security", name: "System & Security", icon: ShieldCheck },
  { id: "user-management", name: "User Management", icon: UserCheck },
  { id: "patients", name: "Patients Directory", icon: Users },
  { id: "appointments", name: "Appointments", icon: CalendarDays },
  { id: "followups", name: "FollowUp Registration", icon: Clock3 },
  { id: "prescriptions", name: "Prescriptions", icon: Pill },
  { id: "billing", name: "Billing & Invoicing", icon: ReceiptText },
  { id: "services-mgmt", name: "Dental Services", icon: Stethoscope },
  { id: "expenses", name: "Expense Management", icon: Wallet },
  { id: "reports", name: "Reports & Analytics", icon: ChartNoAxesCombined },
  { id: "settings", name: "Settings & Access", icon: Settings2 },
] satisfies { id: WorkspaceSection; name: string; icon: LucideIcon }[];

export function Workspace({
  section,
  initialQuery,
}: {
  section: WorkspaceSection;
  initialQuery: string;
}) {
  const session = useDemoSession();
  const {
    state: storeState,
    attachPatientToBranch,
    updateAppointmentStatus,
    updateTreatmentPlanStatus,
    updateClinicalDocumentStatus,
    createDepartment,
    deleteDepartment,
    createEmploymentGroup,
    createEmploymentType,
    createEmployee,
    createFollowUp,
    completeFollowUp,
    createPrescription,
    createServiceCategory,
    setBranchPrice,
    createExpense,
    togglePermission,
    createInvoiceBill,
    recordPayment,
    reset: resetStore,
  } = useWorkspaceStore();
  const router = useRouter();
  const [menu, setMenu] = useState(false);
  const [search, setSearch] = useState(initialQuery);
  const [filter, setFilter] = useState("all");
  const [doctorFilter, setDoctorFilter] = useState("all");
  const [date, setDate] = useState(demoDay);
  const [period, setPeriod] = useState("week");
  const [selected, setSelected] = useState<Selection | null>(null);
  const [showRegisterModal, setShowRegisterModal] = useState(false);
  const [showScheduleModal, setShowScheduleModal] = useState(false);
  const [schedulePatientId, setSchedulePatientId] = useState<string>("");
  const [editingPatient, setEditingPatient] = useState<PatientRecord | null>(null);
  const [reschedulingAppointment, setReschedulingAppointment] = useState<DemoAppointment | null>(null);
  const [reviewingRequest, setReviewingRequest] = useState<AppointmentRequestRecord | null>(null);
  const [clinicalNotePatient, setClinicalNotePatient] = useState<PatientRecord | null>(null);
  const [treatmentPlanPatient, setTreatmentPlanPatient] = useState<PatientRecord | null>(null);
  const [documentPatient, setDocumentPatient] = useState<PatientRecord | null>(null);
  const [prescribingPatient, setPrescribingPatient] = useState<PatientRecord | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [patientTab, setPatientTab] = useState<
    "visits" | "treatment" | "documents" | "appointments" | "billing" | "prescriptions"
  >("visits");

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };
  const navigationRef = useRef<HTMLElement>(null);


  useEffect(() => {
    if (!menu) return;
    const sidebar = navigationRef.current;
    const previousFocus = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const controls = () =>
      [
        ...(sidebar?.querySelectorAll<HTMLElement>("a[href], button") ?? []),
      ].filter((element) => element.getClientRects().length);
    controls()[0]?.focus();
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setMenu(false);
      }
      if (event.key === "Tab") {
        const items = controls();
        const first = items[0];
        const last = items.at(-1);
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last?.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first?.focus();
        }
      }
    };
    const media = window.matchMedia("(max-width: 760px)");
    const closeOnDesktop = () => {
      if (!media.matches) setMenu(false);
    };
    document.addEventListener("keydown", handleKey);
    media.addEventListener("change", closeOnDesktop);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", handleKey);
      media.removeEventListener("change", closeOnDesktop);
      if (previousFocus?.isConnected) previousFocus.focus();
    };
  }, [menu]);
  if (!session.role)
    return (
      <main className="standalone">
        <Logo />
        <span className="eyebrow">DEMO WORKSPACE</span>
        <h1>Choose your workspace.</h1>
        <p>
          Select a sample account to explore. Refreshing resets demo access.
        </p>
        <Link href="/login" className="button">
          Choose a demo account <ArrowUpRight size={18} />
        </Link>
      </main>
    );

  const account = demoRoles[session.role];
  const data = workspaceScope(session.role, session.branch, storeState);
  const pendingRequests = data.requests.filter((r) => r.status === "pending");
  const canSeeMoney = account.sections.includes("billing");
  const canPrescribe = account.sections.includes("prescriptions");
  function savePrescription(input: CreatePrescriptionInput) {
    if (!canPrescribe || (data.branch !== "all" && input.branch !== data.branch))
      return { ok: false, error: "This account cannot add a prescription in this branch." };
    if (session.role === "doctor" && input.doctor !== demoDoctors.find((d) => d.id === "D1")?.name)
      return { ok: false, error: "Use your assigned doctor account." };
    const result = createPrescription(input);
    if (result.ok) showToast("Sample prescription saved to the patient record.");
    return result;
  }

  const allowed = account.sections.includes(section);
  const summary = financeSummary(data.invoices, demoDay, demoDay);
  const from = period === "today" ? demoDay : "2026-09-20";
  const report = financeSummary(data.invoices, from, demoDay);
  const query = search.toLowerCase().trim();
  const patients = data.patients.filter((patient) =>
    `${patient.name} ${patient.id} ${patient.phone}`
      .toLowerCase()
      .includes(query),
  );
  const appointments = data.appointments.filter(
    (appointment) =>
      appointment.date === date &&
      (filter === "all" || appointment.status === filter) &&
      (doctorFilter === "all" || appointment.doctor === doctorFilter) &&
      `${findPatient(appointment.patient).name} ${appointment.id} ${appointment.service} ${doctorName(appointment.doctor)}`
        .toLowerCase()
        .includes(query),
  );

  const invoices = data.invoices.filter(
    (invoice) =>
      (filter === "all" || invoiceStatus(invoice) === filter) &&
      `${invoice.id} ${findPatient(invoice.patient).name}`
        .toLowerCase()
        .includes(query),
  );
  const visibleBranches = clinicBranches.filter(
    (branch) => data.branch === "all" || branch.id === data.branch,
  );

  function changeBranch(value: string) {
    session.setBranch(value);
    setSelected(null);
    setPrescribingPatient(null);
    setFilter("all");
    setSearch("");
  }
  function exportReport() {
    const rows = [
      [
        "Branch",
        "From",
        "To",
        "Invoiced NPR",
        "Collected NPR",
        "Outstanding NPR",
      ],
      ...visibleBranches.map((branch) => {
        const values = financeSummary(
          data.invoices.filter((invoice) => invoice.branch === branch.id),
          from,
          demoDay,
        );
        return [
          branch.name,
          from,
          demoDay,
          values.invoiced / 100,
          values.collected / 100,
          values.outstanding / 100,
        ];
      }),
    ];
    const csv = rows
      .map((row) =>
        row.map(csvCell).join(","),
      )
      .join("\r\n");
    const url = URL.createObjectURL(
      new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8" }),
    );
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "ale-dental-demo-report.csv";
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return (
    <div className={`workspace-shell ${menu ? "ws-menu-open" : ""}`}>
      <a href="#workspace-main" className="skip-link">
        Skip to workspace
      </a>
      {menu && (
        <button
          className="ws-menu-backdrop"
          onClick={() => setMenu(false)}
          aria-label="Close navigation backdrop"
        />
      )}
      <aside
        className="ws-sidebar"
        ref={navigationRef}
        id="workspace-navigation"
        role={menu ? "dialog" : undefined}
        aria-modal={menu || undefined}
        aria-label={menu ? "Workspace navigation" : undefined}
      >
        <div className="ws-sidebar-brand">
          <Logo light />
          <button
            className="ws-mobile-close ws-icon-button"
            onClick={() => setMenu(false)}
            aria-label="Close navigation"
          >
            <X size={19} />
          </button>
        </div>
        <div className="ws-organisation">
          <span className="ws-org-icon">
            <Building2 size={18} />
          </span>
          <div>
            <strong>Ale Dental network</strong>
            <small>
              {account.central
                ? "Central workspace"
                : `${branchName(data.branch)} workspace`}
            </small>
          </div>
        </div>
        <span className="ws-nav-label">WORKSPACE</span>
        <nav aria-label="Workspace navigation">
          {navigation
            .filter((item) => account.sections.includes(item.id))
            .map((item) => (
              <Link
                href={item.id === "overview" ? "/app" : `/app/${item.id}`}
                key={item.id}
                aria-current={section === item.id ? "page" : undefined}
              >
                <item.icon size={18} />
                {item.name}
                {item.id === "appointments" && (
                  <span className="ws-nav-count">
                    {data.appointments.length}
                    {pendingRequests.length > 0 && ` (${pendingRequests.length} req)`}
                  </span>
                )}

              </Link>
            ))}
        </nav>
        <div className="ws-sidebar-bottom">
          <div className="ws-demo-card">
            <span className="ws-demo-dot" />
            <strong>Your new workspace</strong>
            <p>
              Explore sample records.
              <br />
              No live patient information.
            </p>
            <Link href="/">
              View public website <ArrowUpRight size={13} />
            </Link>
          </div>
          <div className="ws-account">
            <span className="ws-avatar">{initials(account.name)}</span>
            <div>
              <strong>{account.name.split(" ·")[0]}</strong>
              <small>{account.title}</small>
            </div>
            <button
              onClick={() => {
                session.signOut();
                router.push("/login");
              }}
              className="ws-icon-button"
              aria-label="Sign out"
            >
              <LogOut size={17} />
            </button>
          </div>
        </div>
      </aside>
      <div className="ws-main" inert={menu}>
        <header className="ws-topbar">
          <div className="ws-topbar-left">
            <button
              className="ws-menu-toggle ws-icon-button"
              onClick={() => setMenu(!menu)}
              aria-label="Open workspace navigation"
              aria-expanded={menu}
              aria-controls="workspace-navigation"
            >
              <Menu size={20} />
            </button>
            <span className="ws-breadcrumb">
              Workspace <ChevronRight size={13} />
              <strong>
                {navigation.find((item) => item.id === section)?.name}
              </strong>
            </span>
          </div>
          <div className="ws-topbar-actions">
            <button
              className="button button-small ws-top-reg-btn"
              onClick={() => setShowRegisterModal(true)}
              title="Instant Patient Online / Walk-in Registration (PDF Feature)"
            >
              <UserPlus size={15} /> Add New Registrations
            </button>
            <button
              className="ws-icon-button"
              onClick={() => {
                if (!document.fullscreenElement) {
                  document.documentElement.requestFullscreen().catch(() => {});
                } else {
                  document.exitFullscreen().catch(() => {});
                }
              }}
              title="Toggle Fullscreen"
              aria-label="Toggle Fullscreen"
            >
              <Maximize2 size={16} />
            </button>
            <span className="ws-demo-label">
              <span />
              Demo workspace
            </span>
            {account.central ? (
              <label className="ws-branch-picker">
                <Building2 size={15} />
                <select
                  aria-label="Branch scope"
                  value={data.branch}
                  onChange={(event) => changeBranch(event.target.value)}
                >
                  <option value="all">All branches</option>
                  {clinicBranches.map((branch) => (
                    <option value={branch.id} key={branch.id}>
                      {branch.name}
                    </option>
                  ))}
                </select>
              </label>
            ) : (
              <span className="ws-fixed-branch">
                <Building2 size={15} />
                {branchName(data.branch)}
              </span>
            )}
            <span className="ws-avatar small">{initials(account.name)}</span>
          </div>
        </header>
        <main className="ws-content" id="workspace-main">
          {!allowed ? (
            <div className="ws-forbidden">
              <ShieldCheck size={32} />
              <h1>This view belongs to another role.</h1>
              <p>Your demo account can use the pages shown in the sidebar.</p>
              <Link className="button" href="/app">
                Return to overview
              </Link>
            </div>
          ) : (
            <>
              {section === "overview" && (
                <>
                  <PageHead
                    eyebrow={
                      account.central
                        ? "YOUR CLINIC NETWORK"
                        : "YOUR BRANCH WORKSPACE"
                    }
                    title={`Welcome back, ${account.name.replace("Dr. ", "").split(" ")[0]}.`}
                    description="A little clarity for the day ahead."
                  >
                    <span className="ws-date-chip">
                      <CalendarDays size={15} />
                      26 Sep 2026<span>Sample day</span>
                    </span>
                  </PageHead>
                  <Overview
                    data={data}
                    role={session.role}
                    accountName={account.name}
                    qualifications={account.qualifications}
                    canSeeMoney={canSeeMoney}
                    canSeeSchedule={account.sections.includes("appointments")}
                    onSelect={setSelected}
                    onReviewRequest={(req) => setReviewingRequest(req)}
                    onBookNew={() => setShowScheduleModal(true)}
                    onAddPrescription={() => router.push("/app/prescriptions")}
                    onAddClinicalNote={(patient) => setClinicalNotePatient(patient)}
                  />
                </>
              )}
              {section === "patients" && (
                <>
                  <PageHead
                    eyebrow="PEOPLE AT THE CENTRE"
                    title="Patient directory"
                    description="One identity. A connected journey of care."
                  >
                    <div style={{ display: "flex", gap: "10px", alignItems: "center" }}>
                      <span className="ws-count-chip">
                        {data.patients.length} patients
                      </span>
                      <button
                        className="button button-small"
                        onClick={() => setShowRegisterModal(true)}
                      >
                        <UserPlus size={15} /> Register patient
                      </button>
                    </div>
                  </PageHead>
                  <SearchToolbar
                    search={search}
                    setSearch={setSearch}
                    placeholder="Search name, patient ID, or phone"
                  />
                  <section className="ws-panel">
                    <PanelHead
                      title="All patients"
                      subtitle={`${patients.length} records · ${branchName(data.branch)}`}
                    />
                    <div className="ws-table-wrap">
                      <table className="ws-table">
                        <thead>
                          <tr>
                            <th>Patient</th>
                            <th>Contact</th>
                            <th>Branch</th>
                            <th>Age</th>
                            <th>Last visit</th>
                            <th>
                              <span className="sr-only">Actions</span>
                            </th>
                          </tr>
                        </thead>
                        <tbody>
                          {patients.map((patient) => (
                            <tr key={patient.id}>
                              <td>
                                <Person patient={patient} />
                                {Boolean((patient as PatientRecord).medicalAlerts) && (
                                  <span className="ws-badge-alert" style={{ marginTop: "4px" }}>
                                    <AlertTriangle size={11} /> {(patient as PatientRecord).medicalAlerts}
                                  </span>
                                )}

                              </td>
                              <td>{patient.phone}</td>
                              <td>
                                {patient.branches
                                  .filter(
                                    (b: string) =>
                                      data.branch === "all" ||
                                      b === data.branch,
                                  )
                                  .map(branchName)
                                  .join(", ")}
                              </td>

                              <td>{patient.age} years</td>
                              <td>{formatDate(patient.lastVisit)}</td>
                              <td>
                                {canPrescribe && <button className="button button-outline button-small" aria-label={`Add prescription for ${patient.name}`} onClick={() => setPrescribingPatient(patient as PatientRecord)}><Pill size={14} /> Add prescription</button>}
                                <button
                                  className="ws-row-action"
                                  aria-label={`Open patient ${patient.name}`}
                                  onClick={() =>
                                    setSelected({
                                      type: "patient",
                                      value: patient as PatientRecord,
                                    })
                                  }
                                >
                                  <ArrowUpRight size={17} />
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                      {!patients.length && (
                        <Empty text="No patients match your search." />
                      )}
                    </div>
                  </section>
                </>
              )}
              {section === "appointments" && (
                <>
                  <PageHead
                    eyebrow="A CLEARER DAILY ROUTINE"
                    title="Appointments"
                    description="See who’s arriving, who’s ready, and what’s next."
                  >
                    <div style={{ display: "flex", gap: "10px", alignItems: "center", flexWrap: "wrap" }}>
                      <label className="ws-date-picker">
                        <CalendarDays size={16} />
                        <BsDate
                          type="date"
                          aria-label="Appointment date"
                          value={date}
                          onChange={(event) => setDate(event.target.value)}
                        />
                      </label>
                      <button
                        className="button button-small"
                        onClick={() => {
                          setSchedulePatientId("");
                          setShowScheduleModal(true);
                        }}
                      >
                        <CalendarPlus size={15} /> Schedule appointment
                      </button>
                    </div>
                  </PageHead>

                  {pendingRequests.length > 0 && (
                    <section
                      className="ws-panel"
                      style={{
                        marginBottom: "20px",
                        border: "1px solid #fed7aa",
                        background: "#fffdfa",
                      }}
                    >
                      <PanelHead
                        title={`Online booking requests (${pendingRequests.length})`}
                        subtitle="Public requests submitted via website awaiting review"
                      />
                      <div className="ws-table-wrap">
                        <table className="ws-table">
                          <thead>
                            <tr>
                              <th>Reference / Patient</th>
                              <th>Contact</th>
                              <th>Service</th>
                              <th>Preferred Date & Time</th>
                              <th>Branch</th>
                              <th>Actions</th>
                            </tr>
                          </thead>
                          <tbody>
                            {pendingRequests.map((req) => (
                              <tr key={req.id}>
                                <td>
                                  <strong>{req.reference}</strong>
                                  <small>{req.patientName}</small>
                                </td>
                                <td>{req.patientPhone}</td>
                                <td>{req.service}</td>
                                <td>
                                  {req.preferredDate} · {req.preferredTime}
                                </td>
                                <td>{branchName(req.branch)}</td>
                                <td>
                                  <button
                                    className="button button-small"
                                    onClick={() => setReviewingRequest(req)}
                                  >
                                    Review & Confirm
                                  </button>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </section>
                  )}

                  <SearchToolbar
                    search={search}
                    setSearch={setSearch}
                    placeholder="Search patient, doctor, or treatment"
                  >
                    <select
                      aria-label="Filter by dentist"
                      value={doctorFilter}
                      onChange={(event) => setDoctorFilter(event.target.value)}
                    >
                      <option value="all">All dentists</option>
                      {demoDoctors
                        .filter(
                          (d) => data.branch === "all" || d.branch === data.branch,
                        )
                        .map((doc) => (
                          <option key={doc.id} value={doc.id}>
                            {doc.name}
                          </option>
                        ))}
                    </select>
                    <select
                      aria-label="Appointment status"
                      value={filter}
                      onChange={(event) => setFilter(event.target.value)}
                    >
                      <option value="all">All statuses</option>

                      {[
                        "Requested",
                        "Confirmed",
                        "Checked in",
                        "In treatment",
                        "Completed",
                      ].map((status) => (
                        <option key={status}>{status}</option>
                      ))}
                    </select>
                  </SearchToolbar>
                  <section className="ws-panel">
                    <PanelHead
                      title="Daily schedule"
                      subtitle={`${appointments.length} appointments · ${date ? formatDate(date) : "Choose a date"} · Nepal time`}
                    />
                    <AppointmentTable
                      rows={appointments}
                      onOpen={(value) =>
                        setSelected({ type: "appointment", value })
                      }
                    />
                  </section>
                </>
              )}

              {section === "billing" && (
                <>
                  <PageHead
                    eyebrow="A CLEAR VIEW OF YOUR NUMBERS"
                    title="Billing & payments"
                    description="Keep collections and remaining balances in one place."
                  />
                  <PatientsServicesBillingView
                    key={data.branch}
                    invoices={data.invoices}
                    patients={data.patients}
                    branch={data.branch}
                    serviceCategories={data.serviceCategories}
                    branchPrices={data.branchPrices}
                    onRecordPayment={(invId, amount, method, paymentDate, requestId) => {
                      if (!canSeeMoney || !data.invoices.some(i => i.id === invId)) return { ok: false, error: "Invoice is outside your branch access." };
                      const result = recordPayment(invId, amount, method, paymentDate, requestId);
                      if (result.ok) showToast("Sample payment recorded.");
                      return result;
                    }}
                    onCreateBill={(bill) => {
                      if (!canSeeMoney || (data.branch !== "all" && bill.branch !== data.branch)) return { ok: false, error: "This branch is outside your access." };
                      const result = createInvoiceBill(bill);
                      if (result.ok) showToast("Sample invoice created.");
                      return result;
                    }}
                  />
                  <div className="ws-stats three" style={{ marginTop: "24px" }}>
                    <Metric
                      label="Total invoiced"
                      value={npr(
                        data.invoices.reduce(
                          (sum, invoice) => sum + invoice.total,
                          0,
                        ),
                      )}
                      note="All sample invoices"
                      icon={<ReceiptText size={18} />}
                    />
                    <Metric
                      label="Payments received"
                      value={npr(
                        data.invoices.reduce(
                          (sum, invoice) => sum + totalPaid(invoice),
                          0,
                        ),
                      )}
                      note="All recorded sample payments"
                      icon={<Wallet size={18} />}
                    />
                    <Metric
                      label="Outstanding balance"
                      value={npr(summary.outstanding)}
                      note="As of the sample day"
                      icon={<Clock3 size={18} />}
                      accent
                    />
                  </div>
                  <SearchToolbar
                    search={search}
                    setSearch={setSearch}
                    placeholder="Search invoice number or patient"
                  >
                    <select
                      aria-label="Invoice status"
                      value={filter}
                      onChange={(event) => setFilter(event.target.value)}
                    >
                      <option value="all">All statuses</option>
                      {["Paid", "Partial", "Unpaid"].map((status) => (
                        <option key={status}>{status}</option>
                      ))}
                    </select>
                  </SearchToolbar>
                  <section className="ws-panel">
                    <PanelHead
                      title="Invoices"
                      subtitle={`${invoices.length} records · ${branchName(data.branch)}`}
                    />
                    <InvoiceTable
                      rows={invoices}
                      onOpen={(value) =>
                        setSelected({ type: "invoice", value })
                      }
                    />
                  </section>
                </>
              )}
              {section === "reports" && (
                <>
                  <PageHead
                    eyebrow="THE BIGGER PICTURE"
                    title="Practice reports"
                    description="Consistent numbers across your clinic network."
                  >
                    <button
                      className="button button-small"
                      onClick={exportReport}
                    >
                      <Download size={16} />
                      Export CSV
                    </button>
                  </PageHead>
                  <div className="ws-report-period">
                    <label>
                      Reporting period{" "}
                      <select
                        value={period}
                        onChange={(event) => setPeriod(event.target.value)}
                      >
                        <option value="week">20–26 September 2026</option>
                        <option value="today">26 September 2026 only</option>
                      </select>
                    </label>
                    <span>Outstanding balance is as of 26 September.</span>
                  </div>
                  <div className="ws-stats three">
                    <Metric
                      label="Amount invoiced"
                      value={npr(report.invoiced)}
                      note="By invoice date in selected period"
                      icon={<ReceiptText size={18} />}
                    />
                    <Metric
                      label="Collections"
                      value={npr(report.collected)}
                      note="By payment date in selected period"
                      icon={<Wallet size={18} />}
                    />
                    <Metric
                      label="Outstanding"
                      value={npr(report.outstanding)}
                      note="Unpaid amount as of end date"
                      icon={<Clock3 size={18} />}
                      accent
                    />
                  </div>
                  <section className="ws-panel">
                    <PanelHead
                      title="Branch comparison"
                      subtitle={`${formatDate(from)} – ${formatDate(demoDay)}`}
                    />
                    <div className="ws-table-wrap">
                      <table className="ws-table">
                        <thead>
                          <tr>
                            <th>Branch</th>
                            <th>Patients</th>
                            <th>Invoiced</th>
                            <th>Collected</th>
                            <th>Outstanding</th>
                          </tr>
                        </thead>
                        <tbody>
                          {visibleBranches.map((branch) => {
                            const figures = financeSummary(
                              data.invoices.filter(
                                (invoice) => invoice.branch === branch.id,
                              ),
                              from,
                              demoDay,
                            );
                            return (
                              <tr key={branch.id}>
                                <td>
                                  <strong>{branch.name}</strong>
                                </td>
                                <td>
                                  {
                                    data.patients.filter((patient) =>
                                      patient.branches.includes(branch.id),
                                    ).length
                                  }
                                </td>
                                <td>{npr(figures.invoiced)}</td>
                                <td>{npr(figures.collected)}</td>
                                <td>{npr(figures.outstanding)}</td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                    <p className="ws-table-note">
                      Branch patient counts are registrations. A patient
                      registered at two branches is counted once in the
                      organisation’s unique total.
                    </p>
                  </section>
                </>
              )}
              {section === "settings" && (
                <>
                  <PageHead
                    eyebrow="YOUR WORKSPACE, EXPLAINED"
                    title="Settings & access"
                    description="Understand the account and branch you’re exploring."
                  />
                  <div className="ws-settings-grid">
                    <section className="ws-panel">
                      <PanelHead
                        title="Your sample account"
                        subtitle="Separate identities. Clear responsibility."
                      />
                      <dl className="ws-settings-list">
                        <div>
                          <dt>Display name</dt>
                          <dd>{account.name}</dd>
                        </div>
                        <div>
                          <dt>Role</dt>
                          <dd>{account.title}</dd>
                        </div>
                        <div>
                          <dt>Access scope</dt>
                          <dd>
                            {account.central
                              ? "All branches"
                              : branchName(data.branch)}
                          </dd>
                        </div>
                        <div>
                          <dt>Session</dt>
                          <dd>Demo · resets on refresh</dd>
                        </div>
                      </dl>
                    </section>
                    <section className="ws-panel">
                      <PanelHead
                        title="How access will work"
                        subtitle="Planned production behaviour"
                      />
                      <div className="ws-settings-copy">
                        <ShieldCheck size={30} />
                        <p>
                          Each person signs in with their own account. The
                          backend checks their role and branch before returning
                          or changing a record.
                        </p>
                        <p>
                          Super Admin and Admin Assistant have equivalent
                          central access. Branch accounts stay within their own
                          branch.
                        </p>
                        <strong>
                          This preview only simulates those views. It is not
                          authentication or security.
                        </strong>
                      </div>
                    </section>
                    <section className="ws-panel">
                      <PanelHead
                        title="Demo data controls"
                        subtitle="Reset or refresh state"
                      />
                      <div style={{ padding: "0 24px 24px" }}>
                        <p style={{ fontSize: "12px", color: "#627694", marginBottom: "14px" }}>
                          Reset all patients, appointments, and requests back to default initial fixtures.
                        </p>
                        <button
                          type="button"
                          className="button button-outline button-small"
                          onClick={() => {
                            resetStore();
                            showToast("Workspace demo data has been reset to defaults.");
                          }}
                        >
                          <RotateCcw size={14} /> Reset demo state
                        </button>
                      </div>
                    </section>
                  </div>
                </>
              )}

              {section === "org-units" && (
                <>
                  <PageHead
                    eyebrow="FACILITIES & DEPARTMENTS"
                    title="Organizational Units"
                    description="Clinical departments, hospital branches, and sister healthcare facilities."
                  />
                  <OrgUnitsView
                    departments={data.departments}
                    branch={data.branch}
                    onCreateDepartment={(input) => {
                      createDepartment(input);
                      showToast("Department created successfully.");
                    }}
                    onDeleteDepartment={(id) => {
                      deleteDepartment(id);
                      showToast("Department deleted.");
                    }}
                  />
                </>
              )}

              {section === "system-security" && (
                <>
                  <PageHead
                    eyebrow="ACCESS CONTROL & GOVERNANCE"
                    title="System & Security"
                    description="Role management and permission matrix across operational modules."
                  />
                  <SystemSecurityView
                    permissions={data.permissions}
                    onTogglePermission={(id, field) => {
                      togglePermission(id, field);
                    }}
                  />
                </>
              )}

              {section === "user-management" && (
                <>
                  <PageHead
                    eyebrow="STAFF DIRECTORY & CREDENTIALS"
                    title="User Management"
                    description="Doctors, clinical employees, employment groups & contract types."
                  />
                  <UserManagementView
                    employees={data.employees}
                    employmentGroups={data.employmentGroups}
                    employmentTypes={data.employmentTypes}
                    branch={data.branch}
                    onCreateEmployee={(input) => {
                      createEmployee(input);
                      showToast("Employee record created.");
                    }}
                    onCreateGroup={(input) => {
                      createEmploymentGroup(input);
                      showToast("Employment group added.");
                    }}
                    onCreateType={(input) => {
                      createEmploymentType(input);
                      showToast("Employment type added.");
                    }}
                  />
                </>
              )}

              {section === "followups" && (
                <>
                  <PageHead
                    eyebrow="POST-TREATMENT CONTINUITY"
                    title="Patients FollowUp Registration"
                    description="Healing reviews, suture removals, and clinical follow-up visits."
                  />
                  <FollowUpsView
                    followUps={data.followUps}
                    branch={data.branch}
                    patients={data.patients}
                    onCompleteFollowUp={(id) => {
                      completeFollowUp(id);
                      showToast("Follow-up marked completed.");
                    }}
                    onCreateFollowUp={(input) => {
                      createFollowUp(input);
                      showToast("Follow-up registered successfully.");
                    }}
                  />
                </>
              )}

              {section === "prescriptions" && (
                <>
                  <PageHead
                    eyebrow="CLINICAL PHARMACOTHERAPY"
                    title="Prescriptions Management"
                    description="Doctor prescription orders, dosages, and patient instructions."
                  />
                  <PrescriptionsView
                    key={data.branch}
                    prescriptions={data.prescriptions}
                    branch={data.branch}
                    patients={data.patients}
                    onCreatePrescription={savePrescription}
                    currentDoctorId={session.role === "doctor" ? "D1" : undefined}
                  />
                </>
              )}

              {section === "services-mgmt" && (
                <>
                  <PageHead
                    eyebrow="CLINICAL CATALOG & TARIFFS"
                    title="Dental Services Management"
                    description="Services categories, tariff codes, and standard procedure fees."
                  />
                  <ServicesMgmtView
                    key={data.branch}
                    branch={data.branch}
                    canCreateService={account.central}
                    branchPrices={data.branchPrices}
                    serviceCategories={data.serviceCategories}
                    onSetPrice={(branch, id, amount) => {
                      if (!account.sections.includes("services-mgmt") || (data.branch !== "all" && branch !== data.branch)) return { ok: false, error: "You cannot change prices in this branch." };
                      const result = setBranchPrice(branch, id, amount);
                      if (result.ok) showToast("Branch price updated for future invoices.");
                      return result;
                    }}
                    onCreateServiceCategory={(input) => {
                      if (!account.central) return { ok: false, error: "Only central administrators can add shared service definitions." };
                      const result = createServiceCategory(input);
                      if (result.ok) showToast("Service added. Set its branch prices next.");
                      return result;
                    }}
                  />
                </>
              )}

              {section === "expenses" && (
                <>
                  <PageHead
                    eyebrow="FINANCIAL OUTLAYS"
                    title="Clinic Expense Management"
                    description="Consumables, dental laboratory orders, sterilization & operating expenses."
                  />
                  <ExpensesView
                    expenses={data.expenses}
                    branch={data.branch}
                    onCreateExpense={(input) => {
                      createExpense(input);
                      showToast("Expense record recorded.");
                    }}
                  />
                </>
              )}
            </>
          )}
          <footer className="ws-footer">
            <span>
              <span className="ws-demo-dot" />
              Sample records · Changes reset on reload
            </span>
            <span>Asia/Kathmandu · No live patient data</span>
          </footer>
        </main>
      </div>
      {selected && (
        <DetailDialog
          title={
            selected.type === "patient"
              ? "Patient overview"
              : selected.type === "appointment"
                ? "Appointment details"
                : "Invoice details"
          }
          onClose={() => setSelected(null)}
        >
          {selected.type === "patient" ? (
            <>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "flex-start",
                  gap: "12px",
                  marginBottom: "16px",
                  flexWrap: "wrap",
                }}
              >
                <Person patient={selected.value} />
                <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                  <button
                    className="button button-outline button-small"
                    onClick={() => {
                      setEditingPatient(selected.value);
                    }}
                  >
                    <Pencil size={13} /> Edit details
                  </button>
                  <button
                    className="button button-small"
                    onClick={() => {
                      setSchedulePatientId(selected.value.id);
                      setShowScheduleModal(true);
                    }}
                  >
                    <CalendarPlus size={13} /> Book visit
                  </button>
                  {data.branch !== "all" &&
                    !selected.value.branches.includes(data.branch) && (
                      <button
                        className="button button-small"
                        onClick={() => {
                          attachPatientToBranch(selected.value.id, data.branch);
                          showToast(
                            `Patient registered at ${branchName(data.branch)}.`,
                          );
                        }}
                      >
                        <Building2 size={13} /> Add to {branchName(data.branch)}
                      </button>
                    )}
                </div>
              </div>

              {selected.value.medicalAlerts && (
                <div
                  className="ws-alert-banner warning"
                  style={{ marginBottom: "16px", padding: "10px 14px" }}
                >
                  <div className="ws-alert-icon">
                    <AlertTriangle size={16} />
                  </div>
                  <div className="ws-alert-content">
                    <strong>Medical alert:</strong> {selected.value.medicalAlerts}
                  </div>
                </div>
              )}

              <dl className="review-details">
                <div>
                  <dt>Patient ID</dt>
                  <dd>{selected.value.id}</dd>
                </div>
                <div>
                  <dt>Phone</dt>
                  <dd>{selected.value.phone}</dd>
                </div>
                <div>
                  <dt>Age / Gender</dt>
                  <dd>
                    {selected.value.age} years ·{" "}
                    {selected.value.gender || "Unspecified"}
                  </dd>
                </div>
                <div>
                  <dt>Address</dt>
                  <dd>{selected.value.address || "Not recorded"}</dd>
                </div>
                <div>
                  <dt>Registered branches</dt>
                  <dd>
                    {selected.value.branches.map(branchName).join(", ")}
                  </dd>
                </div>
                <div>
                  <dt>Last visit</dt>
                  <dd>{formatDate(selected.value.lastVisit)}</dd>
                </div>
              </dl>

              <div className="ws-dialog-tabs" style={{ marginTop: "20px" }}>
                {canPrescribe && <button type="button" className={`ws-dialog-tab ${patientTab === "prescriptions" ? "active" : ""}`} onClick={() => setPatientTab("prescriptions")}>Prescriptions ({data.prescriptions.filter((rx) => rx.patientId === selected.value.id).length})</button>}
                <button
                  type="button"
                  className={`ws-dialog-tab ${patientTab === "visits" ? "active" : ""}`}
                  onClick={() => setPatientTab("visits")}
                >
                  Visits & Notes (
                  {
                    data.notes.filter((n) => n.patientId === selected.value.id).length
                  }
                  )
                </button>
                <button
                  type="button"
                  className={`ws-dialog-tab ${patientTab === "treatment" ? "active" : ""}`}
                  onClick={() => setPatientTab("treatment")}
                >
                  Treatment plans (
                  {
                    data.treatmentPlans.filter((t) => t.patientId === selected.value.id).length
                  }
                  )
                </button>
                <button
                  type="button"
                  className={`ws-dialog-tab ${patientTab === "documents" ? "active" : ""}`}
                  onClick={() => setPatientTab("documents")}
                >
                  Tests & Docs (
                  {
                    data.documents.filter((d) => d.patientId === selected.value.id).length
                  }
                  )
                </button>
                <button
                  type="button"
                  className={`ws-dialog-tab ${patientTab === "appointments" ? "active" : ""}`}
                  onClick={() => setPatientTab("appointments")}
                >
                  Appointments (
                  {
                    data.appointments.filter(
                      (item) => item.patient === selected.value.id,
                    ).length
                  }
                  )
                </button>
                <button
                  type="button"
                  className={`ws-dialog-tab ${patientTab === "billing" ? "active" : ""}`}
                  onClick={() => setPatientTab("billing")}
                >
                  Invoices & Balances (
                  {
                    data.invoices.filter(
                      (item) => item.patient === selected.value.id,
                    ).length
                  }
                  )
                </button>
              </div>

              {patientTab === "prescriptions" && canPrescribe ? (
                <PrescriptionsView key={`${selected.value.id}-${data.branch}`} prescriptions={data.prescriptions} patients={data.patients} patientId={selected.value.id} branch={data.branch} currentDoctorId={session.role === "doctor" ? "D1" : undefined} onCreatePrescription={savePrescription} />
              ) : patientTab === "visits" ? (
                <div>
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      marginBottom: "14px",
                      gap: "10px",
                      flexWrap: "wrap",
                    }}
                  >
                    <span style={{ fontSize: "12px", color: "#64748B" }}>
                      Chronological clinical examination & encounter records
                    </span>
                    <button
                      type="button"
                      className="button button-small"
                      onClick={() => setClinicalNotePatient(selected.value)}
                    >
                      <Stethoscope size={13} /> Add visit note
                    </button>
                  </div>
                  {data.notes
                    .filter((n) => n.patientId === selected.value.id)
                    .map((note) => (
                      <div className="ws-clinical-card" key={note.id}>
                        <div className="ws-clinical-header">
                          <div>
                            <h4>{note.title}</h4>
                            <small>
                              {formatDate(note.date)} · {doctorName(note.doctor)} ·{" "}
                              {branchName(note.branch)}
                            </small>
                          </div>
                          <span className="ws-badge-alert" style={{ background: "#ecfdf5", color: "#065f46", borderColor: "#a7f3d0" }}>
                            Verified encounter
                          </span>
                        </div>
                        <div className="ws-clinical-grid">
                          {note.chiefComplaint && (
                            <div className="ws-clinical-field">
                              <strong>Chief complaint</strong>
                              <span>{note.chiefComplaint}</span>
                            </div>
                          )}
                          {note.diagnosis && (
                            <div className="ws-clinical-field">
                              <strong>Diagnosis</strong>
                              <span>{note.diagnosis}</span>
                            </div>
                          )}
                          {note.clinicalFindings && (
                            <div className="ws-clinical-field">
                              <strong>Examination findings</strong>
                              <span>{note.clinicalFindings}</span>
                            </div>
                          )}
                          {note.procedurePerformed && (
                            <div className="ws-clinical-field">
                              <strong>Procedure performed</strong>
                              <span>{note.procedurePerformed}</span>
                            </div>
                          )}
                          {note.prescriptions && (
                            <div className="ws-clinical-field">
                              <strong>Prescription & home advice</strong>
                              <span>{note.prescriptions}</span>
                            </div>
                          )}
                          {note.nextVisitDate && (
                            <div className="ws-clinical-field">
                              <strong>Recall / Next visit</strong>
                              <span>{formatDate(note.nextVisitDate)}</span>
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  {!data.notes.filter((n) => n.patientId === selected.value.id).length && (
                    <p className="ws-dialog-note">
                      No clinical notes recorded in this branch view yet.
                    </p>
                  )}
                </div>
              ) : patientTab === "treatment" ? (
                <div>
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      marginBottom: "14px",
                      gap: "10px",
                      flexWrap: "wrap",
                    }}
                  >
                    <span style={{ fontSize: "12px", color: "#64748B" }}>
                      Treatment planning, estimated fees, and stage tracking
                    </span>
                    <button
                      type="button"
                      className="button button-small"
                      onClick={() => setTreatmentPlanPatient(selected.value)}
                    >
                      <PlusCircle size={13} /> Propose treatment
                    </button>
                  </div>

                  {(() => {
                    const plans = data.treatmentPlans.filter(
                      (t) => t.patientId === selected.value.id,
                    );
                    const proposed = plans.filter((t) => t.status !== "Completed");
                    const completed = plans.filter((t) => t.status === "Completed");
                    const totalEstimated = plans.reduce(
                      (sum, item) => sum + item.estimatedCost * 100,
                      0,
                    );
                    const completedTotal = completed.reduce(
                      (sum, item) => sum + item.estimatedCost * 100,
                      0,
                    );

                    return (
                      <>
                        <div className="ws-treatment-summary">
                          <div>
                            <span style={{ color: "#64748B" }}>Total estimated plan: </span>
                            <strong>{npr(totalEstimated)}</strong>
                          </div>
                          <div>
                            <span style={{ color: "#64748B" }}>Completed care: </span>
                            <strong style={{ color: "#059669" }}>{npr(completedTotal)}</strong>
                          </div>
                        </div>

                        <h4
                          style={{
                            fontSize: "12px",
                            textTransform: "uppercase",
                            letterSpacing: "0.5px",
                            color: "#64748B",
                            margin: "14px 0 8px",
                          }}
                        >
                          Active & Proposed Items ({proposed.length})
                        </h4>
                        {proposed.map((item) => (
                          <div className="ws-treatment-item" key={item.id}>
                            <div className="ws-treatment-info">
                              <div>
                                {item.toothNumber && (
                                  <span className="ws-tooth-badge">
                                    Tooth {item.toothNumber}
                                  </span>
                                )}
                                <strong>{item.procedure}</strong>
                              </div>
                              <small>
                                Proposed: {formatDate(item.dateProposed)} ·{" "}
                                {doctorName(item.doctor)} · Est:{" "}
                                {npr(item.estimatedCost * 100)}
                                {item.notes && ` · Note: ${item.notes}`}
                              </small>
                            </div>
                            <div className="ws-treatment-actions">
                              <Status value={item.status} />
                              {item.status === "Proposed" && (
                                <button
                                  type="button"
                                  className="button button-outline button-small"
                                  onClick={() => {
                                    updateTreatmentPlanStatus(item.id, "Accepted");
                                    showToast("Treatment item marked accepted.");
                                  }}
                                >
                                  Accept
                                </button>
                              )}
                              <button
                                type="button"
                                className="button button-small"
                                onClick={() => {
                                  updateTreatmentPlanStatus(item.id, "Completed");
                                  showToast("Treatment marked completed.");
                                }}
                              >
                                Mark completed
                              </button>
                            </div>
                          </div>
                        ))}
                        {!proposed.length && (
                          <p className="ws-dialog-note">
                            No active proposed treatments.
                          </p>
                        )}

                        {completed.length > 0 && (
                          <>
                            <h4
                              style={{
                                fontSize: "12px",
                                textTransform: "uppercase",
                                letterSpacing: "0.5px",
                                color: "#64748B",
                                margin: "18px 0 8px",
                              }}
                            >
                              Completed Procedures ({completed.length})
                            </h4>
                            {completed.map((item) => (
                              <div
                                className="ws-treatment-item completed"
                                key={item.id}
                              >
                                <div className="ws-treatment-info">
                                  <div>
                                    {item.toothNumber && (
                                      <span className="ws-tooth-badge">
                                        Tooth {item.toothNumber}
                                      </span>
                                    )}
                                    <strong>{item.procedure}</strong>
                                  </div>
                                  <small>
                                    Done:{" "}
                                    {formatDate(
                                      item.dateCompleted || item.dateProposed,
                                    )}{" "}
                                    · {doctorName(item.doctor)} · Fee:{" "}
                                    {npr(item.estimatedCost * 100)}
                                  </small>
                                </div>
                                <Status value="Completed" />
                              </div>
                            ))}
                          </>
                        )}
                      </>
                    );
                  })()}
                </div>
              ) : patientTab === "documents" ? (
                <div>
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      marginBottom: "14px",
                      gap: "10px",
                      flexWrap: "wrap",
                    }}
                  >
                    <span style={{ fontSize: "12px", color: "#64748B" }}>
                      Radiographs, imaging requests, and dental lab reports
                    </span>
                    <button
                      type="button"
                      className="button button-small"
                      onClick={() => setDocumentPatient(selected.value)}
                    >
                      <FileCheck size={13} /> Log test / doc
                    </button>
                  </div>
                  {data.documents
                    .filter((d) => d.patientId === selected.value.id)
                    .map((doc) => (
                      <div className="ws-doc-item" key={doc.id}>
                        <div>
                          <strong>{doc.name}</strong>
                          <small
                            style={{
                              display: "block",
                              color: "#64748B",
                              marginTop: "2px",
                            }}
                          >
                            {doc.type} · {formatDate(doc.date)} ·{" "}
                            {branchName(doc.branch)}
                            {doc.notes && ` · ${doc.notes}`}
                          </small>
                        </div>
                        <div
                          style={{
                            display: "flex",
                            alignItems: "center",
                            gap: "8px",
                          }}
                        >
                          <Status value={doc.status} />
                          {doc.status === "Result pending" && (
                            <button
                              type="button"
                              className="button button-outline button-small"
                              onClick={() => {
                                updateClinicalDocumentStatus(doc.id, "Reviewed");
                                showToast("Document marked reviewed.");
                              }}
                            >
                              Mark reviewed
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  {!data.documents.filter((d) => d.patientId === selected.value.id).length && (
                    <p className="ws-dialog-note">
                      No documents or tests recorded for this patient.
                    </p>
                  )}
                </div>
              ) : patientTab === "appointments" ? (
                <div>
                  {data.appointments
                    .filter((item) => item.patient === selected.value.id)
                    .map((item) => (
                      <div className="ws-dialog-record" key={item.id}>
                        <span>
                          {item.service}
                          <small>
                            {branchName(item.branch)} · {item.date} · {item.time} ·{" "}
                            {doctorName(item.doctor)}
                          </small>
                        </span>
                        <Status value={item.status} />
                      </div>
                    ))}
                  {!data.appointments.filter(
                    (item) => item.patient === selected.value.id,
                  ).length && (
                    <p className="ws-dialog-note">
                      No appointments recorded for this patient in this view.
                    </p>
                  )}
                </div>
              ) : (
                <div>
                  {data.invoices
                    .filter((item) => item.patient === selected.value.id)
                    .map((item) => (
                      <div className="ws-dialog-record" key={item.id}>
                        <span>
                          {item.id} · {item.service}
                          <small>
                            {branchName(item.branch)} · Total: {npr(item.total)} ·{" "}
                            Balance: {npr(due(item))}
                          </small>
                        </span>
                        <Status value={invoiceStatus(item)} />
                      </div>
                    ))}
                  {!data.invoices.filter(
                    (item) => item.patient === selected.value.id,
                  ).length && (
                    <p className="ws-dialog-note">
                      No invoices found for this patient in this view.
                    </p>
                  )}
                </div>
              )}
            </>
          ) : selected.type === "appointment" ? (
            <>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "flex-start",
                  gap: "12px",
                  marginBottom: "16px",
                  flexWrap: "wrap",
                }}
              >
                <Person patient={findPatient(selected.value.patient)} />
                <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                  <button
                    type="button"
                    className="button button-outline button-small"
                    onClick={() => {
                      const pat = storeState.patients.find(
                        (p) => p.id === selected.value.patient,
                      );
                      if (pat) {
                        setClinicalNotePatient(pat);
                      }
                    }}
                  >
                    <Stethoscope size={13} /> Add visit note
                  </button>
                  <button
                    type="button"
                    className="button button-outline button-small"
                    onClick={() => {
                      setReschedulingAppointment(selected.value as DemoAppointment);
                    }}
                  >
                    <Calendar size={13} /> Reschedule
                  </button>
                  {selected.value.status === "Confirmed" && (
                    <button
                      type="button"
                      className="button button-small"
                      onClick={() => {
                        updateAppointmentStatus(selected.value.id, "Checked in");
                        setSelected({
                          type: "appointment",
                          value: { ...selected.value, status: "Checked in" },
                        });
                        showToast("Patient checked in.");
                      }}
                    >
                      <CheckCircle2 size={13} /> Check in
                    </button>
                  )}
                  {selected.value.status === "Checked in" && (
                    <button
                      type="button"
                      className="button button-small"
                      onClick={() => {
                        updateAppointmentStatus(selected.value.id, "In treatment");
                        setSelected({
                          type: "appointment",
                          value: { ...selected.value, status: "In treatment" },
                        });
                        showToast("Treatment started.");
                      }}
                    >
                      <Stethoscope size={13} /> Start treatment
                    </button>
                  )}
                  {selected.value.status === "In treatment" && (
                    <button
                      type="button"
                      className="button button-small"
                      onClick={() => {
                        updateAppointmentStatus(selected.value.id, "Completed");
                        setSelected({
                          type: "appointment",
                          value: { ...selected.value, status: "Completed" },
                        });
                        showToast("Appointment marked completed.");
                      }}
                    >
                      <CheckCircle2 size={13} /> Mark completed
                    </button>
                  )}
                </div>
              </div>
              <dl className="review-details">
                <div>
                  <dt>Appointment</dt>
                  <dd>{selected.value.id}</dd>
                </div>
                <div>
                  <dt>Branch</dt>
                  <dd>{branchName(selected.value.branch)}</dd>
                </div>
                <div>
                  <dt>Dentist</dt>
                  <dd>{doctorName(selected.value.doctor)}</dd>
                </div>
                <div>
                  <dt>Treatment</dt>
                  <dd>{selected.value.service}</dd>
                </div>
                <div>
                  <dt>Time</dt>
                  <dd>
                    {formatDate(selected.value.date)} · {selected.value.time}
                  </dd>
                </div>
                <div>
                  <dt>Status</dt>
                  <dd>
                    <Status value={selected.value.status} />
                  </dd>
                </div>
              </dl>
            </>
          ) : (
            <>
              <Person patient={findPatient(selected.value.patient)} />
              <dl className="review-details">
                <div>
                  <dt>Invoice</dt>
                  <dd>{selected.value.id}</dd>
                </div>
                <div>
                  <dt>Branch</dt>
                  <dd>{branchName(selected.value.branch)}</dd>
                </div>
                <div>
                  <dt>Service</dt>
                  <dd>{selected.value.service}</dd>
                </div>
                <div>
                  <dt>Invoice amount</dt>
                  <dd>{npr(selected.value.total)}</dd>
                </div>
                <div>
                  <dt>Collected</dt>
                  <dd>{npr(totalPaid(selected.value))}</dd>
                </div>
                <div>
                  <dt>Remaining balance</dt>
                  <dd>
                    <strong>{npr(due(selected.value))}</strong>
                  </dd>
                </div>
              </dl>
              <h3 className="ws-dialog-subtitle">Payment history</h3>
              {selected.value.payments.length ? (
                selected.value.payments.map((payment, index) => (
                  <div className="ws-dialog-record" key={index}>
                    <span>
                      {payment.method}
                      <small>{formatDate(payment.date)}</small>
                    </span>
                    <strong>{npr(payment.amount)}</strong>
                  </div>
                ))
              ) : (
                <p className="ws-dialog-note">No payments recorded.</p>
              )}
              <p className="ws-dialog-note">
                These are sample receipts. Payment entry will be added in the
                billing workflow loop.
              </p>
            </>
          )}
        </DetailDialog>
      )}

      {showRegisterModal && (
        <RegisterPatientModal
          isOpen={showRegisterModal}
          onClose={() => setShowRegisterModal(false)}
          defaultBranch={data.branch}
          onSuccess={(newPatient) => {
            setSelected({ type: "patient", value: newPatient });
            showToast(
              `Patient ${newPatient.name} (${newPatient.id}) registered successfully.`,
            );
          }}
        />
      )}

      {editingPatient && (
        <EditPatientModal
          key={editingPatient.id}
          patient={editingPatient}
          isOpen={Boolean(editingPatient)}
          onClose={() => setEditingPatient(null)}
          onSuccess={(updated) => {
            setSelected({ type: "patient", value: updated });
            showToast(`Patient ${updated.name} updated successfully.`);
          }}
        />
      )}

      {reviewingRequest && (
        <RequestReviewModal
          key={reviewingRequest.id}
          request={reviewingRequest}
          isOpen={Boolean(reviewingRequest)}
          onClose={() => setReviewingRequest(null)}
          onSuccess={(msg) => {
            showToast(msg);
          }}
        />
      )}

      {showScheduleModal && (
        <ScheduleAppointmentModal
          isOpen={showScheduleModal}
          onClose={() => {
            setShowScheduleModal(false);
            setSchedulePatientId("");
          }}
          defaultBranch={data.branch}
          defaultPatientId={schedulePatientId}
          onSuccess={(apt) => {
            setSelected({ type: "appointment", value: apt });
            showToast(`Appointment scheduled successfully for ${apt.time}.`);
          }}
        />
      )}

      {reschedulingAppointment && (
        <RescheduleAppointmentModal
          key={reschedulingAppointment.id}
          appointment={reschedulingAppointment}
          isOpen={Boolean(reschedulingAppointment)}
          onClose={() => setReschedulingAppointment(null)}
          onSuccess={(apt) => {
            setSelected({ type: "appointment", value: apt });
            showToast(
              `Appointment rescheduled to ${formatDate(apt.date)} at ${apt.time}.`,
            );
          }}
        />
      )}

      {clinicalNotePatient && (
        <AddClinicalNoteModal
          key={clinicalNotePatient.id}
          patient={clinicalNotePatient}
          isOpen={Boolean(clinicalNotePatient)}
          defaultBranch={data.branch}
          onClose={() => setClinicalNotePatient(null)}
          onSuccess={(note) => {
            showToast(`Clinical note "${note.title}" saved.`);
          }}
        />
      )}

      {treatmentPlanPatient && (
        <AddTreatmentPlanModal
          key={treatmentPlanPatient.id}
          patient={treatmentPlanPatient}
          isOpen={Boolean(treatmentPlanPatient)}
          defaultBranch={data.branch}
          onClose={() => setTreatmentPlanPatient(null)}
          onSuccess={(item) => {
            showToast(`Treatment "${item.procedure}" added to plan.`);
          }}
        />
      )}

      {documentPatient && (
        <AddDocumentModal
          key={documentPatient.id}
          patient={documentPatient}
          isOpen={Boolean(documentPatient)}
          defaultBranch={data.branch}
          onClose={() => setDocumentPatient(null)}
          onSuccess={(doc) => {
            showToast(`Document "${doc.name}" recorded.`);
          }}
        />
      )}

      {prescribingPatient && canPrescribe && <PrescriptionEditor key={`${prescribingPatient.id}-${data.branch}`} patients={data.patients} patientId={prescribingPatient.id} branch={data.branch} currentDoctorId={session.role === "doctor" ? "D1" : undefined} onCreatePrescription={savePrescription} onClose={() => setPrescribingPatient(null)} />}
      {toastMessage && (
        <div className="ws-toast">
          <CheckCircle2 size={16} />
          <span>{toastMessage}</span>
        </div>
      )}
    </div>
  );
}

