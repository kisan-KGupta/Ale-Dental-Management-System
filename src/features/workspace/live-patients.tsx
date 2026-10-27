"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Download, Upload } from "lucide-react";
import { SavedWorkspaceHeader } from "./saved-workspace-header";
import { DataExportImportModal } from "./data-export-import-modal";
import "./live-patients.css";

type Branch = { id: string; code: string; name: string };
type Patient = {
  id: string;
  patientNumber: string;
  name: string;
  phone: string | null;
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
  const [registrationBranch, setRegistrationBranch] = useState(branches[0]?.id ?? "");
  const [patients, setPatients] = useState<Patient[] | null>(initialPatients);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");
  const [confirmPossibleDuplicate, setConfirmPossibleDuplicate] = useState(false);
  const [duplicateDetected, setDuplicateDetected] = useState(false);
  const [attachNumber, setAttachNumber] = useState("");
  const [attachName, setAttachName] = useState("");
  const [attachBranch, setAttachBranch] = useState(branches[0]?.id ?? "");
  const [identityConfirmed, setIdentityConfirmed] = useState(false);
  const [attaching, setAttaching] = useState(false);
  const [showTransferModal, setShowTransferModal] = useState(false);
  const [transferDefaultTab, setTransferDefaultTab] = useState<"export" | "import">("export");

  async function loadPatients(scope = branchId) {
    setLoading(true);
    setError("");
    try {
      const query = scope ? `?branchId=${encodeURIComponent(scope)}` : "";
      const response = await fetch(`/api/patients${query}`, {
        credentials: "same-origin",
        cache: "no-store",
      });
      if (response.status === 401) {
        router.replace("/login");
        return;
      }
      if (!response.ok) throw new Error("Patient records could not be loaded.");
      const body = (await response.json()) as { patients: Patient[] };
      setPatients(body.patients);
    } catch (cause) {
      setPatients(null);
      setError(cause instanceof Error ? cause.message : "Unable to load patients.");
    } finally {
      setLoading(false);
    }
  }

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
          phone,
          confirmPossibleDuplicate,
          ...(isCentral ? { branchId: registrationBranch } : {}),
        }),
      });
      if (response.status === 401) {
        router.replace("/login");
        return;
      }
      const body = (await response.json()) as {
        patient?: { patientNumber: string };
        error?: string;
      };
      if (!response.ok) {
        if (response.status === 409) setDuplicateDetected(true);
        throw new Error(body.error || "Patient could not be saved.");
      }
      setName("");
      setPhone("");
      setConfirmPossibleDuplicate(false);
      setDuplicateDetected(false);
      setNotice(`Saved patient ${body.patient?.patientNumber ?? ""}.`);
      await loadPatients();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to save patient.");
    } finally {
      setSaving(false);
    }
  }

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
      setIdentityConfirmed(false);
      setNotice(`Patient ${body.patient?.patientNumber ?? ""} is now registered at this branch.`);
      await loadPatients();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not attach patient.");
    } finally {
      setAttaching(false);
    }
  }

  const visible = (patients ?? []).filter((patient) =>
    `${patient.patientNumber} ${patient.name} ${patient.phone ?? ""} ${patient.registrations.map(item => item.registerNumber ?? "").join(" ")}`
      .toLowerCase()
      .includes(search.toLowerCase().trim()),
  );

  return (
    <main className="live-patients-page">
      <SavedWorkspaceHeader permissions={navigationPermissions} onError={setError} />
      <div className="live-patients-content">
        <div className="live-patients-heading">
          <div>
            <p className="live-patients-kicker">SAVED WORKSPACE · PATIENTS</p>
            <h1>Patient directory</h1>
            <p>One patient ID across branches. Total {patients ? `${patients.length.toLocaleString()} records` : "records"} loaded.</p>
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

        <div className="live-patients-grid">
          <section className="live-patients-card live-patients-directory" aria-label="Saved patients">
            <div className="live-patients-controls">
              <label>
                Search visible records
                <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Patient ID, name, or phone" />
              </label>
              {isCentral && (
                <label className="ws-module-branch-control">
                  Branch scope
                  <select value={branchId} onChange={(event) => {
                    const nextBranch = event.target.value;
                    setBranchId(nextBranch);
                    void loadPatients(nextBranch);
                  }}>
                    <option value="">All branches</option>
                    {branches.map((branch) => <option key={branch.id} value={branch.id}>{branch.name}</option>)}
                  </select>
                </label>
              )}
            </div>
            {error && <p className="live-patients-error" role="alert">{error}</p>}
            {notice && <p className="live-patients-notice" role="status">{notice}</p>}
            {loading ? <p className="live-patients-empty">Loading saved patients…</p> : patients && (
              visible.length ? (
                <div className="live-patients-table-wrap">
                  <table>
                    <thead><tr><th>Patient ID</th><th>Name</th><th>Phone</th><th>Registered branches</th>{canReadVisits && <th>Visits</th>}</tr></thead>
                    <tbody>{visible.map((patient) => (
                      <tr key={patient.id}>
                        <td data-label="Patient ID"><strong>{patient.patientNumber}</strong></td>
                        <td data-label="Name"><Link href={`/app/live-patients/${patient.id}`}>{patient.name}</Link></td>
                        <td data-label="Phone">{patient.phone || "—"}</td>
                        <td data-label="Branches">{patient.registrations.map(item => <small style={{ display: "block", overflowWrap: "anywhere" }} key={item.branchId}>{item.registerNumber ?? item.branchId}</small>)}</td>
                        {canReadVisits && <td data-label="Visits"><Link href={`/app/live-visits?patientId=${encodeURIComponent(patient.id)}`}>History</Link></td>}
                      </tr>
                    ))}</tbody>
                  </table>
                </div>
              ) : <p className="live-patients-empty">No patients match this view.</p>
            )}
            <p className="live-patients-limit">Showing up to 50 saved patient identities. Pagination is the next directory step.</p>
          </section>
          {canWrite && (
            <section id="register-patient" className="live-patients-card live-patients-register" aria-label="Register a patient">
              <h2>Register a patient</h2>
              <p>This creates a saved patient ID and registers it at one branch.</p>
              <form onSubmit={register}>
                {isCentral && <label>Branch
                  <select value={registrationBranch} onChange={(event) => {
                    setRegistrationBranch(event.target.value);
                    setDuplicateDetected(false);
                    setConfirmPossibleDuplicate(false);
                  }} required>
                    {branches.map((branch) => <option key={branch.id} value={branch.id}>{branch.name}</option>)}
                  </select>
                </label>}
                <label>Full name
                  <input value={name} onChange={(event) => {
                    setName(event.target.value);
                    setDuplicateDetected(false);
                    setConfirmPossibleDuplicate(false);
                  }} required minLength={2} maxLength={80} />
                </label>
                <label>Mobile number (optional)
                  <input value={phone} onChange={(event) => {
                    setPhone(event.target.value);
                    setDuplicateDetected(false);
                    setConfirmPossibleDuplicate(false);
                  }} inputMode="tel" placeholder="98XXXXXXXX" />
                </label>
                {duplicateDetected && <label className="live-patients-check">
                  <input type="checkbox" checked={confirmPossibleDuplicate} onChange={(event) => setConfirmPossibleDuplicate(event.target.checked)} />
                  I checked the possible match and this is a different person.
                </label>}
                <button type="submit" disabled={saving || !branches.length}>{saving ? "Saving…" : "Save patient"}</button>
              </form>
            </section>
          )}
          {canWrite && <section className="live-patients-card live-patients-register live-patients-attach" aria-label="Use an existing patient ID at this branch">
            <h2>Use an existing patient ID</h2>
            <p>Check the ID and full name with the patient before registering them at another branch.</p>
            <form onSubmit={attach}>
              {isCentral && <label>Branch<select value={attachBranch} onChange={(event) => setAttachBranch(event.target.value)} required>
                {branches.map((branch) => <option key={branch.id} value={branch.id}>{branch.name}</option>)}
              </select></label>}
              <label>Existing patient ID<input value={attachNumber} onChange={(event) => setAttachNumber(event.target.value)} required placeholder="ALE-000001" /></label>
              <label>Patient full name<input value={attachName} onChange={(event) => setAttachName(event.target.value)} required /></label>
              <label className="live-patients-check"><input type="checkbox" checked={identityConfirmed} onChange={(event) => setIdentityConfirmed(event.target.checked)} required />
                I verified this person&apos;s identity.</label>
              <button type="submit" disabled={attaching || !branches.length}>{attaching ? "Registering…" : "Register existing ID"}</button>
            </form>
          </section>}
        </div>
      </div>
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
    </main>
  );
}
