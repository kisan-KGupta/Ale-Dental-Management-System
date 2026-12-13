"use client";

import { ProfilePdf } from "./profile-pdf";
import { useState, type ChangeEvent, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  Stethoscope,
  CalendarPlus,
  Pencil,
  CheckCircle2,
  Clock,
  ShieldCheck,
  UserPlus,
  ImagePlus,
  Trash2,
  X,
} from "lucide-react";
import "./doctor-directory.css";

export type DirectoryDoctorItem = {
  id: string;
  fullName: string;
  specialty: string | null;
  qualifications: string | null;
  postGraduation: string | null;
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
  experience: string;
  verificationStatus: "PENDING" | "VERIFIED" | "UNVERIFIED";
  description: string;
  services: string;
  languages: string;
  availableDays: string;
  consultationHours: string;
  photo: string;
  showOnWebsite: boolean;
  featureOnHomepage: boolean;
};

type Branch = { id: string; name: string };
type Staff = { id: string; name: string; branchId: string };

const EMPTY_FORM: Omit<DirectoryDoctorItem, "id" | "linkedStaffName" | "branchNames" | "updatedAt"> = {
  fullName: "",
  specialty: "",
  qualifications: "",
  postGraduation: "",
  licenseNumber: "",
  contact: "",
  active: true,
  consultationAvailable: true,
  appointmentEligible: false,
  staffProfileId: null,
  branchIds: [],
  experience: "",
  verificationStatus: "PENDING",
  description: "",
  services: "",
  languages: "Nepali, English",
  availableDays: "Sun - Fri",
  consultationHours: "10 AM - 5 PM",
  photo: "",
  showOnWebsite: true,
  featureOnHomepage: false,
};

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
  doctors: DirectoryDoctorItem[];
  branches: Branch[];
  staff: Staff[];
  canManage: boolean;
}) {
  const router = useRouter();
  const [formMode, setFormMode] = useState<"closed" | "create" | "edit">("closed");
  const [editing, setEditing] = useState<DirectoryDoctorItem | null>(null);
  const [photoData, setPhotoData] = useState("");
  const [verificationStatus, setVerificationStatus] = useState<"PENDING" | "VERIFIED" | "UNVERIFIED">("PENDING");
  const [branchId, setBranchId] = useState("");
  const [linkedStaffId, setLinkedStaffId] = useState("");
  const [allowBooking, setAllowBooking] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const totalDoctors = doctors.length;
  const availableConsultation = doctors.filter((d) => d.consultationAvailable).length;
  const appointmentEligible = doctors.filter((d) => d.appointmentEligible).length;
  const verifiedCount = doctors.filter((d) => d.verificationStatus === "VERIFIED").length;

  function openCreate() {
    setBranchId("");
    setEditing(null);
    setPhotoData("");
    setVerificationStatus("PENDING");
    setLinkedStaffId("");
    setAllowBooking(false);
    setError("");
    setMessage("");
    setFormMode("create");
  }

  function openEdit(item: DirectoryDoctorItem) {
    setBranchId(item.branchIds[0] ?? "");
    setEditing(item);
    setPhotoData(item.photo || "");
    setVerificationStatus(item.verificationStatus || "PENDING");
    setLinkedStaffId(item.staffProfileId || "");
    setAllowBooking(item.appointmentEligible);
    setError("");
    setMessage("");
    setFormMode("edit");
  }

  function closeForm() {
    setFormMode("closed");
    setEditing(null);
    setError("");
  }

  async function handlePhotoChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setError("Please upload a JPG, PNG, or WEBP image.");
      return;
    }
    if (file.size > 700_000) {
      setError("Profile photo must be under 700 KB.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setPhotoData(reader.result);
        setError("");
      }
    };
    reader.readAsDataURL(file);
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (formMode === "closed") return;
    setBusy(true);
    setError("");
    setMessage("");

    const form = new FormData(event.currentTarget);
    const branchIds = form.getAll("branchIds").map(String).filter(Boolean);
    const showOnWebsite = form.has("showOnWebsite");
    const featureOnHomepage = form.has("featureOnHomepage");
    const wantBooking = form.has("appointmentEligible");
    const staffProfileId = String(form.get("staffProfileId") ?? "") || null;

    if (wantBooking && !staffProfileId) {
      setError("To allow online appointment booking, please link an active dentist login account under Additional Details.");
      setBusy(false);
      return;
    }

    const directoryPayload = {
      ...(formMode === "edit" && editing ? { id: editing.id, expectedUpdatedAt: editing.updatedAt } : {}),
      fullName: String(form.get("fullName") ?? "").trim(),
      specialty: String(form.get("specialty") ?? "").trim(),
      postGraduation: String(form.get("postGraduation") ?? "").trim(),
      qualifications: String(form.get("qualifications") ?? "").trim(),
      licenseNumber: String(form.get("licenseNumber") ?? "").trim(),
      contact: String(form.get("contact") ?? "").trim(),
      staffProfileId,
      branchIds,
      active: showOnWebsite || wantBooking || form.has("active"),
      consultationAvailable: form.has("consultationAvailable") || wantBooking,
      appointmentEligible: wantBooking,
    };

    try {
      const response = await fetch("/api/doctor-directory", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(directoryPayload),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not save doctor profile.");

      const doctorId = data.id || editing?.id;
      if (doctorId) {
        const portfolioPayload = {
          kind: "doctor" as const,
          id: doctorId,
          description: String(form.get("description") ?? "").trim(),
          services: String(form.get("services") ?? "").trim(),
          photo: photoData,
          experience: String(form.get("experience") ?? "").trim(),
          verificationStatus,
          languages: String(form.get("languages") ?? "").trim(),
          availableDays: String(form.get("availableDays") ?? "").trim(),
          consultationHours: String(form.get("consultationHours") ?? "").trim(),
          showOnWebsite,
          featureOnHomepage,
        };
        const pResponse = await fetch("/api/operations/portfolio", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(portfolioPayload),
        });
        if (!pResponse.ok) {
          const pData = await pResponse.json().catch(() => ({}));
          throw new Error(pData.error || "Doctor record saved, but website profile details could not be updated.");
        }
      }

      setFormMode("closed");
      setEditing(null);
      setMessage(formMode === "create" ? "New doctor added successfully." : "Doctor profile updated successfully.");
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save doctor profile.");
    } finally {
      setBusy(false);
    }
  }

  const defaults = formMode === "edit" && editing ? editing : EMPTY_FORM;

  return (
    <div className="doctor-directory-container">
      {/* Top Toolbar */}
      <div className="doc-directory-toolbar">
        <div>
          <h2 className="doc-toolbar-title">Practitioner Directory</h2>
          <p className="doc-toolbar-subtitle">
            Manage dentist credentials, NMC verification, branch affiliations, and public website visibility.
          </p>
        </div>
        {canManage && formMode === "closed" && (
          <button type="button" className="doc-add-btn" onClick={openCreate}>
            <UserPlus size={16} />
            <span>Add New Doctor</span>
          </button>
        )}
      </div>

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
          <strong style={{ color: "#059669" }}>{verifiedCount}</strong>
          <small>Verified Council Credentials</small>
        </div>
      </div>

      {/* Add / Edit Doctor Form (7 Structured Sections) */}
      {canManage && formMode !== "closed" && (
        <section className="doc-admin-form-card" aria-label={formMode === "create" ? "Add New Doctor" : "Edit Doctor"}>
          <div className="doc-admin-form-header">
            <div>
              <h2>{formMode === "create" ? "Add New Doctor" : `Edit Doctor: ${editing?.fullName}`}</h2>
              <p>Manage dentist information and credentials</p>
            </div>
            <div className="doc-admin-header-right">
              <span className="doc-admin-badge">Admin</span>
              <button
                type="button"
                className="doc-edit-btn"
                onClick={closeForm}
                aria-label="Close doctor form"
              >
                <X size={16} />
              </button>
            </div>
          </div>

          <form key={editing?.id ?? "new-doctor"} className="doc-admin-form" onSubmit={save}>
            {/* 01. Basic Information */}
            <div className="doc-form-section">
              <h3 className="doc-section-heading">01. Basic Information</h3>
              <div className="doc-form-grid-2">
                <label className="doc-field">
                  <span>Full Name <em>*</em></span>
                  <input
                    name="fullName"
                    required
                    maxLength={120}
                    placeholder="Dr. Full Name"
                    defaultValue={defaults.fullName}
                  />
                </label>
                <label className="doc-field">
                  <span>Designation <em>*</em></span>
                  <input
                    name="specialty"
                    required
                    maxLength={150}
                    placeholder="General Dentist"
                    defaultValue={defaults.specialty ?? ""}
                  />
                </label>
                <label className="doc-field">
                  <span>Graduation <em>*</em></span>
                  <input
                    name="qualifications"
                    required
                    maxLength={300}
                    placeholder="BDS"
                    defaultValue={defaults.qualifications ?? ""}
                  />
                </label>
                <label className="doc-field">
                  <span>Post Graduation</span>
                  <input name="postGraduation" maxLength={300} placeholder="MDS" defaultValue={defaults.postGraduation ?? ""} />
                </label>
                <label className="doc-field">
                  <span>Experience</span>
                  <input
                    name="experience"
                    maxLength={80}
                    placeholder="e.g. 8 Years"
                    defaultValue={defaults.experience}
                  />
                </label>
              </div>
            </div>

            {/* 02. Professional Registration */}
            <div className="doc-form-section">
              <h3 className="doc-section-heading">02. Professional Registration</h3>
              <div className="doc-nmc-panel">
                <div className="doc-nmc-panel-title">
                  <ShieldCheck size={16} />
                  <span>NMC Credentials</span>
                </div>
                <div className="doc-form-grid-2">
                  <label className="doc-field">
                    <span>NMC No. <em>*</em></span>
                    <input
                      name="licenseNumber"
                      required
                      maxLength={100}
                      placeholder="Enter NMC registration number"
                      defaultValue={defaults.licenseNumber ?? ""}
                    />
                  </label>
                  <label className="doc-field">
                    <span>Verification Status</span>
                    <select
                      name="verificationStatus"
                      value={verificationStatus}
                      onChange={(e) =>
                        setVerificationStatus(e.target.value as "PENDING" | "VERIFIED" | "UNVERIFIED")
                      }
                    >
                      <option value="PENDING">Pending Verification</option>
                      <option value="VERIFIED">NMC Verified</option>
                      <option value="UNVERIFIED">Unverified</option>
                    </select>
                  </label>
                </div>
                <p className="doc-nmc-helper">
                  Verified status should only be assigned after checking official records.
                </p>
              </div>
            </div>

            {/* 03. About Doctor */}
            <div className="doc-form-section">
              <h3 className="doc-section-heading">03. About Doctor</h3>
              <label className="doc-field">
                <textarea
                  name="description"
                  rows={4}
                  maxLength={2000}
                  placeholder="Write professional biography, education, experience and achievements..."
                  defaultValue={defaults.description}
                />
              </label>
            </div>

            {/* 04. Specialization / Services */}
            <div className="doc-form-section">
              <h3 className="doc-section-heading">04. Specialization &amp; Services</h3>
              <label className="doc-field">
                <textarea
                  name="services"
                  rows={2}
                  maxLength={1000}
                  placeholder="Root Canal, Dental Implants, Orthodontics, Cosmetic Dentistry..."
                  defaultValue={defaults.services}
                />
              </label>
            </div>

            {/* 05. Additional Details */}
            <div className="doc-form-section">
              <h3 className="doc-section-heading">05. Additional Details</h3>
              <div className="doc-form-grid-2">
                <label className="doc-field">
                  <span>Languages</span>
                  <input
                    name="languages"
                    maxLength={200}
                    placeholder="Nepali, English"
                    defaultValue={defaults.languages}
                  />
                </label>
                <label className="doc-field">
                  <span>Contact Phone</span>
                  <input
                    name="contact"
                    maxLength={120}
                    placeholder="98XXXXXXXX"
                    defaultValue={defaults.contact ?? ""}
                  />
                </label>
                <label className="doc-field">
                  <span>Available Days</span>
                  <input
                    name="availableDays"
                    maxLength={120}
                    placeholder="Sun - Fri"
                    defaultValue={defaults.availableDays}
                  />
                </label>
                <label className="doc-field">
                  <span>Consultation Hours</span>
                  <input
                    name="consultationHours"
                    maxLength={120}
                    placeholder="10 AM - 5 PM"
                    defaultValue={defaults.consultationHours}
                  />
                </label>
              </div>

              <div className="doc-form-grid-2" style={{ marginTop: "12px" }}>
                <fieldset className="doc-branch-fieldset">
                  <legend>Clinic Branch</legend>
                  <select name="branchIds" aria-label="Assigned branch" value={branchId} onChange={event => { setBranchId(event.target.value); setLinkedStaffId(""); setAllowBooking(false); }}>
                    <option value="">Unassigned</option>
                    {branches.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
                  </select>
                </fieldset>

                <label className="doc-field">
                  <span>Linked Dentist Login Account</span>
                  <select
                    name="staffProfileId"
                    value={linkedStaffId}
                    onChange={(e) => setLinkedStaffId(e.target.value)}
                  >
                    <option value="">No login account linked</option>
                    {staff.filter(item => item.branchId === branchId).map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.name} · {branches.find((b) => b.id === item.branchId)?.name}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            </div>

            {/* 06. Doctor Profile Photo */}
            <div className="doc-form-section">
              <h3 className="doc-section-heading">06. Doctor Profile Photo</h3>
              <div className="doc-photo-dropzone">
                {photoData ? (
                  <div className="doc-photo-preview-wrap">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={photoData} alt="Doctor preview" className="doc-photo-preview" />
                    <div className="doc-photo-preview-actions">
                      <label className="doc-upload-btn">
                        <span>Change Image</span>
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          hidden
                          onChange={(e) => void handlePhotoChange(e)}
                        />
                      </label>
                      <button
                        type="button"
                        className="doc-remove-photo-btn"
                        onClick={() => setPhotoData("")}
                      >
                        <Trash2 size={14} />
                        <span>Remove</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="doc-photo-empty">
                    <ImagePlus size={26} className="doc-photo-icon" />
                    <strong>Upload Doctor Photo</strong>
                    <span>JPG, PNG, WEBP · Recommended 500 × 500 px</span>
                    <label className="doc-upload-btn">
                      <span>Choose Image</span>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        hidden
                        onChange={(e) => void handlePhotoChange(e)}
                      />
                    </label>
                  </div>
                )}
              </div>
            </div>

            {/* 07. Website Display Settings */}
            <div className="doc-form-section">
              <h3 className="doc-section-heading">07. Website Display Settings</h3>
              <div className="doc-display-checks">
                <label className="foundation-check">
                  <input type="checkbox" name="showOnWebsite" defaultChecked={defaults.showOnWebsite} />
                  <span>Show on website</span>
                </label>
                <label className="foundation-check">
                  <input type="checkbox" name="featureOnHomepage" defaultChecked={defaults.featureOnHomepage} />
                  <span>Feature on homepage</span>
                </label>
                <label className="foundation-check">
                  <input
                    type="checkbox"
                    name="appointmentEligible"
                    checked={allowBooking}
                    onChange={(e) => setAllowBooking(e.target.checked)}
                  />
                  <span>Allow appointment booking</span>
                </label>
                <label className="foundation-check">
                  <input
                    type="checkbox"
                    name="consultationAvailable"
                    defaultChecked={defaults.consultationAvailable}
                  />
                  <span>Available for chairside consultation</span>
                </label>
              </div>
              {allowBooking && !linkedStaffId && (
                <p className="doc-booking-hint">
                  Note: Select a Linked Dentist Login Account in Section 05 to enable direct appointment booking.
                </p>
              )}
            </div>

            {/* Footer */}
            <div className="doc-admin-form-footer">
              <button type="button" className="doc-footer-cancel" onClick={closeForm}>
                Cancel
              </button>
              <button type="submit" disabled={busy} className="doc-footer-save">
                {busy ? "Saving…" : "Save Doctor"}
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
                  {item.photo ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={item.photo} alt={item.fullName} className="doc-card-avatar-img" />
                  ) : (
                    <div className="doc-card-avatar">{getInitials(item.fullName)}</div>
                  )}
                  <div className="doc-card-meta">
                    <h3>{item.fullName}</h3>
                    <span className="doc-card-specialty">
                      {item.specialty || "Dental practitioner"}
                    </span>
                    {item.qualifications && <span className="doc-card-qualifications">{item.qualifications}</span>}
                    {item.experience && <span className="doc-card-qualifications">{item.experience} Experience</span>}
                  </div>
                </div>

                {canManage && (
                  <button
                    type="button"
                    className="doc-edit-btn"
                    title={`Edit ${item.fullName}`}
                    onClick={() => openEdit(item)}
                  >
                    <Pencil size={15} />
                  </button>
                )}
              </div>

              <ProfilePdf
                title={item.fullName}
                fields={[
                  ["Designation", item.specialty],
                  ["Graduation", item.qualifications],
                  ["Post Graduation", item.postGraduation],
                  ["Experience", item.experience],
                  ["Registration", item.licenseNumber],
                  ["Branches", item.branchNames.join(", ")],
                  ["Contact", item.contact],
                ]}
              />

              {/* Badges */}
              <div className="doc-badges-row">
                {item.verificationStatus === "VERIFIED" && (
                  <span className="doc-verified-pill">
                    <ShieldCheck size={12} /> NMC Verified
                  </span>
                )}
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
                {item.staffProfileId && item.branchIds[0] && item.appointmentEligible && <Link
                  href={`/app/live-appointments?branchId=${encodeURIComponent(item.branchIds[0])}&doctorId=${encodeURIComponent(item.staffProfileId)}#appointment-booking-form`}
                  className="doc-action-btn secondary"
                >
                  <CalendarPlus size={14} /> Book Appointment
                </Link>}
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
