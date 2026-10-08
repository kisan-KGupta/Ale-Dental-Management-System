"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { authClient } from "@/lib/auth-client";
import "./live-patients.css";

type Branch = { id: string; code: string; name: string };
type Patient = {
  id: string;
  patientNumber: string;
  name: string;
  phone: string | null;
  registrations: { branchId: string }[];
};

export function LivePatients({
  branches,
  initialPatients,
  isCentral,
  canWrite,
  canManageStaff,
  canReadVisits,
  canReadBilling,
  canReadReports,
}: {
  branches: Branch[];
  initialPatients: Patient[];
  isCentral: boolean;
  canWrite: boolean;
  canManageStaff: boolean;
  canReadVisits: boolean;
  canReadBilling: boolean;
  canReadReports: boolean;
}) {
  const router = useRouter();
  const [branchId, setBranchId] = useState(isCentral ? "" : branches[0]?.id ?? "");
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
    `${patient.patientNumber} ${patient.name} ${patient.phone ?? ""}`
      .toLowerCase()
      .includes(search.toLowerCase().trim()),
  );

  return (
    <main className="live-patients-page">
      <header className="live-patients-bar">
        <Link href="/" className="live-patients-brand">Ale Dental</Link>
        <div>
          <Link href="/app/live-dashboard">Dashboard</Link>
          <Link href="/app/live-appointments">Appointments</Link>
          {canReadVisits && <Link href="/app/live-visits">Visits</Link>}
          {canReadBilling && <Link href="/app/live-billing">Billing</Link>}
          {canReadReports && <Link href="/app/live-reports">Reports</Link>}
          {canManageStaff && <Link href="/app/live-staff">Manage staff</Link>}
          <span>Saved staff records</span>
          <button
            type="button"
            onClick={async () => {
              try {
                const result = await authClient.signOut();
                if (result.error) throw new Error("Sign-out failed. Try again.");
                router.replace("/login");
                router.refresh();
              } catch {
                setError("Sign-out failed. Check your connection and try again.");
              }
            }}
          >Sign out</button>
        </div>
      </header>
      <div className="live-patients-content">
        <div className="live-patients-heading">
          <div>
            <p className="live-patients-kicker">PERSISTENT WORKSPACE · FIRST MODULE</p>
            <h1>Patient directory</h1>
            <p>One patient ID across branches. Your account controls which records you can see.</p>
          </div>
          <Link href="/app/patients">Explore the separate frontend demo</Link>
        </div>
        <div className="live-patients-grid">
          <section className="live-patients-card" aria-label="Saved patients">
            <div className="live-patients-controls">
              <label>
                Search visible records
                <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Patient ID, name, or phone" />
              </label>
              {isCentral && (
                <label>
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
                        <td><strong>{patient.patientNumber}</strong></td>
                        <td>{patient.name}</td>
                        <td>{patient.phone || "—"}</td>
                        <td>{patient.registrations.length}</td>
                        {canReadVisits && <td><Link href={`/app/live-visits?patientId=${encodeURIComponent(patient.id)}`}>History</Link></td>}
                      </tr>
                    ))}</tbody>
                  </table>
                </div>
              ) : <p className="live-patients-empty">No patients match this view.</p>
            )}
            <p className="live-patients-limit">Showing up to 50 saved patient identities. Pagination is the next directory step.</p>
          </section>
          {canWrite && (
            <section className="live-patients-card live-patients-register" aria-label="Register a patient">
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
    </main>
  );
}
