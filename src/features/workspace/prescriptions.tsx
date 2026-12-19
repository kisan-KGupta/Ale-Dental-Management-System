"use client";
import {BsDate} from "@/components/bs-date";


import { useId, useState, type FormEvent } from "react";
import { Pill, Plus, Printer, Trash2 } from "lucide-react";
import {
  clinicBranches,
  demoDay,
  demoDoctors,
} from "@/data/fixtures/workspace";
import type {
  CreatePrescriptionInput,
  PatientRecord,
  PrescriptionMedicine,
  PrescriptionRecord,
  PrescriptionResult,
} from "@/data/contracts/workspace";
import { branchName, DetailDialog, Empty } from "./components";
import { formatDate } from "@/lib/dates";
import "./prescriptions.css";

type Props = {
  prescriptions: PrescriptionRecord[];
  patients: PatientRecord[];
  branch: string;
  onCreatePrescription: (input: CreatePrescriptionInput) => PrescriptionResult;
  patientId?: string;
  currentDoctorId?: string;
};
const blankMedicine = (): PrescriptionMedicine => ({
  name: "",
  dosage: "",
  frequency: "",
  duration: "",
  instructions: "",
});

export function PrescriptionEditor({
  patients,
  branch,
  patientId: initialPatient,
  currentDoctorId,
  onCreatePrescription,
  onClose,
}: Omit<Props, "prescriptions"> & { onClose: () => void }) {
  const id = useId();
  const fixedPatient = patients.find((p) => p.id === initialPatient);
  const initialBranch =
    branch === "all"
      ? (fixedPatient?.branches[0] ?? patients[0]?.branches[0] ?? "B1")
      : branch;
  const [rxBranch, setRxBranch] = useState(initialBranch);
  const [patientId, setPatientId] = useState(
    initialPatient ??
      patients.find((p) => p.branches.includes(initialBranch))?.id ??
      "",
  );
  const [doctorName, setDoctorName] = useState(
    demoDoctors.find(
      (d) =>
        d.branch === initialBranch &&
        (!currentDoctorId || d.id === currentDoctorId),
    )?.name ?? "",
  );
  const [date, setDate] = useState(demoDay);
  const [medicines, setMedicines] = useState([blankMedicine()]);
  const [notes, setNotes] = useState("");
  const [error, setError] = useState("");
  const availableBranches = clinicBranches.filter(
    (b) =>
      (branch === "all" || b.id === branch) &&
      (!fixedPatient || fixedPatient.branches.includes(b.id)),
  );
  const availablePatients = patients.filter((p) =>
    p.branches.includes(rxBranch),
  );
  const availableDoctors = demoDoctors.filter(
    (d) =>
      d.branch === rxBranch && (!currentDoctorId || d.id === currentDoctorId),
  );
  function changeBranch(value: string) {
    setRxBranch(value);
    if (!fixedPatient)
      setPatientId(patients.find((p) => p.branches.includes(value))?.id ?? "");
    setDoctorName(
      demoDoctors.find(
        (d) =>
          d.branch === value && (!currentDoctorId || d.id === currentDoctorId),
      )?.name ?? "",
    );
    setError("");
  }
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const result = onCreatePrescription({
      patientId,
      branch: rxBranch,
      doctor: doctorName,
      date,
      medicines,
      notes,
    });
    if (result.ok) onClose();
    else setError(result.error ?? "Unable to save. Please check the fields.");
  }
  return (
    <DetailDialog title="Add prescription" onClose={onClose}>
      <p className="rx-demo-notice">
        Frontend demo only. Use fictional medicine details; nothing is sent to a
        patient or pharmacy.
      </p>
      <form className="rx-form" onSubmit={submit}>
        <div className="rx-form-grid">
          <label htmlFor={`${id}-branch`}>
            Prescription branch
            <select
              id={`${id}-branch`}
              value={rxBranch}
              onChange={(e) => changeBranch(e.target.value)}
              required
              disabled={branch !== "all"}
            >
              {availableBranches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          </label>
          <label htmlFor={`${id}-patient`}>
            Patient
            <select
              id={`${id}-patient`}
              value={patientId}
              onChange={(e) => setPatientId(e.target.value)}
              required
              disabled={Boolean(fixedPatient)}
            >
              <option value="" disabled>
                Select a registered patient
              </option>
              {availablePatients.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} · {p.id}
                </option>
              ))}
            </select>
          </label>
          <label htmlFor={`${id}-doctor`}>
            Prescribing doctor
            <select
              id={`${id}-doctor`}
              value={doctorName}
              onChange={(e) => setDoctorName(e.target.value)}
              required
            >
              <option value="" disabled>
                Select a branch doctor
              </option>
              {availableDoctors.map((d) => (
                <option key={d.id} value={d.name}>
                  {d.name}
                </option>
              ))}
            </select>
          </label>
          <label htmlFor={`${id}-date`}>
            Prescription date
            <BsDate
              id={`${id}-date`}
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              required
            />
          </label>
        </div>
        <div className="rx-section-heading">
          <h3>Medicines</h3>
          <button
            type="button"
            className="button button-outline button-small"
            onClick={() => setMedicines([...medicines, blankMedicine()])}
          >
            <Plus size={14} /> Add medicine
          </button>
        </div>
        {medicines.map((medicine, index) => (
          <fieldset className="rx-medicine" key={index}>
            <legend>Medicine {index + 1}</legend>
            <div className="rx-form-grid">
              {(
                [
                  ["name", "Medicine name"],
                  ["dosage", "Dose"],
                  ["frequency", "Frequency"],
                  ["duration", "Duration"],
                  ["instructions", "Instructions (optional)"],
                ] as const
              ).map(([key, label]) => (
                <label key={key} htmlFor={`${id}-${index}-${key}`}>
                  {label}
                  <input
                    id={`${id}-${index}-${key}`}
                    required={key !== "instructions"}
                    value={medicine[key]}
                    maxLength={300}
                    onChange={(e) =>
                      setMedicines(
                        medicines.map((m, i) =>
                          i === index ? { ...m, [key]: e.target.value } : m,
                        ),
                      )
                    }
                  />
                </label>
              ))}
            </div>
            {medicines.length > 1 && (
              <button
                type="button"
                className="button button-outline button-small"
                aria-label={`Remove medicine ${index + 1}`}
                onClick={() =>
                  setMedicines(medicines.filter((_, i) => i !== index))
                }
              >
                <Trash2 size={13} /> Remove
              </button>
            )}
          </fieldset>
        ))}
        <label htmlFor={`${id}-notes`}>
          Additional notes (optional)
          <textarea
            id={`${id}-notes`}
            rows={3}
            maxLength={2000}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        </label>
        {error && (
          <p role="alert" className="rx-error">
            {error}
          </p>
        )}
        {!availableDoctors.length && (
          <p className="rx-error">
            No doctor is configured for this branch. Choose another registered
            branch.
          </p>
        )}
        <div className="modal-actions">
          <button
            type="button"
            className="button button-outline"
            onClick={onClose}
          >
            Cancel
          </button>
          <button
            type="submit"
            className="button"
            disabled={!patientId || !doctorName}
          >
            Save prescription
          </button>
        </div>
      </form>
    </DetailDialog>
  );
}

