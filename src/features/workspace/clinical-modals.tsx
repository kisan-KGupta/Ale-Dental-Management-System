"use client";
import {BsDate} from "@/components/bs-date";


import { useEffect, useRef, useState } from "react";
import {
  FileText,
  PlusCircle,
  Stethoscope,
  X,
  FileCheck,
} from "lucide-react";
import { demoDay, demoDoctors } from "@/data/fixtures/workspace";
import type {
  ClinicalDocumentRecord,
  ClinicalNoteRecord,
  DocumentType,
  PatientRecord,
  TreatmentPlanItem,
} from "@/data/contracts/workspace";
import { useWorkspaceStore } from "./use-workspace-store";

// ==========================================
// ADD CLINICAL NOTE MODAL
// ==========================================

interface AddClinicalNoteModalProps {
  isOpen: boolean;
  onClose: () => void;
  patient: PatientRecord;
  defaultBranch?: string;
  defaultDoctor?: string;
  onSuccess: (note: ClinicalNoteRecord) => void;
}

export function AddClinicalNoteModal({
  isOpen,
  onClose,
  patient,
  defaultBranch = "B1",
  defaultDoctor,
  onSuccess,
}: AddClinicalNoteModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const { createClinicalNote } = useWorkspaceStore();

  const branchDoctors = demoDoctors.filter((d) => d.branch === defaultBranch);
  const availableDoctors = branchDoctors.length > 0 ? branchDoctors : demoDoctors;

  const [title, setTitle] = useState("Routine dental consultation");
  const [doctor, setDoctor] = useState(defaultDoctor || availableDoctors[0]?.id || "D1");
  const [date, setDate] = useState(demoDay);
  const [chiefComplaint, setChiefComplaint] = useState("");
  const [clinicalFindings, setClinicalFindings] = useState("");
  const [diagnosis, setDiagnosis] = useState("");
  const [procedurePerformed, setProcedurePerformed] = useState("");
  const [prescriptions, setPrescriptions] = useState("");
  const [nextVisitDate, setNextVisitDate] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (isOpen) {
      dialog?.showModal();
    } else {
      dialog?.close();
    }
  }, [isOpen]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError("Title is required.");
      return;
    }

    const res = createClinicalNote({
      patientId: patient.id,
      branch: defaultBranch === "all" ? "B1" : defaultBranch,
      doctor,
      date,
      title: title.trim(),
      chiefComplaint: chiefComplaint.trim() || undefined,
      clinicalFindings: clinicalFindings.trim() || undefined,
      diagnosis: diagnosis.trim() || undefined,
      procedurePerformed: procedurePerformed.trim() || undefined,
      prescriptions: prescriptions.trim() || undefined,
      nextVisitDate: nextVisitDate.trim() || undefined,
    });

    if (!res.ok || !res.note) {
      setError(res.error || "Failed to save clinical note.");
      return;
    }

    onSuccess(res.note);
    onClose();
  };

  return (
    <dialog ref={dialogRef} className="ws-modal" onClose={onClose}>
      <div className="ws-modal-content" style={{ maxWidth: "620px" }}>
        <div className="ws-modal-head">
          <div className="ws-modal-head-title">
            <div className="ws-modal-icon">
              <Stethoscope size={18} />
            </div>
            <div>
              <h2>Add clinical visit note</h2>
              <p>
                Patient: <strong>{patient.name}</strong> ({patient.id})
              </p>
            </div>
          </div>
          <button
            type="button"
            className="ws-modal-close"
            onClick={onClose}
            aria-label="Close dialog"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="ws-modal-body">
          {error && (
            <div className="ws-alert-banner warning">
              <div className="ws-alert-content">{error}</div>
            </div>
          )}

          <div className="ws-form-grid">
            <div className="ws-field full">
              <label htmlFor="note-title">
                Visit note title / summary <span className="req">*</span>
              </label>
              <input
                id="note-title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Ultrasonic scaling & oral prophylaxis"
                required
              />
            </div>

            <div className="ws-field">
              <label htmlFor="note-doctor">
                Attending dentist <span className="req">*</span>
              </label>
              <select
                id="note-doctor"
                value={doctor}
                onChange={(e) => setDoctor(e.target.value)}
              >
                {availableDoctors.map((doc) => (
                  <option key={doc.id} value={doc.id}>
                    {doc.name} ({doc.specialty})
                  </option>
                ))}
              </select>
            </div>

            <div className="ws-field">
              <label htmlFor="note-date">
                Visit date <span className="req">*</span>
              </label>
              <BsDate
                id="note-date"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                required
              />
            </div>

            <div className="ws-field full">
              <label htmlFor="note-complaint">Chief complaint / Symptoms</label>
              <textarea
                id="note-complaint"
                rows={2}
                value={chiefComplaint}
                onChange={(e) => setChiefComplaint(e.target.value)}
                placeholder="e.g. Sensitivity to cold water on upper right molar for 1 week."
              />
            </div>

            <div className="ws-field">
              <label htmlFor="note-findings">Clinical examination & findings</label>
              <textarea
                id="note-findings"
                rows={2}
                value={clinicalFindings}
                onChange={(e) => setClinicalFindings(e.target.value)}
                placeholder="e.g. Enamel cavitation on occlusal surface, cold test +ve."
              />
            </div>

            <div className="ws-field">
              <label htmlFor="note-diagnosis">Clinical diagnosis</label>
              <textarea
                id="note-diagnosis"
                rows={2}
                value={diagnosis}
                onChange={(e) => setDiagnosis(e.target.value)}
                placeholder="e.g. Dentinal caries #16 (Class I)."
              />
            </div>

            <div className="ws-field full">
              <label htmlFor="note-procedure">Procedure performed / Treatment done</label>
              <textarea
                id="note-procedure"
                rows={2}
                value={procedurePerformed}
                onChange={(e) => setProcedurePerformed(e.target.value)}
                placeholder="e.g. Caries excavation, bonding, nanohybrid composite restoration, occlusion adjusted."
              />
            </div>

            <div className="ws-field">
              <label htmlFor="note-prescriptions">Prescriptions & home advice</label>
              <textarea
                id="note-prescriptions"
                rows={2}
                value={prescriptions}
                onChange={(e) => setPrescriptions(e.target.value)}
                placeholder="e.g. Warm saline rinses, Paracetamol 500mg SOS."
              />
            </div>

            <div className="ws-field">
              <label htmlFor="note-next-visit">Recommended next visit / Recall</label>
              <BsDate
                id="note-next-visit"
                type="date"
                value={nextVisitDate}
                onChange={(e) => setNextVisitDate(e.target.value)}
              />
            </div>
          </div>

          <div className="ws-modal-foot">
            <button
              type="button"
              className="button button-outline"
              onClick={onClose}
            >
              Cancel
            </button>
            <button type="submit" className="button">
              Save clinical note
            </button>
          </div>
        </form>
      </div>
    </dialog>
  );
}

