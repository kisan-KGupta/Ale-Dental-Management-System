"use client";

import Link from "next/link";
import { useState } from "react";
import {
  CalendarDays,
  Users,
  Wallet,
  Clock3,
  ArrowUpRight,
  Stethoscope,
  PlusCircle,
  Eye,
  Pill,
  FileText,
  Search,
} from "lucide-react";
import { clinicBranches, demoDay, demoDoctors, type RoleId } from "@/data/fixtures/workspace";
import type { AppointmentRequestRecord, PatientRecord } from "@/data/contracts/workspace";
import { financeSummary, npr, workspaceScope } from "@/lib/workspace";
import { formatDate } from "@/lib/dates";
import {
  AppointmentTable,
  CollectionsChart,
  InvoiceTable,
  PanelHead,
  Status,
  branchName,
} from "./components";
import type { Selection } from "./workspace";

export function Overview({
  data,
  role,
  accountName,
  qualifications,
  canSeeMoney,
  canSeeSchedule,
  onSelect,
  onReviewRequest,
  onBookNew,
  onAddPrescription,
  onAddClinicalNote,
}: {
  data: ReturnType<typeof workspaceScope>;
  role?: RoleId;
  accountName?: string;
  qualifications?: string;
  canSeeMoney: boolean;
  canSeeSchedule: boolean;
  onSelect: (selection: Selection) => void;
  onReviewRequest?: (req: AppointmentRequestRecord) => void;
  onBookNew?: () => void;
  onAddPrescription?: (patient: PatientRecord) => void;
  onAddClinicalNote?: (patient: PatientRecord) => void;
}) {
  const summary = financeSummary(data.invoices, demoDay, demoDay);
  const pendingRequests = data.requests.filter((r) => r.status === "pending");
  const [pendingSearch, setPendingSearch] = useState("");
  const [doctorPatientSearch, setDoctorPatientSearch] = useState("");

  const filteredPending = pendingRequests.filter((req) =>
    `${req.patientName} ${req.patientPhone} ${req.reference} ${req.service}`
      .toLowerCase()
      .includes(pendingSearch.toLowerCase()),
  );

  // If logged in as Doctor: render Doctor Dashboard (PDF Page 12)
  if (role === "doctor") {
    const doctorPatients = data.patients.filter((p) =>
      `${p.name} ${p.id} ${p.phone}`.toLowerCase().includes(doctorPatientSearch.toLowerCase()),
    );

    return (
      <div className="ws-doctor-dashboard">
        {/* Doctor Personalized Header Banner (PDF Page 12) */}
        <div className="ws-doctor-banner">
          <div className="ws-doctor-banner-content">
            <span className="ws-doctor-badge">
              <Stethoscope size={16} /> Specialist Doctor Workspace
            </span>
            <h2 className="ws-doctor-title">
              Welcome !!! {accountName?.replace(" · Demo", "") || "Dr. Saandeep Aaryal"}
            </h2>
            <p className="ws-doctor-subtitle">
              {qualifications ||
                "Senior Consultant - Consultant Orthodontic BDS (BPKIHS) MDS (MOE) NMC No. 66555532"}
            </p>
          </div>
          <div className="ws-doctor-banner-actions">
            <Link href="/app/appointments" className="button button-small" style={{ background: "#fff", color: "#0f2b5c" }}>
              <CalendarDays size={15} /> My Today Schedule ({data.appointments.length})
            </Link>
          </div>
        </div>

        {/* Doctor Quick KPI Metrics */}
        <div className="ws-stats" style={{ marginTop: "20px" }}>
          <div className="ws-kpi-card blue-gradient">
            <div className="ws-kpi-icon">
              <Users size={22} />
            </div>
            <div className="ws-kpi-info">
              <span className="ws-kpi-label">Assigned Patients</span>
              <strong className="ws-kpi-val">{data.patients.length}</strong>
              <span className="ws-kpi-sub">Registered under your clinical care</span>
            </div>
          </div>

          <div className="ws-kpi-card cyan-gradient">
            <div className="ws-kpi-icon">
              <CalendarDays size={22} />
            </div>
            <div className="ws-kpi-info">
              <span className="ws-kpi-label">Appointments Today</span>
              <strong className="ws-kpi-val">{data.appointments.length}</strong>
              <span className="ws-kpi-sub">
                {data.appointments.filter((a) => a.status === "In treatment" || a.status === "Checked in").length} currently in clinic
              </span>
            </div>
          </div>

          <div className="ws-kpi-card green-gradient">
            <div className="ws-kpi-icon">
              <Pill size={22} />
            </div>
            <div className="ws-kpi-info">
              <span className="ws-kpi-label">Active Prescriptions</span>
              <strong className="ws-kpi-val">{data.prescriptions.length}</strong>
              <span className="ws-kpi-sub">Rx orders issued at this branch</span>
            </div>
          </div>
        </div>

        {/* Doctor Patients List Table (PDF Page 12) */}
        <section className="ws-panel" style={{ marginTop: "24px" }}>
          <div className="ws-panel-header-actions">
            <div>
              <h3>Patients List</h3>
              <p className="ws-panel-subtitle">Assigned patients for consultation, diagnosis & treatment</p>
            </div>
            <div className="ws-search-input-wrap">
              <Search size={15} />
              <input
                type="text"
                placeholder="Search patient name, reg number..."
                value={doctorPatientSearch}
                onChange={(e) => setDoctorPatientSearch(e.target.value)}
              />
            </div>
          </div>

          <div className="ws-table-wrap">
            <table className="ws-table">
              <thead>
                <tr>
                  <th>NAME</th>
                  <th>REGISTRATION NUMBER</th>
                  <th>DOCTOR</th>
                  <th style={{ textAlign: "right" }}>ACTIONS</th>
                </tr>
              </thead>
              <tbody>
                {doctorPatients.map((patient) => {
                  const regNo = `ADB001${patient.id.replace("ALE-", "")}JXM`;
                  return (
                    <tr key={patient.id}>
                      <td>
                        <strong>{patient.name}</strong>
                        <span className="ws-person-sub">{patient.phone} · Age: {patient.age}</span>
                      </td>
                      <td>
                        <span className="ws-code-pill">{regNo}</span>
                      </td>
                      <td>
                        <span className="ws-badge-neutral">
                          {accountName?.replace(" · Demo", "") || "Dr. Saandeep Aaryal"}
                        </span>
                      </td>
                      <td style={{ textAlign: "right" }}>
                        <div style={{ display: "flex", gap: "6px", justifyContent: "flex-end" }}>
                          {onAddPrescription && (
                            <button
                              className="button button-small button-outline"
                              title="Add Prescription"
                              style={{ padding: "4px 8px", fontSize: "12px", gap: "4px" }}
                              onClick={() => onAddPrescription(patient as PatientRecord)}
                            >
                              <Pill size={13} /> Prescribe
                            </button>
                          )}
                          {onAddClinicalNote && (
                            <button
                              className="button button-small button-outline"
                              title="Clinical Note / Encounter"
                              style={{ padding: "4px 8px", fontSize: "12px", gap: "4px" }}
                              onClick={() => onAddClinicalNote(patient as PatientRecord)}
                            >
                              <FileText size={13} /> Notes
                            </button>
                          )}
                          <button
                            className="ws-icon-action"
                            title="View Patient Chart"
                            onClick={() => onSelect({ type: "patient", value: patient as PatientRecord })}
                          >
                            <Eye size={15} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {!doctorPatients.length && (
                  <tr>
                    <td colSpan={4} className="ws-table-empty">
                      No patients found matching your search.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>

        {/* Doctor's Today Appointment Schedule */}
        <section className="ws-panel" style={{ marginTop: "24px" }}>
          <PanelHead
            title="Today’s Appointments Schedule"
            subtitle={`Dr. Saandeep Aaryal · Saturday, ${formatDate(demoDay)}`}
            action={
              <Link href="/app/appointments" className="text-link">
                View all schedule <ArrowUpRight size={15} />
              </Link>
            }
          />
          <AppointmentTable
            rows={data.appointments}
            onOpen={(value) => onSelect({ type: "appointment", value })}
          />
        </section>
      </div>
    );
  }

  // Admin / Branch Admin / Receptionist / Cashier Dashboard (PDF Pages 4 & 5)
  return (
    <>
      <div className="ws-welcome-strip">
        <div>
          <span className="ws-sun">✳</span>
          <p>
            <strong>Ale Dental Clinic Management System</strong>
            <span>
              {data.appointments.length} appointments across{" "}
              {data.branch === "all" ? "the network" : branchName(data.branch)}.
              Operational overview and patient management.
            </span>
          </p>
        </div>
        {canSeeSchedule && (
          <Link href="/app/appointments">
            View today’s schedule <ArrowUpRight size={17} />
          </Link>
        )}
      </div>

      {/* Primary KPI Cards (PDF Page 4 & 5 Top Cards) */}
      <div className="ws-stats">
        {/* Total Patients Card (PDF Page 4) */}
        <div className="ws-kpi-card blue-gradient">
          <div className="ws-kpi-icon">
            <Users size={22} />
          </div>
          <div className="ws-kpi-info">
            <span className="ws-kpi-label">Total Patients</span>
            <strong className="ws-kpi-val">{data.patients.length}</strong>
            <span className="ws-kpi-sub">Patients in the selected scope</span>
          </div>
        </div>

        {/* Total Doctors Card (PDF Page 4) */}
        <div className="ws-kpi-card cyan-gradient">
          <div className="ws-kpi-icon">
            <Stethoscope size={22} />
          </div>
          <div className="ws-kpi-info">
            <span className="ws-kpi-label">Total Doctors</span>
            <strong className="ws-kpi-val">{demoDoctors.filter((d) => data.branch === "all" || d.branch === data.branch).length}</strong>
            <span className="ws-kpi-sub">Doctors assigned to the selected scope</span>
          </div>
        </div>

        {/* Financial Metrics or Schedule Metrics */}
        {canSeeMoney ? (
          <>
            <div className="ws-kpi-card green-gradient">
              <div className="ws-kpi-icon">
                <Wallet size={22} />
              </div>
              <div className="ws-kpi-info">
                <span className="ws-kpi-label">Collected Today</span>
                <strong className="ws-kpi-val">{npr(summary.collected)}</strong>
                <span className="ws-kpi-sub">Cash, Fonepay & Bank collections</span>
              </div>
            </div>
            <div className="ws-kpi-card amber-gradient">
              <div className="ws-kpi-icon">
                <Clock3 size={22} />
              </div>
              <div className="ws-kpi-info">
                <span className="ws-kpi-label">Outstanding Balance</span>
                <strong className="ws-kpi-val" style={{ color: "#c2410c" }}>{npr(summary.outstanding)}</strong>
                <span className="ws-kpi-sub">Patient treatment dues</span>
              </div>
            </div>
          </>
        ) : (
          <div className="ws-kpi-card amber-gradient">
            <div className="ws-kpi-icon">
              <CalendarDays size={22} />
            </div>
            <div className="ws-kpi-info">
              <span className="ws-kpi-label">Scheduled Visits</span>
              <strong className="ws-kpi-val">{data.appointments.length}</strong>
              <span className="ws-kpi-sub">Today&apos;s active clinical queue</span>
            </div>
          </div>
        )}
      </div>

      {/* PENDING APPOINTMENTS TABLE (PDF Page 4 & 5 Core Feature!) */}
      <section className="ws-panel" style={{ marginTop: "24px" }}>
        <div className="ws-panel-header-actions">
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
              <h3>Pending Appointments</h3>
              <span className="ws-badge-pending">
                {pendingRequests.length} Requires Approval
              </span>
            </div>
            <p className="ws-panel-subtitle">
              Incoming patient online booking requests awaiting clinic confirmation & doctor allocation
            </p>
          </div>
          {onBookNew && (
            <button className="button button-small" onClick={onBookNew}>
              <PlusCircle size={15} /> Add New Bookings
            </button>
          )}
        </div>

        <div className="ws-table-toolbar">
          <div className="ws-search-input-wrap">
            <Search size={15} />
            <input
              type="text"
              placeholder="Search by patient name, phone, or booking number..."
              value={pendingSearch}
              onChange={(e) => setPendingSearch(e.target.value)}
            />
          </div>
        </div>

        <div className="ws-table-wrap">
          <table className="ws-table">
            <thead>
              <tr>
                <th>NAME</th>
                <th>ADDRESS</th>
                <th>PHONE NUMBER</th>
                <th>BOOKING NUMBER</th>
                <th>APPOINTMENT DATE</th>
                <th style={{ textAlign: "right" }}>ACTIONS</th>
              </tr>
            </thead>
            <tbody>
              {filteredPending.map((req) => (
                <tr key={req.id}>
                  <td>
                    <strong>{req.patientName}</strong>
                    <span className="ws-person-sub">{req.service}</span>
                  </td>
                  <td>
                    <span>{req.branch === "B1" ? "Ramdi, Palpa / Butwal" : "Tansen, Palpa"}</span>
                  </td>
                  <td>{req.patientPhone}</td>
                  <td>
                    <span className="ws-code-pill">
                      {req.reference || `3T0Z${req.id.replace("REQ-", "")}NCW`}
                    </span>
                  </td>
                  <td>
                    <span>{formatDate(req.preferredDate)}</span>
                    <span style={{ display: "block", fontSize: "11px", color: "#64748b" }}>
                      {req.preferredTime} · Nepal time
                    </span>
                  </td>
                  <td style={{ textAlign: "right" }}>
                    <button
                      className="button button-small ws-approve-btn"
                      onClick={() => onReviewRequest?.(req)}
                    >
                      View & Approve
                    </button>
                  </td>
                </tr>
              ))}
              {!filteredPending.length && (
                <tr>
                  <td colSpan={6} className="ws-table-empty">
                    No pending online appointment requests. All patient bookings are verified!
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Grid: Charts & Today's Schedule */}
      <div className="ws-dashboard-grid" style={{ marginTop: "24px" }}>
        {canSeeMoney ? (
          <CollectionsChart invoices={data.invoices} />
        ) : (
          <section className="ws-panel">
            <PanelHead
              title="Your day in focus"
              subtitle="Appointments by status"
            />
            <div className="ws-status-list">
              {[
                "Requested",
                "Confirmed",
                "Checked in",
                "In treatment",
                "Completed",
              ].map((status) => (
                <div key={status}>
                  <Status value={status} />
                  <strong>
                    {
                      data.appointments.filter((item) => item.status === status)
                        .length
                    }
                  </strong>
                </div>
              ))}
            </div>
          </section>
        )}
        <section className="ws-panel">
          <PanelHead
            title={data.branch === "all" ? "Branch snapshot" : "Your branch"}
            subtitle={
              canSeeMoney
                ? "Today’s collections by location"
                : "Appointments by location"
            }
          />
          <div className="ws-branch-list">
            {clinicBranches
              .filter(
                (branch) => data.branch === "all" || branch.id === data.branch,
              )
              .map((branch) => {
                const collected = financeSummary(
                  data.invoices.filter(
                    (invoice) => invoice.branch === branch.id,
                  ),
                  demoDay,
                  demoDay,
                ).collected;
                const appointments = data.appointments.filter(
                  (item) => item.branch === branch.id,
                ).length;
                const value = canSeeMoney ? collected : appointments;
                const maximum = canSeeMoney
                  ? Math.max(summary.collected, 1)
                  : Math.max(data.appointments.length, 1);
                return (
                  <div key={branch.id}>
                    <div>
                      <span>
                        <i />
                        {branch.name}
                      </span>
                      <strong>
                        {canSeeMoney
                          ? npr(collected)
                          : `${appointments} scheduled`}
                      </strong>
                    </div>
                    <span className="ws-progress">
                      <i style={{ width: `${(value / maximum) * 100}%` }} />
                    </span>
                  </div>
                );
              })}
          </div>
        </section>
      </div>

      <section className="ws-panel" style={{ marginTop: "24px" }}>
        <PanelHead
          title={
            canSeeSchedule ? "Today’s appointments schedule" : "Invoices to keep in view"
          }
          subtitle={`Sample day · Saturday, ${formatDate(demoDay)}`}
          action={
            <Link
              href={canSeeSchedule ? "/app/appointments" : "/app/billing"}
              className="text-link"
            >
              View all <ArrowUpRight size={15} />
            </Link>
          }
        />
        {canSeeSchedule ? (
          <AppointmentTable
            rows={data.appointments.slice(0, 5)}
            onOpen={(value) => onSelect({ type: "appointment", value })}
          />
        ) : (
          <InvoiceTable
            rows={data.invoices}
            onOpen={(value) => onSelect({ type: "invoice", value })}
          />
        )}
      </section>
    </>
  );
}
