"use client";
import {formatDate as displayBs} from "@/lib/dates";
import {BsDate} from "@/components/bs-date";


import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  Stethoscope,
  Calendar,
  CheckCircle2,
  Clock,
  Building2,
  FileText,
  ClipboardList,
  Pill,
  CalendarPlus,
  Microscope,
  Receipt,
  User,
  ArrowRight,
} from "lucide-react";
import { LiveClinicalNotes } from "./live-clinical-notes";
import { LiveTreatmentPlans } from "./live-treatment-plans";
import { LivePrescriptions } from "./live-prescriptions";
import { LiveFollowUps } from "./live-follow-ups";
import { LiveDiagnostics } from "./live-diagnostics";
import "./live-patients.css";
import "./live-appointments.css";
import "./live-visits-station.css";

type Branch = { id: string; code: string; name: string };
type Visit = {
  id: string;
  branchId: string;
  branchName: string;
  patientId: string;
  patientNumber: string;
  doctorId: string;
  patientName: string;
  doctorName: string;
  appointmentId: string | null;
  date: string;
  startTime: string | null;
  endTime: string | null;
  status: "CHECKED_IN" | "IN_PROGRESS" | "COMPLETED";
  startedAt: string | null;
  completedAt: string | null;
};

type ClinicalTab = "notes" | "plans" | "rx" | "followups" | "diagnostics";

