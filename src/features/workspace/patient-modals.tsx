"use client";

import { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  Building2,
  Calendar,
  Phone,
  User,
  X,
} from "lucide-react";
import { clinicBranches } from "@/data/fixtures/workspace";
import type {
  CreatePatientInput,
  PatientFieldErrors,
  PatientRecord,
  UpdatePatientInput,
} from "@/data/contracts/workspace";
import { branchName } from "./components";
import { useWorkspaceStore } from "./use-workspace-store";

type GenderType = "female" | "male" | "other" | "unspecified";

interface RegisterModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultBranch?: string;
  onSuccess: (patient: PatientRecord) => void;
}

export function RegisterPatientModal({
  isOpen,
  onClose,
  defaultBranch = "B1",
  onSuccess,
}: RegisterModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const { createPatient, checkDuplicatePatient, attachPatientToBranch } = useWorkspaceStore();

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [age, setAge] = useState("");
  const [gender, setGender] = useState<GenderType>("female");
  const [branch, setBranch] = useState(defaultBranch === "all" ? "B1" : defaultBranch);
  const [address, setAddress] = useState("");
  const [medicalAlerts, setMedicalAlerts] = useState("");
  const [errors, setErrors] = useState<PatientFieldErrors>({});
  const [allowDupOverride, setAllowDupOverride] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (isOpen) {
      dialog?.showModal();
    } else {
      dialog?.close();
    }
  }, [isOpen]);

  // Derived duplicate check during render without cascading useEffect renders
  const dupCheck =
    !allowDupOverride && (phone.length >= 8 || name.trim().length >= 4)
      ? checkDuplicatePatient(name, phone)
      : null;
  const dupWarning = dupCheck?.found ? dupCheck : null;

  const resetForm = () => {
    setName("");
    setPhone("");
    setAge("");
    setGender("female");
    setBranch(defaultBranch === "all" ? "B1" : defaultBranch);
    setAddress("");
    setMedicalAlerts("");
    setErrors({});
    setAllowDupOverride(false);
  };

  const handleClose = () => {
    resetForm();
    onClose();
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setErrors({});

    const input: CreatePatientInput = {
      name,
      phone,
      age: Number(age),
      gender,
      branch,
      address,
      medicalAlerts,
    };

    const res = createPatient(input, allowDupOverride);
    setSubmitting(false);

    if (!res.ok) {
      if (res.errors) {
        setErrors(res.errors);
      }
      return;
    }

    if (res.patient) {
      onSuccess(res.patient);
      handleClose();
    }
  };

  const handleAttachExisting = (existingPatient: PatientRecord) => {
    const res = attachPatientToBranch(existingPatient.id, branch);
    if (res.ok && res.patient) {
      onSuccess(res.patient);
      handleClose();
    }
  };

  if (!isOpen) return null;

  return (
    <dialog
      ref={dialogRef}
      className="ws-dialog ws-form-dialog"
      onClose={handleClose}
      aria-labelledby="register-patient-title"
    >
      <div className="ws-dialog-head">
        <div>
          <h2 id="register-patient-title">Register new patient</h2>
          <p className="ws-dialog-subtitle-note">Create an organisation-wide patient record</p>
        </div>
        <button className="ws-icon-button" aria-label="Close dialog" onClick={handleClose}>
          <X size={20} />
        </button>
      </div>

      <form onSubmit={handleSubmit} className="ws-form">
        <div className="ws-dialog-body">
          {dupWarning && dupWarning.patient && (
            <div className="ws-alert-banner warning">
              <div className="ws-alert-icon">
                <AlertTriangle size={18} />
              </div>
              <div className="ws-alert-content">
                <strong>Duplicate record detected</strong>
                <p>
                  {dupWarning.message} (Branch:{" "}
                  {dupWarning.patient.branches.map(branchName).join(", ")})
                </p>
                <div className="ws-alert-actions">
                  <button
                    type="button"
                    className="button button-small"
                    onClick={() => handleAttachExisting(dupWarning.patient!)}
                  >
                    Add {dupWarning.patient.name} to {branchName(branch)}
                  </button>
                  <button
                    type="button"
                    className="button-link button-small"
                    onClick={() => setAllowDupOverride(true)}
                  >
                    Register as separate patient anyway
                  </button>
                </div>
              </div>
            </div>
          )}

          <div className="ws-form-grid">
            <div className="ws-field full">
              <label htmlFor="patient-name">
                Full name <span className="req">*</span>
              </label>
              <div className="ws-input-wrap">
                <User size={15} />
                <input
                  id="patient-name"
                  type="text"
                  placeholder="e.g. Ramesh Kumar Shrestha"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
              </div>
              {errors.name && <span className="ws-field-error">{errors.name}</span>}
            </div>

            <div className="ws-field">
              <label htmlFor="patient-phone">
                Mobile phone <span className="req">*</span>
              </label>
              <div className="ws-input-wrap">
                <Phone size={15} />
                <input
                  id="patient-phone"
                  type="tel"
                  placeholder="98XXXXXXXX"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  required
                />
              </div>
              {errors.phone && <span className="ws-field-error">{errors.phone}</span>}
            </div>

            <div className="ws-field">
              <label htmlFor="patient-age">
                Age <span className="req">*</span>
              </label>
              <div className="ws-input-wrap">
                <Calendar size={15} />
                <input
                  id="patient-age"
                  type="number"
                  min="0"
                  max="125"
                  placeholder="e.g. 29"
                  value={age}
                  onChange={(e) => setAge(e.target.value)}
                  required
                />
              </div>
              {errors.age && <span className="ws-field-error">{errors.age}</span>}
            </div>

            <div className="ws-field">
              <label htmlFor="patient-gender">Gender</label>
              <select
                id="patient-gender"
                value={gender}
                onChange={(e) => setGender(e.target.value as GenderType)}
              >
                <option value="female">Female</option>
                <option value="male">Male</option>
                <option value="other">Other</option>
                <option value="unspecified">Prefer not to say</option>
              </select>
            </div>

            <div className="ws-field">
              <label htmlFor="patient-branch">
                Registering branch <span className="req">*</span>
              </label>
              <div className="ws-input-wrap">
                <Building2 size={15} />
                <select
                  id="patient-branch"
                  value={branch}
                  onChange={(e) => setBranch(e.target.value)}
                >
                  {clinicBranches.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name} ({b.district})
                    </option>
                  ))}
                </select>
              </div>
              {errors.branch && <span className="ws-field-error">{errors.branch}</span>}
            </div>

            <div className="ws-field full">
              <label htmlFor="patient-address">Address / Town</label>
              <input
                id="patient-address"
                type="text"
                placeholder="e.g. Traffic Chowk, Butwal"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
              />
            </div>

            <div className="ws-field full">
              <label htmlFor="patient-alerts">Medical alerts / allergies</label>
              <input
                id="patient-alerts"
                type="text"
                placeholder="e.g. Penicillin allergy, Bleeding tendency, Diabetic"
                value={medicalAlerts}
                onChange={(e) => setMedicalAlerts(e.target.value)}
              />
              <small className="ws-field-hint">
                Alerts will be prominently highlighted in the patient’s clinical view.
              </small>
            </div>
          </div>
        </div>

        <div className="ws-dialog-foot">
          <button type="button" className="button button-outline" onClick={handleClose}>
            Cancel
          </button>
          <button type="submit" className="button" disabled={submitting}>
            {submitting ? "Registering..." : "Complete registration"}
          </button>
        </div>
      </form>
    </dialog>
  );
}