// ==========================================
// ADD TREATMENT PLAN ITEM MODAL
// ==========================================

interface AddTreatmentPlanModalProps {
  isOpen: boolean;
  onClose: () => void;
  patient: PatientRecord;
  defaultBranch?: string;
  defaultDoctor?: string;
  onSuccess: (item: TreatmentPlanItem) => void;
}

export function AddTreatmentPlanModal({
  isOpen,
  onClose,
  patient,
  defaultBranch = "B1",
  defaultDoctor,
  onSuccess,
}: AddTreatmentPlanModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const { createTreatmentPlanItem } = useWorkspaceStore();

  const branchDoctors = demoDoctors.filter((d) => d.branch === defaultBranch);
  const availableDoctors = branchDoctors.length > 0 ? branchDoctors : demoDoctors;

  const [procedure, setProcedure] = useState("");
  const [toothNumber, setToothNumber] = useState("");
  const [estimatedCost, setEstimatedCost] = useState("3500");
  const [doctor, setDoctor] = useState(defaultDoctor || availableDoctors[0]?.id || "D1");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (isOpen) {
      dialog?.showModal();
    } else {
      dialog?.close();
    }
  }, [isOpen]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!procedure.trim()) {
      setError("Procedure name is required.");
      return;
    }

    const res = createTreatmentPlanItem({
      patientId: patient.id,
      branch: defaultBranch === "all" ? "B1" : defaultBranch,
      doctor,
      toothNumber: toothNumber.trim() || undefined,
      procedure: procedure.trim(),
      estimatedCost: Number(estimatedCost) || 0,
      notes: notes.trim() || undefined,
    });

    if (!res.ok || !res.item) {
      setError(res.error || "Failed to add treatment plan item.");
      return;
    }

    onSuccess(res.item);
    onClose();
  };

  return (
    <dialog ref={dialogRef} className="ws-modal" onClose={onClose}>
      <div className="ws-modal-content" style={{ maxWidth: "520px" }}>
        <div className="ws-modal-head">
          <div className="ws-modal-head-title">
            <div className="ws-modal-icon">
              <PlusCircle size={18} />
            </div>
            <div>
              <h2>Propose treatment plan item</h2>
              <p>
                Patient: <strong>{patient.name}</strong> ({patient.id})
              </p>
            </div>
          </div>
          <button
            type="button"
            className="ws-modal-close"
            onClick={onClose}
            aria-label="Close dialog"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="ws-modal-body">
          {error && (
            <div className="ws-alert-banner warning">
              <div className="ws-alert-content">{error}</div>
            </div>
          )}

          <div className="ws-form-grid">
            <div className="ws-field full">
              <label htmlFor="tp-procedure">
                Procedure / Planned treatment <span className="req">*</span>
              </label>
              <input
                id="tp-procedure"
                type="text"
                value={procedure}
                onChange={(e) => setProcedure(e.target.value)}
                placeholder="e.g. Composite Restoration (Class II)"
                required
              />
            </div>

            <div className="ws-field">
              <label htmlFor="tp-tooth">Tooth / Region</label>
              <input
                id="tp-tooth"
                type="text"
                value={toothNumber}
                onChange={(e) => setToothNumber(e.target.value)}
                placeholder="e.g. 16, 24, Lower arch"
              />
            </div>

            <div className="ws-field">
              <label htmlFor="tp-cost">
                Estimated fee (NPR) <span className="req">*</span>
              </label>
              <input
                id="tp-cost"
                type="number"
                min="0"
                step="100"
                value={estimatedCost}
                onChange={(e) => setEstimatedCost(e.target.value)}
                required
              />
            </div>

            <div className="ws-field full">
              <label htmlFor="tp-doctor">Planning dentist</label>
              <select
                id="tp-doctor"
                value={doctor}
                onChange={(e) => setDoctor(e.target.value)}
              >
                {availableDoctors.map((doc) => (
                  <option key={doc.id} value={doc.id}>
                    {doc.name} ({doc.specialty})
                  </option>
                ))}
              </select>
            </div>

            <div className="ws-field full">
              <label htmlFor="tp-notes">Clinical notes / Priority</label>
              <textarea
                id="tp-notes"
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="e.g. Recommend completing before orthodontic alignment."
              />
            </div>
          </div>

          <div className="ws-modal-foot">
            <button
              type="button"
              className="button button-outline"
              onClick={onClose}
            >
              Cancel
            </button>
            <button type="submit" className="button">
              Add to treatment plan
            </button>
          </div>
        </form>
      </div>
    </dialog>
  );
}

