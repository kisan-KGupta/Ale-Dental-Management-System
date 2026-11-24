"use client";

import { useState } from "react";
import {
  X,
  TestTube,
  FlaskConical,
  ShieldCheck,
  Printer,
  CheckCircle2,
  Clock,
  Tag,
  AlertTriangle,
  User,
  Building2,
  Stethoscope,
  Calendar,
  FileText,
  Send,
} from "lucide-react";
import type { LabOrderItem } from "./live-lab-workspace";
import type { SpecimenLabelData } from "./lab-specimen-label-print";
import { SendPatientNotificationModal } from "./send-patient-notification-modal";
import "./lab-order-detail-modal.css";

interface LabOrderDetailModalProps {
  order: LabOrderItem;
  onClose: () => void;
  onStatusChange: (orderId: string, status: string, customSampleType?: string) => Promise<void>;
  onSaveResult: (itemId: string, value: string, flag: string | null) => Promise<void>;
  onPrintLabel: (data: SpecimenLabelData) => void;
  canCollect: boolean;
  canResult: boolean;
  canVerify: boolean;
  canRelease: boolean;
  busy: boolean;
}

const LIFECYCLE_STEPS = [
  { key: "REQUESTED", label: "1. Order Received", icon: Clock },
  { key: "SAMPLE_COLLECTED", label: "2. Sample Collected", icon: TestTube },
  { key: "IN_PROGRESS", label: "3. Result Entry", icon: FlaskConical },
  { key: "VERIFIED", label: "4. Verification", icon: ShieldCheck },
  { key: "RELEASED", label: "5. Report Released", icon: CheckCircle2 },
];

