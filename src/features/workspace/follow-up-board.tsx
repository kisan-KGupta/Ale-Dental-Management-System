"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import "./operations.css";

export type FollowUpBoardRow = { id: string; date: string; branchId: string; branchName: string; doctorId: string; doctorName: string; patientId: string; patientName: string; reason: string; status: "SCHEDULED" | "COMPLETED" | "CANCELLED" };

export function FollowUpBoard({ initialRows, canNotify, canWrite }: { initialRows: FollowUpBoardRow[]; canNotify: boolean; canWrite: boolean }) {
  const [rows, setRows] = useState(initialRows);
  const [branch, setBranch] = useState("");
  const [patient, setPatient] = useState("");
  const [doctor, setDoctor] = useState("");
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState("");
  const [feedback, setFeedback] = useState("");
  const branches = useMemo(() => [...new Map(rows.map((row) => [row.branchId, row.branchName])).entries()], [rows]);
  const doctors = useMemo(() => [...new Map(rows.filter((row) => !branch || row.branchId === branch).map((row) => [row.doctorId, row.doctorName])).entries()], [rows, branch]);
  const visible = rows.filter((row) => (!patient || row.patientId === patient) && (!branch || row.branchId === branch) && (!doctor || row.doctorId === doctor) && (!status || row.status === status));
  async function change(id: string, next: "COMPLETED" | "CANCELLED") {
    setBusy(id); setFeedback("");
    try {
      const response = await fetch(`/api/follow-ups/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status: next }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Follow-up could not be updated.");
      setRows((current) => current.map((row) => row.id === id ? { ...row, status: next } : row));
      setFeedback(`Follow-up marked ${next.toLowerCase()}.`);
    } catch (error) { setFeedback(error instanceof Error ? error.message : "Follow-up could not be updated."); }
    finally { setBusy(""); }
  }
  return <div className="operations-stack"><section className="operations-card"><h2>Follow-up management</h2><p>Track scheduled care by branch and doctor. Create follow-ups from a patient&apos;s visit.</p>
    <div className="operations-grid">
      <label>Patient<select aria-label="Patient" value={patient} onChange={e => setPatient(e.target.value)}><option value="">All patients</option>{Array.from(new Map(rows.map(r => [r.patientId,r.patientName]))).map(([id,name]) => <option value={id} key={id}>{name}</option>)}</select></label>
      <label>Branch<select value={branch} onChange={(event) => { setBranch(event.target.value); setDoctor(""); }}><option value="">All permitted branches</option>{branches.map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select></label>
      <label>Doctor<select value={doctor} onChange={(event) => setDoctor(event.target.value)}><option value="">All doctors</option>{doctors.map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select></label>
      <label>Status<select value={status} onChange={(event) => setStatus(event.target.value)}><option value="">All statuses</option><option value="SCHEDULED">Scheduled</option><option value="COMPLETED">Completed</option><option value="CANCELLED">Cancelled</option></select></label>
    </div>
    {feedback && <p role="status">{feedback}</p>}
    <div className="operations-table-wrap"><table><thead><tr><th>Date</th><th>Patient</th><th>Doctor / Branch</th><th>Reason</th><th>Status</th><th>Action</th></tr></thead><tbody>{visible.map((row) => <tr key={row.id}><td>{row.date}</td><td><Link href={`/app/live-patients/${row.patientId}`}>{row.patientName}</Link></td><td>{row.doctorName}<small>{row.branchName}</small></td><td>{row.reason}</td><td>{row.status}</td><td>{canNotify && row.status === "SCHEDULED" && <Link href={`/app/live-notify?branchId=${encodeURIComponent(row.branchId)}&followUpPatient=${encodeURIComponent(row.patientId)}`}>Prepare reminder</Link>} {canWrite && row.status === "SCHEDULED" && <><button type="button" disabled={busy === row.id} onClick={() => void change(row.id, "COMPLETED")}>Complete</button> <button type="button" disabled={busy === row.id} onClick={() => void change(row.id, "CANCELLED")}>Cancel</button></>}</td></tr>)}</tbody></table></div>
    {!visible.length && <p>No follow-ups match these filters.</p>}
  </section></div>;
}
