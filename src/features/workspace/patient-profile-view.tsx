"use client";

import Link from "next/link";
import Image from "next/image";
import { useState, useEffect, useRef } from "react";
import QRCode from "qrcode";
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
  ZoomIn,
  CheckCircle2,
  Clock,
  Image as ImageIcon,
  X,
  Camera,
  Smartphone,
  Upload,
  ExternalLink,
  Send,
} from "lucide-react";
import { SendPatientNotificationModal } from "./send-patient-notification-modal";
import "./patient-profile-view.css";

export type PatientProfileData = {
  patient: {
    id: string;
    patientNumber: string;
    name: string;
    phone: string | null;
    age?: number | null;
    gender?: string | null;
    address?: string | null;
    emergencyContact?: string | null;
    medicalAlerts?: string | null;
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

  // Dispense records and card photos for this patient
  const [dispenseRecords, setDispenseRecords] = useState<{
    id: string;
    doctorName: string;
    createdAt: string;
    cardPhotoUrl?: string | null;
    cardPhotoName?: string | null;
    status: "PENDING_DISPENSE" | "DISPENSED" | "CANCELLED";
    dispensedAt?: string | null;
    dispensedBy?: string | null;
    clinicalNotes?: string | null;
    medicines: {
      name: string;
      dosage: string;
      frequency: string;
      duration: string;
      instructions?: string | null;
      quantity?: number;
    }[];
  }[]>([]);
  const [zoomPhotoUrl, setZoomPhotoUrl] = useState<string | null>(null);
  const [notificationModalOpen, setNotificationModalOpen] = useState<boolean>(false);

  // Mobile QR Card Photo Uploader State
  const [patientMobileUploadQr, setPatientMobileUploadQr] = useState<string | null>(null);
  const [patientMobileUploadLink, setPatientMobileUploadLink] = useState<string>("");
  const [profileUploadNotice, setProfileUploadNotice] = useState<string>("");
  const patientProfileInputRef = useRef<HTMLInputElement>(null);

  const uploadToken = useRef("");
  const uploadBranch = patient.registrations[0]?.branchId;
  useEffect(() => {
    const token = crypto.randomUUID();
    uploadToken.current = token;
    const origin = typeof window !== "undefined" ? window.location.origin : "http://localhost:3000";
    const uploadUrl = origin + "/upload-card?token=" + token;

    fetch("/api/card-photos", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "register", token, branchId: uploadBranch, patientId: patient.id, patientName: patient.name, patientNumber: patient.patientNumber }) }).then(response => { if (!response.ok) throw new Error("Session unavailable"); return QRCode.toDataURL(uploadUrl, {
      width: 200,
      margin: 2,
      color: { dark: "#24358b", light: "#ffffff" },
    }); })
      .then(qr => { setPatientMobileUploadLink(uploadUrl); setPatientMobileUploadQr(qr); })
      .catch(() => {});
  }, [patient.id, patient.patientNumber, patient.name, uploadBranch]);

  // Poll for mobile card photo upload
  useEffect(() => {
    const token = uploadToken.current;
    const interval = window.setInterval(async () => {
      try {
        const res = await fetch(`/api/card-photos?token=${encodeURIComponent(token)}`, {
          cache: "no-store",
        });
        if (res.ok) {
          const d = await res.json();
          if (d.ready && d.cardPhotoUrl) {
            setProfileUploadNotice("Treatment Card Photo received from mobile camera!");
            // Refresh dispense records
            fetch(`/api/prescriptions/dispense`, { cache: "no-store" })
              .then((r) => r.json())
              .then((resData) => {
                if (resData.items) {
                  const match = resData.items.filter(
                    (it: { patientId?: string; patientNumber?: string; patientName?: string }) =>
                      it.patientId === patient.id ||
                      it.patientNumber === patient.patientNumber
                  );
                  setDispenseRecords(match);
                }
              });
          }
        }
      } catch {}
    }, 2500);
    return () => window.clearInterval(interval);
  }, [patient.id, patient.patientNumber, patient.name]);

  function handleDirectCardUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async (event) => {
      const dataUrl = event.target?.result as string;
      const token = uploadToken.current;
      try {
        const upload = await fetch("/api/card-photos", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            token,
            cardPhotoUrl: dataUrl,
            cardPhotoName: file.name || `Treatment_Card_${patient.patientNumber}.jpg`,
            patientId: patient.id,
            patientNumber: patient.patientNumber,
            patientName: patient.name,
          }),
        });
        if (!upload.ok) throw new Error("Card upload failed. Reopen the patient and try again.");
        setProfileUploadNotice("Treatment Card Photo uploaded successfully!");
        setTimeout(() => setProfileUploadNotice(""), 4000);
      } catch { setProfileUploadNotice("Card upload failed. Reopen the patient and try again."); }
    };
    reader.readAsDataURL(file);
  }

  useEffect(() => {
    fetch(`/api/prescriptions/dispense`, { cache: "no-store" })
      .then((res) => res.json())
      .then((d) => {
        if (d.items) {
          const match = d.items.filter(
            (it: { patientId?: string; patientNumber?: string; patientName?: string }) =>
              it.patientId === patient.id ||
              it.patientNumber === patient.patientNumber
          );
          setDispenseRecords(match);
        }
      })
      .catch(() => {});
  }, [patient.id, patient.patientNumber, patient.name]);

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
              {patient.age ? <span>Age: <strong>{patient.age} yrs</strong> · </span> : null}
              {patient.gender ? <span>Gender: <strong>{patient.gender}</strong> · </span> : null}
              <span>Primary Branch: <strong>{primaryBranch}</strong></span>
              {patient.address ? <span> · Address: <strong>{patient.address}</strong></span> : null}
              {patient.emergencyContact ? <span> · Emergency: <strong>{patient.emergencyContact}</strong></span> : null}
            </p>
            {patient.medicalAlerts ? (
              <div className="profile-medical-alert" style={{ marginTop: "6px", display: "inline-flex", alignItems: "center", gap: "6px", padding: "4px 10px", background: "#fef2f2", color: "#b91c1c", borderRadius: "6px", fontSize: "13px", fontWeight: 500, border: "1px solid #fecaca" }}>
                <span>⚠️ Medical Alert: <strong>{patient.medicalAlerts}</strong></span>
              </div>
            ) : null}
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
          <button
            type="button"
            className="cal-btn-secondary"
            onClick={() => setActiveTab("qr")}
            title="Scan QR to upload card photo from mobile"
          >
            <Smartphone size={15} />
            <span>Mobile Card Photo QR</span>
          </button>
          <button
            type="button"
            className="cal-btn-secondary"
            onClick={() => patientProfileInputRef.current?.click()}
            title="Upload physical card photo file"
          >
            <Upload size={15} />
            <span>Upload Card</span>
          </button>
          <input
            ref={patientProfileInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            style={{ display: "none" }}
            onChange={handleDirectCardUpload}
          />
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
          <button
            type="button"
            className="cal-btn-secondary"
            onClick={() => setNotificationModalOpen(true)}
            title="Send direct notification to patient (Email / WhatsApp / SMS)"
            style={{ background: "#f0fdf4", color: "#166534", borderColor: "#bbf7d0", fontWeight: 600 }}
          >
            <Send size={15} />
            <span>Send Notification</span>
          </button>
        </div>
      </div>

      {notificationModalOpen && (
        <SendPatientNotificationModal
          patient={{
            id: patient.id,
            patientNumber: patient.patientNumber,
            name: patient.name,
            phone: patient.phone,
          }}
          branchId={uploadBranch || "B1"}
          defaultTemplate="GENERAL"
          onClose={() => setNotificationModalOpen(false)}
        />
      )}

      {/* NOTICE BANNER */}
      {profileUploadNotice && (
        <div className="mobile-received-banner" style={{ margin: "0 0 16px 0" }}>
          <CheckCircle2 size={16} className="text-emerald" />
          <span>✅ {profileUploadNotice}</span>
        </div>
      )}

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
            <div className="prof-card-title-row">
              <h3>Prescription &amp; Pharmacy Dispensing History</h3>
              <span className="prof-badge-count">{dispenseRecords.length + prescriptions.length} records</span>
            </div>

            {dispenseRecords.length === 0 && prescriptions.length === 0 ? (
              <p className="empty-text">No prescriptions issued for this patient.</p>
            ) : (
              <>
                {/* 1. REAL-TIME DISPENSE & DOCTOR CARD PHOTO RECORDS */}
                {dispenseRecords.map((rx) => (
                  <div key={rx.id} className="prescription-card highlight-dispense">
                    <div className="rx-head">
                      <div>
                        <strong>Prescribed by {rx.doctorName}</strong>
                        <small>{new Date(rx.createdAt).toLocaleDateString()} at {new Date(rx.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</small>
                      </div>
                      <div className="rx-head-badges">
                        {rx.status === "DISPENSED" ? (
                          <span className="status-chip success">
                            <CheckCircle2 size={12} />
                            <span>Dispensed by {rx.dispensedBy || "Reception"} ({rx.dispensedAt ? new Date(rx.dispensedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "Today"})</span>
                          </span>
                        ) : (
                          <span className="status-chip warning">
                            <Clock size={12} />
                            <span>Pending Medicine Dispensing at Reception</span>
                          </span>
                        )}
                      </div>
                    </div>

                    {/* DOCTOR UPLOADED TREATMENT CARD PHOTO */}
                    {rx.cardPhotoUrl && (
                      <div className="prof-card-photo-attachment">
                        <div className="attachment-header">
                          <div className="attachment-title">
                            <ImageIcon size={14} className="text-blue" />
                            <span>Physical Treatment Card Photo (Handed by Reception, completed by Doctor)</span>
                          </div>
                          <button
                            type="button"
                            className="btn-zoom-card"
                            onClick={() => setZoomPhotoUrl(rx.cardPhotoUrl ?? null)}
                          >
                            <ZoomIn size={13} />
                            <span>Enlarge Card Photo</span>
                          </button>
                        </div>
                        <div
                          className="attachment-thumb-wrap"
                          onClick={() => setZoomPhotoUrl(rx.cardPhotoUrl ?? null)}
                          title="Click to zoom in full resolution"
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={rx.cardPhotoUrl}
                            alt={rx.cardPhotoName || "Treatment Card Photo"}
                            className="attachment-thumb-img"
                          />
                        </div>
                      </div>
                    )}

                    {/* MEDICINES TABLE */}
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
                        {rx.medicines.map((m, idx) => (
                          <tr key={idx}>
                            <td><strong>{m.name}</strong></td>
                            <td>{m.dosage}</td>
                            <td>{m.frequency}</td>
                            <td>{m.duration}</td>
                            <td>{m.instructions || "As directed"}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>

                    {rx.clinicalNotes && (
                      <div className="prof-rx-notes">
                        <strong>👨‍⚕️ Doctor&apos;s Advice / Instructions:</strong>
                        <p>{rx.clinicalNotes}</p>
                      </div>
                    )}
                  </div>
                ))}

                {/* 2. LEGACY OR PRISMA PRESCRIPTIONS */}
                {prescriptions.map((rx) => (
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
                ))}
              </>
            )}
          </div>
        </div>
      )}

      {/* FULLSCREEN LIGHTBOX MODAL */}
      {zoomPhotoUrl && (
        <div className="lightbox-overlay" onClick={() => setZoomPhotoUrl(null)}>
          <div className="lightbox-content" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              className="lightbox-close"
              onClick={() => setZoomPhotoUrl(null)}
              aria-label="Close"
            >
              <X size={24} />
            </button>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={zoomPhotoUrl} alt="Treatment Card Photo Fullscreen" className="lightbox-img" />
            <div className="lightbox-caption">
              <strong>{patient.name} ({patient.patientNumber})</strong> — Physical OPD Treatment Card Photo
            </div>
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
          <div className="patient-qr-grid" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))", gap: "20px" }}>
            {/* CARD 1: OFFICIAL PATIENT IDENTITY QR */}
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

            {/* CARD 2: MOBILE CARD PHOTO UPLOADER QR */}
            <div className="prof-card qr-card-center" style={{ border: "2px solid #e0e7ff", background: "#f8faff" }}>
              <div style={{ display: "inline-flex", alignItems: "center", gap: "6px", background: "#dbeafe", color: "#1e40af", padding: "4px 10px", borderRadius: "999px", fontSize: "12px", fontWeight: 700, marginBottom: "8px" }}>
                <Smartphone size={14} />
                <span>Mobile Camera Uploader</span>
              </div>
              <h3 style={{ margin: "4px 0 8px 0", color: "#1e293b" }}>📱 Scan to Snap Treatment Card</h3>
              <p style={{ margin: "0 0 12px 0", fontSize: "13px", color: "#64748b", maxWidth: "340px" }}>
                Scan this QR code with any smartphone camera to open the instant mobile capture page and photograph this patient&apos;s physical card.
              </p>

              {patientMobileUploadQr ? (
                <div className="qr-box-wrap" style={{ background: "#ffffff", borderColor: "#818cf8" }}>
                  <Image
                    src={patientMobileUploadQr}
                    alt={`Mobile Upload QR for ${patient.name}`}
                    width={200}
                    height={200}
                    unoptimized
                  />
                  <div className="qr-meta-box">
                    <strong>{patient.name}</strong>
                    <p style={{ color: "#4338ca" }}>Token: PATIENT-{patient.id.slice(-6)}</p>
                    <small>Instant Wi-Fi / Mobile Network Camera Sync</small>
                  </div>
                  
                  <div style={{ display: "flex", flexWrap: "wrap", gap: "8px", justifyContent: "center", width: "100%", marginTop: "4px" }}>
                    <button
                      type="button"
                      className="cal-btn-secondary"
                      onClick={() => patientProfileInputRef.current?.click()}
                    >
                      <Upload size={14} />
                      <span>Upload from PC</span>
                    </button>
                    {patientMobileUploadLink && (
                      <a
                        href={patientMobileUploadLink}
                        target="_blank"
                        rel="noreferrer"
                        className="cal-primary-btn"
                        style={{ fontSize: "12px", textDecoration: "none" }}
                      >
                        <ExternalLink size={14} />
                        <span>Open Mobile Link</span>
                      </a>
                    )}
                  </div>
                </div>
              ) : (
                <p className="empty-text">Generating mobile upload QR...</p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
