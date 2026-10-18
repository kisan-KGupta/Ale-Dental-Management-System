"use client";

import Link from "next/link";
import Image from "next/image";
import { useState } from "react";
import {
  CalendarDays,
  CreditCard,
  FileText,
  FlaskConical,
  Pill,
  Printer,
  QrCode,
  ShieldCheck,
  Stethoscope,
  User,
} from "lucide-react";
import "./patient-profile-view.css";

export type PatientProfileData = {
  patient: {
    id: string;
    patientNumber: string;
    name: string;
    phone: string | null;
    qrToken: string;
    registrations: {
      branchId: string;
      registerNumber?: string | null;
      branch: { name: string };
    }[];
  };
  appointments: {
    id: string;
    date: string;
    startTime: string;
    status: string;
    doctorName: string;
  }[];
  visits: {
    id: string;
    branchId: string;
    visitDate: string;
    doctorName: string;
    status: string;
  }[];
  treatmentPlans?: {
    id: string;
    status: string;
    createdAt: string;
    items: {
      id: string;
      procedure: string;
      tooth?: string | null;
      estimatedPaisa: string;
      status: string;
    }[];
  }[];
  prescriptions?: {
    id: string;
    createdAt: string;
    doctorName: string;
    items: {
      id: string;
      medicine: string;
      dosage: string;
      frequency: string;
      durationDays: string | number;
      instructions?: string | null;
    }[];
  }[];
  invoices?: {
    id: string;
    reference: string;
    invoiceDate: string;
    status: string;
    totalPaisa: string;
    paidPaisa: string;
    outstandingPaisa: string;
  }[];
  labOrders?: {
    id: string;
    reference: string;
    status: string;
    requestedAt: string;
    items: string[];
  }[];
  qrSvgDataUri?: string | null;
  scanPath?: string;
  permissions: string[];
};

const npr = (paisa: string) => `NPR ${(Number(paisa) / 100).toFixed(2)}`;

