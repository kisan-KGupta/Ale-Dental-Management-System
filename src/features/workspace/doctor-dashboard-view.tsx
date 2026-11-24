"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useMemo } from "react";
import {
  Stethoscope,
  Clock,
  CheckCircle2,
  AlertTriangle,
  Zap,
  Pill,
  FlaskConical,
  Calendar,
  Search,
  ExternalLink,
  ChevronRight,
  UserCheck,
  X,
  Plus,
  ArrowRightLeft,
  User,
  Camera,
} from "lucide-react";
import { adToBs } from "@/lib/bikram-sambat";
import { DoctorConsultationModal } from "./doctor-consultation-modal";
import { PatientProfileView, type PatientProfileData } from "./patient-profile-view";
import "./doctor-dashboard-view.css";

export type DoctorQueueItem = {
  id: string;
  patientId: string;
  patientNumber: string;
  patientName: string;
  phone: string | null;
  age: number | null;
  gender: string | null;
  medicalAlerts: string | null;
  startTime: string;
  endTime: string;
  serviceName: string | null;
  branchId: string;
  branchName: string;
  status: string;
  visitId: string | null;
  visitStatus: "CHECKED_IN" | "IN_PROGRESS" | "COMPLETED" | null;
  startedAt: string | null;
  completedAt: string | null;
  isWalkIn?: boolean;
};

export type DoctorDashboardData = {
  selectedDoctorId: string | null;
  doctors: {
    id: string;
    name: string;
    designation: string;
    specialty: string | null;
    licenseNumber: string | null;
    branchId: string;
    branchName: string;
  }[];
  activeDoctor: {
    id: string;
    name: string;
    designation: string;
    specialty: string | null;
    licenseNumber: string | null;
    branchName: string;
  };
  queue: DoctorQueueItem[];
  stats: {
    waitingCount: number;
    inChairCount: number;
    scheduledCount: number;
    completedCount: number;
    openLabCount: number;
    prescriptionsCount: number;
  };
};

type PatientSearchResult = {
  id: string;
  patientNumber: string;
  name: string;
  phone?: string | null;
  age?: number | null;
  gender?: string | null;
  medicalAlerts?: string | null;
};