export function LiveVisits({
  branches,
  initialBranchId,
  initialDate,
  patientId,
  initialVisitId,
  initialVisits,
  canWrite,
  canPrescribe,
  canReadBilling,
  currentStaffProfileId,
  isCentral,
}: {
  branches: Branch[];
  initialBranchId: string;
  initialDate: string;
  patientId: string;
  initialVisitId: string;
  initialVisits: Visit[];
  canWrite: boolean;
  canPrescribe: boolean;
  canReadBilling: boolean;
  currentStaffProfileId: string | null;
  isCentral: boolean;
  navigationPermissions: string[];
}) {
  const router = useRouter();
  const [branchId, setBranchId] = useState(initialBranchId);
  const [date, setDate] = useState(initialDate);
  const [visits, setVisits] = useState(initialVisits);
  const [selectedId, setSelectedId] = useState(initialVisitId || (initialVisits[0]?.id ?? ""));
  const [activeTab, setActiveTab] = useState<ClinicalTab>("notes");
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const selected = visits.find((visit) => visit.id === selectedId);

  async function refresh(nextBranch = branchId, nextDate = date) {
    setLoading(true);
    setError("");
    try {
      const query = new URLSearchParams();
      if (nextBranch) query.set("branchId", nextBranch);
      if (nextDate) query.set("date", nextDate);
      if (patientId) query.set("patientId", patientId);
      const response = await fetch(`/api/visits?${query}`, { cache: "no-store" });
      if (response.status === 401) {
        router.replace("/login");
        return;
      }
      const body = (await response.json()) as { visits?: Visit[]; error?: string };
      if (!response.ok) throw new Error(body.error ?? "Visits could not be loaded.");
      setVisits(body.visits ?? []);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Visits could not be loaded.");
    } finally {
      setLoading(false);
    }
  }

  async function update(action: "start" | "complete") {
    if (!selected) return;
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch(`/api/visits/${selected.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      if (response.status === 401) {
        router.replace("/login");
        return;
      }
      const body = (await response.json()) as { visit?: Visit; error?: string };
      if (!response.ok) throw new Error(body.error ?? "Visit could not be updated.");
      setNotice(action === "start" ? "Chairside visit started." : "Chairside visit completed.");
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Visit could not be updated.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="visits-station-layout">
      {/* LEFT COLUMN: VISITS QUEUE */}
      <section className="visits-queue-card" aria-label="Checked-in patient queue">
        <div className="visits-queue-header">
          <h2>Clinical Queue ({visits.length})</h2>
          <button
            type="button"
            className="button button-outline button-small"
            disabled={loading}
            onClick={() => void refresh()}
          >
            {loading ? "…" : "Refresh"}
          </button>
        </div>

        <div className="visits-filter-row">
          {isCentral && (
            <label>
              Branch
              <select
                value={branchId}
                onChange={(event) => {
                  setBranchId(event.target.value);
                  void refresh(event.target.value, date);
                }}
              >
                <option value="">All branches</option>
                {branches.map((branch) => (
                  <option key={branch.id} value={branch.id}>
                    {branch.name}
                  </option>
                ))}
              </select>
            </label>
          )}

          <label>
            Date in Nepal
            <BsDate
              type="date"
              value={date}
              onChange={(event) => {
                setDate(event.target.value);
                void refresh(branchId, event.target.value);
              }}
            />
          </label>
        </div>

        {error && (
          <div className="live-patients-error" role="alert">
            {error}
          </div>
        )}
        {notice && (
          <div className="live-patients-notice" role="status">
            {notice}
          </div>
        )}

        <div className="visits-queue-list">
          {visits.length === 0 ? (
            <p className="empty-notice" style={{ textAlign: "center", padding: "20px 0" }}>
              No patient visits logged for this date.
            </p>
          ) : (
            visits.map((v) => {
              const isSelected = v.id === selectedId;
              return (
                <div
                  key={v.id}
                  className={`visit-card-item ${isSelected ? "active" : ""}`}
                  onClick={() => setSelectedId(v.id)}
                >
                  <div className="vci-top">
                    <h3 className="vci-patient-name">{v.patientName}</h3>
                    <span className="vci-id">{v.patientNumber}</span>
                  </div>
                  <div className="vci-meta">
                    <span>
                      👨‍⚕️ {v.doctorName} · {v.branchName}
                    </span>
                    <span>
                      🕒 {v.startTime ? `${v.startTime} - ${v.endTime}` : "Walk-in Queue"}
                    </span>
                  </div>
                  <div>
                    <span className={`status-pill ${v.status.toLowerCase()}`}>
                      {v.status.replace("_", " ")}
                    </span>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </section>

      {/* RIGHT COLUMN: ACTIVE CHAIRSIDE CONSULTATION STATION */}
      <section className="chairside-station-card" aria-label="Chairside consultation station">
        {selected ? (
          <>
            {/* Top Patient Banner */}
            <div className="cs-banner">
              <div className="cs-patient-info">
                <div className="cs-avatar">
                  {selected.patientName.charAt(0).toUpperCase()}
                </div>
                <div className="cs-details">
                  <h2>
                    {selected.patientName}{" "}
                    <span className="vci-id" style={{ fontSize: "13px" }}>
                      {selected.patientNumber}
                    </span>
                  </h2>
                  <p>
                    👨‍⚕️ Attending: <strong>{selected.doctorName}</strong> · 📍{" "}
                    <strong>{selected.branchName}</strong> · 📅 {displayBs(selected.date)}
                  </p>
                </div>
              </div>

              <div className="cs-actions">
                <span className={`status-pill ${selected.status.toLowerCase()}`}>
                  {selected.status.replace("_", " ")}
                </span>

                {canWrite && selected.status === "CHECKED_IN" && (
                  <button
                    type="button"
                    className="button button-primary"
                    disabled={saving}
                    onClick={() => void update("start")}
                  >
                    <Stethoscope size={15} /> {saving ? "Starting…" : "Start Visit"}
                  </button>
                )}

                {canWrite && selected.status === "IN_PROGRESS" && (
                  <button
                    type="button"
                    className="button button-primary"
                    style={{ background: "#059669" }}
                    disabled={saving}
                    onClick={() => void update("complete")}
                  >
                    <CheckCircle2 size={15} /> {saving ? "Completing…" : "Complete Visit"}
                  </button>
                )}

                {canReadBilling && (
                  <Link
                    href={`/app/live-billing?branchId=${encodeURIComponent(
                      selected.branchId
                    )}&visitId=${encodeURIComponent(selected.id)}`}
                    className="button button-outline"
                    title="Open billing counter for this visit"
                  >
                    <Receipt size={14} /> Bill Procedures
                  </Link>
                )}
              </div>
            </div>

            {/* Clinical Tabs Navigation */}
            <div className="cs-tabs-nav" role="tablist" aria-label="Clinical Stations">
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "notes"}
                className={`cs-tab-btn ${activeTab === "notes" ? "active" : ""}`}
                onClick={() => setActiveTab("notes")}
              >
                <FileText size={15} />
                <span>Clinical Notes (SOAP)</span>
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "plans"}
                className={`cs-tab-btn ${activeTab === "plans" ? "active" : ""}`}
                onClick={() => setActiveTab("plans")}
              >
                <ClipboardList size={15} />
                <span>Treatment Plans</span>
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "rx"}
                className={`cs-tab-btn ${activeTab === "rx" ? "active" : ""}`}
                onClick={() => setActiveTab("rx")}
              >
                <Pill size={15} />
                <span>Prescriptions & Medications</span>
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "followups"}
                className={`cs-tab-btn ${activeTab === "followups" ? "active" : ""}`}
                onClick={() => setActiveTab("followups")}
              >
                <CalendarPlus size={15} />
                <span>Follow-ups</span>
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "diagnostics"}
                className={`cs-tab-btn ${activeTab === "diagnostics" ? "active" : ""}`}
                onClick={() => setActiveTab("diagnostics")}
              >
                <Microscope size={15} />
                <span>Diagnostics & Labs</span>
              </button>
            </div>

            {/* Tab Contents */}
            <div className="cs-tab-content">
              {activeTab === "notes" && (
                <LiveClinicalNotes key={selected.id} visitId={selected.id} canWrite={canWrite} />
              )}
              {activeTab === "plans" && (
                <LiveTreatmentPlans
                  key={`plan-${selected.id}`}
                  visitId={selected.id}
                  canWrite={canWrite}
                />
              )}
              {activeTab === "rx" && (
                <LivePrescriptions
                  key={`rx-${selected.id}`}
                  visitId={selected.id}
                  visit={{
                    branchName: selected.branchName,
                    patientName: selected.patientName,
                    patientNumber: selected.patientNumber,
                    date: selected.date,
                  }}
                  canPrescribe={
                    canPrescribe &&
                    (isCentral || currentStaffProfileId === selected.doctorId)
                  }
                />
              )}
              {activeTab === "followups" && (
                <LiveFollowUps
                  key={`follow-${selected.id}`}
                  visitId={selected.id}
                  canWrite={canWrite}
                />
              )}
              {activeTab === "diagnostics" && (
                <LiveDiagnostics
                  key={`diagnostic-${selected.id}`}
                  visitId={selected.id}
                  canWrite={canWrite}
                />
              )}
            </div>
          </>
        ) : (
          <div style={{ textAlign: "center", padding: "60px 20px" }}>
            <User size={36} style={{ color: "#94a3b8", marginBottom: "12px" }} />
            <h3 style={{ margin: "0 0 6px", color: "#1e293b" }}>No Visit Selected</h3>
            <p style={{ color: "#64748b", margin: 0 }}>
              Select a checked-in patient from the left queue to open their chairside consultation station.
            </p>
          </div>
        )}
      </section>
    </div>
  );
}
