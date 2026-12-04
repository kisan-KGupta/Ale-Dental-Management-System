"use client";

import { ProfilePdf } from "./profile-pdf";
import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  Stethoscope,
  CalendarPlus,
  Pencil,
  CheckCircle2,
  Clock,
  ShieldCheck,
  Building2,
  User,
  X,
} from "lucide-react";
import "./doctor-directory.css";

type Doctor = {
  id: string;
  fullName: string;
  specialty: string | null;
  qualifications: string | null;
  licenseNumber: string | null;
  contact: string | null;
  active: boolean;
  consultationAvailable: boolean;
  appointmentEligible: boolean;
  staffProfileId: string | null;
  linkedStaffName: string | null;
  branchIds: string[];
  branchNames: string[];
  updatedAt: string;
};

type Branch = { id: string; name: string };
type Staff = { id: string; name: string; branchId: string };

function getInitials(name: string): string {
  const parts = name.replace(/^Dr\.?\s+/i, "").trim().split(/\s+/);
  if (parts.length >= 2) {
    return `${parts[0]?.[0] || ""}${parts[1]?.[0] || ""}`.toUpperCase();
  }
  return (parts[0]?.slice(0, 2) || "DR").toUpperCase();
}

export function DoctorDirectoryView({
  doctors,
  branches,
  staff,
  canManage,
}: {
  doctors: Doctor[];
  branches: Branch[];
  staff: Staff[];
  canManage: boolean;
}) {
  const router = useRouter();
  const [editing, setEditing] = useState<Doctor | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const totalDoctors = doctors.length;
  const availableConsultation = doctors.filter((d) => d.consultationAvailable).length;
  const appointmentEligible = doctors.filter((d) => d.appointmentEligible).length;
  const licensedCount = doctors.filter((d) => d.licenseNumber).length;

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editing) return;
    setBusy(true);
    setError("");
    setMessage("");

    const form = new FormData(event.currentTarget);
    const input = {
      id: editing.id,
      expectedUpdatedAt: editing.updatedAt,
      fullName: String(form.get("fullName") ?? ""),
      specialty: String(form.get("specialty") ?? ""),
      qualifications: String(form.get("qualifications") ?? ""),
      licenseNumber: String(form.get("licenseNumber") ?? ""),
      contact: String(form.get("contact") ?? ""),
      staffProfileId: String(form.get("staffProfileId") ?? "") || null,
      branchIds: form.getAll("branchIds").map(String),
      active: form.has("active"),
      consultationAvailable: form.has("consultationAvailable"),
      appointmentEligible: form.has("appointmentEligible"),
    };

    try {
      const response = await fetch("/api/doctor-directory", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not save doctor profile.");
      setEditing(null);
      setMessage("Doctor directory profile saved successfully.");
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save doctor profile.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="doctor-directory-container">
      {/* Feedback Messages */}
      {message && (
        <div className="live-patients-notice" role="status">
          <CheckCircle2 size={16} />
          <span>{message}</span>
        </div>
      )}
      {error && (
        <div className="live-patients-error" role="alert">
          <span>{error}</span>
        </div>
      )}

      {/* Overview Metrics Bar */}
      <div className="doctor-directory-stats">
        <div className="doc-stat-card">
          <span className="doc-stat-label">Registered Dentists</span>
          <strong>{totalDoctors}</strong>
          <small>Doctors in Directory</small>
        </div>
        <div className="doc-stat-card">
          <span className="doc-stat-label">Chairside Available</span>
          <strong style={{ color: "#047857" }}>{availableConsultation}</strong>
          <small>Ready for Consultation</small>
        </div>
        <div className="doc-stat-card">
          <span className="doc-stat-label">Appointment Eligible</span>
          <strong style={{ color: "#24358b" }}>{appointmentEligible}</strong>
          <small>Accepting Online Booking</small>
        </div>
        <div className="doc-stat-card">
          <span className="doc-stat-label">NMC Verified</span>
          <strong style={{ color: "#d97706" }}>{licensedCount}</strong>
          <small>Nepal Medical Council Reg</small>
        </div>
      </div>

      {/* Edit Doctor Drawer/Modal */}
      {canManage && editing && (
        <section className="live-patients-card" aria-label="Edit doctor directory entry">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "16px" }}>
            <h2 style={{ margin: 0, fontSize: "19px", color: "#172451" }}>
              Edit Profile: {editing.fullName}
            </h2>
            <button
              type="button"
              className="doc-edit-btn"
              onClick={() => setEditing(null)}
              aria-label="Cancel editing"
            >
              <X size={16} />
            </button>
          </div>

          <form key={editing.id} className="foundation-form" onSubmit={save}>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "14px" }}>
              <label>
                Full Name *
                <input name="fullName" required maxLength={120} defaultValue={editing.fullName} />
              </label>
              <label>
                Dental Specialty
                <input
                  name="specialty"
                  maxLength={150}
                  placeholder="e.g. Oral & Maxillofacial Surgeon"
                  defaultValue={editing.specialty ?? ""}
                />
              </label>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "14px" }}>
              <label>
                Qualifications
                <input
                  name="qualifications"
                  maxLength={300}
                  placeholder="e.g. BDS, MDS"
                  defaultValue={editing.qualifications ?? ""}
                />
              </label>
              <label>
                NMC License Number
                <input
                  name="licenseNumber"
                  maxLength={100}
                  placeholder="e.g. 43219800"
                  defaultValue={editing.licenseNumber ?? ""}
                />
              </label>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "14px" }}>
              <label>
                Contact Phone
                <input name="contact" maxLength={120} defaultValue={editing.contact ?? ""} />
              </label>
              <label>
                Linked Staff Account
                <select name="staffProfileId" defaultValue={editing.staffProfileId ?? ""}>
                  <option value="">No login account linked</option>
                  {staff.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name} · {branches.find((b) => b.id === item.branchId)?.name}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <fieldset style={{ marginTop: "12px", border: "1px solid #e2e8f0", borderRadius: "10px", padding: "12px" }}>
              <legend style={{ fontWeight: 600, color: "#475569", fontSize: "13px" }}>
                Confirmed Branch Affiliations
              </legend>
              <div style={{ display: "flex", flexWrap: "wrap", gap: "12px", marginTop: "6px" }}>
                {branches.map((item) => (
                  <label key={item.id} className="foundation-check">
                    <input
                      type="checkbox"
                      name="branchIds"
                      value={item.id}
                      defaultChecked={editing.branchIds.includes(item.id)}
                    />
                    {item.name}
                  </label>
                ))}
              </div>
            </fieldset>

            <div style={{ display: "flex", flexWrap: "wrap", gap: "18px", marginTop: "12px" }}>
              <label className="foundation-check">
                <input type="checkbox" name="active" defaultChecked={editing.active} />
                Active Directory Entry
              </label>
              <label className="foundation-check">
                <input
                  type="checkbox"
                  name="consultationAvailable"
                  defaultChecked={editing.consultationAvailable}
                />
                Available for Consultation
              </label>
              <label className="foundation-check">
                <input
                  type="checkbox"
                  name="appointmentEligible"
                  defaultChecked={editing.appointmentEligible}
                />
                Eligible for Online Appointments
              </label>
            </div>

            <div className="foundation-actions" style={{ marginTop: "18px" }}>
              <button type="submit" disabled={busy} className="button button-primary">
                {busy ? "Saving…" : "Save Doctor Profile"}
              </button>
              <button
                type="button"
                className="button button-outline"
                onClick={() => setEditing(null)}
              >
                Cancel
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Doctor Cards Grid */}
      <section aria-label="Doctors Directory Grid">
        <div className="doctors-cards-grid">
          {doctors.map((item) => (
            <article key={item.id} className="doc-profile-card">
              <div className="doc-card-top">
                <div className="doc-card-identity">
                  <div className="doc-card-avatar">{getInitials(item.fullName)}</div>
                  <div className="doc-card-meta">
                    <h3>{item.fullName}</h3>
                    <span className="doc-card-specialty">
                      {item.specialty || "General Dental Surgeon"}
                    </span>
                    <span className="doc-card-qualifications">
                      {item.qualifications || "BDS Registered"}
                    </span>
                  </div>
                </div>

                {canManage && (
                  <button
                    type="button"
                    className="doc-edit-btn"
                    title={`Edit ${item.fullName}`}
                    onClick={() => {
                      setEditing(item);
                      setError("");
                      setMessage("");
                    }}
                  >
                    <Pencil size={15} />
                  </button>
                )}
              </div>

              <ProfilePdf title={item.fullName} fields={[["Specialty",item.specialty],["Qualifications",item.qualifications],["Registration",item.licenseNumber],["Branches",item.branchNames.join(", ")],["Contact",item.contact]]} />{/* Badges */}
              <div className="doc-badges-row">
                {item.licenseNumber && (
                  <span className="doc-nmc-badge" title="Nepal Medical Council License">
                    NMC: {item.licenseNumber}
                  </span>
                )}
                {item.branchNames.map((bName, idx) => (
                  <span key={idx} className="doc-branch-badge">
                    {bName}
                  </span>
                ))}
              </div>

              {/* Status Row */}
              <div className="doc-status-pills">
                <span
                  className={`doc-status-indicator ${
                    item.consultationAvailable ? "available" : "busy"
                  }`}
                >
                  <Clock size={13} />
                  {item.consultationAvailable ? "Consultation Available" : "On Leave / Unavailable"}
                </span>
                {item.appointmentEligible && (
                  <span className="doc-status-indicator available">
                    <CheckCircle2 size={13} /> Booking Open
                  </span>
                )}
              </div>

              {/* Action Buttons */}
              <div className="doc-card-actions">
                <Link
                  href={`/app/live-visits?doctor=${encodeURIComponent(item.fullName)}`}
                  className="doc-action-btn primary"
                >
                  <Stethoscope size={14} /> Chairside Care
                </Link>
                <Link
                  href={`/app/live-appointments?doctor=${encodeURIComponent(item.fullName)}`}
                  className="doc-action-btn secondary"
                >
                  <CalendarPlus size={14} /> Schedule
                </Link>
              </div>
            </article>
          ))}
        </div>

        {!doctors.length && (
          <p className="empty-notice" style={{ textAlign: "center", padding: "40px" }}>
            No doctors found matching this branch filter.
          </p>
        )}
      </section>
    </div>
  );
}