export function DoctorDashboardView({
  data,
  currentBranchId,
  currentDate,
  canWriteVisits,
  canPrescribe,
  onDoctorChange,
}: {
  data: DoctorDashboardData;
  currentBranchId: string | null;
  currentDate: string;
  canWriteVisits: boolean;
  canPrescribe: boolean;
  onDoctorChange: (doctorId: string) => void;
}) {
  const router = useRouter();
  const [filterTab, setFilterTab] = useState<"ALL" | "WAITING" | "IN_CHAIR" | "SCHEDULED" | "COMPLETED">("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [callingPatientId, setCallingPatientId] = useState<string | null>(null);
  const [actionError, setActionError] = useState("");
  const [actionNotice, setActionNotice] = useState("");

  // Fast Walk-in Modal state
  const [walkInModalOpen, setWalkInModalOpen] = useState(false);
  const [walkInQuery, setWalkInQuery] = useState("");
  const [walkInResults, setWalkInResults] = useState<PatientSearchResult[]>([]);
  const [walkInSelectedPatient, setWalkInSelectedPatient] = useState<PatientSearchResult | null>(null);
  const [walkInSearching, setWalkInSearching] = useState(false);
  const [walkInSubmitting, setWalkInSubmitting] = useState(false);

  // Doctor Consultation & Card Photo Prescription Modal state
  const [consultationModalOpen, setConsultationModalOpen] = useState(false);
  const [selectedPatientForConsult, setSelectedPatientForConsult] = useState<DoctorQueueItem | null>(null);

  // Doctor-to-Doctor Transfer State
  const [transferModalOpen, setTransferModalOpen] = useState(false);
  const [transferTargetItem, setTransferTargetItem] = useState<DoctorQueueItem | null>(null);
  const [transferDoctorId, setTransferDoctorId] = useState("");
  const [transferNotes, setTransferNotes] = useState("");
  const [transferring, setTransferring] = useState(false);

  // In-Dashboard Patient Profile Modal State
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [profileData, setProfileData] = useState<PatientProfileData | null>(null);
  const [activeProfileItem, setActiveProfileItem] = useState<DoctorQueueItem | null>(null);

  async function handleOpenPatientProfile(item: DoctorQueueItem) {
    setActiveProfileItem(item);
    setProfileModalOpen(true);
    setProfileLoading(true);
    setProfileError(null);
    setProfileData(null);
    setActionError("");

    try {
      const res = await fetch(`/api/patients/${item.patientId}`);
      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}));
        throw new Error(errJson.error || "Could not retrieve patient profile.");
      }
      const json = await res.json();
      if (json.profileData) {
        setProfileData(json.profileData);
      } else {
        throw new Error("Patient profile data is unavailable.");
      }
    } catch (err) {
      setProfileError(err instanceof Error ? err.message : "Error loading patient profile.");
    } finally {
      setProfileLoading(false);
    }
  }

  function openConsultation(item: DoctorQueueItem) {
    setSelectedPatientForConsult(item);
    setConsultationModalOpen(true);
    setActionError("");
    setActionNotice("");
  }

  async function handleTransferSubmit() {
    if (!transferTargetItem || !transferDoctorId) return;
    setTransferring(true);
    setActionError("");
    setActionNotice("");
    try {
      let visitId = transferTargetItem.visitId;
      if (!visitId) {
        const res = await fetch("/api/visits", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            branchId: transferTargetItem.branchId,
            patientId: transferTargetItem.patientId,
            doctorId: data.activeDoctor.id,
            appointmentId: transferTargetItem.isWalkIn ? undefined : transferTargetItem.id,
          }),
        });
        const resBody = await res.json();
        if (!res.ok) throw new Error(resBody.error || "Could not open visit for transfer.");
        visitId = resBody.visit?.id;
      }

      const patchRes = await fetch(`/api/visits/${visitId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "transfer",
          targetDoctorId: transferDoctorId,
          notes: transferNotes || undefined,
        }),
      });
      const patchBody = await patchRes.json();
      if (!patchRes.ok) throw new Error(patchBody.error || "Could not transfer visit.");

      const targetDocName = data.doctors.find((d) => d.id === transferDoctorId)?.name || "target doctor";
      setActionNotice(`Transferred visit for ${transferTargetItem.patientName} to Dr. ${targetDocName}.`);
      setTransferModalOpen(false);
      setTransferTargetItem(null);
      router.refresh();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Failed to transfer visit.");
    } finally {
      setTransferring(false);
    }
  }

  const bsInfo = useMemo(() => adToBs(currentDate), [currentDate]);

  // Filtered Queue
  const filteredQueue = useMemo(() => {
    return data.queue.filter((item) => {
      // Tab filter
      if (filterTab === "WAITING" && !(item.status === "CHECKED_IN" && !item.startedAt)) return false;
      if (filterTab === "IN_CHAIR" && !(item.status === "IN_TREATMENT" || (item.visitStatus === "IN_PROGRESS" && !item.completedAt))) return false;
      if (filterTab === "SCHEDULED" && item.status !== "CONFIRMED") return false;
      if (filterTab === "COMPLETED" && item.status !== "COMPLETED" && item.visitStatus !== "COMPLETED") return false;

      // Text search
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          item.patientName.toLowerCase().includes(q) ||
          item.patientNumber.toLowerCase().includes(q) ||
          (item.phone && item.phone.includes(q)) ||
          (item.serviceName && item.serviceName.toLowerCase().includes(q))
        );
      }
      return true;
    });
  }, [data.queue, filterTab, searchQuery]);

  async function callToChair(item: DoctorQueueItem) {
    setCallingPatientId(item.id);
    setActionError("");
    setActionNotice("");
    try {
      let visitId = item.visitId;
      if (!visitId) {
        // Create visit if not existing
        const response = await fetch("/api/visits", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            branchId: item.branchId,
            patientId: item.patientId,
            doctorId: data.activeDoctor.id,
            appointmentId: item.isWalkIn ? undefined : item.id,
          }),
        });
        const resBody = (await response.json()) as { visit?: { id: string }; error?: string };
        if (!response.ok) throw new Error(resBody.error ?? "Could not initiate visit.");
        visitId = resBody.visit?.id ?? null;
      }

      if (visitId) {
        // Mark visit as started
        const started = await fetch(`/api/visits/${visitId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "start" }),
        });

        if (!started.ok) throw new Error((await started.json()).error || "Could not start this visit.");

        // Navigate directly to chairside visit
        router.push(
          `/app/live-visits?branchId=${encodeURIComponent(item.branchId)}&patientId=${encodeURIComponent(
            item.patientId
          )}&visitId=${encodeURIComponent(visitId)}`
        );
      }
    } catch (cause) {
      setActionError(cause instanceof Error ? cause.message : "Failed to call patient to chair.");
      setCallingPatientId(null);
    }
  }

  async function searchWalkInPatients(query: string) {
    setWalkInQuery(query);
    if (!query.trim()) {
      setWalkInResults([]);
      return;
    }
    setWalkInSearching(true);
    try {
      const branchParam = currentBranchId || data.doctors[0]?.branchId || "";
      const res = await fetch(
        `/api/appointments/options?branchId=${encodeURIComponent(branchParam)}&patientQuery=${encodeURIComponent(
          query.trim()
        )}`
      );
      if (res.ok) {
        const body = (await res.json()) as { patients: PatientSearchResult[] };
        setWalkInResults(body.patients || []);
      }
    } catch {
      // Silent error during live typing
    } finally {
      setWalkInSearching(false);
    }
  }

  async function submitFastWalkIn() {
    if (!walkInSelectedPatient) return;
    setWalkInSubmitting(true);
    setActionError("");
    try {
      const branchParam = currentBranchId || data.doctors[0]?.branchId;
      const response = await fetch("/api/visits", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          branchId: branchParam,
          patientId: walkInSelectedPatient.id,
          doctorId: data.activeDoctor.id,
        }),
      });
      const resBody = (await response.json()) as { visit?: { id: string }; error?: string };
      if (!response.ok) throw new Error(resBody.error ?? "Could not start walk-in consultation.");
      const visitId = resBody.visit?.id;
      if (visitId) {
        setWalkInModalOpen(false);
        router.push(
          `/app/live-visits?branchId=${encodeURIComponent(branchParam || "")}&patientId=${encodeURIComponent(
            walkInSelectedPatient.id
          )}&visitId=${encodeURIComponent(visitId)}`
        );
      }
    } catch (cause) {
      setActionError(cause instanceof Error ? cause.message : "Could not start walk-in consultation.");
      setWalkInSubmitting(false);
    }
  }

  return (
    <div className="doc-dashboard-shell">
      {/* 1. DOCTOR HERO BANNER */}
      <section className="doc-hero-banner" aria-label="Doctor profile and consultation schedule">
        <div className="doc-hero-main">
          <div className="doc-avatar-large">
            <Stethoscope size={28} />
          </div>
          <div className="doc-hero-info">
            <div className="doc-name-row">
              <h1>{data.activeDoctor.name}</h1>
              <span className="doc-branch-badge">{data.activeDoctor.branchName}</span>
            </div>
            <p className="doc-credentials">
              {data.activeDoctor.designation || "Dental Practitioner"}
              {data.activeDoctor.specialty ? ` · Specialist in ${data.activeDoctor.specialty}` : ""}
              {data.activeDoctor.licenseNumber ? ` · NMC Lic: ${data.activeDoctor.licenseNumber}` : ""}
            </p>
          </div>
        </div>

        <div className="doc-hero-controls">
          <div className="doc-date-strip">
            <div className="doc-date-ad">
              <Calendar size={14} />
              <span>{currentDate} AD</span>
            </div>
            {bsInfo && (
              <span className="doc-date-bs">
                {bsInfo.formattedNp} ({bsInfo.dayNameNp})
              </span>
            )}
          </div>

          {data.doctors.length > 1 && (
            <div className="doc-selector-wrap">
              <label htmlFor="doctor-profile-select">Attending Doctor:</label>
              <select
                id="doctor-profile-select"
                value={data.selectedDoctorId ?? data.activeDoctor.id}
                onChange={(e) => onDoctorChange(e.target.value)}
                className="doc-profile-select"
              >
                {data.doctors.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name} ({d.branchName})
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
      </section>

      {/* 2. CLINICAL FAST ACTION TOOLBAR */}
      <nav className="doc-actions-toolbar" aria-label="Chairside fast actions">
        <button
          type="button"
          onClick={() => {
            const waitingOrChair =
              data.queue.find((q) => q.status === "IN_TREATMENT" || q.visitStatus === "IN_PROGRESS") ||
              data.queue.find((q) => q.status === "CHECKED_IN") ||
              data.queue[0];
            if (waitingOrChair) {
              openConsultation(waitingOrChair);
            } else {
              setWalkInModalOpen(true);
            }
          }}
          className="doc-action-btn highlight-rx"
          title="Consult with patient, snap physical card photo, write prescription, and send to reception"
        >
          <Pill size={16} />
          <span>Consult &amp; Prescribe (Card Photo)</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setWalkInModalOpen(true);
            setWalkInQuery("");
            setWalkInResults([]);
            setWalkInSelectedPatient(null);
          }}
          className="doc-action-btn primary"
          title="Directly start consultation for a walk-in or emergency patient in clinic"
        >
          <Zap size={16} />
          <span>Start Walk-in Consultation</span>
        </button>

        {canPrescribe && (
          <Link
            href="/app/live-visits"
            className="doc-action-btn"
            title="Open prescription writer in visits workspace"
          >
            <Pill size={16} />
            <span>Digital Prescriptions</span>
          </Link>
        )}

        <Link
          href="/app/live-lab"
          className="doc-action-btn"
          title="Review prosthetic, crown, denture, and orthodontic lab orders"
        >
          <FlaskConical size={16} />
          <span>Dental Lab Orders ({data.stats.openLabCount})</span>
        </Link>

        <Link
          href="/app/live-appointments"
          className="doc-action-btn"
          title="View comprehensive appointment calendar"
        >
          <Clock size={16} />
          <span>Appointments Schedule</span>
        </Link>

        <Link
          href="/app/live-patients"
          className="doc-action-btn"
          title="Lookup all clinical records and patient dental charts"
        >
          <UserCheck size={16} />
          <span>Patient Directory</span>
        </Link>
      </nav>

      {actionError && <p className="live-patients-error" role="alert">{actionError}</p>}
      {actionNotice && <p className="live-patients-notice" role="status">{actionNotice}</p>}

      {/* 3. CLINICAL KPI GRID */}
      <section className="doc-kpi-grid" aria-label="Clinical session metrics">
        <div className={`doc-kpi-card ${data.stats.waitingCount > 0 ? "highlight-waiting" : ""}`}>
          <div className="doc-kpi-head">
            <span className="doc-kpi-title">Waiting in Lounge</span>
            <span className="doc-kpi-dot green" />
          </div>
          <strong className="doc-kpi-value">{data.stats.waitingCount}</strong>
          <span className="doc-kpi-hint">Checked-in & ready for chairside</span>
        </div>

        <div className={`doc-kpi-card ${data.stats.inChairCount > 0 ? "highlight-chair" : ""}`}>
          <div className="doc-kpi-head">
            <span className="doc-kpi-title">In Dental Chair</span>
            <span className="doc-kpi-dot purple" />
          </div>
          <strong className="doc-kpi-value text-purple">{data.stats.inChairCount}</strong>
          <span className="doc-kpi-hint">Active clinical consultation</span>
        </div>

        <div className="doc-kpi-card">
          <div className="doc-kpi-head">
            <span className="doc-kpi-title">Scheduled Today</span>
            <span className="doc-kpi-dot blue" />
          </div>
          <strong className="doc-kpi-value text-blue">{data.stats.scheduledCount}</strong>
          <span className="doc-kpi-hint">Upcoming booked appointments</span>
        </div>

        <div className="doc-kpi-card">
          <div className="doc-kpi-head">
            <span className="doc-kpi-title">Completed Consultations</span>
            <CheckCircle2 size={16} className="text-emerald" />
          </div>
          <strong className="doc-kpi-value text-emerald">{data.stats.completedCount}</strong>
          <span className="doc-kpi-hint">Seen & discharged today</span>
        </div>

        <div className="doc-kpi-card">
          <div className="doc-kpi-head">
            <span className="doc-kpi-title">Dental Lab Cases</span>
            <FlaskConical size={16} className="text-amber" />
          </div>
          <strong className="doc-kpi-value text-amber">{data.stats.openLabCount}</strong>
          <span className="doc-kpi-hint">Crowns/bridges in transit</span>
        </div>

        <div className="doc-kpi-card">
          <div className="doc-kpi-head">
            <span className="doc-kpi-title">Prescriptions Issued</span>
            <Pill size={16} className="text-blue" />
          </div>
          <strong className="doc-kpi-value">{data.stats.prescriptionsCount}</strong>
          <span className="doc-kpi-hint">Written today</span>
        </div>
      </section>

      {/* 4. TODAY'S CLINICAL QUEUE WORKSTATION */}
      <section className="live-patients-card doc-queue-card" aria-label="Today's patient consultation queue">
        <div className="doc-queue-header">
          <div>
            <h2>Today&apos;s Chairside Consultation Queue</h2>
            <p>Patients booked, waiting in lobby, or in treatment for {data.activeDoctor.name}</p>
          </div>

          <div className="doc-queue-search-box">
            <label htmlFor="doc-queue-filter-input" className="sr-only">
              Filter patients in queue
            </label>
            <Search size={14} className="doc-search-icon" />
            <input
              id="doc-queue-filter-input"
              type="text"
              placeholder="Filter by name, phone, or ID..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
        </div>

        {/* Tab Filters */}
        <div className="doc-queue-tabs" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={filterTab === "ALL"}
            className={`doc-tab-btn ${filterTab === "ALL" ? "is-active" : ""}`}
            onClick={() => setFilterTab("ALL")}
          >
            All Today ({data.queue.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={filterTab === "WAITING"}
            className={`doc-tab-btn ${filterTab === "WAITING" ? "is-active" : ""}`}
            onClick={() => setFilterTab("WAITING")}
          >
            <span className="tab-indicator green" />
            Waiting in Lounge ({data.stats.waitingCount})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={filterTab === "IN_CHAIR"}
            className={`doc-tab-btn ${filterTab === "IN_CHAIR" ? "is-active" : ""}`}
            onClick={() => setFilterTab("IN_CHAIR")}
          >
            <span className="tab-indicator purple" />
            In Dental Chair ({data.stats.inChairCount})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={filterTab === "SCHEDULED"}
            className={`doc-tab-btn ${filterTab === "SCHEDULED" ? "is-active" : ""}`}
            onClick={() => setFilterTab("SCHEDULED")}
          >
            Upcoming Slots ({data.stats.scheduledCount})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={filterTab === "COMPLETED"}
            className={`doc-tab-btn ${filterTab === "COMPLETED" ? "is-active" : ""}`}
            onClick={() => setFilterTab("COMPLETED")}
          >
            Completed ({data.stats.completedCount})
          </button>
        </div>

        {/* Queue Table */}
        {filteredQueue.length > 0 ? (
          <div className="doc-queue-table-wrap">
            <table className="doc-queue-table">
              <thead>
                <tr>
                  <th scope="col">Time / Slot</th>
                  <th scope="col">Patient Details</th>
                  <th scope="col">Medical Alerts</th>
                  <th scope="col">Service / Chief Complaint</th>
                  <th scope="col">Status</th>
                  <th scope="col" style={{ textAlign: "right" }}>Clinical Action</th>
                </tr>
              </thead>
              <tbody>
                {filteredQueue.map((item) => {
                  const isWaiting = item.status === "CHECKED_IN" && !item.startedAt;
                  const isInChair = item.status === "IN_TREATMENT" || (item.visitStatus === "IN_PROGRESS" && !item.completedAt);
                  const isDone = item.status === "COMPLETED" || item.visitStatus === "COMPLETED";

                  return (
                    <tr
                      key={item.id}
                      className={`doc-queue-row ${
                        isWaiting ? "row-waiting" : isInChair ? "row-in-chair" : isDone ? "row-completed" : ""
                      }`}
                    >
                      {/* Time slot */}
                      <td data-label="Time">
                        <div className="doc-slot-time">
                          {item.isWalkIn ? (
                            <span className="doc-walkin-pill">Walk-in</span>
                          ) : (
                            <>
                              <strong>{item.startTime}</strong>
                              <small>to {item.endTime}</small>
                            </>
                          )}
                        </div>
                      </td>

                      {/* Patient details */}
                      <td data-label="Patient">
                        <div className="doc-patient-cell">
                          <div className="doc-patient-avatar">
                            {item.patientName.split(" ").map((n) => n[0]).slice(0, 2).join("")}
                          </div>
                          <div>
                            <button
                              type="button"
                              onClick={() => void handleOpenPatientProfile(item)}
                              className="doc-patient-link"
                              title="View patient history and profile in Doctor Dashboard"
                            >
                              <strong>{item.patientName}</strong>
                            </button>
                            <div className="doc-patient-sub">
                              <span className="doc-patient-id">{item.patientNumber}</span>
                              {item.phone && <span>· 📞 {item.phone}</span>}
                              {(item.age || item.gender) && (
                                <span>
                                  · {[item.age ? `${item.age}y` : null, item.gender].filter(Boolean).join(", ")}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* Medical Alerts */}
                      <td data-label="Medical Alerts">
                        {item.medicalAlerts ? (
                          <span className="doc-alert-pill" title={item.medicalAlerts}>
                            <AlertTriangle size={12} />
                            <span>{item.medicalAlerts}</span>
                          </span>
                        ) : (
                          <span className="doc-no-alert">No known alerts</span>
                        )}
                      </td>

                      {/* Service / Complaint */}
                      <td data-label="Service">
                        <span className="doc-service-tag">
                          🦷 {item.serviceName || "Consultation"}
                        </span>
                      </td>

                      {/* Status */}
                      <td data-label="Status">
                        {isWaiting ? (
                          <span className="doc-status-badge waiting">
                            <span className="pulse-dot" /> Waiting in Lounge
                          </span>
                        ) : isInChair ? (
                          <span className="doc-status-badge chair">
                            <span className="pulse-dot purple" /> In Treatment Chair
                          </span>
                        ) : isDone ? (
                          <span className="doc-status-badge completed">
                            ✓ Completed
                          </span>
                        ) : (
                          <span className="doc-status-badge scheduled">
                            Scheduled
                          </span>
                        )}
                      </td>

                      {/* Action buttons */}
                      <td data-label="Action" style={{ textAlign: "right" }}>
                        <div className="doc-row-actions">
                          {isWaiting && canWriteVisits && (
                            <button
                              type="button"
                              disabled={callingPatientId === item.id}
                              onClick={() => void callToChair(item)}
                              className="doc-btn-call"
                              title="Confirm chairside visit: patient is now being attended"
                            >
                              <UserCheck size={13} />
                              <span>{callingPatientId === item.id ? "Attending…" : "Confirm Chairside Visit"}</span>
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => openConsultation(item)}
                            className="doc-btn-consult-rx"
                            title="Snap photo of written physical card prescription and submit to reception"
                          >
                            <Camera size={13} />
                            <span>Consult &amp; Prescribe</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => void handleOpenPatientProfile(item)}
                            className="doc-btn-profile"
                            title="Open patient dental history and full clinical profile in Doctor Dashboard"
                          >
                            <User size={13} />
                            <span>Profile</span>
                          </button>

                          {!isDone && (
                            <button
                              type="button"
                              onClick={() => {
                                setTransferTargetItem(item);
                                const otherDoctor = data.doctors.find((d) => d.id !== (data.selectedDoctorId ?? data.activeDoctor.id));
                                setTransferDoctorId(otherDoctor?.id ?? "");
                                setTransferNotes("");
                                setTransferModalOpen(true);
                              }}
                              className="doc-btn-transfer"
                              title="Transfer this patient/visit to another attending doctor"
                            >
                              <ArrowRightLeft size={13} />
                              <span>Transfer</span>
                            </button>
                          )}

                          {(isInChair || item.visitId) && (
                            <Link
                              href={`/app/live-visits?branchId=${encodeURIComponent(
                                item.branchId
                              )}&patientId=${encodeURIComponent(item.patientId)}&visitId=${encodeURIComponent(
                                item.visitId || ""
                              )}`}
                              className="doc-btn-visit"
                              title="Open chairside SOAP notes, dental chart, and treatment plans"
                            >
                              <span>Notes</span>
                              <ChevronRight size={13} />
                            </Link>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="doc-empty-queue">
            <Clock size={32} className="text-slate" />
            <strong>No patients found in this queue tab.</strong>
            <p>
              {filterTab === "WAITING"
                ? "No patients are currently waiting in the lounge for this doctor."
                : filterTab === "IN_CHAIR"
                ? "No active chairside visits currently in progress."
                : "No matching appointment or visit records for today."}
            </p>
          </div>
        )}
      </section>

      {/* 5. FAST WALK-IN CONSULTATION MODAL */}
      {walkInModalOpen && (
        <div className="doc-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="walkin-modal-title">
          <div className="doc-modal-content">
            <div className="doc-modal-header">
              <div>
                <h3 id="walkin-modal-title">Start Walk-in Consultation</h3>
                <p>Launch immediate chairside care for {data.activeDoctor.name}</p>
              </div>
              <button
                type="button"
                className="doc-modal-close-btn"
                aria-label="Close walk-in modal"
                onClick={() => setWalkInModalOpen(false)}
              >
                <X size={18} />
              </button>
            </div>

            <div className="doc-modal-body">
              {walkInSelectedPatient ? (
                <div className="doc-modal-selected-patient">
                  <div className="doc-modal-patient-info">
                    <strong>{walkInSelectedPatient.name}</strong>
                    <span className="doc-modal-patient-meta">
                      {walkInSelectedPatient.patientNumber}
                      {walkInSelectedPatient.phone ? ` · 📞 ${walkInSelectedPatient.phone}` : ""}
                      {walkInSelectedPatient.age ? ` · ${walkInSelectedPatient.age} yrs` : ""}
                    </span>
                    {walkInSelectedPatient.medicalAlerts && (
                      <span className="doc-alert-pill" style={{ marginTop: "4px" }}>
                        <AlertTriangle size={12} />
                        <span>Medical Alert: {walkInSelectedPatient.medicalAlerts}</span>
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => setWalkInSelectedPatient(null)}
                    className="doc-modal-change-btn"
                  >
                    Change Patient
                  </button>
                </div>
              ) : (
                <div className="doc-modal-search-field">
                  <label htmlFor="walkin-patient-search-input">Search Patient by Name, Mobile (98XXXXXXXX), or ID:</label>
                  <div className="doc-modal-input-wrap">
                    <Search size={15} />
                    <input
                      id="walkin-patient-search-input"
                      type="text"
                      placeholder="Type patient name, phone number, or ID..."
                      value={walkInQuery}
                      onChange={(e) => void searchWalkInPatients(e.target.value)}
                      autoComplete="off"
                      autoFocus
                    />
                  </div>

                  {walkInSearching && <p className="doc-modal-searching-hint">Searching registered patients…</p>}

                  {walkInResults.length > 0 && (
                    <div className="doc-modal-results-list" role="listbox">
                      {walkInResults.map((p) => (
                        <button
                          key={p.id}
                          type="button"
                          className="doc-modal-result-item"
                          onClick={() => setWalkInSelectedPatient(p)}
                        >
                          <div>
                            <strong>{p.name}</strong>
                            <span>
                              {p.patientNumber} {p.phone ? `· 📞 ${p.phone}` : ""}
                              {p.age ? ` · ${p.age}y` : ""}
                            </span>
                            {p.medicalAlerts && (
                              <small className="text-amber">⚠️ {p.medicalAlerts}</small>
                            )}
                          </div>
                          <span className="doc-modal-select-tag">Select</span>
                        </button>
                      ))}
                    </div>
                  )}

                  {walkInQuery && !walkInSearching && walkInResults.length === 0 && (
                    <div className="doc-modal-no-results">
                      <p>No patient matching &quot;{walkInQuery}&quot;.</p>
                      <Link
                        href="/app/live-patients"
                        target="_blank"
                        className="doc-modal-register-link"
                      >
                        <Plus size={14} />
                        <span>Register New Patient Record</span>
                      </Link>
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="doc-modal-footer">
              <button
                type="button"
                className="doc-modal-cancel-btn"
                onClick={() => setWalkInModalOpen(false)}
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!walkInSelectedPatient || walkInSubmitting}
                onClick={() => void submitFastWalkIn()}
                className="doc-modal-submit-btn"
              >
                {walkInSubmitting ? "Starting Visit…" : "Launch Chairside Visit ➔"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 6. DOCTOR CONSULTATION & CARD PHOTO PRESCRIPTION MODAL */}
      {consultationModalOpen && selectedPatientForConsult && (
        <DoctorConsultationModal
          isOpen={consultationModalOpen}
          patient={selectedPatientForConsult}
          activeDoctor={data.activeDoctor}
          onClose={() => {
            setConsultationModalOpen(false);
            setSelectedPatientForConsult(null);
          }}
          onSuccess={() => {
            setActionNotice(
              `Prescription and Treatment Card photo for ${selectedPatientForConsult.patientName} submitted to Reception for medicine dispensing.`
            );
            router.refresh();
          }}
        />
      )}

      {/* 7. DOCTOR-TO-DOCTOR TRANSFER MODAL */}
      {transferModalOpen && transferTargetItem && (
        <div className="doc-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="transfer-title">
          <div className="doc-modal-card">
            <div className="doc-modal-header">
              <div className="doc-modal-title">
                <ArrowRightLeft size={18} className="text-blue" />
                <h3 id="transfer-title">Transfer Patient / Visit to Another Doctor</h3>
              </div>
              <button
                type="button"
                className="doc-modal-close"
                onClick={() => {
                  setTransferModalOpen(false);
                  setTransferTargetItem(null);
                }}
                aria-label="Close transfer dialog"
              >
                <X size={18} />
              </button>
            </div>

            <div className="doc-modal-body">
              <p style={{ margin: "0 0 14px", fontSize: "13px", color: "#64748b" }}>
                Transfer active visit for <strong>{transferTargetItem.patientName}</strong> ({transferTargetItem.patientNumber}) to a colleague at this clinic.
              </p>

              <label style={{ display: "block", marginBottom: "12px", fontSize: "13px", fontWeight: 600 }}>
                Select Receiving Doctor *
                <select
                  value={transferDoctorId}
                  onChange={(e) => setTransferDoctorId(e.target.value)}
                  style={{ width: "100%", marginTop: "6px", padding: "8px 12px", borderRadius: "6px", border: "1px solid #cbd5e1" }}
                  required
                >
                  <option value="">— Choose receiving doctor —</option>
                  {data.doctors
                    .filter((d) => d.id !== (data.selectedDoctorId ?? data.activeDoctor.id))
                    .map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name} {d.specialty ? `(${d.specialty})` : ""}
                      </option>
                    ))}
                </select>
              </label>

              <label style={{ display: "block", fontSize: "13px", fontWeight: 600 }}>
                Transfer Note / Handover Clinical Summary
                <textarea
                  rows={3}
                  value={transferNotes}
                  onChange={(e) => setTransferNotes(e.target.value)}
                  placeholder="e.g. Completed initial scaling; transferring for root canal evaluation."
                  style={{ width: "100%", marginTop: "6px", padding: "8px 12px", borderRadius: "6px", border: "1px solid #cbd5e1" }}
                />
              </label>
            </div>

            <div className="doc-modal-footer">
              <button
                type="button"
                className="doc-modal-cancel-btn"
                onClick={() => {
                  setTransferModalOpen(false);
                  setTransferTargetItem(null);
                }}
                disabled={transferring}
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!transferDoctorId || transferring}
                onClick={() => void handleTransferSubmit()}
                className="doc-modal-submit-btn"
              >
                {transferring ? "Transferring…" : "Confirm Doctor Transfer ➔"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* IN-DASHBOARD PATIENT CLINICAL PROFILE MODAL */}
      {profileModalOpen && (
        <div className="doc-profile-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="doc-profile-modal-title">
          <div className="doc-profile-modal-dialog">
            <div className="doc-profile-modal-header">
              <div className="doc-profile-modal-title">
                <div className="doc-profile-avatar-badge">
                  <User size={20} />
                </div>
                <div>
                  <h3 id="doc-profile-modal-title">
                    {activeProfileItem?.patientName ?? "Patient Profile"}
                    {activeProfileItem?.patientNumber && (
                      <span className="doc-profile-number-badge">{activeProfileItem.patientNumber}</span>
                    )}
                  </h3>
                  <p>
                    Chairside clinical profile, previous consultations, dental treatments, and prescriptions.
                  </p>
                </div>
              </div>

              <div className="doc-profile-header-actions">
                {activeProfileItem && (
                  <button
                    type="button"
                    className="btn-profile-chairside-consult"
                    onClick={() => {
                      const item = activeProfileItem;
                      setProfileModalOpen(false);
                      openConsultation(item);
                    }}
                    title="Open consultation and prescribe for this patient"
                  >
                    <Camera size={14} />
                    <span>Consult &amp; Prescribe</span>
                  </button>
                )}

                <button
                  type="button"
                  className="doc-profile-close-btn"
                  onClick={() => setProfileModalOpen(false)}
                  aria-label="Close profile modal"
                  title="Close Profile (Esc)"
                >
                  <X size={20} />
                </button>
              </div>
            </div>

            <div className="doc-profile-modal-content">
              {profileLoading ? (
                <div className="doc-profile-loading-state">
                  <div className="doc-profile-spinner" />
                  <p>Loading patient clinical profile and history...</p>
                </div>
              ) : profileError ? (
                <div className="doc-profile-error-banner" role="alert">
                  <AlertTriangle size={18} />
                  <span>{profileError}</span>
                </div>
              ) : profileData ? (
                <div className="doc-profile-view-wrap">
                  <PatientProfileView data={profileData} />
                </div>
              ) : null}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