// ==========================================
// ADD CLINICAL DOCUMENT / TEST MODAL
// ==========================================

interface AddDocumentModalProps {
  isOpen: boolean;
  onClose: () => void;
  patient: PatientRecord;
  defaultBranch?: string;
  onSuccess: (doc: ClinicalDocumentRecord) => void;
}

export function AddDocumentModal({
  isOpen,
  onClose,
  patient,
  defaultBranch = "B1",
  onSuccess,
}: AddDocumentModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const { createClinicalDocument } = useWorkspaceStore();

  const [name, setName] = useState("");
  const [type, setType] = useState<DocumentType>("Imaging");
  const [status, setStatus] = useState<"Result pending" | "Reviewed">("Result pending");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (isOpen) {
      dialog?.showModal();
    } else {
      dialog?.close();
    }
  }, [isOpen]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError("Document or investigation name is required.");
      return;
    }

    const res = createClinicalDocument({
      patientId: patient.id,
      branch: defaultBranch === "all" ? "B1" : defaultBranch,
      name: name.trim(),
      type,
      status,
      notes: notes.trim() || undefined,
    });

    if (!res.ok || !res.document) {
      setError(res.error || "Failed to record document.");
      return;
    }

    onSuccess(res.document);
    onClose();
  };

  return (
    <dialog ref={dialogRef} className="ws-modal" onClose={onClose}>
      <div className="ws-modal-content" style={{ maxWidth: "500px" }}>
        <div className="ws-modal-head">
          <div className="ws-modal-head-title">
            <div className="ws-modal-icon">
              <FileCheck size={18} />
            </div>
            <div>
              <h2>Log test / clinical document</h2>
              <p>
                Patient: <strong>{patient.name}</strong> ({patient.id})
              </p>
            </div>
          </div>
          <button
            type="button"
            className="ws-modal-close"
            onClick={onClose}
            aria-label="Close dialog"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="ws-modal-body">
          {error && (
            <div className="ws-alert-banner warning">
              <div className="ws-alert-content">{error}</div>
            </div>
          )}

          <div className="ws-form-grid">
            <div className="ws-field full">
              <label htmlFor="doc-name">
                Document / Investigation title <span className="req">*</span>
              </label>
              <input
                id="doc-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Periapical Radiograph #26"
                required
              />
            </div>

            <div className="ws-field">
              <label htmlFor="doc-type">Category</label>
              <select
                id="doc-type"
                value={type}
                onChange={(e) => setType(e.target.value as DocumentType)}
              >
                <option value="Imaging">Imaging (X-ray / OPG)</option>
                <option value="Lab report">Dental lab work / Study model</option>
                <option value="Consent form">Surgical consent form</option>
                <option value="Referral">Specialist referral</option>
                <option value="Clinical document">Clinical document</option>
              </select>
            </div>

            <div className="ws-field">
              <label htmlFor="doc-status">Status</label>
              <select
                id="doc-status"
                value={status}
                onChange={(e) =>
                  setStatus(e.target.value as "Result pending" | "Reviewed")
                }
              >
                <option value="Result pending">Result pending</option>
                <option value="Reviewed">Reviewed & on file</option>
              </select>
            </div>

            <div className="ws-field full">
              <label htmlFor="doc-notes">Observations / Lab instructions</label>
              <textarea
                id="doc-notes"
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="e.g. Check for bone resorption around mesial root."
              />
            </div>
          </div>

          <div
            className="ws-alert-banner"
            style={{
              marginTop: "12px",
              padding: "8px 12px",
              fontSize: "0.85rem",
              background: "#F8FAFC",
              border: "1px solid #E2E8F0",
              color: "#64748B",
            }}
          >
            <FileText size={14} style={{ display: "inline", marginRight: "6px" }} />
            Synthetic demonstration: records report metadata and review status. File
            uploads will be enabled in the later cloud integration phase.
          </div>

          <div className="ws-modal-foot">
            <button
              type="button"
              className="button button-outline"
              onClick={onClose}
            >
              Cancel
            </button>
            <button type="submit" className="button">
              Save record
            </button>
          </div>
        </form>
      </div>
    </dialog>
  );
}
