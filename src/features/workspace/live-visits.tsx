"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { authClient } from "@/lib/auth-client";
import { LiveClinicalNotes } from "./live-clinical-notes";
import { LiveTreatmentPlans } from "./live-treatment-plans";
import { LivePrescriptions } from "./live-prescriptions";
import { LiveFollowUps } from "./live-follow-ups";
import { LiveDiagnostics } from "./live-diagnostics";
import "./live-patients.css";
import "./live-appointments.css";

type Branch = { id: string; code: string; name: string };
type Visit = {
  id: string; branchId: string; branchName: string; patientId: string; patientNumber: string; doctorId: string;
  patientName: string; doctorName: string; appointmentId: string | null; date: string;
  startTime: string | null; endTime: string | null; status: "CHECKED_IN" | "IN_PROGRESS" | "COMPLETED";
  startedAt: string | null; completedAt: string | null;
};

export function LiveVisits({ branches, initialBranchId, initialDate, patientId, initialVisitId, initialVisits, canWrite, canPrescribe, canReadBilling, currentStaffProfileId, isCentral }: {
  branches: Branch[]; initialBranchId: string; initialDate: string; patientId: string;
  initialVisitId: string; initialVisits: Visit[]; canWrite: boolean; canPrescribe: boolean; canReadBilling: boolean; currentStaffProfileId: string | null; isCentral: boolean;
}) {
  const router = useRouter();
  const [branchId, setBranchId] = useState(initialBranchId);
  const [date, setDate] = useState(initialDate);
  const [visits, setVisits] = useState(initialVisits);
  const [selectedId, setSelectedId] = useState(initialVisitId);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const selected = visits.find((visit) => visit.id === selectedId);

  async function refresh(nextBranch = branchId, nextDate = date) {
    setLoading(true); setError("");
    try {
      const query = new URLSearchParams();
      if (nextBranch) query.set("branchId", nextBranch);
      if (nextDate) query.set("date", nextDate);
      if (patientId) query.set("patientId", patientId);
      const response = await fetch(`/api/visits?${query}`, { cache: "no-store" });
      if (response.status === 401) { router.replace("/login"); return; }
      const body = await response.json() as { visits?: Visit[]; error?: string };
      if (!response.ok) throw new Error(body.error ?? "Visits could not be loaded.");
      setVisits(body.visits ?? []);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Visits could not be loaded."); }
    finally { setLoading(false); }
  }

  async function update(action: "start" | "complete") {
    if (!selected) return;
    setSaving(true); setError(""); setNotice("");
    try {
      const response = await fetch(`/api/visits/${selected.id}`, {
        method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action }),
      });
      if (response.status === 401) { router.replace("/login"); return; }
      const body = await response.json() as { visit?: Visit; error?: string };
      if (!response.ok) throw new Error(body.error ?? "Visit could not be updated.");
      setNotice(action === "start" ? "Visit started." : "Visit completed.");
      await refresh();
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Visit could not be updated."); }
    finally { setSaving(false); }
  }

  return <main className="live-patients-page">
    <header className="live-patients-bar"><Link className="live-patients-brand" href="/">Ale Dental</Link><div>
      <Link href="/app/live-dashboard">Dashboard</Link><Link href="/app/live-appointments">Appointments</Link><Link href="/app/live-patients">Patient directory</Link>
      <button type="button" onClick={async () => { const result = await authClient.signOut(); if (result.error) setError("Sign-out failed. Try again."); else { router.replace("/login"); router.refresh(); } }}>Sign out</button>
    </div></header>
    <div className="live-patients-content">
      <div className="live-patients-heading"><div><p className="live-patients-kicker">PERSISTENT WORKSPACE · VISITS</p><h1>Patient visits</h1>
        <p>Checked-in patients and visit history from saved records.</p></div></div>
      {error && <p className="live-patients-error" role="alert">{error}</p>}
      {notice && <p className="live-patients-notice" role="status">{notice}</p>}
      <div className="live-appointments-grid">
        <section className="live-patients-card" aria-label="Visit history">
          <div className="live-patients-controls">
            {isCentral && <label>Branch<select value={branchId} onChange={(event) => { setBranchId(event.target.value); void refresh(event.target.value, date); }}><option value="">All branches</option>{branches.map((branch) => <option key={branch.id} value={branch.id}>{branch.name}</option>)}</select></label>}
            <label>Date in Nepal<input type="date" value={date} onChange={(event) => setDate(event.target.value)} /></label>
            <button type="button" className="live-appointments-refresh" disabled={loading} onClick={() => void refresh()}>{loading ? "Loading…" : "Show visits"}</button>
          </div>
          <p className="live-patients-limit">Clear the date and show visits to see recent history. Showing up to 100 records.</p>
          {loading ? <p className="live-patients-empty">Loading visits…</p> : visits.length ? <div className="live-patients-table-wrap"><table><thead><tr><th>Date</th><th>Patient</th><th>Branch</th><th>Dentist</th><th>Status</th><th></th></tr></thead><tbody>
            {visits.map((visit) => <tr key={visit.id}><td>{visit.date}</td><td><strong>{visit.patientNumber}</strong><br />{visit.patientName}</td><td>{visit.branchName}</td><td>{visit.doctorName}</td><td>{visit.status.replace("_", " ")}</td><td><button type="button" className="live-appointments-refresh" onClick={() => setSelectedId(visit.id)}>Open visit</button></td></tr>)}
          </tbody></table></div> : <p className="live-patients-empty">No visits match this view.</p>}
        </section>
        <section className="live-patients-card live-patients-register" aria-label="Visit details">
          <h2>Visit details</h2>
          {selected ? <><dl className="live-visits-details"><dt>Patient</dt><dd>{selected.patientNumber} · {selected.patientName}</dd><dt>Branch</dt><dd>{selected.branchName}</dd><dt>Dentist</dt><dd>{selected.doctorName}</dd><dt>Appointment</dt><dd>{selected.date}{selected.startTime ? `, ${selected.startTime}–${selected.endTime}` : ""}</dd><dt>Status</dt><dd>{selected.status.replace("_", " ")}</dd></dl>
            {canReadBilling && <p><Link href={`/app/live-billing?branchId=${encodeURIComponent(selected.branchId)}&visitId=${encodeURIComponent(selected.id)}`}>Open saved billing for this visit</Link></p>}
            {canWrite && selected.status === "CHECKED_IN" && <button type="button" disabled={saving} onClick={() => void update("start")}>{saving ? "Saving…" : "Start visit"}</button>}
            {canWrite && selected.status === "IN_PROGRESS" && <button type="button" disabled={saving} onClick={() => void update("complete")}>{saving ? "Saving…" : "Complete visit"}</button>}
            <LiveClinicalNotes key={selected.id} visitId={selected.id} canWrite={canWrite} />
            <LiveTreatmentPlans key={`plan-${selected.id}`} visitId={selected.id} canWrite={canWrite} />
            <LivePrescriptions key={`rx-${selected.id}`} visitId={selected.id} canPrescribe={canPrescribe && (isCentral || currentStaffProfileId === selected.doctorId)} />
            <LiveFollowUps key={`follow-${selected.id}`} visitId={selected.id} canWrite={canWrite} />
            <LiveDiagnostics key={`diagnostic-${selected.id}`} visitId={selected.id} canWrite={canWrite} />
          </> : <p>Select a visit to see its details.</p>}
        </section>
      </div>
    </div>
  </main>;
}
