"use client";
import {BsDate} from "@/components/bs-date";


import { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  Clock,
  Stethoscope,
  User,
  X,
} from "lucide-react";
import { clinicBranches, demoDay, demoDoctors, type DemoAppointment } from "@/data/fixtures/workspace";
import type { CreateAppointmentInput } from "@/data/contracts/workspace";
import { branchName } from "./components";
import { useWorkspaceStore } from "./use-workspace-store";

const standardServices = [
  "Dental consultation",
  "Scaling & polishing",
  "Root canal treatment",
  "Tooth extraction",
  "Composite filling",
  "Crown & bridge consultation",
  "Orthodontic review",
  "Paediatric checkup",
];

const timeSlots = [
  "09:00",
  "09:30",
  "10:00",
  "10:30",
  "11:00",
  "11:30",
  "12:00",
  "12:30",
  "14:00",
  "14:30",
  "15:00",
  "15:30",
  "16:00",
  "16:30",
  "17:00",
];

interface ScheduleModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultBranch?: string;
  defaultPatientId?: string;
  defaultDate?: string;
  onSuccess: (appointment: DemoAppointment) => void;
}

export function ScheduleAppointmentModal({
  isOpen,
  onClose,
  defaultBranch = "B1",
  defaultPatientId = "",
  defaultDate = demoDay,
  onSuccess,
}: ScheduleModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const { state, createAppointment, checkSchedulingConflict } = useWorkspaceStore();

  const [branch, setBranch] = useState(defaultBranch === "all" ? "B1" : defaultBranch);
  const [patientId, setPatientId] = useState(defaultPatientId);
  const [service, setService] = useState("Dental consultation");
  const [customService, setCustomService] = useState("");
  const [date, setDate] = useState(defaultDate);
  const [time, setTime] = useState("10:00");
  const [allowConflict, setAllowConflict] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  // Available doctors at selected branch (rule: 1 dentist = 1 branch)
  const branchDoctors = demoDoctors.filter((d) => d.branch === branch);
  const availableDoctors = branchDoctors.length > 0 ? branchDoctors : demoDoctors;
  const [doctor, setDoctor] = useState(availableDoctors[0]?.id || "D1");

  useEffect(() => {
    const dialog = dialogRef.current;
    if (isOpen) {
      dialog?.showModal();
    } else {
      dialog?.close();
    }
  }, [isOpen]);

  // Derived conflict check
  const conflict = checkSchedulingConflict(doctor, date, time);
  const hasConflict = conflict.hasConflict && !allowConflict;

  const handleBranchChange = (newBranch: string) => {
    setBranch(newBranch);
    const docs = demoDoctors.filter((d) => d.branch === newBranch);
    if (docs.length > 0) {
      setDoctor(docs[0].id);
    }
  };

  const handleClose = () => {
    setErrors({});
    setAllowConflict(false);
    onClose();
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrors({});

    if (!patientId) {
      setErrors({ patientId: "Please select a patient." });
      return;
    }

    const finalService = service === "Other" ? customService.trim() : service;
    if (!finalService) {
      setErrors({ service: "Please enter the service or treatment." });
      return;
    }

    setSubmitting(true);
    const input: CreateAppointmentInput = {
      patientId,
      branch,
      doctor,
      date,
      time,
      service: finalService,
      status: "Confirmed",
    };

    const res = createAppointment(input, allowConflict);
    setSubmitting(false);

    if (!res.ok) {
      if (res.conflictWarning) {
        setErrors({ conflict: res.conflictWarning.message || "Scheduling conflict detected." });
      } else if (res.error) {
        setErrors({ general: res.error });
      }
      return;
    }

    if (res.appointment) {
      onSuccess(res.appointment);
      handleClose();
    }
  };

  if (!isOpen) return null;

  return (
    <dialog
      ref={dialogRef}
      className="ws-dialog ws-form-dialog"
      onClose={handleClose}
      aria-labelledby="schedule-appointment-title"
    >
      <div className="ws-dialog-head">
        <div>
          <h2 id="schedule-appointment-title">Schedule new appointment</h2>
          <p className="ws-dialog-subtitle-note">Book a clinic visit in {branchName(branch)}</p>
        </div>
        <button className="ws-icon-button" aria-label="Close dialog" onClick={handleClose}>
          <X size={20} />
        </button>
      </div>

      <form onSubmit={handleSubmit} className="ws-form">
        <div className="ws-dialog-body">
          {hasConflict && (
            <div className="ws-alert-banner warning">
              <div className="ws-alert-icon">
                <AlertTriangle size={18} />
              </div>
              <div className="ws-alert-content">
                <strong>Dentist booking conflict</strong>
                <p>{conflict.message}</p>
                <div className="ws-alert-actions">
                  <label className="ws-checkbox-label">
                    <input
                      type="checkbox"
                      checked={allowConflict}
                      onChange={(e) => setAllowConflict(e.target.checked)}
                    />
                    <span>Allow double-booking override for this appointment</span>
                  </label>
                </div>
              </div>
            </div>
          )}

          <div className="ws-form-grid">
            <div className="ws-field full">
              <label htmlFor="select-patient">
                Patient <span className="req">*</span>
              </label>
              <div className="ws-input-wrap">
                <User size={15} />
                <select
                  id="select-patient"
                  value={patientId}
                  onChange={(e) => setPatientId(e.target.value)}
                  required
                >
                  <option value="">Select a registered patient...</option>
                  {state.patients.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.id}) · {p.phone}
                    </option>
                  ))}
                </select>
              </div>
              {errors.patientId && <span className="ws-field-error">{errors.patientId}</span>}
            </div>

            <div className="ws-field">
              <label htmlFor="apt-branch">Branch</label>
              <select
                id="apt-branch"
                value={branch}
                onChange={(e) => handleBranchChange(e.target.value)}
              >
                {clinicBranches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="ws-field">
              <label htmlFor="apt-doctor">Assigned dentist</label>
              <div className="ws-input-wrap">
                <Stethoscope size={15} />
                <select
                  id="apt-doctor"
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
            </div>

            <div className="ws-field">
              <label htmlFor="apt-date">
                Appointment date <span className="req">*</span>
              </label>
              <div className="ws-input-wrap">
                <Calendar size={15} />
                <BsDate
                  id="apt-date"
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="ws-field">
              <label htmlFor="apt-time">
                Time slot <span className="req">*</span>
              </label>
              <div className="ws-input-wrap">
                <Clock size={15} />
                <select
                  id="apt-time"
                  value={time}
                  onChange={(e) => setTime(e.target.value)}
                >
                  {timeSlots.map((slot) => (
                    <option key={slot} value={slot}>
                      {slot}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="ws-field full">
              <label htmlFor="apt-service">
                Service / Treatment <span className="req">*</span>
              </label>
              <select
                id="apt-service"
                value={service}
                onChange={(e) => setService(e.target.value)}
              >
                {standardServices.map((svc) => (
                  <option key={svc} value={svc}>
                    {svc}
                  </option>
                ))}
                <option value="Other">Other (custom treatment)...</option>
              </select>
              {service === "Other" && (
                <input
                  type="text"
                  placeholder="Specify treatment description"
                  value={customService}
                  onChange={(e) => setCustomService(e.target.value)}
                  style={{ marginTop: "8px" }}
                  required
                />
              )}
              {errors.service && <span className="ws-field-error">{errors.service}</span>}
            </div>
          </div>
        </div>

        <div className="ws-dialog-foot">
          <button type="button" className="button button-outline" onClick={handleClose}>
            Cancel
          </button>
          <button type="submit" className="button" disabled={submitting}>
            <CheckCircle2 size={15} /> {submitting ? "Booking..." : "Schedule appointment"}
          </button>
        </div>
      </form>
    </dialog>
  );
}

interface RescheduleModalProps {
  appointment: DemoAppointment;
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (updated: DemoAppointment) => void;
}

export function RescheduleAppointmentModal({
  appointment,
  isOpen,
  onClose,
  onSuccess,
}: RescheduleModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const { rescheduleAppointment, checkSchedulingConflict } = useWorkspaceStore();

  const [date, setDate] = useState(appointment.date);
  const [time, setTime] = useState(appointment.time);
  const [doctor, setDoctor] = useState(appointment.doctor);
  const [allowConflict, setAllowConflict] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (isOpen) {
      dialog?.showModal();
    } else {
      dialog?.close();
    }
  }, [isOpen]);

  const branchDoctors = demoDoctors.filter((d) => d.branch === appointment.branch);
  const availableDoctors = branchDoctors.length > 0 ? branchDoctors : demoDoctors;

  const conflict = checkSchedulingConflict(doctor, date, time, appointment.id);
  const hasConflict = conflict.hasConflict && !allowConflict;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    const res = rescheduleAppointment(
      {
        appointmentId: appointment.id,
        newDate: date,
        newTime: time,
        newDoctorId: doctor,
      },
      allowConflict,
    );
    setSubmitting(false);

    if (!res.ok) {
      if (res.conflictWarning) {
        setError(res.conflictWarning.message || "Conflict detected.");
      } else {
        setError(res.error || "Failed to reschedule.");
      }
      return;
    }

    if (res.appointment) {
      onSuccess(res.appointment);
      onClose();
    }
  };

  if (!isOpen) return null;

  return (
    <dialog
      ref={dialogRef}
      className="ws-dialog ws-form-dialog"
      onClose={onClose}
      aria-labelledby="reschedule-title"
    >
      <div className="ws-dialog-head">
        <div>
          <h2 id="reschedule-title">Reschedule appointment</h2>
          <p className="ws-dialog-subtitle-note">
            {appointment.id} · {appointment.service}
          </p>
        </div>
        <button className="ws-icon-button" aria-label="Close dialog" onClick={onClose}>
          <X size={20} />
        </button>
      </div>

      <form onSubmit={handleSubmit} className="ws-form">
        <div className="ws-dialog-body">
          {hasConflict && (
            <div className="ws-alert-banner warning">
              <div className="ws-alert-icon">
                <AlertTriangle size={18} />
              </div>
              <div className="ws-alert-content">
                <strong>Schedule conflict</strong>
                <p>{conflict.message}</p>
                <div className="ws-alert-actions">
                  <label className="ws-checkbox-label">
                    <input
                      type="checkbox"
                      checked={allowConflict}
                      onChange={(e) => setAllowConflict(e.target.checked)}
                    />
                    <span>Allow double-booking override</span>
                  </label>
                </div>
              </div>
            </div>
          )}

          {error && <div className="ws-field-error" style={{ marginBottom: "12px" }}>{error}</div>}

          <div className="ws-form-grid">
            <div className="ws-field">
              <label htmlFor="resched-doctor">Dentist</label>
              <select
                id="resched-doctor"
                value={doctor}
                onChange={(e) => setDoctor(e.target.value)}
              >
                {availableDoctors.map((doc) => (
                  <option key={doc.id} value={doc.id}>
                    {doc.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="ws-field">
              <label htmlFor="resched-date">New date</label>
              <BsDate
                id="resched-date"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                required
              />
            </div>

            <div className="ws-field">
              <label htmlFor="resched-time">New time</label>
              <select
                id="resched-time"
                value={time}
                onChange={(e) => setTime(e.target.value)}
              >
                {timeSlots.map((slot) => (
                  <option key={slot} value={slot}>
                    {slot}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        <div className="ws-dialog-foot">
          <button type="button" className="button button-outline" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="button" disabled={submitting}>
            {submitting ? "Updating..." : "Confirm reschedule"}
          </button>
        </div>
      </form>
    </dialog>
  );
}
