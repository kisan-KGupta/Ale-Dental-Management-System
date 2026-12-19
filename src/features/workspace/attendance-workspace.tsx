"use client";
import {BsDate} from "@/components/bs-date";

import { useMemo, useState, type FormEvent } from "react";
import type { Attendance } from "@/server/operations/store";
import { nepalToday } from "@/lib/dates";
import "./operations.css";

type Branch = { id: string; name: string };
type Staff = { id: string; name: string; branchId: string; role: string };
const attendanceStatuses = ["PRESENT", "ABSENT", "LEAVE"] as const;
const statusLabels = { PRESENT: "Present", ABSENT: "Absent", LEAVE: "On leave" };
export function AttendanceWorkspace({ initial, branches, staff, initialBranchId }: { initial: Attendance[]; branches: Branch[]; staff: Staff[]; initialBranchId?: string }) {
  const [rows, setRows] = useState(initial);
  const [branchId, setBranchId] = useState(branches.find(branch => branch.id === initialBranchId)?.id ?? branches[0]?.id ?? "");
  const [doctorId, setDoctorId] = useState("");
  const [staffId, setStaffId] = useState("");
  const [date, setDate] = useState(nepalToday);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [monthly, setMonthly] = useState(false);
  const permittedStaff = staff.filter((person) => person.branchId === branchId);
  const visible = useMemo(() => rows.filter((row) => (!branchId || row.branchId === branchId) && (!doctorId || row.staffId === doctorId) && (!date || row.date === date)).sort((a,b) => a.date.localeCompare(b.date)), [rows, branchId, doctorId, date]);
  const roster = permittedStaff.filter(person => !doctorId || person.id === doctorId);
  const daily = new Map(visible.map(row => [row.staffId, row]));
  const unmarked = roster.filter(person => !daily.has(person.id));
  const month = date.slice(0, 7);
  const totals = new Map<string, Record<Attendance["status"], number>>();
  for (const row of rows) {
    if (row.branchId !== branchId || !month || !row.date.startsWith(month)) continue;
    const counts = totals.get(row.staffId) ?? { PRESENT: 0, ABSENT: 0, LEAVE: 0 };
    counts[row.status]++;
    totals.set(row.staffId, counts);
  }

  async function mark(staffIds: string[], status: Attendance["status"]) {
    setBusy(true);
    setFeedback("");
    try {
      const response = await fetch("/api/operations/attendance", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ branchId, date, staffIds, status }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Attendance could not be saved.");
      const saved: Attendance[] = data.attendance;
      const ids = new Set(saved.map(row => row.id));
      setRows(current => [...current.filter(row => !ids.has(row.id)), ...saved]);
      setFeedback(data.marked ? `Marked ${data.marked} as ${status.toLowerCase()} on ${date}.` : "Attendance was already recorded.");
    } catch (error) {
      setFeedback(error instanceof Error ? error.message : "Attendance could not be saved.");
    } finally {
      setBusy(false);
    }
  }
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setFeedback("");
    const form = new FormData(event.currentTarget);
    const payload = { branchId, staffId, date, status: String(form.get("status")), checkIn: String(form.get("checkIn") || ""), checkOut: String(form.get("checkOut") || ""), remarks: String(form.get("remarks") || "") };
    try {
      const response = await fetch("/api/operations/attendance", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Attendance could not be saved.");
      setRows((current) => [data.attendance, ...current.filter((row) => row.id !== data.attendance.id)]);
      setFeedback("Attendance saved.");
    } catch (error) { setFeedback(error instanceof Error ? error.message : "Attendance could not be saved."); }
    finally { setBusy(false); }
  }
  return <div className="operations-stack"><section className="operations-card"><h2>Attendance management</h2><div className="operations-grid"><label>Branch<select value={branchId} onChange={(event) => { setBranchId(event.target.value); setDoctorId(""); setStaffId(""); }}>{branches.map((branch) => <option key={branch.id} value={branch.id}>{branch.name}</option>)}</select></label><label>Doctor filter<select value={doctorId} onChange={(event) => setDoctorId(event.target.value)}><option value="">All staff</option>{permittedStaff.filter((person) => person.role === "DENTIST").map((person) => <option key={person.id} value={person.id}>{person.name}</option>)}</select></label><label>Date filter<BsDate type="date" value={date} onChange={(event) => setDate(event.target.value)} /></label></div></section>
    <section className="operations-card">
      <div className="operations-title">
        <h2>{monthly ? "Monthly attendance" : "Daily staff roster"}</h2>
        <button type="button" className="attendance-action" aria-pressed={monthly} onClick={() => setMonthly(!monthly)}>
          {monthly ? "Daily roster" : "Monthly summary"}
        </button>
      </div>
      {feedback && <p role="status">{feedback}</p>}
      {!date ? <p>Choose a date to view attendance.</p> : monthly ? <>
        <p>Recorded days for active staff · {month}</p>
        <div className="operations-table-wrap"><table>
          <thead><tr><th>Staff member</th><th>Present</th><th>Absent</th><th>On leave</th></tr></thead>
          <tbody>{roster.map(person => {
            const counts = totals.get(person.id);
            return <tr key={person.id}><th scope="row">{person.name}</th><td>{counts?.PRESENT ?? 0}</td><td>{counts?.ABSENT ?? 0}</td><td>{counts?.LEAVE ?? 0}</td></tr>;
          })}</tbody>
        </table></div>
      </> : <>
        <div className="operations-title">
          <p>{unmarked.length} of {roster.length} staff unmarked · {date}</p>
          {unmarked.length > 0 && <button type="button" className="operations-primary" disabled={busy}
            onClick={() => void mark(unmarked.map(person => person.id), "PRESENT")}>
            Mark {unmarked.length} unmarked present
          </button>}
        </div>
        {roster.map(person => {
          const record = daily.get(person.id);
          return <div className="attendance-person" key={person.id}>
            <strong>{person.name}</strong>
            {record ? <span>{statusLabels[record.status]}</span> : <div className="attendance-actions" role="group" aria-label={person.name}>
              {attendanceStatuses.map(status => <button key={status} type="button" className="attendance-action" disabled={busy}
                onClick={() => void mark([person.id], status)}>{statusLabels[status]}</button>)}
            </div>}
          </div>;
        })}
      </>}
      {date && !roster.length && <p>No active staff match this selection.</p>}
    </section>
    <section className="operations-card"><h2>Record attendance</h2><form onSubmit={(event) => void save(event)}><div className="operations-grid"><label>Staff member<select required value={staffId} onChange={(event) => setStaffId(event.target.value)}><option value="">Choose staff member</option>{permittedStaff.map((person) => <option key={person.id} value={person.id}>{person.name} · {person.role}</option>)}</select></label><label>Status<select name="status"><option value="PRESENT">Present</option><option value="ABSENT">Absent</option><option value="LEAVE">Leave</option></select></label><label>Check in<input type="time" name="checkIn" /></label><label>Check out<input type="time" name="checkOut" /></label><label>Remarks<input name="remarks" maxLength={300} /></label></div><button className="operations-primary" disabled={busy || !staffId || !date}>Save attendance</button></form></section>
    <section className="operations-card"><h2>Attendance records</h2><div className="operations-table-wrap"><table><thead><tr><th>Date</th><th>Staff / doctor</th><th>Branch</th><th>Status</th><th>Check in</th><th>Check out</th><th>Remarks</th></tr></thead><tbody>{visible.map((row) => <tr key={row.id}><td>{row.date}</td><td>{staff.find((person) => person.id === row.staffId)?.name || "Unknown"}</td><td>{branches.find((branch) => branch.id === row.branchId)?.name}</td><td>{row.status}</td><td>{row.checkIn || "—"}</td><td>{row.checkOut || "—"}</td><td>{row.remarks || "—"}</td></tr>)}</tbody></table></div>{!visible.length && <p>No attendance records match these filters.</p>}</section>
  </div>;
}
