"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { SavedWorkspaceHeader } from "./saved-workspace-header";
import { AppointmentRequestInbox, requestsChanged, type WebsiteRequest } from "./appointment-requests";
import "./live-patients.css";
import "./live-appointments.css";

type Branch = { id: string; code: string; name: string };
type Patient = { id: string; patientNumber: string; name: string };
type Doctor = { id: string; name: string };
type Service = { id: string; name: string };
type Options = { patients: Patient[]; doctors: Doctor[]; services: Service[] };
type Appointment = {
  id: string; branchId: string; branchName: string; patientId: string; patientNumber: string;
  patientName: string; doctorId: string; doctorName: string; serviceName: string | null;
  date: string; startTime: string; endTime: string; status: string; updatedAt: string;
  visitId: string | null;
};

async function readResponse<T>(response: Response): Promise<T> {
  const body = await response.json() as T & { error?: string };
  if (!response.ok) throw new Error(body.error ?? "The request could not be completed.");
  return body;
}

export function LiveAppointments({ branches, initialBranchId, initialDate, initialAppointments, initialOptions, canWrite, canReadVisits, canWriteVisits, navigationPermissions }: {
  branches: Branch[]; initialDate: string; initialAppointments: Appointment[]; initialOptions: Options;
  canWrite: boolean; canReadVisits: boolean; canWriteVisits: boolean; navigationPermissions: string[];
  initialBranchId?: string;
}) {
  const router = useRouter();
  const [branchId, setBranchId] = useState(initialBranchId ?? branches[0]?.id ?? "");
  const [websiteRequest, setWebsiteRequest] = useState<WebsiteRequest | null>(null);
  const [patientMatch, setPatientMatch] = useState(false);
  const [date, setDate] = useState(initialDate);
  const [appointments, setAppointments] = useState(initialAppointments);
  const [options, setOptions] = useState(initialOptions);
  const [patientQuery, setPatientQuery] = useState("");
  const [patientId, setPatientId] = useState("");
  const [doctorId, setDoctorId] = useState("");
  const [serviceId, setServiceId] = useState("");
  const [startTime, setStartTime] = useState("09:00");
  const [endTime, setEndTime] = useState("09:30");
  const [editingId, setEditingId] = useState("");
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function loadAppointments(nextBranch = branchId, nextDate = date) {
    if (!nextBranch || !nextDate) return;
    setLoading(true); setError("");
    try {
      const query = new URLSearchParams({ branchId: nextBranch, date: nextDate });
      const response = await fetch(`/api/appointments?${query}`, { cache: "no-store" });
      if (response.status === 401) { router.replace("/login"); return; }
      const body = await readResponse<{ appointments: Appointment[] }>(response);
      setAppointments(body.appointments);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not load appointments."); }
    finally { setLoading(false); }
  }

  async function loadOptions(nextBranch = branchId, query = patientQuery) {
    if (!nextBranch) return;
    setError("");
    try {
      const params = new URLSearchParams({ branchId: nextBranch });
      if (query.trim()) params.set("patientQuery", query.trim());
      const response = await fetch(`/api/appointments/options?${params}`, { cache: "no-store" });
      if (response.status === 401) { router.replace("/login"); return; }
      setOptions(await readResponse<Options>(response));
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not load scheduling options."); }
  }

  function changeBranch(nextBranch: string) {
    setWebsiteRequest(null); setPatientMatch(false);
    setBranchId(nextBranch); setPatientId(""); setDoctorId(""); setServiceId(""); setPatientQuery(""); setEditingId("");
    setOptions({ patients: [], doctors: [], services: [] });
    setAppointments([]);
    void loadOptions(nextBranch, "");
    void loadAppointments(nextBranch, date);
  }

  function beginReschedule(appointment: Appointment) {
    setWebsiteRequest(null); setPatientMatch(false);
    setEditingId(appointment.id); setDate(appointment.date); setDoctorId(appointment.doctorId);
    setStartTime(appointment.startTime); setEndTime(appointment.endTime);
    setError(""); setNotice("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function reviewRequest(item: WebsiteRequest) {
    setWebsiteRequest(item); setPatientMatch(false); setEditingId(""); setPatientId(""); setDoctorId("");
    setDate(item.date); setServiceId(item.serviceId ?? ""); setPatientQuery(item.name); setError(""); setNotice("");
    setStartTime(item.timePreference === "afternoon" ? "14:00" : "09:00"); setEndTime(item.timePreference === "afternoon" ? "14:30" : "09:30");
    void loadOptions(branchId, item.name); void loadAppointments(branchId, item.date);
    document.getElementById("appointment-booking-form")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setSaving(true); setError(""); setNotice("");
    try {
      if (startTime >= endTime) throw new Error("End time must be after start time.");
      const editing = appointments.find((item) => item.id === editingId);
      if (editingId && !editing) throw new Error("Refresh the schedule and try again.");
      const response = await fetch(editing ? `/api/appointments/${editing.id}` : "/api/appointments", {
        method: editing ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(editing ? {
          action: "reschedule", date, startTime, endTime, doctorId, expectedUpdatedAt: editing.updatedAt,
        } : { branchId, patientId, doctorId, serviceId: serviceId || undefined, date, startTime, endTime,
          ...(websiteRequest ? { requestId: websiteRequest.id, confirmPatientMatch: patientMatch } : {}) }),
      });
      if (response.status === 401) { router.replace("/login"); return; }
      await readResponse<{ appointment: Appointment }>(response);
      setNotice(editing ? "Appointment rescheduled." : websiteRequest ? "Website request confirmed and appointment booked. Contact the requester to share the agreed time; no automatic message was sent." : "Appointment booked.");
      setWebsiteRequest(null); setPatientMatch(false); requestsChanged();
      setEditingId(""); setPatientId(""); setServiceId("");
      await loadAppointments(branchId, date);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not save appointment."); }
    finally { setSaving(false); }
  }

  async function changeStatus(appointment: Appointment, action: "cancel" | "status", status?: "CHECKED_IN" | "NO_SHOW") {
    setSaving(true); setError(""); setNotice("");
    try {
      const response = await fetch(`/api/appointments/${appointment.id}`, {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, status, expectedUpdatedAt: appointment.updatedAt }),
      });
      if (response.status === 401) { router.replace("/login"); return; }
      await readResponse<{ appointment: Appointment }>(response);
      setNotice(action === "cancel" ? "Appointment cancelled." : status === "CHECKED_IN" ? "Patient checked in." : "Marked as no-show.");
      await loadAppointments();
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not update appointment."); }
    finally { setSaving(false); }
  }

  async function openExistingVisit(appointment: Appointment) {
    setSaving(true); setError("");
    try {
      const response = await fetch("/api/visits", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ appointmentId: appointment.id }),
      });
      if (response.status === 401) { router.replace("/login"); return; }
      const body = await readResponse<{ visit: { id: string } }>(response);
      router.push(`/app/live-visits?branchId=${encodeURIComponent(appointment.branchId)}&patientId=${encodeURIComponent(appointment.patientId)}&visitId=${encodeURIComponent(body.visit.id)}`);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not open visit."); }
    finally { setSaving(false); }
  }

  return <main className="live-patients-page">
    <SavedWorkspaceHeader permissions={navigationPermissions} onError={setError} branchId={branchId} />
    <div className="live-patients-content">
      <div className="live-patients-heading"><div><p className="live-patients-kicker">PERSISTENT WORKSPACE · SCHEDULING</p><h1>Appointments</h1>
        <p>Book registered patients with an available dentist at their branch. Times are Nepal local time.</p></div></div>
      {error && <p className="live-patients-error" role="alert">{error}</p>}
      {notice && <p className="live-patients-notice" role="status">{notice}</p>}
      {canWrite && <AppointmentRequestInbox key={branchId} branchId={branchId} onReview={reviewRequest} />}
      <div className="live-appointments-grid">
        <section className="live-patients-card" aria-label="Saved appointments">
          <div className="live-patients-controls">
            <label className="ws-module-branch-control">Branch<select value={branchId} onChange={(event) => changeBranch(event.target.value)}>{branches.map((branch) => <option key={branch.id} value={branch.id}>{branch.name}</option>)}</select></label>
            <label>Date in Nepal<input type="date" value={date} onChange={(event) => { setDate(event.target.value); setEditingId(""); }} /></label>
            <button type="button" className="live-appointments-refresh" disabled={loading} onClick={() => void loadAppointments()}>{loading ? "Loading…" : "Show appointments"}</button>
          </div>
          {loading ? <p className="live-patients-empty">Loading appointments…</p> : appointments.length ? <div className="live-patients-table-wrap"><table><thead><tr><th>Time</th><th>Patient</th><th>Dentist</th><th>Service</th><th>Status</th><th>Actions</th></tr></thead><tbody>{appointments.map((item) => <tr key={item.id}>
            <td>{item.startTime}–{item.endTime}</td><td><strong>{item.patientNumber}</strong><br />{item.patientName}</td><td>{item.doctorName}</td><td>{item.serviceName ?? "—"}</td><td>{item.status.replaceAll("_", " ")}</td>
            <td><div className="live-appointments-actions">{canWrite && item.status === "CONFIRMED" && <><button type="button" disabled={saving} onClick={() => beginReschedule(item)}>Reschedule</button><button type="button" disabled={saving} onClick={() => void changeStatus(item, "status", "CHECKED_IN")}>Check in</button><button type="button" disabled={saving} onClick={() => void changeStatus(item, "status", "NO_SHOW")}>No-show</button><button type="button" disabled={saving} onClick={() => void changeStatus(item, "cancel")}>Cancel</button></>}{canReadVisits && item.visitId && <Link href={`/app/live-visits?branchId=${encodeURIComponent(item.branchId)}&patientId=${encodeURIComponent(item.patientId)}&visitId=${encodeURIComponent(item.visitId)}`}>Open visit</Link>}{canWriteVisits && item.status === "CHECKED_IN" && !item.visitId && <button type="button" disabled={saving} onClick={() => void openExistingVisit(item)}>Open visit</button>}</div></td>
          </tr>)}</tbody></table></div> : <p className="live-patients-empty">No appointments for this branch and date.</p>}
          <p className="live-patients-limit">Showing up to 100 appointments for the selected date.</p>
        </section>
        {canWrite && <section className="live-patients-card live-patients-register" id="appointment-booking-form" aria-label={editingId ? "Reschedule appointment" : "Book appointment"}>
          <h2>{editingId ? "Reschedule appointment" : "Book appointment"}</h2>
          <p>Patients must already be registered at this branch. Search by patient ID or name.</p>
          {websiteRequest && <div className="request-review-context"><strong>Reviewing {websiteRequest.name}</strong><p>{websiteRequest.phone} · {websiteRequest.date} · {websiteRequest.timePreference}</p><p>{websiteRequest.serviceName}. Verify identity with the requester. <Link href="/app/live-patients" target="_blank" rel="noopener noreferrer">Register a new patient if needed</Link>, then search again here.</p><button type="button" onClick={() => { setWebsiteRequest(null); setPatientMatch(false); }}>Stop reviewing request</button></div>}
          <form onSubmit={(event) => void save(event)}>
            {!editingId && <><label>Find patient<input value={patientQuery} maxLength={80} onChange={(event) => setPatientQuery(event.target.value)} placeholder="Name or patient ID" /></label><button type="button" className="live-appointments-secondary" onClick={() => void loadOptions()}>Find patients</button>
              <label>Registered patient<select required value={patientId} onChange={(event) => setPatientId(event.target.value)}><option value="">Select patient</option>{options.patients.map((patient) => <option key={patient.id} value={patient.id}>{patient.patientNumber} · {patient.name}</option>)}</select></label></>}
            <label>Dentist<select required value={doctorId} onChange={(event) => setDoctorId(event.target.value)}><option value="">Select dentist</option>{options.doctors.map((doctor) => <option key={doctor.id} value={doctor.id}>{doctor.name}</option>)}</select></label>
            {!editingId && <label>Service (optional)<select disabled={Boolean(websiteRequest)} value={serviceId} onChange={(event) => setServiceId(event.target.value)}><option value="">No service selected</option>{options.services.map((service) => <option key={service.id} value={service.id}>{service.name}</option>)}</select></label>}
            <label>Appointment date<input type="date" required value={date} onChange={(event) => setDate(event.target.value)} /></label>
            <div className="live-appointments-times"><label>Start time<input type="time" required value={startTime} onChange={(event) => setStartTime(event.target.value)} /></label><label>End time<input type="time" required value={endTime} onChange={(event) => setEndTime(event.target.value)} /></label></div>
            {websiteRequest && <label className="request-patient-match"><input type="checkbox" required checked={patientMatch} onChange={(event) => setPatientMatch(event.target.checked)} />I verified the selected patient&apos;s identity and agreed this slot with the requester.</label>}
            <button type="submit" disabled={saving || !branchId}>{saving ? "Saving…" : editingId ? "Save new time" : websiteRequest ? "Confirm request and book" : "Book appointment"}</button>
            {editingId && <button type="button" className="live-appointments-secondary" onClick={() => setEditingId("")}>Stop rescheduling</button>}
          </form>
        </section>}
      </div>
    </div>
  </main>;
}
