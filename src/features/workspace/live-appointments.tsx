"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useRef, useMemo, type FormEvent } from "react";
import { adToBs } from "@/lib/bikram-sambat";
import { SavedWorkspaceHeader } from "./saved-workspace-header";
import { AppointmentRequestInbox, requestsChanged, type WebsiteRequest } from "./appointment-requests";
import {
  Calendar as CalendarIcon,
  Clock,
  Stethoscope,
  ChevronLeft,
  ChevronRight,
  Search,
  AlertCircle,
  Plus,
  RefreshCw,
  Zap,
  AlertTriangle,
  ExternalLink,
  CheckCircle2,
  X,
  Send,
} from "lucide-react";
import { SendPatientNotificationModal } from "./send-patient-notification-modal";
import "./live-patients.css";
import "./live-appointments.css";

type Branch = { id: string; code: string; name: string };
type Patient = {
  id: string;
  patientNumber: string;
  name: string;
  phone?: string | null;
  age?: number | null;
  gender?: string | null;
  medicalAlerts?: string | null;
};
type Doctor = { id: string; name: string };
type Service = { id: string; name: string };
type Options = { patients: Patient[]; doctors: Doctor[]; services: Service[] };
type Appointment = {
  id: string;
  branchId: string;
  branchName: string;
  patientId: string;
  patientNumber: string;
  patientName: string;
  doctorId: string;
  doctorName: string;
  serviceName: string | null;
  date: string;
  startTime: string;
  endTime: string;
  status: string;
  updatedAt: string;
  visitId: string | null;
};

async function readResponse<T>(response: Response): Promise<T> {
  const body = (await response.json()) as T & { error?: string };
  if (!response.ok) throw new Error(body.error ?? "The request could not be completed.");
  return body;
}

