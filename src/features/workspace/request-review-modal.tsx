"use client";

import { useEffect, useRef, useState } from "react";
import { CheckCircle2, X, XCircle } from "lucide-react";
import { demoDoctors } from "@/data/fixtures/workspace";
import type { AppointmentRequestRecord } from "@/data/contracts/workspace";
import { branchName } from "./components";
import { useWorkspaceStore } from "./use-workspace-store";

interface RequestReviewModalProps {
  request: AppointmentRequestRecord | null;
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (message: string) => void;
}

export function RequestReviewModal({
  request,
  isOpen,
  onClose,
  onSuccess,
}: RequestReviewModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const { reviewAppointmentRequest, state } = useWorkspaceStore();

  const [selectedDoctor, setSelectedDoctor] = useState(() => {
    if (!request) return "D1";
    const branchDoc = demoDoctors.find((d) => d.branch === request.branch);
    return branchDoc ? branchDoc.id : "D1";
  });
  const [scheduledTime, setScheduledTime] = useState(() => request?.preferredTime || "10:00");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (isOpen && request) {
      dialog?.showModal();
    } else {
      dialog?.close();
    }
  }, [isOpen, request]);

  if (!isOpen || !request) return null;

  const branchDoctors = demoDoctors.filter((d) => d.branch === request.branch);
  const doctorsList = branchDoctors.length > 0 ? branchDoctors : demoDoctors;

  // Check if patient exists
  const existingPatient = state.patients.find(
    (p) => p.phone.endsWith(request.patientPhone.slice(-8)),
  );

  const handleConfirm = () => {
    setSubmitting(true);
    const res = reviewAppointmentRequest(request.id, "confirm", {
      doctorId: selectedDoctor,
      patientId: existingPatient?.id,
      time: scheduledTime,
    });
    setSubmitting(false);

    if (res.ok) {
      onSuccess(res.message);
      onClose();
    }
  };

  const handleDecline = () => {
    setSubmitting(true);
    const res = reviewAppointmentRequest(request.id, "decline");
    setSubmitting(false);

    if (res.ok) {
      onSuccess(res.message);
      onClose();
    }
  };

  return (
    <dialog
      ref={dialogRef}
      className="ws-dialog ws-form-dialog"
      onClose={onClose}
      aria-labelledby="review-request-title"
    >
      <div className="ws-dialog-head">
        <div>
          <span className="eyebrow">PUBLIC BOOKING REQUEST</span>
          <h2 id="review-request-title">{request.reference}</h2>
        </div>
        <button className="ws-icon-button" aria-label="Close dialog" onClick={onClose}>
          <X size={20} />
        </button>
      </div>

      <div className="ws-dialog-body">
        <dl className="review-details">
          <div>
            <dt>Patient name</dt>
            <dd>
              <strong>{request.patientName}</strong>
              {existingPatient ? (
                <span className="ws-status green" style={{ marginLeft: "8px" }}>
                  Existing ID: {existingPatient.id}
                </span>
              ) : (
                <span className="ws-status orange" style={{ marginLeft: "8px" }}>
                  New patient record will be created
                </span>
              )}
            </dd>
          </div>
          <div>
            <dt>Contact phone</dt>
            <dd>{request.patientPhone}</dd>
          </div>
          <div>
            <dt>Branch requested</dt>
            <dd>{branchName(request.branch)}</dd>
          </div>
          <div>
            <dt>Service</dt>
            <dd>{request.service}</dd>
          </div>
          <div>
            <dt>Preferred date</dt>
            <dd>{request.preferredDate}</dd>
          </div>
          <div>
            <dt>Patient note</dt>
            <dd>{request.note || "No specific note provided"}</dd>
          </div>
        </dl>

        <div className="ws-section-divider" />
        <h3 className="ws-dialog-subtitle">Confirm appointment details</h3>

        <div className="ws-form-grid">
          <div className="ws-field">
            <label htmlFor="assign-doctor">Assigning dentist</label>
            <select
              id="assign-doctor"
              value={selectedDoctor}
              onChange={(e) => setSelectedDoctor(e.target.value)}
            >
              {doctorsList.map((doc) => (
                <option key={doc.id} value={doc.id}>
                  {doc.name} ({doc.specialty})
                </option>
              ))}
            </select>
          </div>

          <div className="ws-field">
            <label htmlFor="assign-time">Appointment time</label>
            <input
              id="assign-time"
              type="time"
              value={scheduledTime}
              onChange={(e) => setScheduledTime(e.target.value)}
            />
          </div>
        </div>
      </div>

      <div className="ws-dialog-foot">
        <button
          type="button"
          className="button button-outline"
          onClick={handleDecline}
          disabled={submitting}
          style={{ color: "#c0392b", borderColor: "#f2dede" }}
        >
          <XCircle size={15} /> Decline request
        </button>
        <button
          type="button"
          className="button"
          onClick={handleConfirm}
          disabled={submitting}
        >
          <CheckCircle2 size={15} /> Confirm appointment
        </button>
      </div>
    </dialog>
  );
}