export function PrescriptionsView(props: Props) {
  const [search, setSearch] = useState("");
  const [creating, setCreating] = useState(false);
  const [selected, setSelected] = useState<PrescriptionRecord | null>(null);
  const rows = props.prescriptions.filter(
    (rx) =>
      (!props.patientId || rx.patientId === props.patientId) &&
      `${rx.patientName} ${rx.patientId} ${rx.id} ${rx.doctor}`
        .toLowerCase()
        .includes(search.toLowerCase()),
  );
  return (
    <section className="ws-panel rx-panel">
      <div className="ws-panel-header-actions">
        <div>
          <h3>Prescriptions</h3>
          <p className="ws-panel-subtitle">
            Patient-linked sample records, scoped to the selected branch.
          </p>
        </div>
        <button
          className="button button-small"
          onClick={() => setCreating(true)}
        >
          <Plus size={15} /> Add prescription
        </button>
      </div>
      <label className="rx-search">
        Search prescriptions
        <input
          aria-label="Search prescriptions"
          placeholder="Patient, doctor, or prescription ID"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </label>
      <div className="ws-table-wrap">
        <table className="ws-table">
          <thead>
            <tr>
              <th>Reference / patient</th>
              <th>Branch / doctor</th>
              <th>Date</th>
              <th>Medicines</th>
              <th>
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((rx) => (
              <tr key={rx.id}>
                <td>
                  <strong>{rx.patientName}</strong>
                  <small>
                    {rx.patientId} · {rx.id}
                  </small>
                </td>
                <td>
                  {branchName(rx.branch)}
                  <small>{rx.doctor}</small>
                </td>
                <td>{formatDate(rx.date.slice(0, 10))}</td>
                <td>
                  {rx.medicines.length} item
                  {rx.medicines.length === 1 ? "" : "s"}
                </td>
                <td>
                  <button
                    className="button button-small button-outline"
                    onClick={() => setSelected(rx)}
                    aria-label={`View prescription ${rx.id}`}
                  >
                    <Pill size={14} /> View
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!rows.length && (
        <Empty
          text={
            search
              ? "No prescriptions match your search."
              : "No prescriptions recorded in this view."
          }
        />
      )}
      {creating && (
        <PrescriptionEditor {...props} onClose={() => setCreating(false)} />
      )}
      {selected && (
        <DetailDialog
          title={`Prescription ${selected.id}`}
          onClose={() => setSelected(null)}
        >
          <article className="rx-print-sheet">
            <span className="rx-demo-stamp">
              DEMO · NOT VALID FOR DISPENSING
            </span>
            <h2>Ale Dental · Prescription</h2>
            <p>
              {branchName(selected.branch)} ·{" "}
              {formatDate(selected.date.slice(0, 10))}
            </p>
            <dl className="review-details">
              <div>
                <dt>Patient</dt>
                <dd>{selected.patientName}</dd>
              </div>
              <div>
                <dt>Patient ID</dt>
                <dd>{selected.patientId}</dd>
              </div>
              <div>
                <dt>Doctor</dt>
                <dd>{selected.doctor}</dd>
              </div>
              <div>
                <dt>Reference</dt>
                <dd>{selected.id}</dd>
              </div>
            </dl>
            <ol className="rx-print-medicines">
              {selected.medicines.map((m, i) => (
                <li key={i}>
                  <strong>{m.name}</strong>
                  <p>
                    Dose: {m.dosage} · Frequency: {m.frequency} · Duration:{" "}
                    {m.duration}
                  </p>
                  {m.instructions && <p>{m.instructions}</p>}
                </li>
              ))}
            </ol>
            {selected.notes && (
              <p>
                <strong>Notes:</strong> {selected.notes}
              </p>
            )}
            <p className="rx-demo-notice">
              Synthetic preview record. No digital signature or clinical
              authorisation.
            </p>
          </article>
          <div className="modal-actions">
            <button
              className="button button-outline"
              onClick={() => window.print()}
            >
              <Printer size={15} /> Print sample prescription
            </button>
          </div>
        </DetailDialog>
      )}
    </section>
  );
}
