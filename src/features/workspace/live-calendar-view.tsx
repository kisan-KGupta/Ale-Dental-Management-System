"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition, useMemo, type FormEvent } from "react";
import {
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Clock,
  Filter,
  Layers,
  List,
  Plus,
  RefreshCw,
  Search,
  Stethoscope,
  User,
  Users,
  X,
  AlertCircle,
  CheckCircle2,
} from "lucide-react";
import { adToBs, toNepaliDigits } from "@/lib/bikram-sambat";
import { nepalToday } from "@/lib/dates";
import "./live-calendar-view.css";

export type CalendarAppointment = {
  id: string;
  branchId: string;
  branchName: string;
  patientId: string;
  patientNumber: string;
  patientName: string;
  doctorId: string;
  doctorName: string;
  serviceName: string | null;
  date: string; // YYYY-MM-DD
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  status: string;
  updatedAt: string;
  visitId?: string | null;
};

export type DoctorOption = {
  id: string;
  name: string;
};

export type PatientOption = {
  id: string;
  patientNumber: string;
  name: string;
};

export type ServiceOption = {
  id: string;
  name: string;
};

export type BranchOption = {
  id: string;
  name: string;
  code?: string;
};

interface LiveCalendarViewProps {
  branches: BranchOption[];
  currentBranchId: string;
  initialDate: string;
  appointments: CalendarAppointment[];
  doctors: DoctorOption[];
  patients?: PatientOption[];
  services?: ServiceOption[];
  canWrite: boolean;
  canReadVisits: boolean;
  isCentral: boolean;
  onRefresh?: () => void;
}

type ViewMode = "day" | "week" | "month" | "agenda";
type DateMode = "AD" | "BS";

const TIME_SLOTS = [
  "08:00", "08:30", "09:00", "09:30", "10:00", "10:30",
  "11:00", "11:30", "12:00", "12:30", "13:00", "13:30",
  "14:00", "14:30", "15:00", "15:30", "16:00", "16:30",
  "17:00", "17:30", "18:00"
];

const STATUS_COLORS: Record<string, { bg: string; text: string; border: string }> = {
  CONFIRMED: { bg: "#eff6ff", text: "#1d4ed8", border: "#bfdbfe" },
  CHECKED_IN: { bg: "#ecfdf5", text: "#047857", border: "#a7f3d0" },
  IN_TREATMENT: { bg: "#fffbeb", text: "#b45309", border: "#fde68a" },
  COMPLETED: { bg: "#f3e8ff", text: "#6b21a8", border: "#e9d5ff" },
  CANCELLED: { bg: "#f1f5f9", text: "#64748b", border: "#cbd5e1" },
  NO_SHOW: { bg: "#fef2f2", text: "#b91c1c", border: "#fecaca" },
};

