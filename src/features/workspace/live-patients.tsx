"use client";

import { AppointmentRequestInbox } from "./appointment-requests";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  Download,
  Upload,
  UserPlus,
  Link2,
  User,
  Pencil,
  Stethoscope,
  CalendarPlus,
  Trash2,
  AlertCircle,
  X,
  Search,
  Users,
  Tag,
} from "lucide-react";
import { SavedWorkspaceHeader } from "./saved-workspace-header";
import { DataExportImportModal } from "./data-export-import-modal";
import { PatientBarcodeSticker, type PatientBarcodeData } from "./patient-barcode-sticker";
import "./live-patients.css";

type Branch = { id: string; code: string; name: string };
type Patient = {
  id: string;
  patientNumber: string;
  name: string;
  phone: string | null;
  age?: number | null;
  gender?: string | null;
  address?: string | null;
  emergencyContact?: string | null;
  medicalAlerts?: string | null;
  active?: boolean;
  createdAt?: string | Date;
  registrations: { branchId: string; registerNumber?: string }[];
};

export function LivePatients({
  branches,
  initialPatients,
  isCentral,
  canWrite,
  canReadVisits,
  navigationPermissions,
  initialBranchId,
}: {
  branches: Branch[];
  initialPatients: Patient[];
  isCentral: boolean;
  canWrite: boolean;
  canReadVisits: boolean;
  navigationPermissions: string[];
  initialBranchId?: string;
}) {
  const router = useRouter();
  const [branchId, setBranchId] = useState(initialBranchId ?? (isCentral ? "" : branches[0]?.id ?? ""));
  const [registrationBranch, setRegistrationBranch] = useState(initialBranchId || branches[0]?.id || "");
  const [patients, setPatients] = useState<Patient[] | null>(initialPatients);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  // Primary Patient Workflow Mode: [ 1. existing ] [ 2. new ] [ 3. directory ]
  const [patientWorkflowMode, setPatientWorkflowMode] = useState<"existing" | "new" | "directory">("existing");
  const [selectedQuickPatient, setSelectedQuickPatient] = useState<Patient | null>(null);

  // Directory Search Filter
  const [search, setSearch] = useState("");

  // New Patient Form States
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [age, setAge] = useState("");
  const [gender, setGender] = useState("female");
  const [address, setAddress] = useState("");
  const [emergencyContact, setEmergencyContact] = useState("");
  const [medicalAlerts, setMedicalAlerts] = useState("");
  const [saving, setSaving] = useState(false);
  const [confirmPossibleDuplicate, setConfirmPossibleDuplicate] = useState(false);
  const [duplicateDetected, setDuplicateDetected] = useState(false);

  // Attach Existing Patient States
  const [attachSearch, setAttachSearch] = useState("");
  const [attachNumber, setAttachNumber] = useState("");
  const [attachName, setAttachName] = useState("");
  const [attachBranch, setAttachBranch] = useState(branches[0]?.id ?? "");
  const [identityConfirmed, setIdentityConfirmed] = useState(false);
  const [attaching, setAttaching] = useState(false);
  const [showAttachDropdown, setShowAttachDropdown] = useState(false);

  // Edit Patient Modal State
  const [editingPatient, setEditingPatient] = useState<Patient | null>(null);
  const [editName, setEditName] = useState("");
  const [editPhone, setEditPhone] = useState("");
  const [editAge, setEditAge] = useState("");
  const [editGender, setEditGender] = useState("female");
  const [editAddress, setEditAddress] = useState("");
  const [editEmergencyContact, setEditEmergencyContact] = useState("");
  const [editMedicalAlerts, setEditMedicalAlerts] = useState("");
  const [updating, setUpdating] = useState(false);

  // Deactivate Patient State
  const [deactivatingId, setDeactivatingId] = useState<string | null>(null);

  // Barcode Sticker State
  const [barcodeStickerPatient, setBarcodeStickerPatient] = useState<PatientBarcodeData | null>(null);

  // Export / Import Modal
  const [showTransferModal, setShowTransferModal] = useState(false);
  const [transferDefaultTab, setTransferDefaultTab] = useState<"export" | "import">("export");

  // Load patient records
  const [inactive, setInactive] = useState(false);
  const [page, setPage] = useState(0);
  const requestNumber = useRef(0);
  const directory = patientWorkflowMode === "directory";
  const registrationLookup = phone.trim().length >= 6 ? phone.trim() : name.trim();
  const lookup = directory ? search.trim()
    : patientWorkflowMode === "new" ? registrationLookup : attachSearch.trim();
  const scanRequest = useRef(0);
  const offset = directory ? page * 100 : 0;
  const archived = directory && inactive;
  const loadPatients = useCallback(async (signal?: AbortSignal) => {
    const sequence = ++requestNumber.current;
    setLoading(true);
    setError("");
    try {
      const query = "?" + new URLSearchParams({
        ...(branchId ? { branchId } : {}), search: lookup, skip: String(offset), take: "101",
        inactive: archived ? "1" : "0",
      });
      const response = await fetch(`/api/patients${query}`, {
        signal,
        credentials: "same-origin",
        cache: "no-store",
      });
      if (response.status === 401) {
        router.replace("/login");
        return;
      }
      if (!response.ok) throw new Error("Patient records could not be loaded.");
      const body = (await response.json()) as { patients: Patient[] };
      if (sequence === requestNumber.current) setPatients(body.patients);
    } catch (cause) {
      if (signal?.aborted || sequence !== requestNumber.current) return;
      setPatients(null);
      setError(cause instanceof Error ? cause.message : "Unable to load patients.");
    } finally {
      if (!signal?.aborted && sequence === requestNumber.current) setLoading(false);
    }
  }, [branchId, lookup, offset, archived, router]);

  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(() => void loadPatients(controller.signal), 220);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [loadPatients]);

  // Register New Patient Submit
  async function register(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setNotice("");
    setError("");
    try {
      const response = await fetch("/api/patients", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          phone: phone || undefined,
          age: age ? Number(age) : undefined,
          gender: gender || undefined,
          address: address || undefined,
          emergencyContact: emergencyContact || undefined,
          medicalAlerts: medicalAlerts || undefined,
          confirmPossibleDuplicate,
          ...(isCentral ? { branchId: registrationBranch } : {}),
        }),
      });
      if (response.status === 401) {
        router.replace("/login");
        return;
      }
      const body = (await response.json()) as {
        patient?: {
          patientNumber: string;
          id: string;
          name?: string;
          phone?: string | null;
          age?: number | null;
          gender?: string | null;
        };
        error?: string;
      };
      if (!response.ok) {
        if (response.status === 409) setDuplicateDetected(true);
        throw new Error(body.error || "Patient could not be saved.");
      }
      const savedPatient = body.patient;
      setName("");
      setPhone("");
      setAge("");
      setGender("female");
      setAddress("");
      setEmergencyContact("");
      setMedicalAlerts("");
      setConfirmPossibleDuplicate(false);
      setDuplicateDetected(false);
      setNotice(`Saved patient ${savedPatient?.patientNumber ?? ""}. Click "Print Barcode Sticker" below to print for dental card.`);
      if (savedPatient) {
        const curBranch = branches.find((b) => b.id === (isCentral ? registrationBranch : branchId));
        setBarcodeStickerPatient({
          id: savedPatient.id,
          patientNumber: savedPatient.patientNumber,
          name: savedPatient.name || name,
          phone: savedPatient.phone || phone || null,
          age: savedPatient.age || (age ? Number(age) : null),
          gender: savedPatient.gender || gender,
          branchName: curBranch?.name,
          createdAt: new Date(),
        });
      }
      await loadPatients();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to save patient.");
    } finally {
      setSaving(false);
    }
  }

  // Attach Existing Patient Submit
  async function attach(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setAttaching(true);
    setNotice("");
    setError("");
    try {
      const response = await fetch("/api/patients/attach", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          patientNumber: attachNumber,
          name: attachName,
          identityConfirmed,
          ...(isCentral ? { branchId: attachBranch } : {}),
        }),
      });
      if (response.status === 401) {
        router.replace("/login");
        return;
      }
      const body = (await response.json()) as { error?: string; patient?: { patientNumber: string } };
      if (!response.ok) throw new Error(body.error || "Could not register this patient at the branch.");
      setAttachNumber("");
      setAttachName("");
      setAttachSearch("");
      setIdentityConfirmed(false);
      setNotice(`Patient ${body.patient?.patientNumber ?? ""} is now registered at this branch.`);
      await loadPatients();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not attach patient.");
    } finally {
      setAttaching(false);
    }
  }

  // Open Edit Patient Modal
  function openEdit(patient: Patient) {
    setEditingPatient(patient);
    setEditName(patient.name);
    setEditPhone(patient.phone || "");
    setEditAge(patient.age ? String(patient.age) : "");
    setEditGender(patient.gender || "female");
    setEditAddress(patient.address || "");
    setEditEmergencyContact(patient.emergencyContact || "");
    setEditMedicalAlerts(patient.medicalAlerts || "");
  }

  // Submit Patient Edit
  async function handleUpdatePatient(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editingPatient) return;
    setUpdating(true);
    setError("");
    try {
      const response = await fetch(`/api/patients/${editingPatient.id}`, {
        method: "PATCH",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: editName,
          phone: editPhone || undefined,
          age: editAge ? Number(editAge) : null,
          gender: editGender,
          address: editAddress || null,
          emergencyContact: editEmergencyContact || null,
          medicalAlerts: editMedicalAlerts || null,
        }),
      });
      if (response.status === 401) {
        router.replace("/login");
        return;
      }
      const body = (await response.json()) as { error?: string; patient?: Patient };
      if (!response.ok) throw new Error(body.error || "Could not update patient details.");
      setEditingPatient(null);
      setNotice(`Patient record ${editingPatient.patientNumber} updated successfully.`);
      await loadPatients();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not update patient.");
    } finally {
      setUpdating(false);
    }
  }

  // Deactivate Patient Action
  async function handleDeactivate(patient: Patient) {
    if (!confirm(`Are you sure you want to deactivate patient ${patient.name} (${patient.patientNumber})?`)) {
      return;
    }
    setDeactivatingId(patient.id);
    setError("");
    try {
      const response = await fetch(`/api/patients/${patient.id}`, {
        method: "DELETE",
        credentials: "same-origin",
      });
      if (response.status === 401) {
        router.replace("/login");
        return;
      }
      if (!response.ok) {
        const body = (await response.json()) as { error?: string };
        throw new Error(body.error || "Could not deactivate patient.");
      }
      setNotice(`Patient ${patient.patientNumber} has been deactivated.`);
      await loadPatients();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not deactivate patient.");
    } finally {
      setDeactivatingId(null);
    }
  }

  // Live matching for the Registration form
  const nameTrim = name.trim().toLowerCase();
  const phoneTrim = phone.trim();
  const matchingExisting = (nameTrim.length >= 2 || phoneTrim.length >= 6)
    ? (patients ?? []).filter((p) => {
        const matchName = nameTrim.length >= 2 && p.name.toLowerCase().includes(nameTrim);
        const matchPhone = phoneTrim.length >= 6 && p.phone && p.phone.includes(phoneTrim);
        return matchName || matchPhone;
      }).slice(0, 4)
    : [];

  // Live autocomplete matches for Attach Existing card
  const attachQuery = attachSearch.trim().toLowerCase();
  const attachSuggestions = attachQuery.length >= 2
    ? (patients ?? []).filter((p) =>
        p.name.toLowerCase().includes(attachQuery) ||
        p.patientNumber.toLowerCase().includes(attachQuery) ||
        p.registrations.some(reg => reg.registerNumber?.toLowerCase().includes(attachQuery)) ||
        (p.phone && p.phone.includes(attachQuery))
      ).slice(0, 5)
    : [];

  async function selectScannedPatient(value: string) {
    const attempt = ++scanRequest.current;
    const q = value.trim();
    const params = new URLSearchParams({ search: q, ...(branchId ? { branchId } : {}) });
    try {
      const response = await fetch("/api/patients?" + params, { cache: "no-store" });
      if (!response.ok) throw new Error();
      const { patients: matches } = await response.json() as { patients: Patient[] };
      if (attempt !== scanRequest.current) return;
      const exact = matches.filter(p => p.patientNumber.toLowerCase() === q.toLowerCase()
        || p.registrations.some(reg => reg.registerNumber?.toLowerCase() === q.toLowerCase()));
      // A shared mobile number cannot uniquely identify a family member.
      if (exact.length !== 1) return;
      const patient = exact[0];
      setSelectedQuickPatient(patient);
      setAttachNumber(patient.patientNumber);
      setAttachName(patient.name);
      setAttachSearch("");
      setShowAttachDropdown(false);
    } catch {
      if (attempt === scanRequest.current) setError("Could not look up this card. Try scanning again.");
    }
  }

  // Directory visible filtering
  const visible = (patients ?? []).slice(0, 100);

  async function restorePatient(patient: Patient) {
    if (!confirm("Restore " + patient.patientNumber + " to the active directory?")) return;
    try {
      const response = await fetch("/api/patients/" + patient.id, {
        method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ active: true }),
      });
      if (!response.ok) throw new Error();
      setNotice(patient.patientNumber + " restored.");
      await loadPatients();
    } catch { setError("Patient could not be restored. Try again."); }
  }

  return (
    <main className="live-patients-page">
      <div className="live-patients-content">
        {canWrite && navigationPermissions.includes("appointments.write") && <AppointmentRequestInbox key={branchId} branchId={branchId} reviewEnabled />}
        {/* HEADER BAR */}
        <div className="live-patients-heading">
          <div>
            <p className="live-patients-kicker">SAVED WORKSPACE · PATIENT MANAGEMENT</p>
            <h1>Patient Management & Directory</h1>
            <p>One unified patient identity across all 5 branches with complete clinical and registration history.</p>
          </div>
          <div className="live-patients-actions-bar" style={{ display: "flex", gap: "8px", alignItems: "center" }}>
            <button
              type="button"
              className="live-appointments-refresh"
              onClick={() => {
                setTransferDefaultTab("export");
                setShowTransferModal(true);
              }}
              style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}
            >
              <Download size={14} />
              <span>Export</span>
            </button>
            {canWrite && (
              <button
                type="button"
                className="live-appointments-refresh"
                onClick={() => {
                  setTransferDefaultTab("import");
                  setShowTransferModal(true);
                }}
                style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}
              >
                <Upload size={14} />
                <span>Import Data</span>
              </button>
            )}
          </div>
        </div>

        {error && <p className="live-patients-error" role="alert">{error}</p>}
        {notice && <p className="live-patients-notice" role="status">{notice}</p>}

        {/* PRIMARY WORKFLOW TOGGLE: [ 1. EXISTING PATIENT ] vs [ 2. REGISTER NEW PATIENT ] vs [ 3. ALL REGISTERED PATIENTS ] */}
        <div className="patient-workflow-toggle-bar" role="tablist" aria-label="Patient Workflow Selection">
          <button
            type="button"
            role="tab"
            aria-selected={patientWorkflowMode === "existing"}
            className={`pw-toggle-btn ${patientWorkflowMode === "existing" ? "active" : ""}`}
            onClick={() => setPatientWorkflowMode("existing")}
          >
            <div className="pw-toggle-icon-wrap blue">
              <Search size={18} />
            </div>
            <div className="pw-toggle-text">
              <strong>Existing Patient</strong>
              <small>Search by Name, Phone, or ID · Launch Visit</small>
            </div>
          </button>

          {canWrite && (
            <button
              type="button"
              role="tab"
              aria-selected={patientWorkflowMode === "new"}
              className={`pw-toggle-btn ${patientWorkflowMode === "new" ? "active" : ""}`}
              onClick={() => { scanRequest.current++; setPatientWorkflowMode("new"); }}
            >
              <div className="pw-toggle-icon-wrap orange">
                <UserPlus size={18} />
              </div>
              <div className="pw-toggle-text">
                <strong>Register New Patient</strong>
                <small>Create profile &amp; generate unique Ale Dental ID</small>
              </div>
            </button>
          )}

          <button
            type="button"
            role="tab"
            aria-selected={patientWorkflowMode === "directory"}
            className={`pw-toggle-btn ${patientWorkflowMode === "directory" ? "active" : ""}`}
            onClick={() => { scanRequest.current++; setPatientWorkflowMode("directory"); }}
          >
            <div className="pw-toggle-icon-wrap green">
              <Users size={18} />
            </div>
            <div className="pw-toggle-text">
              <strong>All Registered Patients</strong>
              <small>Master Directory · {patients ? `${patients.length} records` : "Patient Records"}</small>
            </div>
          </button>
        </div>

        {/* WORKFLOW VIEW 1: REGISTER NEW PATIENT */}
        {patientWorkflowMode === "new" && canWrite && (
          <div className="live-patients-new-wrap">
            <section id="register-patient" className="live-patients-card live-patients-form-card" aria-label="Register a new patient">
              <div className="card-top-title-row">
                <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                  <span className="card-icon-badge blue"><UserPlus size={18} /></span>
                  <div>
                    <h2>Register New Patient</h2>
                    <p className="card-subtitle">Generate a unique organisation-wide patient ID with duplicate detection</p>
                  </div>
                </div>
              </div>

              <form onSubmit={register}>
                {isCentral && (
                  <label htmlFor="reg-patient-branch">
                    Registering Branch
                    <select
                      id="reg-patient-branch"
                      value={registrationBranch}
                      onChange={(event) => {
                        setRegistrationBranch(event.target.value);
                        setDuplicateDetected(false);
                        setConfirmPossibleDuplicate(false);
                      }}
                      required
                    >
                      {branches.map((b) => (
                        <option key={b.id} value={b.id}>{b.name}</option>
                      ))}
                    </select>
                  </label>
                )}

                <label htmlFor="reg-patient-name">
                  Full Name *
                  <input
                    id="reg-patient-name"
                    value={name}
                    onChange={(event) => {
                      setName(event.target.value);
                      setDuplicateDetected(false);
                      setConfirmPossibleDuplicate(false);
                    }}
                    required
                    minLength={2}
                    maxLength={80}
                    placeholder="e.g. Ramu Ale"
                  />
                </label>

                {/* LIVE MATCH SUGGESTION / AUTOCOMPLETE ACCORDION */}
                {matchingExisting.length > 0 && (
                  <div className="live-patients-match-dropdown" role="region" aria-label="Similar patient matches">
                    <div className="match-dropdown-header">
                      <AlertCircle size={14} />
                      <span>Existing records found with similar name or phone:</span>
                    </div>
                    {matchingExisting.map((p) => (
                      <div key={p.id} className="match-dropdown-item">
                        <div className="match-item-info">
                          <strong>{p.name}</strong> · <span className="match-pid">{p.patientNumber}</span> · <span>{p.phone || "No phone"}</span>
                        </div>
                        <div className="match-item-actions">
                          <Link href={`/app/live-patients/${p.id}`} className="match-action-btn view" target="_blank">
                            <User size={12} />
                            <span>View Profile</span>
                          </Link>
                          <button
                            type="button"
                            className="match-action-btn attach"
                            onClick={() => {
                              setAttachNumber(p.patientNumber);
                              setAttachName(p.name);
                              setAttachSearch("");
                              setPatientWorkflowMode("existing");
                              setSelectedQuickPatient(p);
                            }}
                          >
                            <Link2 size={12} />
                            <span>Select Patient</span>
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                <label htmlFor="reg-patient-phone">
                  Mobile Number (Nepal 10-digit)
                  <input
                    id="reg-patient-phone"
                    value={phone}
                    onChange={(event) => {
                      setPhone(event.target.value);
                      setDuplicateDetected(false);
                      setConfirmPossibleDuplicate(false);
                    }}
                    inputMode="tel"
                    placeholder="98XXXXXXXX"
                  />
                </label>

                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
                  <label htmlFor="reg-patient-age">
                    Age (years)
                    <input
                      id="reg-patient-age"
                      type="number"
                      min={0}
                      max={130}
                      value={age}
                      onChange={(event) => setAge(event.target.value)}
                      placeholder="e.g. 28"
                    />
                  </label>
                  <label htmlFor="reg-patient-gender">
                    Gender
                    <select id="reg-patient-gender" value={gender} onChange={(event) => setGender(event.target.value)}>
                      <option value="female">Female</option>
                      <option value="male">Male</option>
                      <option value="other">Other</option>
                      <option value="unspecified">Unspecified</option>
                    </select>
                  </label>
                </div>

                <label htmlFor="reg-patient-address">
                  Address (City / Ward)
                  <input
                    id="reg-patient-address"
                    value={address}
                    onChange={(event) => setAddress(event.target.value)}
                    placeholder="e.g. Traffic Chowk, Butwal"
                    maxLength={200}
                  />
                </label>

                <label htmlFor="reg-patient-emergency">
                  Emergency Contact (optional)
                  <input
                    id="reg-patient-emergency"
                    value={emergencyContact}
                    onChange={(event) => setEmergencyContact(event.target.value)}
                    placeholder="Name and contact number"
                    maxLength={100}
                  />
                </label>

                <label htmlFor="reg-patient-alerts">
                  Medical Alerts / Allergies (optional)
                  <input
                    id="reg-patient-alerts"
                    value={medicalAlerts}
                    onChange={(event) => setMedicalAlerts(event.target.value)}
                    placeholder="e.g. Penicillin allergy, Hypertension"
                    maxLength={500}
                  />
                </label>

                {duplicateDetected && (
                  <label htmlFor="reg-confirm-duplicate" className="live-patients-check">
                    <input
                      id="reg-confirm-duplicate"
                      type="checkbox"
                      checked={confirmPossibleDuplicate}
                      onChange={(event) => setConfirmPossibleDuplicate(event.target.checked)}
                    />
                    <span>I confirmed this is a separate individual with the same name/phone.</span>
                  </label>
                )}

                <button type="submit" disabled={saving || !branches.length} className="live-patients-submit-btn">
                  {saving ? "Saving…" : "Save New Patient"}
                </button>
              </form>
            </section>
          </div>
        )}

        {/* WORKFLOW VIEW 2: EXISTING PATIENT QUICK LAUNCHER & ATTACH */}
        {patientWorkflowMode === "existing" && canWrite && <details className="live-patients-card">
          <summary>Register an existing patient at this branch</summary>
          <form onSubmit={attach}>
            {isCentral && <label>Branch<select value={attachBranch} onChange={e => setAttachBranch(e.target.value)}>{branches.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}</select></label>}
            <label>Patient ID<input required value={attachNumber} onChange={e => setAttachNumber(e.target.value)} /></label>
            <label>Name on patient card<input required value={attachName} onChange={e => setAttachName(e.target.value)} /></label>
            <label><input type="checkbox" required checked={identityConfirmed} onChange={e => setIdentityConfirmed(e.target.checked)} />I verified the patient identity</label>
            <button disabled={attaching}>Register at branch</button>
          </form>
        </details>}
        {patientWorkflowMode === "existing" && (
          <section className="quick-patient-launcher" aria-label="Search existing patient and launch visit">
            <h2 style={{ fontSize: "18px", color: "#172451", margin: "0 0 12px" }}>
              Find a patient
            </h2>
            <div className="qpl-search-wrap">
              <Search size={18} className="qpl-search-icon" />
              <input
                type="text"
                className="qpl-search-input"
                aria-label="Search patients by name, phone, patient ID, or scan barcode"
                placeholder="Search by Name, Phone, Patient ID, or scan barcode..."
                value={attachSearch}
                onChange={(e) => {
                  scanRequest.current++;
                  setAttachSearch(e.target.value);
                  setShowAttachDropdown(true);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && attachSearch.trim()) {
                    e.preventDefault();
                    void selectScannedPatient(attachSearch);
                  }
                }}
                onFocus={() => setShowAttachDropdown(true)}
              />

              {showAttachDropdown && attachSuggestions.length > 0 && (
                <div className="attach-autocomplete-popover" role="listbox" aria-label="Matching patient records">
                  {attachSuggestions.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      className="attach-autocomplete-row"
                      onClick={() => {
                        scanRequest.current++;
                        setSelectedQuickPatient(item);
                        setAttachNumber(item.patientNumber);
                        setAttachName(item.name);
                        setAttachSearch("");
                        setShowAttachDropdown(false);
                      }}
                    >
                      <div>
                        <strong>{item.name}</strong> · <span className="match-pid">{item.patientNumber}</span>
                      </div>
                      <small style={{ color: "#64748b" }}>{item.phone || "No phone"} · Age {item.age ?? "—"}</small>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {selectedQuickPatient ? (
              <div className="qpl-selected-card">
                <div className="qpl-header">
                  <div className="qpl-patient-meta">
                    <div className="qpl-avatar">
                      {selectedQuickPatient.name.charAt(0).toUpperCase()}
                    </div>
                    <div className="qpl-details">
                      <h3>{selectedQuickPatient.name}</h3>
                      <span>
                        ID: <strong>{selectedQuickPatient.patientNumber}</strong> · Phone: {selectedQuickPatient.phone || "No phone"} · Age: {selectedQuickPatient.age ?? "—"} ({selectedQuickPatient.gender || "Unspecified"})
                      </span>
                      {selectedQuickPatient.address && (
                        <span>Address: {selectedQuickPatient.address}</span>
                      )}
                    </div>
                  </div>

                  <div className="qpl-actions">
                    <Link
                      href={`/app/live-visits?branchId=${branchId || selectedQuickPatient.registrations[0]?.branchId || ""}&patientId=${selectedQuickPatient.id}`}
                      className="qpl-action-btn primary"
                    >
                      <Stethoscope size={15} /> Chairside Visit
                    </Link>
                    <Link
                      href={`/app/live-appointments?branchId=${branchId || selectedQuickPatient.registrations[0]?.branchId || ""}&patientId=${selectedQuickPatient.id}`}
                      className="qpl-action-btn secondary"
                    >
                      <CalendarPlus size={15} /> Book Appointment
                    </Link>
                    <Link
                      href={`/app/live-billing?branchId=${branchId || selectedQuickPatient.registrations[0]?.branchId || ""}&patientId=${selectedQuickPatient.id}`}
                      className="qpl-action-btn secondary"
                    >
                      <span>Create Bill</span>
                    </Link>
                    <button
                      type="button"
                      className="qpl-action-btn secondary"
                      onClick={() => {
                        const curBranch = branches.find((b) => b.id === (branchId || selectedQuickPatient.registrations[0]?.branchId));
                        setBarcodeStickerPatient({
                          id: selectedQuickPatient.id,
                          patientNumber: selectedQuickPatient.patientNumber,
                          name: selectedQuickPatient.name,
                          phone: selectedQuickPatient.phone,
                          age: selectedQuickPatient.age,
                          gender: selectedQuickPatient.gender,
                          branchName: curBranch?.name,
                          createdAt: selectedQuickPatient.createdAt,
                        });
                      }}
                    >
                      <Tag size={15} /> Barcode Sticker
                    </button>
                    <Link
                      href={`/app/live-patients/${selectedQuickPatient.id}`}
                      className="qpl-action-btn secondary"
                    >
                      <User size={15} /> Full Profile
                    </Link>
                    <button
                      type="button"
                      className="qpl-action-btn secondary"
                      onClick={() => setSelectedQuickPatient(null)}
                    >
                      <X size={14} /> Clear
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <div className="qpl-empty-state">
                <div className="qpl-empty-banner">
                  <span>💡 <strong>Quick Patient Lookup:</strong> Type patient name, mobile number (98XXXXXXXX) or Patient ID above to view details, book appointments, or start chairside care.</span>
                </div>

                {patients && patients.length > 0 && (
                  <div className="qpl-recent-section">
                    <div className="qpl-recent-header">
                      <span>⚡ Recently Registered / Visited Patients</span>
                      <button
                        type="button"
                        className="qpl-view-all-link"
                        onClick={() => setPatientWorkflowMode("directory")}
                      >
                        View Full Directory ({patients.length}) &rarr;
                      </button>
                    </div>
                    <div className="qpl-recent-grid">
                      {patients.slice(0, 6).map((p) => (
                        <div
                          key={p.id}
                          className="qpl-recent-card"
                          onClick={() => {
                            setSelectedQuickPatient(p);
                            setAttachNumber(p.patientNumber);
                            setAttachName(p.name);
                          }}
                        >
                          <div className="recent-card-avatar">{p.name.charAt(0).toUpperCase()}</div>
                          <div className="recent-card-info">
                            <strong>{p.name}</strong>
                            <small>{p.patientNumber} · {p.phone || "No phone"}</small>
                          </div>
                          <span className="recent-card-action">Select &rarr;</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </section>
        )}

        {/* WORKFLOW VIEW 3: ALL REGISTERED PATIENTS DIRECTORY */}
        {patientWorkflowMode === "directory" && (
          <section className="live-patients-card live-patients-directory-full" aria-label="Saved patients directory">
            <div className="directory-header-row">
              <div>
                <h2 style={{ fontSize: "20px", color: "#172451", margin: "0 0 4px" }}>All Registered Patients</h2>
                <p style={{ margin: 0, color: "#64748b", fontSize: "14px" }}>
                  Total {patients ? `${patients.length.toLocaleString()} patients loaded` : "loading..."} · Showing {visible.length} matches
                </p>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
                {canWrite && (
                  <button
                    type="button"
                    className="directory-action-tab-btn"
                    onClick={() => setPatientWorkflowMode("new")}
                  >
                    <UserPlus size={15} />
                    <span>+ Register New Patient</span>
                  </button>
                )}
                {isCentral && (
                  <label htmlFor="directory-branch-select" className="ws-module-branch-control" style={{ width: "auto", minWidth: "220px", margin: 0 }}>
                    <span>Filter by Branch Scope</span>
                    <select
                      id="directory-branch-select"
                      value={branchId}
                      onChange={(event) => {
                        const nextBranch = event.target.value;
                        scanRequest.current++;
                        setBranchId(nextBranch);
                        if (nextBranch) setRegistrationBranch(nextBranch);
                        setPatients([]);
                        setSelectedQuickPatient(null);
                        setPage(0);
                      }}
                    >
                      <option value="">All branches</option>
                      {branches.map((b) => (
                        <option key={b.id} value={b.id}>{b.name}</option>
                      ))}
                    </select>
                  </label>
                )}
              </div>
            </div>

          {isCentral && <label><input type="checkbox" checked={inactive} onChange={event => {
            setPatients([]); setPage(0); setInactive(event.target.checked);
          }} /> Show deactivated patients</label>}
          <div className="directory-search-bar">
            <label htmlFor="directory-search-input" className="sr-only">
              Search patient directory
            </label>
            <Search size={16} className="directory-search-icon" />
            <input
              id="directory-search-input"
              aria-label="Search patients by ID, Name, Phone, Address, or Register Number"
              value={search}
              onChange={(event) => { setPage(0); setSearch(event.target.value); }}
              placeholder="Search by Patient ID, Name, Phone, Address, or Branch Register Number..."
              className="directory-search-input"
            />
            {search && (
              <button type="button" onClick={() => { setSearch(""); setPage(0); }} className="search-clear-btn" aria-label="Clear search">
                <X size={14} />
              </button>
            )}
          </div>

          {loading ? (
            <p className="live-patients-empty">Loading saved patients…</p>
          ) : patients && (
            visible.length ? (
              <div className="live-patients-table-wrap">
                <table className="patients-crud-table">
                  <thead>
                    <tr>
                      <th style={{ width: "120px" }}>Patient ID</th>
                      <th>Patient Name & Demographics</th>
                      <th style={{ width: "130px" }}>Phone</th>
                      <th>Registered Branches</th>
                      <th style={{ width: "280px", textAlign: "right" }}>Actions (CRUD)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visible.map((patient) => (
                      <tr key={patient.id}>
                        {/* PATIENT ID */}
                        <td data-label="Patient ID">
                          <Link href={`/app/live-patients/${patient.id}`} className="patient-id-link">
                            <strong>{patient.patientNumber}</strong>
                          </Link>
                        </td>

                        {/* NAME & DEMOGRAPHICS */}
                        <td data-label="Name">
                          <div className="patient-name-block">
                            <Link href={`/app/live-patients/${patient.id}`} className="patient-name-link">
                              {patient.name}
                            </Link>
                            <div className="patient-sub-details">
                              {patient.age ? <span>{patient.age} yrs</span> : null}
                              {patient.gender ? <span>· {patient.gender}</span> : null}
                              {patient.address ? <span>· {patient.address}</span> : null}
                            </div>
                            {patient.medicalAlerts && (
                              <div className="patient-table-alert">
                                <span>⚠️ {patient.medicalAlerts}</span>
                              </div>
                            )}
                          </div>
                        </td>

                        {/* PHONE */}
                        <td data-label="Phone">
                          <span className="patient-phone-val">{patient.phone || "—"}</span>
                        </td>

                        {/* BRANCHES */}
                        <td data-label="Branches">
                          <div style={{ display: "flex", flexWrap: "wrap", gap: "4px" }}>
                            {patient.registrations.map((reg) => (
                              <span key={reg.branchId} className="patient-branch-pill">
                                {reg.registerNumber ?? reg.branchId}
                              </span>
                            ))}
                          </div>
                        </td>

                        {/* ACTIONS (CRUD: PROFILE, EDIT, VISITS, BOOK, DEACTIVATE) */}
                        <td data-label="Actions" style={{ textAlign: "right" }}>
                          <div className="live-patients-row-actions">
                            {patient.active !== false && <>
                            {/* View Profile */}
                            <Link
                              href={`/app/live-patients/${patient.id}`}
                              className="btn-patient-action primary"
                              title="Open complete clinical and medical profile"
                            >
                              <User size={13} />
                              <span>Profile</span>
                            </Link>

                            {/* Edit Patient */}
                            {canWrite && (
                              <button
                                type="button"
                                className="btn-patient-action"
                                onClick={() => openEdit(patient)}
                                title="Edit patient demographics"
                              >
                                <Pencil size={13} />
                                <span>Edit</span>
                              </button>
                            )}

                            {/* Visits History */}
                            {canReadVisits && (
                              <Link
                                href={`/app/live-visits?patientId=${encodeURIComponent(patient.id)}`}
                                className="btn-patient-action"
                                title="Open clinical visits and notes"
                              >
                                <Stethoscope size={13} />
                                <span>Visits</span>
                              </Link>
                            )}

                            {/* Book Appointment */}
                            <Link
                              href={`/app/live-appointments?branchId=${encodeURIComponent(branchId || patient.registrations[0]?.branchId || "")}&patientId=${encodeURIComponent(patient.id)}`}
                              className="btn-patient-action"
                              title="Schedule appointment for patient"
                            >
                              <CalendarPlus size={13} />
                              <span>Book</span>
                            </Link>

                            {/* Barcode Sticker */}
                            <button
                              type="button"
                              className="btn-patient-action"
                              onClick={() => {
                                const curBranch = branches.find((b) => b.id === (branchId || patient.registrations[0]?.branchId));
                                setBarcodeStickerPatient({
                                  id: patient.id,
                                  patientNumber: patient.patientNumber,
                                  name: patient.name,
                                  phone: patient.phone,
                                  age: patient.age,
                                  gender: patient.gender,
                                  branchName: curBranch?.name,
                                  createdAt: patient.createdAt,
                                });
                              }}
                              title="Print Barcode Sticker for dental clinic card"
                            >
                              <Tag size={13} />
                              <span>Barcode</span>
                            </button>

                            </>}
                            {/* Deactivate (Admins) */}
                            {canWrite && isCentral && (patient.active === false ? <button type="button" className="btn-patient-action" onClick={() => void restorePatient(patient)}>Restore</button> : (
                              <button
                                type="button"
                                className="btn-patient-action danger"
                                onClick={() => handleDeactivate(patient)}
                                disabled={deactivatingId === patient.id}
                                title="Deactivate patient record"
                              >
                                <Trash2 size={13} />
                              </button>
                            ))}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="live-patients-empty">No patient records match &ldquo;{search}&rdquo;.</p>
            )
          )}
          <div className="live-patients-limit">
            <button type="button" disabled={loading || page === 0} onClick={() => setPage(page - 1)}>Previous</button>
            {" "}Page {page + 1} · Search covers all matching records{" "}
            <button type="button" disabled={loading || (patients?.length ?? 0) <= 100} onClick={() => setPage(page + 1)}>Next</button>
          </div>
        </section>
      )}
      </div>

      {/* EDIT PATIENT MODAL */}
      {editingPatient && (
        <div className="patient-modal-backdrop" onClick={() => setEditingPatient(null)}>
          <div className="patient-modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="patient-modal-head">
              <div>
                <h2>Edit Patient: {editingPatient.name}</h2>
                <small style={{ color: "#64748b" }}>ID: {editingPatient.patientNumber}</small>
              </div>
              <button
                type="button"
                className="ws-icon-button"
                onClick={() => setEditingPatient(null)}
                aria-label="Close dialog"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleUpdatePatient} className="edit-patient-form">
              <label htmlFor="edit-patient-name">
                Full Name *
                <input
                  id="edit-patient-name"
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  required
                  minLength={2}
                  maxLength={80}
                />
              </label>

              <label htmlFor="edit-patient-phone">
                Mobile Number (Nepal 10-digit)
                <input
                  id="edit-patient-phone"
                  value={editPhone}
                  onChange={(e) => setEditPhone(e.target.value)}
                  inputMode="tel"
                  placeholder="98XXXXXXXX"
                />
              </label>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
                <label htmlFor="edit-patient-age">
                  Age (years)
                  <input
                    id="edit-patient-age"
                    type="number"
                    min={0}
                    max={130}
                    value={editAge}
                    onChange={(e) => setEditAge(e.target.value)}
                  />
                </label>
                <label htmlFor="edit-patient-gender">
                  Gender
                  <select id="edit-patient-gender" value={editGender} onChange={(e) => setEditGender(e.target.value)}>
                    <option value="female">Female</option>
                    <option value="male">Male</option>
                    <option value="other">Other</option>
                    <option value="unspecified">Unspecified</option>
                  </select>
                </label>
              </div>

              <label htmlFor="edit-patient-address">
                Address
                <input
                  id="edit-patient-address"
                  value={editAddress}
                  onChange={(e) => setEditAddress(e.target.value)}
                  placeholder="e.g. Traffic Chowk, Butwal"
                  maxLength={200}
                />
              </label>

              <label htmlFor="edit-patient-emergency">
                Emergency Contact
                <input
                  id="edit-patient-emergency"
                  value={editEmergencyContact}
                  onChange={(e) => setEditEmergencyContact(e.target.value)}
                  placeholder="Name and contact number"
                  maxLength={100}
                />
              </label>

              <label htmlFor="edit-patient-alerts">
                Medical Alerts / Allergies
                <input
                  id="edit-patient-alerts"
                  value={editMedicalAlerts}
                  onChange={(e) => setEditMedicalAlerts(e.target.value)}
                  placeholder="e.g. Penicillin allergy, Hypertension"
                  maxLength={500}
                />
              </label>

              <div style={{ display: "flex", justifyContent: "flex-end", gap: "10px", marginTop: "16px" }}>
                <button
                  type="button"
                  className="btn-patient-action"
                  onClick={() => setEditingPatient(null)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={updating}
                  className="live-patients-submit-btn"
                  style={{ width: "auto", paddingInline: "20px" }}
                >
                  {updating ? "Saving…" : "Save Changes"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* DATA EXPORT / IMPORT MODAL */}
      <DataExportImportModal
        isOpen={showTransferModal}
        onClose={() => setShowTransferModal(false)}
        defaultEntity="patients"
        branchId={branchId}
        branchName={branches.find((b) => b.id === branchId)?.name ?? "All branches"}
        onImportComplete={() => {
          void loadPatients();
          setShowTransferModal(false);
        }}
      />

      {/* PATIENT BARCODE STICKER MODAL */}
      {barcodeStickerPatient && (
        <PatientBarcodeSticker
          patient={barcodeStickerPatient}
          onClose={() => setBarcodeStickerPatient(null)}
        />
      )}
    </main>
  );
}