interface EditModalProps {
  patient: PatientRecord;
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (updated: PatientRecord) => void;
}

export function EditPatientModal({
  patient,
  isOpen,
  onClose,
  onSuccess,
}: EditModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const { updatePatient } = useWorkspaceStore();

  const [name, setName] = useState(patient.name);
  const [phone, setPhone] = useState(patient.phone);
  const [age, setAge] = useState(String(patient.age));
  const [gender, setGender] = useState<GenderType>(patient.gender || "unspecified");
  const [address, setAddress] = useState(patient.address || "");
  const [medicalAlerts, setMedicalAlerts] = useState(patient.medicalAlerts || "");
  const [branches, setBranches] = useState<string[]>(patient.branches || []);
  const [errors, setErrors] = useState<PatientFieldErrors>({});
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (isOpen) {
      dialog?.showModal();
    } else {
      dialog?.close();
    }
  }, [isOpen]);

  const handleBranchToggle = (branchId: string) => {
    if (branches.includes(branchId)) {
      if (branches.length === 1) return; // Prevent 0 branches
      setBranches(branches.filter((b) => b !== branchId));
    } else {
      setBranches([...branches, branchId]);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setErrors({});

    const input: UpdatePatientInput = {
      name,
      phone,
      age: Number(age),
      gender,
      address,
      medicalAlerts,
      branches,
    };

    const res = updatePatient(patient.id, input);
    setSubmitting(false);

    if (!res.ok) {
      if (res.errors) setErrors(res.errors);
      return;
    }

    if (res.patient) {
      onSuccess(res.patient);
      onClose();
    }
  };

  if (!isOpen) return null;

  return (
    <dialog
      ref={dialogRef}
      className="ws-dialog ws-form-dialog"
      onClose={onClose}
      aria-labelledby="edit-patient-title"
    >
      <div className="ws-dialog-head">
        <div>
          <h2 id="edit-patient-title">Edit patient details</h2>
          <p className="ws-dialog-subtitle-note">Record ID: {patient.id}</p>
        </div>
        <button className="ws-icon-button" aria-label="Close dialog" onClick={onClose}>
          <X size={20} />
        </button>
      </div>

      <form onSubmit={handleSubmit} className="ws-form">
        <div className="ws-dialog-body">
          <div className="ws-form-grid">
            <div className="ws-field full">
              <label htmlFor="edit-patient-name">
                Full name <span className="req">*</span>
              </label>
              <input
                id="edit-patient-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
              {errors.name && <span className="ws-field-error">{errors.name}</span>}
            </div>

            <div className="ws-field">
              <label htmlFor="edit-patient-phone">
                Mobile phone <span className="req">*</span>
              </label>
              <input
                id="edit-patient-phone"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                required
              />
              {errors.phone && <span className="ws-field-error">{errors.phone}</span>}
            </div>

            <div className="ws-field">
              <label htmlFor="edit-patient-age">
                Age <span className="req">*</span>
              </label>
              <input
                id="edit-patient-age"
                type="number"
                min="0"
                max="125"
                value={age}
                onChange={(e) => setAge(e.target.value)}
                required
              />
              {errors.age && <span className="ws-field-error">{errors.age}</span>}
            </div>

            <div className="ws-field">
              <label htmlFor="edit-patient-gender">Gender</label>
              <select
                id="edit-patient-gender"
                value={gender}
                onChange={(e) => setGender(e.target.value as GenderType)}
              >
                <option value="female">Female</option>
                <option value="male">Male</option>
                <option value="other">Other</option>
                <option value="unspecified">Prefer not to say</option>
              </select>
            </div>

            <div className="ws-field">
              <label>Branch registrations</label>
              <div className="ws-checkbox-group">
                {clinicBranches.map((b) => (
                  <label key={b.id} className="ws-checkbox-label">
                    <input
                      type="checkbox"
                      checked={branches.includes(b.id)}
                      onChange={() => handleBranchToggle(b.id)}
                    />
                    <span>{b.name}</span>
                  </label>
                ))}
              </div>
            </div>

            <div className="ws-field full">
              <label htmlFor="edit-patient-address">Address / Town</label>
              <input
                id="edit-patient-address"
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
              />
            </div>

            <div className="ws-field full">
              <label htmlFor="edit-patient-alerts">Medical alerts / allergies</label>
              <input
                id="edit-patient-alerts"
                type="text"
                value={medicalAlerts}
                onChange={(e) => setMedicalAlerts(e.target.value)}
              />
            </div>
          </div>
        </div>

        <div className="ws-dialog-foot">
          <button type="button" className="button button-outline" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="button" disabled={submitting}>
            {submitting ? "Saving..." : "Save changes"}
          </button>
        </div>
      </form>
    </dialog>
  );
}