export function LiveCalendarView({
  branches,
  currentBranchId,
  initialDate,
  appointments: initialAppointments,
  doctors,
  patients = [],
  services = [],
  canWrite,
  canReadVisits,
  isCentral,
}: LiveCalendarViewProps) {
  const router = useRouter();
  const [, startTransition] = useTransition();

  const [dateMode, setDateMode] = useState<DateMode>("AD");
  const [viewMode, setViewMode] = useState<ViewMode>("week");
  const [selectedDate, setSelectedDate] = useState<string>(initialDate || nepalToday());
  const [selectedDoctorId, setSelectedDoctorId] = useState<string>("");
  const [selectedStatus, setSelectedStatus] = useState<string>("");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [appointments, setAppointments] = useState<CalendarAppointment[]>(initialAppointments);

  const [bookingModalOpen, setBookingModalOpen] = useState(false);
  const [rescheduleModalOpen, setRescheduleModalOpen] = useState(false);
  const [selectedAppointment, setSelectedAppointment] = useState<CalendarAppointment | null>(null);

  // Form states
  const [formPatientId, setFormPatientId] = useState("");
  const [formDoctorId, setFormDoctorId] = useState("");
  const [formServiceId, setFormServiceId] = useState("");
  const [formDate, setFormDate] = useState(initialDate);
  const [formStartTime, setFormStartTime] = useState("10:00");
  const [formEndTime, setFormEndTime] = useState("10:30");
  const [formNotes, setFormNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState("");
  const [formNotice, setFormNotice] = useState("");

  // Filtered appointments
  const filteredAppointments = useMemo(() => {
    return appointments.filter((app) => {
      if (selectedDoctorId && app.doctorId !== selectedDoctorId) return false;
      if (selectedStatus && app.status !== selectedStatus) return false;
      if (searchQuery.trim()) {
        const query = searchQuery.toLowerCase();
        const matchesName = app.patientName.toLowerCase().includes(query);
        const matchesNum = app.patientNumber.toLowerCase().includes(query);
        const matchesDoc = app.doctorName.toLowerCase().includes(query);
        if (!matchesName && !matchesNum && !matchesDoc) return false;
      }
      return true;
    });
  }, [appointments, selectedDoctorId, selectedStatus, searchQuery]);

  // Navigate date
  function navigateDate(days: number) {
    const cur = new Date(`${selectedDate}T00:00:00Z`);
    cur.setUTCDate(cur.getUTCDate() + days);
    const nextDate = cur.toISOString().slice(0, 10);
    setSelectedDate(nextDate);
  }

  function goToToday() {
    setSelectedDate(nepalToday());
  }

  // Week days calculation - 7-day schedule starting on selected date
  const weekDays = useMemo(() => {
    const start = new Date(`${selectedDate}T00:00:00.000Z`);
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(start.getTime() + i * 86400000);
      const iso = d.toISOString().slice(0, 10);
      const bs = adToBs(iso);
      return {
        iso,
        dayName: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][d.getUTCDay()],
        dayNameNp: bs?.dayNameNp ?? "",
        dayNumber: d.getUTCDate(),
        bsDayNumber: bs?.day ?? null,
        bsMonthName: bs?.monthNameNp ?? "",
        isToday: iso === nepalToday(),
        isSelected: iso === selectedDate,
      };
    });
  }, [selectedDate]);

  // Month days calculation
  const monthDays = useMemo(() => {
    const [y, m] = selectedDate.split("-").map(Number);
    const firstDay = new Date(Date.UTC(y, m - 1, 1));
    const lastDay = new Date(Date.UTC(y, m, 0));
    const startOffset = firstDay.getUTCDay();
    const totalDays = lastDay.getUTCDate();

    const days = [];
    // Leading days from previous month
    for (let i = startOffset - 1; i >= 0; i--) {
      const d = new Date(Date.UTC(y, m - 1, -i));
      const iso = d.toISOString().slice(0, 10);
      days.push({ iso, dayNumber: d.getUTCDate(), isCurrentMonth: false, bs: adToBs(iso) });
    }
    // Current month days
    for (let i = 1; i <= totalDays; i++) {
      const d = new Date(Date.UTC(y, m - 1, i));
      const iso = d.toISOString().slice(0, 10);
      days.push({ iso, dayNumber: i, isCurrentMonth: true, bs: adToBs(iso) });
    }
    // Trailing days to fill 35 or 42 grid
    const remaining = (7 - (days.length % 7)) % 7;
    for (let i = 1; i <= remaining; i++) {
      const d = new Date(Date.UTC(y, m, i));
      const iso = d.toISOString().slice(0, 10);
      days.push({ iso, dayNumber: i, isCurrentMonth: false, bs: adToBs(iso) });
    }
    return days;
  }, [selectedDate]);

  // Current selected date BS display
  const currentBs = useMemo(() => adToBs(selectedDate), [selectedDate]);

  // Booking Actions
  function openQuickBooking(slotTime?: string, doctorId?: string, targetDate?: string) {
    setFormDate(targetDate ?? selectedDate);
    if (slotTime) {
      setFormStartTime(slotTime);
      const [h, min] = slotTime.split(":").map(Number);
      const endH = min === 30 ? h + 1 : h;
      const endMin = min === 30 ? "00" : "30";
      setFormEndTime(`${String(endH).padStart(2, "0")}:${endMin}`);
    }
    if (doctorId) setFormDoctorId(doctorId);
    setFormError("");
    setFormNotice("");
    setBookingModalOpen(true);
  }

  async function handleCreateAppointment(e: FormEvent) {
    e.preventDefault();
    if (!formPatientId || !formDoctorId || !formDate || !formStartTime || !formEndTime) {
      setFormError("Please complete all required fields.");
      return;
    }

    setSubmitting(true);
    setFormError("");

    try {
      const res = await fetch("/api/appointments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          branchId: currentBranchId,
          patientId: formPatientId,
          doctorId: formDoctorId,
          serviceId: formServiceId || undefined,
          date: formDate,
          startTime: formStartTime,
          endTime: formEndTime,
          notes: formNotes || undefined,
        }),
      });

      const body = await res.json();
      if (!res.ok) {
        throw new Error(body.error || "Failed to book appointment. Check for doctor conflicts.");
      }

      setFormNotice("Appointment booked successfully.");
      setBookingModalOpen(false);
      // Reload appointments or add to list
      router.refresh();
      // Optimistic addition
      if (body.appointment) {
        setAppointments((prev) => [...prev, body.appointment]);
      }
    } catch (err: unknown) {
      setFormError(err instanceof Error ? err.message : "Error creating appointment");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleStatusChange(appointmentId: string, nextStatus: string) {
    setSubmitting(true);
    try {
      const res = await fetch(`/api/appointments/${appointmentId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || "Status update failed");

      setAppointments((prev) =>
        prev.map((app) => (app.id === appointmentId ? { ...app, status: nextStatus } : app))
      );
      if (selectedAppointment && selectedAppointment.id === appointmentId) {
        setSelectedAppointment((prev) => (prev ? { ...prev, status: nextStatus } : null));
      }
      router.refresh();
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : "Status update failed");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleReschedule(e: FormEvent) {
    e.preventDefault();
    if (!selectedAppointment) return;

    setSubmitting(true);
    setFormError("");

    try {
      const res = await fetch(`/api/appointments/${selectedAppointment.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          date: formDate,
          startTime: formStartTime,
          endTime: formEndTime,
          doctorId: formDoctorId || selectedAppointment.doctorId,
          updatedAt: selectedAppointment.updatedAt,
        }),
      });

      const body = await res.json();
      if (!res.ok) throw new Error(body.error || "Reschedule failed");

      setRescheduleModalOpen(false);
      setSelectedAppointment(null);
      router.refresh();
    } catch (err: unknown) {
      setFormError(err instanceof Error ? err.message : "Reschedule failed");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="live-calendar-container">
      {/* CALENDAR TOOLBAR */}
      <div className="calendar-toolbar">
        {/* Left: Date navigation & BS/AD toggle */}
        <div className="calendar-nav-controls">
          <div className="calendar-mode-toggle" role="group" aria-label="Date system toggle">
            <button
              type="button"
              className={`mode-btn ${dateMode === "AD" ? "active" : ""}`}
              onClick={() => setDateMode("AD")}
            >
              AD (English)
            </button>
            <button
              type="button"
              className={`mode-btn ${dateMode === "BS" ? "active" : ""}`}
              onClick={() => setDateMode("BS")}
            >
              BS (नेपाली)
            </button>
          </div>

          <div className="calendar-nav-buttons">
            <button
              type="button"
              className="cal-btn-icon"
              onClick={() => navigateDate(viewMode === "month" ? -30 : viewMode === "week" ? -7 : -1)}
              aria-label="Previous date period"
            >
              <ChevronLeft size={18} />
            </button>
            <button type="button" className="cal-btn-today" onClick={goToToday}>
              Today
            </button>
            <button
              type="button"
              className="cal-btn-icon"
              onClick={() => navigateDate(viewMode === "month" ? 30 : viewMode === "week" ? 7 : 1)}
              aria-label="Next date period"
            >
              <ChevronRight size={18} />
            </button>
          </div>

          <div className="calendar-current-title">
            <strong>
              {dateMode === "AD" ? selectedDate : currentBs ? currentBs.formattedNp : selectedDate}
            </strong>
            {currentBs && (
              <span className="calendar-dual-label">
                {dateMode === "AD"
                  ? `${toNepaliDigits(currentBs.year)} ${currentBs.monthNameNp} ${toNepaliDigits(currentBs.day)} BS`
                  : `${selectedDate} AD`}
              </span>
            )}
          </div>
        </div>

        {/* Center: View Switcher */}
        <div className="calendar-view-switcher" role="tablist" aria-label="Calendar view types">
          {(["day", "week", "month", "agenda"] as ViewMode[]).map((mode) => (
            <button
              key={mode}
              type="button"
              role="tab"
              aria-selected={viewMode === mode}
              className={`view-tab ${viewMode === mode ? "active" : ""}`}
              onClick={() => setViewMode(mode)}
            >
              {mode === "day" && <Clock size={15} />}
              {mode === "week" && <CalendarIcon size={15} />}
              {mode === "month" && <Layers size={15} />}
              {mode === "agenda" && <List size={15} />}
              <span>{mode.toUpperCase()}</span>
            </button>
          ))}
        </div>

        {/* Right: Actions */}
        <div className="calendar-actions-right">
          {canWrite && (
            <button
              type="button"
              className="cal-primary-btn"
              onClick={() => openQuickBooking()}
            >
              <Plus size={16} />
              <span>New Appointment</span>
            </button>
          )}
        </div>
      </div>

      {/* FILTER BAR */}
      <div className="calendar-filter-bar">
        <div className="filter-group">
          <label htmlFor="cal-doc-filter" className="sr-only">Doctor Filter</label>
          <div className="filter-select-wrap">
            <Stethoscope size={14} className="filter-icon" />
            <select
              id="cal-doc-filter"
              value={selectedDoctorId}
              onChange={(e) => setSelectedDoctorId(e.target.value)}
            >
              <option value="">All Doctors ({doctors.length})</option>
              {doctors.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </div>

          <label htmlFor="cal-status-filter" className="sr-only">Status Filter</label>
          <div className="filter-select-wrap">
            <Filter size={14} className="filter-icon" />
            <select
              id="cal-status-filter"
              value={selectedStatus}
              onChange={(e) => setSelectedStatus(e.target.value)}
            >
              <option value="">All Statuses</option>
              <option value="CONFIRMED">Confirmed</option>
              <option value="CHECKED_IN">Checked In</option>
              <option value="IN_TREATMENT">In Treatment</option>
              <option value="COMPLETED">Completed</option>
              <option value="CANCELLED">Cancelled</option>
              <option value="NO_SHOW">No Show</option>
            </select>
          </div>

          <div className="filter-search-wrap">
            <Search size={14} className="filter-icon" />
            <input
              type="text"
              placeholder="Search patient, doctor, or ID..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              aria-label="Filter appointments by text"
            />
          </div>
        </div>

        <div className="filter-counts">
          <span>{filteredAppointments.length} Appointments</span>
        </div>
      </div>

      {/* VIEW: DAY VIEW (Doctor Lanes / Time Grid) */}
      {viewMode === "day" && (
        <div className="cal-day-view">
          <div className="day-grid-container">
            <div className="time-column-header">Time</div>
            <div className="lanes-header">
              {doctors.length > 0 ? (
                doctors.map((doc) => (
                  <div key={doc.id} className="doctor-lane-title">
                    <Stethoscope size={14} />
                    <span>{doc.name}</span>
                  </div>
                ))
              ) : (
                <div className="doctor-lane-title">Main Schedule</div>
              )}
            </div>

            <div className="day-grid-body">
              {/* Time column */}
              <div className="time-labels-col">
                {TIME_SLOTS.map((slot) => (
                  <div key={slot} className="time-slot-label">
                    <span>{slot}</span>
                  </div>
                ))}
              </div>

              {/* Doctor lanes grid */}
              <div className="lanes-content">
                {(doctors.length > 0 ? doctors : [{ id: "", name: "" }]).map((doc) => (
                  <div key={doc.id} className="doctor-lane-col">
                    {TIME_SLOTS.map((slot) => {
                      const appsInSlot = filteredAppointments.filter(
                        (a) =>
                          a.date === selectedDate &&
                          (!doc.id || a.doctorId === doc.id) &&
                          a.startTime <= slot &&
                          a.endTime > slot
                      );

                      return (
                        <div
                          key={slot}
                          className={`time-cell ${appsInSlot.length ? "occupied" : "available"}`}
                          onClick={() => {
                            if (!appsInSlot.length && canWrite) {
                              openQuickBooking(slot, doc.id, selectedDate);
                            }
                          }}
                        >
                          {appsInSlot.map((app) => {
                            const colors = STATUS_COLORS[app.status] ?? STATUS_COLORS.CONFIRMED;
                            return (
                              <div
                                key={app.id}
                                className="app-card-pill"
                                style={{
                                  backgroundColor: colors.bg,
                                  color: colors.text,
                                  borderColor: colors.border,
                                }}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setSelectedAppointment(app);
                                }}
                              >
                                <strong>{app.patientName}</strong>
                                <span>{app.startTime}–{app.endTime} · {app.status.replace("_", " ")}</span>
                              </div>
                            );
                          })}
                        </div>
                      );
                    })}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* VIEW: WEEK VIEW (7-Day Overview) */}
      {viewMode === "week" && (
        <div className="cal-week-view">
          <div className="week-header-row">
            {weekDays.map((d) => (
              <div
                key={d.iso}
                className={`week-header-col ${d.isToday ? "today" : ""} ${d.isSelected ? "selected" : ""}`}
                onClick={() => setSelectedDate(d.iso)}
              >
                <div className="day-name">{dateMode === "AD" ? d.dayName : d.dayNameNp || d.dayName}</div>
                <div className="day-number">
                  {dateMode === "AD" ? d.dayNumber : d.bsDayNumber ? toNepaliDigits(d.bsDayNumber) : d.dayNumber}
                </div>
                {dateMode === "BS" && d.bsMonthName && (
                  <div className="bs-month-tag">{d.bsMonthName}</div>
                )}
              </div>
            ))}
          </div>

          <div className="week-body-row">
            {weekDays.map((d) => {
              const dayApps = filteredAppointments.filter((a) => a.date === d.iso);
              return (
                <div key={d.iso} className={`week-day-col calendar-day ${d.isToday ? "today" : ""}`}>
                  <div className="cal-day-heading">
                    <strong>{d.dayName} {d.dayNumber}</strong>
                    {dateMode === "BS" && d.bsMonthName && (
                      <span className="cal-bs-tag"> ({d.bsMonthName} {toNepaliDigits(d.bsDayNumber!)})</span>
                    )}
                  </div>
                  {dayApps.length === 0 ? (
                    <div
                      className="week-empty-slot"
                      onClick={() => canWrite && openQuickBooking("09:00", "", d.iso)}
                    >
                      <span className="empty-hint">+ Book</span>
                    </div>
                  ) : (
                    <div className="week-app-list">
                      {dayApps.map((app) => {
                        const colors = STATUS_COLORS[app.status] ?? STATUS_COLORS.CONFIRMED;
                        return (
                          <div
                            key={app.id}
                            className="week-app-card"
                            style={{
                              backgroundColor: colors.bg,
                              borderLeft: `4px solid ${colors.text}`,
                            }}
                            onClick={() => setSelectedAppointment(app)}
                          >
                            <div className="card-time">{app.startTime}–{app.endTime}</div>
                            <div className="card-patient">
                              <strong>{app.patientName}</strong>
                              <small>{app.patientNumber}</small>
                            </div>
                            <div className="card-doctor">{app.doctorName}</div>
                            <div className="card-status-pill" style={{ color: colors.text }}>
                              {app.status.replace("_", " ")}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                  <Link
                    href={`/app/live-appointments?date=${d.iso}${currentBranchId ? `&branchId=${currentBranchId}` : ""}`}
                    className="cal-day-schedule-link text-link"
                  >
                    Open day schedule
                  </Link>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* VIEW: MONTH VIEW (Monthly Grid) */}
      {viewMode === "month" && (
        <div className="cal-month-view">
          <div className="month-grid-header">
            {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((day, idx) => (
              <div key={day} className="month-day-heading">
                {dateMode === "AD" ? day : ["आइत", "सोम", "मङ्गल", "बुध", "बिहि", "शुक्र", "शनि"][idx]}
              </div>
            ))}
          </div>
          <div className="month-grid-cells">
            {monthDays.map((cell) => {
              const dayApps = filteredAppointments.filter((a) => a.date === cell.iso);
              const isToday = cell.iso === nepalToday();
              const isSelected = cell.iso === selectedDate;

              return (
                <div
                  key={cell.iso}
                  className={`month-cell ${!cell.isCurrentMonth ? "other-month" : ""} ${isToday ? "today" : ""} ${isSelected ? "selected" : ""}`}
                  onClick={() => {
                    setSelectedDate(cell.iso);
                    setViewMode("day");
                  }}
                >
                  <div className="month-cell-header">
                    <span className="month-ad-day">{cell.dayNumber}</span>
                    {cell.bs && (
                      <span className="month-bs-day">
                        {toNepaliDigits(cell.bs.day)} {cell.bs.monthNameNp}
                      </span>
                    )}
                    {dayApps.length > 0 && (
                      <span className="month-count-badge">{dayApps.length}</span>
                    )}
                  </div>

                  <div className="month-cell-items">
                    {dayApps.slice(0, 3).map((app) => (
                      <div
                        key={app.id}
                        className="month-app-dot"
                        title={`${app.startTime} - ${app.patientName} (${app.status})`}
                      >
                        <span className="dot" />
                        <span className="app-text">{app.startTime} {app.patientName}</span>
                      </div>
                    ))}
                    {dayApps.length > 3 && (
                      <div className="month-more-tag">+{dayApps.length - 3} more</div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* VIEW: AGENDA / LIST VIEW */}
      {viewMode === "agenda" && (
        <div className="cal-agenda-view">
          {filteredAppointments.length === 0 ? (
            <div className="agenda-empty">
              <CalendarIcon size={32} />
              <p>No appointments match the selected filters.</p>
            </div>
          ) : (
            <div className="agenda-table-wrap">
              <table className="agenda-table">
                <thead>
                  <tr>
                    <th>Date (AD / BS)</th>
                    <th>Time</th>
                    <th>Patient</th>
                    <th>Doctor</th>
                    <th>Service</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredAppointments.map((app) => {
                    const bs = adToBs(app.date);
                    const colors = STATUS_COLORS[app.status] ?? STATUS_COLORS.CONFIRMED;

                    return (
                      <tr key={app.id}>
                        <td>
                          <strong>{app.date}</strong>
                          {bs && <small className="bs-sub">{bs.formattedNp}</small>}
                        </td>
                        <td>
                          <span className="time-badge">{app.startTime}–{app.endTime}</span>
                        </td>
                        <td>
                          <strong>{app.patientName}</strong>
                          <small>{app.patientNumber}</small>
                        </td>
                        <td>{app.doctorName}</td>
                        <td>{app.serviceName ?? "General Consultation"}</td>
                        <td>
                          <span
                            className="status-tag"
                            style={{
                              backgroundColor: colors.bg,
                              color: colors.text,
                              borderColor: colors.border,
                            }}
                          >
                            {app.status.replace("_", " ")}
                          </span>
                        </td>
                        <td>
                          <div className="agenda-row-actions">
                            <button
                              type="button"
                              className="btn-open-details"
                              onClick={() => setSelectedAppointment(app)}
                            >
                              Details
                            </button>
                            {app.status === "CONFIRMED" && canWrite && (
                              <button
                                type="button"
                                className="btn-checkin"
                                onClick={() => void handleStatusChange(app.id, "CHECKED_IN")}
                              >
                                Check In
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* APPOINTMENT DETAILS DIALOG */}
      {selectedAppointment && (
        <div className="cal-modal-backdrop" onClick={() => setSelectedAppointment(null)}>
          <div className="cal-modal" onClick={(e) => e.stopPropagation()}>
            <div className="cal-modal-head">
              <h3>Appointment Details</h3>
              <button
                type="button"
                className="cal-close-btn"
                onClick={() => setSelectedAppointment(null)}
              >
                <X size={18} />
              </button>
            </div>

            <div className="cal-modal-body">
              <div className="detail-meta-grid">
                <div>
                  <label>Patient</label>
                  <strong>{selectedAppointment.patientName}</strong>
                  <small>{selectedAppointment.patientNumber}</small>
                </div>
                <div>
                  <label>Status</label>
                  <span className="status-tag">
                    {selectedAppointment.status.replace("_", " ")}
                  </span>
                </div>
                <div>
                  <label>Doctor</label>
                  <span>{selectedAppointment.doctorName}</span>
                </div>
                <div>
                  <label>Branch</label>
                  <span>{selectedAppointment.branchName}</span>
                </div>
                <div>
                  <label>Date & Time</label>
                  <strong>{selectedAppointment.date} ({selectedAppointment.startTime}–{selectedAppointment.endTime})</strong>
                  {adToBs(selectedAppointment.date) && (
                    <small>{adToBs(selectedAppointment.date)?.formattedNp}</small>
                  )}
                </div>
                <div>
                  <label>Service</label>
                  <span>{selectedAppointment.serviceName ?? "General Dentistry"}</span>
                </div>
              </div>

              {/* Status Action Buttons */}
              <div className="detail-action-buttons">
                {selectedAppointment.status === "CONFIRMED" && canWrite && (
                  <button
                    type="button"
                    className="action-btn-emerald"
                    disabled={submitting}
                    onClick={() => void handleStatusChange(selectedAppointment.id, "CHECKED_IN")}
                  >
                    Check In Patient
                  </button>
                )}

                {selectedAppointment.status === "CONFIRMED" && canWrite && (
                  <button
                    type="button"
                    className="action-btn-amber"
                    onClick={() => {
                      setFormDate(selectedAppointment.date);
                      setFormStartTime(selectedAppointment.startTime);
                      setFormEndTime(selectedAppointment.endTime);
                      setFormDoctorId(selectedAppointment.doctorId);
                      setRescheduleModalOpen(true);
                    }}
                  >
                    Reschedule
                  </button>
                )}

                {canReadVisits && selectedAppointment.visitId && (
                  <Link
                    href={`/app/live-visits?visitId=${selectedAppointment.visitId}`}
                    className="action-btn-link"
                  >
                    Open Clinical Visit
                  </Link>
                )}

                {selectedAppointment.status !== "CANCELLED" && selectedAppointment.status !== "COMPLETED" && canWrite && (
                  <button
                    type="button"
                    className="action-btn-red"
                    disabled={submitting}
                    onClick={() => {
                      if (confirm("Are you sure you want to mark this appointment as CANCELLED?")) {
                        void handleStatusChange(selectedAppointment.id, "CANCELLED");
                      }
                    }}
                  >
                    Cancel Appointment
                  </button>
                )}

                {selectedAppointment.status === "CONFIRMED" && canWrite && (
                  <button
                    type="button"
                    className="action-btn-gray"
                    disabled={submitting}
                    onClick={() => void handleStatusChange(selectedAppointment.id, "NO_SHOW")}
                  >
                    Mark No Show
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* BOOKING MODAL */}
      {bookingModalOpen && (
        <div className="cal-modal-backdrop" onClick={() => setBookingModalOpen(false)}>
          <div className="cal-modal" onClick={(e) => e.stopPropagation()}>
            <div className="cal-modal-head">
              <h3>New Appointment Booking</h3>
              <button
                type="button"
                className="cal-close-btn"
                onClick={() => setBookingModalOpen(false)}
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleCreateAppointment} className="cal-modal-form">
              {formError && <div className="modal-alert error">{formError}</div>}
              {formNotice && <div className="modal-alert notice">{formNotice}</div>}

              <div className="form-group">
                <label>Registered Patient *</label>
                <select
                  required
                  value={formPatientId}
                  onChange={(e) => setFormPatientId(e.target.value)}
                >
                  <option value="">Select a registered patient</option>
                  {patients.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.patientNumber} · {p.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-group">
                <label>Assigned Dentist *</label>
                <select
                  required
                  value={formDoctorId}
                  onChange={(e) => setFormDoctorId(e.target.value)}
                >
                  <option value="">Select doctor</option>
                  {doctors.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label>Date (AD) *</label>
                  <input
                    type="date"
                    required
                    value={formDate}
                    onChange={(e) => setFormDate(e.target.value)}
                  />
                  {adToBs(formDate) && (
                    <small className="date-hint">
                      BS: {adToBs(formDate)?.formattedNp}
                    </small>
                  )}
                </div>

                <div className="form-group">
                  <label>Service / Reason</label>
                  <select
                    value={formServiceId}
                    onChange={(e) => setFormServiceId(e.target.value)}
                  >
                    <option value="">General Consultation</option>
                    {services.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label>Start Time *</label>
                  <input
                    type="time"
                    required
                    value={formStartTime}
                    onChange={(e) => setFormStartTime(e.target.value)}
                  />
                </div>
                <div className="form-group">
                  <label>End Time *</label>
                  <input
                    type="time"
                    required
                    value={formEndTime}
                    onChange={(e) => setFormEndTime(e.target.value)}
                  />
                </div>
              </div>

              <div className="form-group">
                <label>Internal Notes</label>
                <textarea
                  placeholder="Optional consultation notes or visit goals"
                  value={formNotes}
                  onChange={(e) => setFormNotes(e.target.value)}
                  rows={2}
                />
              </div>

              <div className="modal-actions">
                <button
                  type="button"
                  className="cal-btn-secondary"
                  onClick={() => setBookingModalOpen(false)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="cal-primary-btn"
                  disabled={submitting}
                >
                  {submitting ? "Booking…" : "Save Appointment"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* RESCHEDULE MODAL */}
      {rescheduleModalOpen && selectedAppointment && (
        <div className="cal-modal-backdrop" onClick={() => setRescheduleModalOpen(false)}>
          <div className="cal-modal" onClick={(e) => e.stopPropagation()}>
            <div className="cal-modal-head">
              <h3>Reschedule Appointment</h3>
              <button
                type="button"
                className="cal-close-btn"
                onClick={() => setRescheduleModalOpen(false)}
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleReschedule} className="cal-modal-form">
              {formError && <div className="modal-alert error">{formError}</div>}

              <p className="reschedule-target">
                Rescheduling for <strong>{selectedAppointment.patientName}</strong> ({selectedAppointment.patientNumber})
              </p>

              <div className="form-group">
                <label>Doctor</label>
                <select
                  value={formDoctorId}
                  onChange={(e) => setFormDoctorId(e.target.value)}
                >
                  {doctors.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-group">
                <label>New Date *</label>
                <input
                  type="date"
                  required
                  value={formDate}
                  onChange={(e) => setFormDate(e.target.value)}
                />
                {adToBs(formDate) && (
                  <small className="date-hint">
                    BS: {adToBs(formDate)?.formattedNp}
                  </small>
                )}
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label>Start Time *</label>
                  <input
                    type="time"
                    required
                    value={formStartTime}
                    onChange={(e) => setFormStartTime(e.target.value)}
                  />
                </div>
                <div className="form-group">
                  <label>End Time *</label>
                  <input
                    type="time"
                    required
                    value={formEndTime}
                    onChange={(e) => setFormEndTime(e.target.value)}
                  />
                </div>
              </div>

              <div className="modal-actions">
                <button
                  type="button"
                  className="cal-btn-secondary"
                  onClick={() => setRescheduleModalOpen(false)}
                >
                  Keep Current Slot
                </button>
                <button
                  type="submit"
                  className="cal-primary-btn"
                  disabled={submitting}
                >
                  {submitting ? "Rescheduling…" : "Confirm Reschedule"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