export function LiveAppointments({
  branches,
  initialBranchId,
  initialDate,
  initialAppointments,
  initialOptions,
  initialPatient,
  canWrite,
  canReadVisits,
  canWriteVisits,
  navigationPermissions,
}: {
  branches: Branch[];
  initialDate: string;
  initialAppointments: Appointment[];
  initialOptions: Options;
  initialPatient?: Patient | null;
  canWrite: boolean;
  canReadVisits: boolean;
  canWriteVisits: boolean;
  navigationPermissions: string[];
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
  const [patientId, setPatientId] = useState(initialPatient?.id ?? "");
  const [selectedPatient, setSelectedPatient] = useState<Patient | null>(initialPatient ?? null);
  const [patientDropdownOpen, setPatientDropdownOpen] = useState(false);
  const [walkInSaving, setWalkInSaving] = useState(false);
  const [doctorId, setDoctorId] = useState("");
  const [serviceId, setServiceId] = useState("");
  const [startTime, setStartTime] = useState("09:00");
  const [endTime, setEndTime] = useState("09:30");
  const [editingId, setEditingId] = useState("");
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [notifyPatient, setNotifyPatient] = useState<{
    id: string;
    patientNumber: string;
    name: string;
    phone?: string | null;
    relatedId?: string | null;
  } | null>(null);

  // Search & Filter
  const [searchQuery, setSearchQuery] = useState("");
  const [filterDoctorId, setFilterDoctorId] = useState("ALL");
  const [filterStatus, setFilterStatus] = useState("ALL");

  // Bikram Sambat Date conversion
  const bsInfo = useMemo(() => {
    return adToBs(date);
  }, [date]);

  // Appointment counts
  const stats = useMemo(() => {
    return {
      total: appointments.length,
      confirmed: appointments.filter((a) => a.status === "CONFIRMED").length,
      checkedIn: appointments.filter((a) => a.status === "CHECKED_IN").length,
      inVisit: appointments.filter((a) => a.visitId !== null).length,
    };
  }, [appointments]);

  // Filtered Appointments
  const filteredAppointments = useMemo(() => {
    return appointments.filter((apt) => {
      if (filterDoctorId !== "ALL" && apt.doctorId !== filterDoctorId) return false;
      if (filterStatus !== "ALL" && apt.status !== filterStatus) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          apt.patientName.toLowerCase().includes(q) ||
          apt.patientNumber.toLowerCase().includes(q) ||
          apt.doctorName.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [appointments, filterDoctorId, filterStatus, searchQuery]);

  async function loadAppointments(nextBranch = branchId, nextDate = date) {
    if (!nextBranch || !nextDate) return;
    setLoading(true);
    setError("");
    try {
      const query = new URLSearchParams({ branchId: nextBranch, date: nextDate });
      const response = await fetch(`/api/appointments?${query}`, { cache: "no-store" });
      if (response.status === 401) {
        router.replace("/login");
        return;
      }
      const body = await readResponse<{ appointments: Appointment[] }>(response);
      setAppointments(body.appointments);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not load appointments.");
    } finally {
      setLoading(false);
    }
  }

  const optionsRequest = useRef(0);
  async function loadOptions(nextBranch = branchId, query = patientQuery, request?: WebsiteRequest) {
    const sequence = ++optionsRequest.current;
    if (!nextBranch) return;
    setError("");
    try {
      const params = new URLSearchParams({ branchId: nextBranch });
      if (query.trim()) params.set("patientQuery", query.trim());
      const response = await fetch(`/api/appointments/options?${params}`, { cache: "no-store" });
      if (response.status === 401) {
        router.replace("/login");
        return;
      }
      const next = await readResponse<Options>(response);
      if (sequence !== optionsRequest.current) return;
      setOptions(next);
      if (request) {
        const matches = next.patients.filter(p => p.name.trim().toLowerCase() === request.name.trim().toLowerCase()
          && p.phone && p.phone === request.phone);
        if (matches.length === 1) {
          setPatientId(matches[0].id);
          setSelectedPatient(matches[0]);
          setPatientDropdownOpen(false);
        }
      }
    } catch (cause) {
      if (sequence === optionsRequest.current) setError(cause instanceof Error ? cause.message : "Could not load scheduling options.");
    }
  }

  function changeBranch(nextBranch: string) {
    setWebsiteRequest(null);
    setPatientMatch(false);
    setBranchId(nextBranch);
    setPatientId("");
    setSelectedPatient(null);
    setPatientDropdownOpen(false);
    setDoctorId("");
    setServiceId("");
    setPatientQuery("");
    setEditingId("");
    setOptions({ patients: [], doctors: [], services: [] });
    setAppointments([]);
    void loadOptions(nextBranch, "");
    void loadAppointments(nextBranch, date);
  }

  function stepDate(days: number) {
    const cur = new Date(date + "T00:00:00Z");
    cur.setUTCDate(cur.getUTCDate() + days);
    const nextDate = cur.toISOString().slice(0, 10);
    setDate(nextDate);
    setEditingId("");
    void loadAppointments(branchId, nextDate);
  }

  function setToday() {
    const today = new Date().toISOString().slice(0, 10);
    setDate(today);
    setEditingId("");
    void loadAppointments(branchId, today);
  }

  function setTomorrow() {
    const tom = new Date();
    tom.setDate(tom.getDate() + 1);
    const next = tom.toISOString().slice(0, 10);
    setDate(next);
    setEditingId("");
    void loadAppointments(branchId, next);
  }

  function beginReschedule(appointment: Appointment) {
    ++optionsRequest.current;
    setWebsiteRequest(null);
    setPatientMatch(false);
    setSelectedPatient(null);
    setPatientDropdownOpen(false);
    setEditingId(appointment.id);
    setDate(appointment.date);
    setDoctorId(appointment.doctorId);
    setStartTime(appointment.startTime);
    setEndTime(appointment.endTime);
    setError("");
    setNotice("");
    document.getElementById("appointment-booking-form")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function reviewRequest(item: WebsiteRequest) {
    setWebsiteRequest(item);
    setPatientMatch(false);
    setEditingId("");
    setPatientId("");
    setSelectedPatient(null);
    setDoctorId("");
    setDate(item.date);
    setServiceId(item.serviceId ?? "");
    setPatientQuery(item.name);
    setPatientDropdownOpen(true);
    setError("");
    setNotice("");
    setStartTime(item.timePreference === "afternoon" ? "14:00" : "09:00");
    setEndTime(item.timePreference === "afternoon" ? "14:30" : "09:30");
    void loadOptions(branchId, item.name, item);
    void loadAppointments(branchId, item.date);
    document.getElementById("appointment-booking-form")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setNotice("");
    try {
      if (startTime >= endTime) throw new Error("End time must be after start time.");
      const editing = appointments.find((item) => item.id === editingId);
      if (editingId && !editing) throw new Error("Refresh the schedule and try again.");
      const response = await fetch(editing ? `/api/appointments/${editing.id}` : "/api/appointments", {
        method: editing ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          editing
            ? {
                action: "reschedule",
                date,
                startTime,
                endTime,
                doctorId,
                expectedUpdatedAt: editing.updatedAt,
              }
            : {
                branchId,
                patientId,
                doctorId,
                serviceId: serviceId || undefined,
                date,
                startTime,
                endTime,
                ...(websiteRequest ? { requestId: websiteRequest.id, confirmPatientMatch: patientMatch } : {}),
              }
        ),
      });
      if (response.status === 401) {
        router.replace("/login");
        return;
      }
      await readResponse<{ appointment: Appointment }>(response);
      setNotice(
        editing
          ? "Appointment rescheduled successfully."
          : websiteRequest
          ? "Website request confirmed and appointment booked."
          : "Appointment booked successfully."
      );
      setWebsiteRequest(null);
      setPatientMatch(false);
      requestsChanged();
      setEditingId("");
      setPatientId("");
      setSelectedPatient(null);
      setPatientDropdownOpen(false);
      setPatientQuery("");
      setServiceId("");
      await loadAppointments(branchId, date);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save appointment.");
    } finally {
      setSaving(false);
    }
  }

  async function startImmediateWalkIn() {
    if (!selectedPatient || !branchId) return;
    setWalkInSaving(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/visits", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          branchId,
          patientId: selectedPatient.id,
          doctorId: doctorId || undefined,
        }),
      });
      if (response.status === 401) {
        router.replace("/login");
        return;
      }
      const body = await readResponse<{ visit: { id: string } }>(response);
      router.push(
        `/app/live-visits?branchId=${encodeURIComponent(branchId)}&patientId=${encodeURIComponent(
          selectedPatient.id
        )}&visitId=${encodeURIComponent(body.visit.id)}`
      );
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not create walk-in visit.");
    } finally {
      setWalkInSaving(false);
    }
  }

  async function changeStatus(
    appointment: Appointment,
    action: "cancel" | "status",
    status?: "CHECKED_IN" | "NO_SHOW"
  ) {
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch(`/api/appointments/${appointment.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, status, expectedUpdatedAt: appointment.updatedAt }),
      });
      if (response.status === 401) {
        router.replace("/login");
        return;
      }
      await readResponse<{ appointment: Appointment }>(response);
      setNotice(
        action === "cancel"
          ? "Appointment cancelled."
          : status === "CHECKED_IN"
          ? "Patient checked in."
          : "Marked as no-show."
      );
      await loadAppointments();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not update appointment.");
    } finally {
      setSaving(false);
    }
  }

  async function openExistingVisit(appointment: Appointment) {
    setSaving(true);
    setError("");
    try {
      const response = await fetch("/api/visits", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ appointmentId: appointment.id }),
      });
      if (response.status === 401) {
        router.replace("/login");
        return;
      }
      const body = await readResponse<{ visit: { id: string } }>(response);
      router.push(
        `/app/live-visits?branchId=${encodeURIComponent(appointment.branchId)}&patientId=${encodeURIComponent(
          appointment.patientId
        )}&visitId=${encodeURIComponent(body.visit.id)}`
      );
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not open visit.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="live-patients-page live-appointments-page">
      <div className="live-patients-content">
        {/* HEADER BAR */}
        <div className="live-patients-heading">
          <div>
            <p className="live-patients-kicker">CLINICAL SCHEDULING & QUEUE MANAGEMENT</p>
            <h1>Appointments & Consultations</h1>
            <p>Coordinate daily patient consultations, dentist rotas, check-ins, and chairside visits.</p>
          </div>
          <div className="live-patients-actions-bar">
            <button
              type="button"
              className="live-appointments-refresh"
              onClick={() => void loadAppointments()}
              disabled={loading}
              style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}
            >
              <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
              <span>{loading ? "Loading…" : "Refresh Schedule"}</span>
            </button>
          </div>
        </div>

        {error && <p className="live-patients-error" role="alert">{error}</p>}
        {notice && <p className="live-patients-notice" role="status">{notice}</p>}

        {/* TOP KPI METRICS */}
        <div className="apt-kpi-grid">
          <div className="apt-kpi-card total">
            <span className="apt-kpi-label">Today&apos;s Appointments</span>
            <strong className="apt-kpi-val">{stats.total}</strong>
            <span className="apt-kpi-sub">Total booked slots</span>
          </div>
          <div className="apt-kpi-card confirmed">
            <span className="apt-kpi-label">Scheduled / Confirmed</span>
            <strong className="apt-kpi-val text-blue">{stats.confirmed}</strong>
            <span className="apt-kpi-sub">Awaiting arrival</span>
          </div>
          <div className="apt-kpi-card checkedin">
            <span className="apt-kpi-label">Checked In / Waiting</span>
            <strong className="apt-kpi-val text-emerald">{stats.checkedIn}</strong>
            <span className="apt-kpi-sub">Ready for consultation</span>
          </div>
          <div className="apt-kpi-card in-visit">
            <span className="apt-kpi-label">In Clinical Visit</span>
            <strong className="apt-kpi-val text-purple">{stats.inVisit}</strong>
            <span className="apt-kpi-sub">Active chairside notes</span>
          </div>
        </div>

        {canWrite && <AppointmentRequestInbox key={branchId} branchId={branchId} onReview={reviewRequest} />}

        {/* MAIN WORKBENCH GRID */}
        <div className="apt-workbench-grid">
          {/* LEFT: SCHEDULE LIST & CONTROLS */}
          <section className="live-patients-card apt-schedule-card">
            {/* Date & Branch Controls Bar */}
            <div className="apt-controls-bar">
              <div className="apt-branch-picker">
                <label htmlFor="apt-branch-filter-select">Branch:</label>
                <select id="apt-branch-filter-select" value={branchId} onChange={(e) => changeBranch(e.target.value)}>
                  {branches.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* Date Nav Strip */}
              <div className="apt-date-nav">
                <button type="button" onClick={() => stepDate(-1)} className="apt-nav-btn" title="Previous Day">
                  <ChevronLeft size={16} />
                </button>
                <div className="apt-date-display">
                  <CalendarIcon size={15} className="text-blue" />
                  <input
                    id="apt-schedule-date-input"
                    aria-label="Filter schedule date (AD)"
                    type="date"
                    value={date}
                    onChange={(e) => {
                      setDate(e.target.value);
                      setEditingId("");
                      void loadAppointments(branchId, e.target.value);
                    }}
                    className="apt-date-input"
                  />
                  {bsInfo && (
                    <span className="apt-bs-badge">
                      {bsInfo.formattedNp} ({bsInfo.dayNameNp})
                    </span>
                  )}
                </div>
                <button type="button" onClick={() => stepDate(1)} className="apt-nav-btn" title="Next Day">
                  <ChevronRight size={16} />
                </button>
                <button type="button" onClick={setToday} className="apt-quick-date-btn">
                  Today
                </button>
                <button type="button" onClick={setTomorrow} className="apt-quick-date-btn">
                  Tomorrow
                </button>
              </div>
            </div>

            {/* Filter & Search Strip */}
            <div className="apt-filter-strip">
              <div className="apt-search-box">
                <label htmlFor="apt-schedule-search-input" className="sr-only">
                  Filter schedule by patient or doctor
                </label>
                <Search size={14} />
                <input
                  id="apt-schedule-search-input"
                  type="text"
                  placeholder="Filter by patient name, number, or doctor..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>

              <div className="apt-dropdown-filters">
                <label htmlFor="apt-filter-doctor-select" className="sr-only">
                  Filter by Attending Doctor
                </label>
                <select
                  id="apt-filter-doctor-select"
                  aria-label="Filter schedule by attending doctor"
                  value={filterDoctorId}
                  onChange={(e) => setFilterDoctorId(e.target.value)}
                  className="apt-filter-select"
                >
                  <option value="ALL">All Attending Doctors</option>
                  {options.doctors.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </select>

                <label htmlFor="apt-filter-status-select" className="sr-only">
                  Filter by Status
                </label>
                <select
                  id="apt-filter-status-select"
                  aria-label="Filter schedule by appointment status"
                  value={filterStatus}
                  onChange={(e) => setFilterStatus(e.target.value)}
                  className="apt-filter-select"
                >
                  <option value="ALL">All Statuses</option>
                  <option value="CONFIRMED">Confirmed</option>
                  <option value="CHECKED_IN">Checked In</option>
                  <option value="NO_SHOW">No Show</option>
                  <option value="CANCELLED">Cancelled</option>
                </select>
              </div>
            </div>

            {/* Appointments List / Cards */}
            {loading ? (
              <p className="apt-empty-state">Loading appointments schedule…</p>
            ) : filteredAppointments.length ? (
              <div className="apt-list-container">
                {filteredAppointments.map((apt) => {
                  const isConfirmed = apt.status === "CONFIRMED";
                  const isCheckedIn = apt.status === "CHECKED_IN";
                  const isNoShow = apt.status === "NO_SHOW";

                  return (
                    <div
                      key={apt.id}
                      className={`apt-card-row ${
                        isConfirmed
                          ? "status-confirmed"
                          : isCheckedIn
                          ? "status-checkedin"
                          : isNoShow
                          ? "status-noshow"
                          : "status-cancelled"
                      }`}
                    >
                      <div className="apt-card-left">
                        {/* 1. Time Badge */}
                        <div className="apt-time-badge">
                          <Clock size={13} className="text-blue" />
                          <strong>{apt.startTime}</strong>
                          <span>– {apt.endTime}</span>
                        </div>

                        {/* 2. Patient Information */}
                        <div className="apt-patient-info">
                          <div className="apt-avatar">
                            {apt.patientName
                              .split(" ")
                              .map((n) => n[0])
                              .slice(0, 2)
                              .join("")}
                          </div>
                          <div className="apt-patient-meta-block">
                            <strong className="apt-patient-name">{apt.patientName}</strong>
                            <span className="apt-patient-id">{apt.patientNumber}</span>
                          </div>
                        </div>

                        {/* 3. Doctor & Service */}
                        <div className="apt-doctor-service">
                          <div className="apt-doc-line">
                            <Stethoscope size={13} className="text-blue" />
                            <span>{apt.doctorName}</span>
                          </div>
                          {apt.serviceName && (
                            <span className="apt-service-pill">
                              🦷 {apt.serviceName}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="apt-card-right">
                        {/* 4. Status Badge */}
                        <div className="apt-status-col">
                          <span
                            className={`apt-status-badge ${
                              isConfirmed
                                ? "badge-confirmed"
                                : isCheckedIn
                                ? "badge-checkedin"
                                : isNoShow
                                ? "badge-noshow"
                                : "badge-cancelled"
                            }`}
                          >
                            {apt.status.replaceAll("_", " ")}
                          </span>
                        </div>

                        {/* 5. Actions Group */}
                        <div className="apt-actions-col">
                          {canWrite && isConfirmed && (
                            <>
                              <button
                                type="button"
                                disabled={saving}
                                onClick={() => void changeStatus(apt, "status", "CHECKED_IN")}
                                className="apt-btn-checkin"
                                title="Patient arrived: confirm into active visit for doctor dashboard"
                              >
                                <CheckCircle2 size={13} />
                                <span>Confirm Visit (Arrived)</span>
                              </button>
                              <button
                                type="button"
                                disabled={saving}
                                onClick={() => beginReschedule(apt)}
                                className="apt-btn-resched"
                                title="Reschedule appointment date or time"
                              >
                                <Clock size={13} />
                                <span>Reschedule</span>
                              </button>
                              <button
                                type="button"
                                disabled={saving}
                                onClick={() => void changeStatus(apt, "status", "NO_SHOW")}
                                className="apt-btn-noshow"
                              >
                                No-Show
                              </button>
                              <button
                                type="button"
                                disabled={saving}
                                onClick={() => void changeStatus(apt, "cancel")}
                                className="apt-btn-cancel"
                              >
                                Cancel
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setNotifyPatient({
                                    id: apt.patientId,
                                    patientNumber: apt.patientNumber,
                                    name: apt.patientName,
                                    phone: options.patients.find((p) => p.id === apt.patientId)?.phone,
                                    relatedId: apt.id,
                                  })
                                }
                                className="apt-btn-notify"
                                title="Send SMS / WhatsApp / Email notification to patient"
                                style={{
                                  display: "inline-flex",
                                  alignItems: "center",
                                  gap: "4px",
                                  padding: "4px 8px",
                                  background: "#eff6ff",
                                  border: "1px solid #bfdbfe",
                                  borderRadius: "4px",
                                  fontSize: "11px",
                                  fontWeight: 600,
                                  color: "#1d4ed8",
                                  cursor: "pointer",
                                }}
                              >
                                <Send size={11} />
                                <span>Notify</span>
                              </button>
                            </>
                          )}
                          {canReadVisits && apt.visitId && (
                            <Link
                              href={`/app/live-visits?branchId=${encodeURIComponent(
                                apt.branchId
                              )}&patientId=${encodeURIComponent(apt.patientId)}&visitId=${encodeURIComponent(
                                apt.visitId
                              )}`}
                              className="apt-btn-visit"
                            >
                              <span>Open Visit</span>
                              <ExternalLink size={12} />
                            </Link>
                          )}
                          {canWriteVisits && isCheckedIn && !apt.visitId && (
                            <button
                              type="button"
                              disabled={saving}
                              onClick={() => void openExistingVisit(apt)}
                              className="apt-btn-start-visit"
                            >
                              <span>Start Clinical Visit</span>
                              <ChevronRight size={13} />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="apt-empty-state">
                <AlertCircle size={32} className="text-slate" />
                <p>No appointments found for this branch and date.</p>
                <span style={{ fontSize: "12px", color: "#64748b" }}>
                  Use the booking panel to schedule an appointment.
                </span>
              </div>
            )}
          </section>

          {/* RIGHT: BOOK / RESCHEDULE APPOINTMENT */}
          {canWrite && (
            <section
              className="live-patients-card apt-booking-card"
              id="appointment-booking-form"
              aria-label={editingId ? "Reschedule appointment" : "Book appointment"}
            >
              <div className="apt-card-head">
                <div>
                  <h2>{editingId ? "Reschedule Appointment" : "Book Appointment"}</h2>
                  <p>Assign attending doctor, procedure and timeslot</p>
                </div>
              </div>

              {websiteRequest && (
                <div className="request-review-context">
                  <strong>Reviewing {websiteRequest.name}</strong>
                  <p>
                    {websiteRequest.phone} · {websiteRequest.date} · {websiteRequest.timePreference}
                  </p>
                  <p>
                    {websiteRequest.serviceName}. Verify identity with requester.{" "}
                    <Link href="/app/live-patients" target="_blank" rel="noopener noreferrer">
                      Register new patient
                    </Link>
                    , then select here.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      ++optionsRequest.current;
                      setWebsiteRequest(null);
                      setPatientMatch(false);
                    }}
                    className="cal-secondary-btn small"
                  >
                    Stop reviewing request
                  </button>
                </div>
              )}

              <form onSubmit={(e) => void save(e)} className="apt-form">
                {!editingId && (
                  <div className="form-group apt-patient-select-section">
                    <label htmlFor="apt-patient-autocomplete-input">
                      Patient *
                      <span className="apt-label-sub">
                        {selectedPatient ? "Selected patient for consultation" : "Search name, phone, or ID"}
                      </span>
                    </label>

                    {selectedPatient ? (
                      <div className="apt-selected-patient-box">
                        <div className="apt-selected-patient-main">
                          <div className="apt-selected-patient-avatar">
                            {selectedPatient.name
                              .split(" ")
                              .map((n) => n[0])
                              .slice(0, 2)
                              .join("")}
                          </div>
                          <div className="apt-selected-patient-details">
                            <div className="apt-selected-patient-name-row">
                              <strong>{selectedPatient.name}</strong>
                              <span className="apt-patient-id-badge">{selectedPatient.patientNumber}</span>
                            </div>
                            <div className="apt-selected-patient-meta">
                              {selectedPatient.phone && <span>📞 {selectedPatient.phone}</span>}
                              {(selectedPatient.age || selectedPatient.gender) && (
                                <span>
                                  · {[selectedPatient.age ? `${selectedPatient.age} yrs` : null, selectedPatient.gender].filter(Boolean).join(", ")}
                                </span>
                              )}
                            </div>
                            {selectedPatient.medicalAlerts && (
                              <div className="apt-selected-patient-alert">
                                <AlertTriangle size={12} />
                                <span>{selectedPatient.medicalAlerts}</span>
                              </div>
                            )}
                          </div>
                        </div>
                        <div className="apt-selected-patient-actions">
                          <Link
                            href={`/app/live-patients?viewId=${encodeURIComponent(selectedPatient.id)}`}
                            target="_blank"
                            className="apt-profile-link-btn"
                            title="Open patient record profile"
                          >
                            <span>Profile</span>
                            <ExternalLink size={12} />
                          </Link>
                          <button
                            type="button"
                            onClick={() => {
                              setPatientMatch(false);
                              setPatientId("");
                              setSelectedPatient(null);
                              setPatientQuery("");
                            }}
                            className="apt-change-patient-btn"
                          >
                            Change
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="apt-patient-search-container">
                        <div className="apt-search-input-wrap">
                          <Search size={15} className="apt-input-search-icon" />
                          <input
                            id="apt-patient-autocomplete-input"
                            aria-label="Search patient by name, phone or ID"
                            value={patientQuery}
                            maxLength={80}
                            onFocus={() => setPatientDropdownOpen(true)}
                            onChange={(e) => {
                              const val = e.target.value;
                              setPatientQuery(val);
                              setPatientDropdownOpen(true);
                              void loadOptions(branchId, val);
                            }}
                            placeholder="Type patient name, phone (e.g. 9841...), or ID..."
                            autoComplete="off"
                          />
                          {patientQuery && (
                            <button
                              type="button"
                              aria-label="Clear patient search"
                              className="apt-clear-search-btn"
                              onClick={() => {
                                setPatientQuery("");
                                void loadOptions(branchId, "");
                              }}
                            >
                              <X size={14} />
                            </button>
                          )}
                        </div>

                        {patientDropdownOpen && (
                          <div className="apt-patient-search-results" role="listbox" aria-label="Matching patient records">
                            <div className="apt-dropdown-header">
                              <span>MATCHING PATIENTS ({options.patients.length})</span>
                              <button
                                type="button"
                                className="apt-close-dropdown-btn"
                                onClick={() => setPatientDropdownOpen(false)}
                              >
                                Done
                              </button>
                            </div>
                            {options.patients.length > 0 ? (
                              options.patients.map((p) => (
                                <button
                                  key={p.id}
                                  type="button"
                                  className="apt-patient-result-row"
                                  onClick={() => {
                                    ++optionsRequest.current;
                                    setPatientMatch(false);
                                    setPatientId(p.id);
                                    setSelectedPatient(p);
                                    setPatientDropdownOpen(false);
                                  }}
                                >
                                  <div className="apt-result-info">
                                    <span className="apt-result-name">{p.name}</span>
                                    <span className="apt-result-phone">
                                      {p.phone ? `📞 ${p.phone}` : "No phone"}
                                      {p.age ? ` · ${p.age}y` : ""}
                                      {p.gender ? ` · ${p.gender}` : ""}
                                    </span>
                                    {p.medicalAlerts && (
                                      <span className="apt-result-alert">⚠️ {p.medicalAlerts}</span>
                                    )}
                                  </div>
                                  <span className="apt-result-id">{p.patientNumber}</span>
                                </button>
                              ))
                            ) : (
                              <div className="apt-no-results-box">
                                <p>No registered patient matching &quot;{patientQuery}&quot;.</p>
                                <Link
                                  href="/app/live-patients"
                                  target="_blank"
                                  className="apt-register-link-btn"
                                >
                                  <Plus size={13} />
                                  <span>Register New Patient</span>
                                </Link>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}

                <div className="form-group">
                  <label htmlFor="apt-booking-doctor-select">Attending Doctor / Dentist *</label>
                  <select
                    id="apt-booking-doctor-select"
                    required
                    value={doctorId}
                    onChange={(e) => setDoctorId(e.target.value)}
                  >
                    <option value="">Select doctor</option>
                    {options.doctors.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name}
                      </option>
                    ))}
                  </select>
                </div>

                {!editingId && (
                  <div className="form-group">
                    <label htmlFor="apt-booking-service-select">Intended Dental Service (Optional)</label>
                    <select
                      id="apt-booking-service-select"
                      disabled={Boolean(websiteRequest)}
                      value={serviceId}
                      onChange={(e) => setServiceId(e.target.value)}
                    >
                      <option value="">No service selected (General Consultation)</option>
                      {options.services.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div className="form-group">
                  <label htmlFor="apt-booking-date-input">Appointment Date (AD) *</label>
                  <input
                    id="apt-booking-date-input"
                    type="date"
                    required
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                  />
                </div>

                <div className="apt-time-grid">
                  <div className="apt-time-field">
                    <label htmlFor="apt-booking-start-time">Start Time *</label>
                    <div className="apt-time-input-wrap">
                      
                      <input
                        id="apt-booking-start-time"
                        type="time"
                        required
                        value={startTime}
                        onChange={(e) => setStartTime(e.target.value)}
                      />
                    </div>
                  </div>
                  <div className="apt-time-field">
                    <label htmlFor="apt-booking-end-time">End Time *</label>
                    <div className="apt-time-input-wrap">
                      
                      <input
                        id="apt-booking-end-time"
                        type="time"
                        required
                        value={endTime}
                        onChange={(e) => setEndTime(e.target.value)}
                      />
                    </div>
                  </div>
                </div>

                {!editingId && !patientId && (
                  <p className="apt-selection-hint">Select a matching patient record above to book this appointment.</p>
                )}
                {websiteRequest && selectedPatient && (
                  <label htmlFor="apt-match-verified-checkbox" className="request-patient-match">
                    <input
                      id="apt-match-verified-checkbox"
                      type="checkbox"
                      required
                      checked={patientMatch}
                      onChange={(e) => setPatientMatch(e.target.checked)}
                    />
                    <span>I verified the patient&apos;s identity and agreed this slot.</span>
                  </label>
                )}

                <div style={{ display: "flex", gap: "8px", marginTop: "10px" }}>
                  <button
                    type="submit"
                    disabled={saving || !branchId || (!editingId && !patientId) || Boolean(websiteRequest && !patientMatch)}
                    className="cal-primary-btn"
                    style={{ flex: 1 }}
                  >
                    {saving
                      ? "Saving…"
                      : editingId
                      ? "Save New Time"
                      : websiteRequest
                      ? "Confirm & Book"
                      : "Book Appointment"}
                  </button>
                  {editingId && (
                    <button
                      type="button"
                      className="cal-secondary-btn"
                      onClick={() => setEditingId("")}
                    >
                      Cancel
                    </button>
                  )}
                </div>

                {canWriteVisits && selectedPatient && !editingId && (
                  <div className="apt-walkin-quick-panel">
                    <div className="apt-walkin-divider">
                      <span>PATIENT AT CLINIC DESK</span>
                    </div>
                    <button
                      type="button"
                      disabled={saving || walkInSaving || !branchId}
                      onClick={() => void startImmediateWalkIn()}
                      className="apt-walkin-quick-btn"
                      title="Directly start chairside visit right now without waiting for a scheduled slot"
                    >
                      <Zap size={14} />
                      <span>{walkInSaving ? "Starting Visit…" : "Start Immediate Walk-in Visit"}</span>
                    </button>
                    <span className="apt-walkin-help">
                      Instantly checks in {selectedPatient.name} into chairside queue for today.
                    </span>
                  </div>
                )}
              </form>
            </section>
          )}
        </div>
      </div>

      {notifyPatient && (
        <SendPatientNotificationModal
          patient={{
            id: notifyPatient.id,
            patientNumber: notifyPatient.patientNumber,
            name: notifyPatient.name,
            phone: notifyPatient.phone,
          }}
          branchId={branchId}
          defaultTemplate="APPOINTMENT_REMINDER"
          relatedType="appointment"
          relatedId={notifyPatient.relatedId}
          onClose={() => setNotifyPatient(null)}
        />
      )}
    </main>
  );
}