export function PatientProfileView({
  data,
}: {
  data: PatientProfileData;
}) {
  const [activeTab, setActiveTab] = useState<
    "overview" | "appointments" | "visits" | "treatment" | "prescriptions" | "lab" | "billing" | "qr"
  >("overview");

  const { patient, appointments, visits, treatmentPlans = [], prescriptions = [], invoices = [], labOrders = [], qrSvgDataUri } = data;
  const primaryBranch = patient.registrations[0]?.branch.name ?? "Ale Dental Clinic";

  return (
    <div className="patient-profile-container">
      {/* PROFILE HEADER CARD */}
      <div className="profile-hero-card">
        <div className="profile-identity">
          <div className="profile-avatar">
            <User size={36} />
          </div>
          <div className="profile-info">
            <div className="profile-name-row">
              <h2>{patient.name}</h2>
              <span className="patient-id-badge">{patient.patientNumber}</span>
            </div>
            <p className="profile-meta">
              <span>Phone: <strong>{patient.phone || "Not recorded"}</strong></span>
              <span>·</span>
              <span>Primary Branch: <strong>{primaryBranch}</strong></span>
            </p>
            <div className="profile-branch-tags">
              {patient.registrations.map((reg) => (
                <span key={reg.branchId} className="branch-reg-pill">
                  {reg.branch.name}: <strong>{reg.registerNumber || "Active"}</strong>
                </span>
              ))}
            </div>
          </div>
        </div>

        <div className="profile-quick-actions no-print">
          <Link
            href={`/app/live-appointments?patientQuery=${encodeURIComponent(patient.name)}`}
            className="cal-primary-btn"
          >
            <CalendarDays size={15} />
            <span>Book Appointment</span>
          </Link>
          <Link
            href={`/app/live-visits?patientId=${patient.id}`}
            className="cal-btn-secondary"
          >
            <Stethoscope size={15} />
            <span>Open Clinical History</span>
          </Link>
        </div>
      </div>

      {/* TABS NAVIGATION */}
      <nav className="patient-profile-tabs no-print" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "overview"}
          className={`prof-tab ${activeTab === "overview" ? "active" : ""}`}
          onClick={() => setActiveTab("overview")}
        >
          <User size={15} />
          <span>Overview</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "appointments"}
          className={`prof-tab ${activeTab === "appointments" ? "active" : ""}`}
          onClick={() => setActiveTab("appointments")}
        >
          <CalendarDays size={15} />
          <span>Appointments ({appointments.length})</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "visits"}
          className={`prof-tab ${activeTab === "visits" ? "active" : ""}`}
          onClick={() => setActiveTab("visits")}
        >
          <Stethoscope size={15} />
          <span>Visits ({visits.length})</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "treatment"}
          className={`prof-tab ${activeTab === "treatment" ? "active" : ""}`}
          onClick={() => setActiveTab("treatment")}
        >
          <FileText size={15} />
          <span>Dental Treatment ({treatmentPlans.length})</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "prescriptions"}
          className={`prof-tab ${activeTab === "prescriptions" ? "active" : ""}`}
          onClick={() => setActiveTab("prescriptions")}
        >
          <Pill size={15} />
          <span>Prescriptions ({prescriptions.length})</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "lab"}
          className={`prof-tab ${activeTab === "lab" ? "active" : ""}`}
          onClick={() => setActiveTab("lab")}
        >
          <FlaskConical size={15} />
          <span>Lab Reports ({labOrders.length})</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "billing"}
          className={`prof-tab ${activeTab === "billing" ? "active" : ""}`}
          onClick={() => setActiveTab("billing")}
        >
          <CreditCard size={15} />
          <span>Invoices ({invoices.length})</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "qr"}
          className={`prof-tab ${activeTab === "qr" ? "active" : ""}`}
          onClick={() => setActiveTab("qr")}
        >
          <QrCode size={15} />
          <span>Patient QR</span>
        </button>
      </nav>

      {/* TAB CONTENT: OVERVIEW */}
      {activeTab === "overview" && (
        <div className="prof-tab-content">
          <div className="prof-overview-grid">
            <div className="prof-card">
              <h3>Branch Registrations</h3>
              <p>One unified patient identity across all 5 Ale Dental clinic locations.</p>
              <div className="reg-list">
                {patient.registrations.map((reg) => (
                  <div key={reg.branchId} className="reg-item">
                    <span>{reg.branch.name}</span>
                    <strong>{reg.registerNumber || "Standard registration"}</strong>
                  </div>
                ))}
              </div>
            </div>

            <div className="prof-card">
              <h3>Patient Security Notice</h3>
              <div className="security-notice-box">
                <ShieldCheck size={20} className="shield-icon" />
                <div>
                  <strong>Staff Authentication Required</strong>
                  <p>
                    All clinical notes, dental prescriptions, lab results, and patient QR lookups
                    require authorized staff credentials and branch permissions. External anonymous
                    access to records is prohibited.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB CONTENT: APPOINTMENTS */}
      {activeTab === "appointments" && (
        <div className="prof-tab-content">
          <div className="prof-card">
            <div className="card-top-row">
              <h3>Appointment History</h3>
              <Link
                href={`/app/live-appointments?patientQuery=${encodeURIComponent(patient.name)}`}
                className="cal-primary-btn"
              >
                + Book Visit
              </Link>
            </div>

            {appointments.length === 0 ? (
              <p className="empty-text">No recorded appointments for this patient in your permitted branches.</p>
            ) : (
              <table className="prof-table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Time</th>
                    <th>Doctor</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {appointments.map((app) => (
                    <tr key={app.id}>
                      <td><strong>{app.date}</strong></td>
                      <td>{app.startTime}</td>
                      <td>{app.doctorName}</td>
                      <td><span className="status-chip">{app.status.replace("_", " ")}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {/* TAB CONTENT: VISITS */}
      {activeTab === "visits" && (
        <div className="prof-tab-content">
          <div className="prof-card">
            <h3>Clinical Visits</h3>
            <p>Authoritative encounters recorded by dentists.</p>
            {visits.length === 0 ? (
              <p className="empty-text">No visits recorded for this patient.</p>
            ) : (
              <div className="visit-card-list">
                {visits.map((v) => (
                  <div key={v.id} className="visit-item-card">
                    <div>
                      <strong>Visit on {v.visitDate}</strong>
                      <p>Dentist: {v.doctorName} · Status: {v.status}</p>
                    </div>
                    <Link
                      href={`/app/live-visits?patientId=${patient.id}&branchId=${v.branchId}&visitId=${v.id}`}
                      className="btn-open-visit"
                    >
                      Open Visit Documentation
                    </Link>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB CONTENT: TREATMENT PLANS */}
      {activeTab === "treatment" && (
        <div className="prof-tab-content">
          <div className="prof-card">
            <h3>Dental Treatment Plans</h3>
            {treatmentPlans.length === 0 ? (
              <p className="empty-text">No treatment plans documented for this patient.</p>
            ) : (
              treatmentPlans.map((plan) => (
                <div key={plan.id} className="plan-item-box">
                  <div className="plan-head">
                    <strong>Treatment Plan ({new Date(plan.createdAt).toLocaleDateString()})</strong>
                    <span className="status-chip">{plan.status}</span>
                  </div>
                  <table className="prof-table">
                    <thead>
                      <tr>
                        <th>Procedure</th>
                        <th>Tooth</th>
                        <th>Est. Fee</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {plan.items.map((it) => (
                        <tr key={it.id}>
                          <td>{it.procedure}</td>
                          <td>{it.tooth || "—"}</td>
                          <td>{npr(it.estimatedPaisa)}</td>
                          <td><span className="status-chip">{it.status}</span></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* TAB CONTENT: PRESCRIPTIONS */}
      {activeTab === "prescriptions" && (
        <div className="prof-tab-content">
          <div className="prof-card">
            <h3>Prescription History</h3>
            {prescriptions.length === 0 ? (
              <p className="empty-text">No prescriptions issued for this patient.</p>
            ) : (
              prescriptions.map((rx) => (
                <div key={rx.id} className="prescription-card">
                  <div className="rx-head">
                    <div>
                      <strong>Prescribed by {rx.doctorName}</strong>
                      <small>{new Date(rx.createdAt).toLocaleDateString()}</small>
                    </div>
                  </div>
                  <table className="prof-table">
                    <thead>
                      <tr>
                        <th>Medicine</th>
                        <th>Dosage</th>
                        <th>Frequency</th>
                        <th>Duration</th>
                        <th>Instructions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rx.items.map((m) => (
                        <tr key={m.id}>
                          <td><strong>{m.medicine}</strong></td>
                          <td>{m.dosage}</td>
                          <td>{m.frequency}</td>
                          <td>{m.durationDays} days</td>
                          <td>{m.instructions || "As directed"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* TAB CONTENT: LAB */}
      {activeTab === "lab" && (
        <div className="prof-tab-content">
          <div className="prof-card">
            <h3>Laboratory Investigation Reports</h3>
            {labOrders.length === 0 ? (
              <p className="empty-text">No laboratory orders recorded for this patient.</p>
            ) : (
              <table className="prof-table">
                <thead>
                  <tr>
                    <th>Reference</th>
                    <th>Requested Date</th>
                    <th>Tests</th>
                    <th>Status</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {labOrders.map((lo) => (
                    <tr key={lo.id}>
                      <td><strong>{lo.reference}</strong></td>
                      <td>{new Date(lo.requestedAt).toLocaleDateString()}</td>
                      <td>{lo.items.join(", ")}</td>
                      <td><span className="status-chip">{lo.status.replace("_", " ")}</span></td>
                      <td>
                        {lo.status === "RELEASED" && (
                          <Link href={`/app/live-lab/reports/${lo.id}`} className="btn-open-visit">
                            View Report
                          </Link>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {/* TAB CONTENT: BILLING */}
      {activeTab === "billing" && (
        <div className="prof-tab-content">
          <div className="prof-card">
            <div className="card-top-row">
              <h3>Invoices & Billing History</h3>
              <Link
                href={`/app/live-billing?patientId=${patient.id}`}
                className="cal-primary-btn"
              >
                + Create Invoice
              </Link>
            </div>

            {invoices.length === 0 ? (
              <p className="empty-text">No invoices generated for this patient.</p>
            ) : (
              <table className="prof-table">
                <thead>
                  <tr>
                    <th>Invoice Ref</th>
                    <th>Date</th>
                    <th>Total</th>
                    <th>Paid</th>
                    <th>Balance</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {invoices.map((inv) => (
                    <tr key={inv.id}>
                      <td><strong>{inv.reference}</strong></td>
                      <td>{inv.invoiceDate}</td>
                      <td>{npr(inv.totalPaisa)}</td>
                      <td>{npr(inv.paidPaisa)}</td>
                      <td>
                        <strong style={{ color: BigInt(inv.outstandingPaisa) > 0 ? "#b91c1c" : "#047857" }}>
                          {npr(inv.outstandingPaisa)}
                        </strong>
                      </td>
                      <td><span className="status-chip">{inv.status}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {/* TAB CONTENT: QR CODE */}
      {activeTab === "qr" && (
        <div className="prof-tab-content">
          <div className="prof-card qr-card-center">
            <h3>Official Patient Identity QR Card</h3>
            <p>Present this card at reception or scanning stations across Ale Dental branches.</p>

            {qrSvgDataUri ? (
              <div className="qr-box-wrap">
                <Image
                  src={qrSvgDataUri}
                  alt={`QR for ${patient.name}`}
                  width={200}
                  height={200}
                  unoptimized
                />
                <div className="qr-meta-box">
                  <strong>{patient.name}</strong>
                  <p>{patient.patientNumber}</p>
                  <small>Ale Dental Unified Patient Card</small>
                </div>
                <button
                  type="button"
                  className="cal-primary-btn no-print"
                  onClick={() => window.print()}
                >
                  <Printer size={15} />
                  <span>Print Patient QR Card</span>
                </button>
              </div>
            ) : (
              <p className="empty-text">QR code service is not available.</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