export function LabOrderDetailModal({
  order,
  onClose,
  onStatusChange,
  onSaveResult,
  onPrintLabel,
  canCollect,
  canResult,
  canVerify,
  canRelease,
  busy,
}: LabOrderDetailModalProps) {
  const [selectedItemId, setSelectedItemId] = useState<string>(order.items[0]?.id ?? "");
  const [resultVal, setResultVal] = useState<string>("");
  const [resultFlag, setResultFlag] = useState<string>("");
  const [sampleTypeInput, setSampleTypeInput] = useState<string>(order.sampleType || "");
  const [savingResult, setSavingResult] = useState(false);
  const [notifyPatientOpen, setNotifyPatientOpen] = useState(false);

  // Map order status to numeric step index (0 to 4)
  const getStepIndex = (status: string) => {
    switch (status) {
      case "REQUESTED":
        return 0;
      case "SAMPLE_COLLECTED":
        return 1;
      case "IN_PROGRESS":
      case "RESULTS_ENTERED":
        return 2;
      case "VERIFIED":
        return 3;
      case "RELEASED":
        return 4;
      default:
        return 0;
    }
  };

  const currentStep = getStepIndex(order.status);

  async function handleQuickResultSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedItemId || !resultVal.trim()) return;
    setSavingResult(true);
    try {
      await onSaveResult(selectedItemId, resultVal.trim(), resultFlag || null);
      setResultVal("");
      setResultFlag("");
    } finally {
      setSavingResult(false);
    }
  }

  const selectedItem = order.items.find((it) => it.id === selectedItemId);

  return (
    <div className="lab-modal-overlay" role="dialog" aria-modal="true" aria-labelledby="lab-order-title">
      <div className="lab-modal-container">
        {/* Header */}
        <div className="lab-modal-header">
          <div className="lab-modal-title-group">
            <span className="lab-modal-badge">PATHOLOGY & LAB WORKFLOW</span>
            <h2 id="lab-order-title" className="lab-modal-title">
              Order {order.reference}
            </h2>
          </div>
          <div className="lab-modal-header-actions">
            <span className={`status-pill ${order.status.toLowerCase()}`}>
              {order.status.replace("_", " ")}
            </span>
            <button
              type="button"
              className="lab-modal-close-btn"
              onClick={onClose}
              aria-label="Close lab order details"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* 5-Step MediMaster Lifecycle Progress Bar */}
        <div className="lab-lifecycle-bar-card">
          <div className="lab-lifecycle-steps">
            {LIFECYCLE_STEPS.map((step, idx) => {
              const isCompleted = idx < currentStep;
              const isCurrent = idx === currentStep;
              const StepIcon = step.icon;
              return (
                <div
                  key={step.key}
                  className={`lab-lifecycle-step ${isCompleted ? "completed" : ""} ${
                    isCurrent ? "active" : ""
                  }`}
                >
                  <div className="step-circle">
                    {isCompleted ? <CheckCircle2 size={16} /> : <StepIcon size={16} />}
                  </div>
                  <span className="step-label">{step.label}</span>
                  {idx < LIFECYCLE_STEPS.length - 1 && <div className="step-connector" />}
                </div>
              );
            })}
          </div>
        </div>

        {/* Modal Scrollable Body */}
        <div className="lab-modal-body">
          {/* Context Overview Grid */}
          <div className="lab-context-grid">
            <div className="context-item">
              <span className="context-label">
                <User size={13} /> Patient Details
              </span>
              <strong className="context-val">{order.patientName}</strong>
              <small className="context-sub">ID: {order.patientId}</small>
            </div>

            <div className="context-item">
              <span className="context-label">
                <Stethoscope size={13} /> Referring Doctor
              </span>
              <strong className="context-val">{order.referringDoctorName}</strong>
              <small className="context-sub">Consultant Clinician</small>
            </div>

            <div className="context-item">
              <span className="context-label">
                <Calendar size={13} /> Requested At
              </span>
              <strong className="context-val">
                {new Date(order.requestedAt).toLocaleDateString("en-NP")}
              </strong>
              <small className="context-sub">
                {new Date(order.requestedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
              </small>
            </div>

            <div className="context-item">
              <span className="context-label">
                <TestTube size={13} /> Specimen / Sample
              </span>
              <strong className="context-val">{order.sampleType || "Not recorded yet"}</strong>
              <small className="context-sub">
                {order.plannedCollectionDate ? `Target: ${order.plannedCollectionDate}` : "Routine Priority"}
              </small>
            </div>
          </div>

          {order.notes && (
            <div className="lab-clinical-note-box">
              <FileText size={15} />
              <div>
                <strong>Clinical Indications / Instructions:</strong>
                <p>{order.notes}</p>
              </div>
            </div>
          )}

          {/* Tests Ordered and Results Section */}
          <div className="lab-tests-section">
            <div className="section-head-row">
              <h3>Tests Ordered ({order.items.length})</h3>
              <button
                type="button"
                className="button button-outline button-small"
                onClick={() =>
                  onPrintLabel({
                    voucherNo: order.reference,
                    miti: new Date(order.requestedAt).toLocaleDateString("en-NP"),
                    patientName: order.patientName,
                    patientNumber: order.patientNumber || "—",
                    age: "—",
                    gender: "—",
                    sampleType: order.sampleType || "—",
                    tests: order.items.map((i) => i.testName),
                    referredBy: order.referringDoctorName,
                  })
                }
              >
                <Tag size={14} /> Print Specimen Tube Label
              </button>
            </div>

            <div className="lab-table-wrap">
              <table className="lab-table">
                <thead>
                  <tr>
                    <th>Test Name</th>
                    <th>Department</th>
                    <th>Latest Result</th>
                    <th>Flag / Status</th>
                    <th>Revision</th>
                  </tr>
                </thead>
                <tbody>
                  {order.items.map((it) => {
                    const isSelected = it.id === selectedItemId;
                    return (
                      <tr
                        key={it.id}
                        className={isSelected ? "selected-row" : ""}
                        onClick={() => setSelectedItemId(it.id)}
                        style={{ cursor: "pointer" }}
                      >
                        <td>
                          <strong>{it.testName}</strong>
                        </td>
                        <td>{it.department}</td>
                        <td>
                          {it.latestResult ? (
                            <span className="result-val-pill">{it.latestResult.value}</span>
                          ) : (
                            <span className="awaiting">Pending Entry</span>
                          )}
                        </td>
                        <td>
                          {it.latestResult?.flag ? (
                            <span className={`flag-badge ${it.latestResult.flag.toLowerCase()}`}>
                              {it.latestResult.flag}
                            </span>
                          ) : it.latestResult ? (
                            <span className="flag-badge normal">NORMAL</span>
                          ) : (
                            "—"
                          )}
                        </td>
                        <td>{it.latestResult ? `rev ${it.latestResult.revision}` : "0"}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Quick Result Entry Panel if authorized and in processing state */}
            {canResult && ["SAMPLE_COLLECTED", "IN_PROGRESS", "RESULTS_ENTERED"].includes(order.status) && (
              <form onSubmit={handleQuickResultSubmit} className="quick-result-entry-form">
                <div className="entry-title-row">
                  <FlaskConical size={16} />
                  <strong>Result Entry for: {selectedItem?.testName || "Selected Test"}</strong>
                </div>
                <div className="entry-fields-row">
                  <div className="field-group flex-2">
                    <label>Observed Result Value *</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. 14.2 g/dL, Reactive, Negative, 120 mg/dL"
                      value={resultVal}
                      onChange={(e) => setResultVal(e.target.value)}
                    />
                  </div>

                  <div className="field-group flex-1">
                    <label>Clinical Flag</label>
                    <select value={resultFlag} onChange={(e) => setResultFlag(e.target.value)}>
                      <option value="">Normal / Unflagged</option>
                      <option value="HIGH">HIGH (H)</option>
                      <option value="LOW">LOW (L)</option>
                      <option value="ABNORMAL">ABNORMAL (A)</option>
                      <option value="CRITICAL">CRITICAL (*)</option>
                    </select>
                  </div>

                  <button
                    type="submit"
                    disabled={savingResult || busy}
                    className="button button-primary entry-submit-btn"
                  >
                    {savingResult ? "Saving…" : "Save Result"}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>

        {/* Modal Action Bar (Context-aware lifecycle transitions) */}
        <div className="lab-modal-footer">
          <div className="footer-left">
            <small>
              Step {currentStep + 1} of 5 · Current Status: <strong>{order.status.replace("_", " ")}</strong>
            </small>
          </div>

          <div className="footer-right">
            {/* Step 1: Start Test directly from REQUESTED or SAMPLE_COLLECTED */}
            {(order.status === "REQUESTED" || order.status === "SAMPLE_COLLECTED") && canResult && (
              <button
                type="button"
                disabled={busy}
                className="button button-primary"
                onClick={() => onStatusChange(order.id, "IN_PROGRESS")}
              >
                <FlaskConical size={16} /> Start Test
              </button>
            )}

            {/* Step 1 -> 2: Record Sample Collection */}
            {order.status === "REQUESTED" && canCollect && (
              <div className="sample-collect-action-group">
                <input
                  type="text"
                  placeholder="Sample Type (e.g. EDTA Blood, Swab)"
                  value={sampleTypeInput}
                  onChange={(e) => setSampleTypeInput(e.target.value)}
                  className="sample-type-input"
                />
                <button
                  type="button"
                  disabled={busy}
                  className="button button-outline"
                  onClick={() =>
                    onStatusChange(order.id, "SAMPLE_COLLECTED", sampleTypeInput || undefined)
                  }
                >
                  <TestTube size={16} /> Sample Collected
                </button>
              </div>
            )}

            {/* Finalize and Complete Result directly for Reception */}
            {["IN_PROGRESS", "RESULTS_ENTERED", "VERIFIED"].includes(order.status) && canResult && (
              <button
                type="button"
                disabled={busy}
                className="button button-primary"
                style={{ background: "#059669", color: "#ffffff" }}
                onClick={() => onStatusChange(order.id, "RELEASED")}
              >
                <CheckCircle2 size={16} /> Submit &amp; Finalize Result
              </button>
            )}

            {/* Step 4: Verification Sign-off */}
            {["RESULTS_ENTERED", "IN_PROGRESS"].includes(order.status) && canVerify && (
              <button
                type="button"
                disabled={busy}
                className="button button-primary"
                style={{ background: "#059669" }}
                onClick={() => onStatusChange(order.id, "VERIFIED")}
              >
                <ShieldCheck size={16} /> Authorize & Sign-Off Results
              </button>
            )}

            {/* Step 5: Release Report */}
            {order.status === "VERIFIED" && canRelease && (
              <button
                type="button"
                disabled={busy}
                className="button button-primary"
                style={{ background: "#047857" }}
                onClick={() => onStatusChange(order.id, "RELEASED")}
              >
                <CheckCircle2 size={16} /> Release Official Diagnostic Report
              </button>
            )}

            {/* Official Report Print if Released */}
            {order.status === "RELEASED" && (
              <button
                type="button"
                className="button button-primary"
                onClick={() => window.print()}
              >
                <Printer size={16} /> Print Official Lab Report
              </button>
            )}

            {["RESULTS_ENTERED", "VERIFIED", "RELEASED"].includes(order.status) && (
              <button
                type="button"
                className="button button-outline"
                style={{ borderColor: "#15803d", color: "#15803d", background: "#f0fdf4" }}
                onClick={() => setNotifyPatientOpen(true)}
                title="Send notification to patient that laboratory test results are ready"
              >
                <Send size={15} /> Notify Patient
              </button>
            )}

            <button type="button" className="button button-outline" onClick={onClose}>
              Close
            </button>
          </div>
        </div>
      </div>

      {notifyPatientOpen && (
        <SendPatientNotificationModal
          patient={{
            id: order.patientId,
            patientNumber: order.patientNumber ?? undefined,
            name: order.patientName,
          }}
          branchId={order.branchId || "B1"}
          defaultTemplate="LAB_READY"
          relatedType="labOrder"
          relatedId={order.id}
          onClose={() => setNotifyPatientOpen(false)}
        />
      )}
    </div>
  );
}
