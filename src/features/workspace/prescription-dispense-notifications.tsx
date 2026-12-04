"use client";

import Link from "next/link";
import { createPortal } from "react-dom";
import { useEffect, useRef, useState, useCallback } from "react";
import {
  Pill,
  CheckCircle2,
  X,
  RefreshCw,
  Image as ImageIcon,
  User,
  Clock,
  Check,
  AlertCircle,
  ExternalLink,
  ZoomIn,
  Printer,
  ChevronRight,
  Plus,
  Trash2,
  FlaskConical,
  ReceiptText,
  Stethoscope,
  Phone,
  FileText,
  Send,
} from "lucide-react";
import "./prescription-dispense-notifications.css";

export type DispenseMedicine = {
  id?: string;
  name: string;
  dosage: string;
  frequency: string;
  duration: string;
  instructions?: string | null;
  quantity?: number;
};

export type PrescriptionDispenseItem = {
  id: string;
  prescriptionId: string;
  visitId: string;
  patientId: string;
  patientNumber: string;
  patientName: string;
  phone: string | null;
  age: number | null;
  gender: string | null;
  branchId: string;
  branchName: string;
  doctorId: string;
  doctorName: string;
  createdAt: string;
  cardPhotoUrl?: string | null;
  cardPhotoName?: string | null;
  cardPhotoCaption?: string | null;
  medicines: DispenseMedicine[];
  clinicalNotes?: string | null;
  status: "PENDING_DISPENSE" | "DISPENSED" | "CANCELLED";
  dispensedAt?: string | null;
  dispensedBy?: string | null;
  dispensingNotes?: string | null;
};

export function broadcastDispenseChange() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event("prescription-dispense-changed"));
    try {
      const channel = new BroadcastChannel("ale_dental_dispense_channel");
      channel.postMessage({ type: "DISPENSE_UPDATED", timestamp: Date.now() });
      channel.close();
    } catch {
      // BroadcastChannel optional fallback
    }
  }
}

export function usePrescriptionDispense(branchId?: string) {
  const [items, setItems] = useState<PrescriptionDispenseItem[]>([]);
  const [pendingCount, setPendingCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [announcement, setAnnouncement] = useState<PrescriptionDispenseItem | null>(null);
  const seenIds = useRef<Set<string>>(new Set());
  const initialized = useRef(false);

  const refresh = useCallback(async () => {
    try {
      const query = new URLSearchParams();
      if (branchId) query.set("branchId", branchId);
      const res = await fetch(`/api/prescriptions/dispense?${query.toString()}`, {
        cache: "no-store",
      });
      if (!res.ok) throw new Error("Could not fetch dispense queue.");
      const data = await res.json();
      const fetchedItems: PrescriptionDispenseItem[] = data.items || [];
      const pending = fetchedItems.filter((it) => it.status === "PENDING_DISPENSE");

      // Check if a new pending item arrived that wasn't seen before
      if (initialized.current) {
        const newlyArrived = pending.find((it) => !seenIds.current.has(it.id));
        if (newlyArrived) {
          setAnnouncement(newlyArrived);
        }
      }

      initialized.current = true;
      seenIds.current = new Set(fetchedItems.map((it) => it.id));
      setItems(fetchedItems);
      setPendingCount(pending.length);
      setError("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error loading dispense queue.");
    } finally {
      setLoading(false);
    }
  }, [branchId]);

  useEffect(() => {
    void refresh();
    const interval = window.setInterval(() => void refresh(), 10000);

    const onEvent = () => void refresh();
    window.addEventListener("prescription-dispense-changed", onEvent);

    let channel: BroadcastChannel | null = null;
    try {
      channel = new BroadcastChannel("ale_dental_dispense_channel");
      channel.onmessage = () => void refresh();
    } catch {
      // Ignore
    }

    return () => {
      window.clearInterval(interval);
      window.removeEventListener("prescription-dispense-changed", onEvent);
      if (channel) channel.close();
    };
  }, [refresh]);

  return {
    items,
    pendingCount,
    loading,
    error,
    announcement,
    dismissAnnouncement: () => setAnnouncement(null),
    refresh,
  };
}

export function PrescriptionNotificationBell({ branchId }: { branchId?: string }) {
  const { items, pendingCount, loading, announcement, dismissAnnouncement, refresh } =
    usePrescriptionDispense(branchId);
  const [popoverOpen, setPopoverOpen] = useState(false);
  const [selectedItemForDispense, setSelectedItemForDispense] = useState<PrescriptionDispenseItem | null>(null);
  const bellRef = useRef<HTMLDivElement>(null);

  // Close popover on outside click
  useEffect(() => {
    if (!popoverOpen) return;
    function handlePointer(e: PointerEvent) {
      if (!bellRef.current?.contains(e.target as Node)) {
        setPopoverOpen(false);
      }
    }
    document.addEventListener("pointerdown", handlePointer);
    return () => document.removeEventListener("pointerdown", handlePointer);
  }, [popoverOpen]);

  const pendingItems = items.filter((it) => it.status === "PENDING_DISPENSE");

  return (
    <>
      <div className="dispense-bell-wrapper" ref={bellRef}>
        <button
          type="button"
          className={`dispense-bell-btn ${pendingCount > 0 ? "has-pending" : ""}`}
          aria-label={`Prescriptions & Pharmacy Dispense, ${pendingCount} pending`}
          aria-expanded={popoverOpen}
          onClick={() => setPopoverOpen(!popoverOpen)}
          title="Medicine Dispensing Queue & Doctor Card Photos"
        >
          <Pill size={18} />
          {pendingCount > 0 && (
            <span className="dispense-badge-count">{pendingCount > 99 ? "99+" : pendingCount}</span>
          )}
        </button>

        {/* Floating Real-time Alert Toast when a doctor submits */}
        {!popoverOpen && announcement && createPortal(
          <div className="dispense-toast-alert" role="alert">
            <div className="toast-icon">
              <Pill size={18} />
            </div>
            <div className="toast-body">
              <strong>Prescription photo received</strong>
              <p>
                <strong>{announcement.patientName}</strong> ({announcement.patientNumber}) · Dr. {announcement.doctorName}
              </p>
              <div className="toast-meta">
                <span><ImageIcon size={12} style={{ display: "inline", verticalAlign: "-2px" }} /> Card Photo Available</span>
                <span>· {announcement.medicines.length} Medicines</span>
              </div>
            </div>
            <div className="toast-actions">
              <button
                type="button"
                className="toast-action-btn"
                onClick={() => {
                  setSelectedItemForDispense(announcement);
                  dismissAnnouncement();
                }}
              >
                Review prescription
              </button>
              <button
                type="button"
                className="toast-close-btn"
                aria-label="Dismiss alert"
                onClick={dismissAnnouncement}
              >
                <X size={15} />
              </button>
            </div>
          </div>, document.body
        )}

        {/* Popover list of pending prescriptions */}
        {popoverOpen && (
          <div className="dispense-popover-panel" role="region" aria-label="Prescriptions waiting for medicine dispensing">
            <div className="dispense-popover-header">
              <div className="header-title">
                <Pill size={16} className="text-orange" />
                <h3>Pharmacy &amp; Medicine Dispensing</h3>
              </div>
              <button
                type="button"
                className="popover-refresh-btn"
                aria-label="Refresh dispense list"
                onClick={refresh}
              >
                <RefreshCw size={14} />
              </button>
            </div>

            <p className="dispense-popover-subtitle">
              {pendingCount === 0
                ? "No prescriptions waiting for dispensing."
                : `${pendingCount} patient prescription${pendingCount > 1 ? "s" : ""} ready for dispensing.`}
            </p>

            <div className="dispense-popover-list">
              {loading ? (
                <p className="dispense-empty-note">Checking pharmacy queue…</p>
              ) : pendingItems.length === 0 ? (
                <div className="dispense-all-caught-up">
                  <CheckCircle2 size={24} className="text-emerald" />
                  <p>All prescribed medicines have been dispensed!</p>
                </div>
              ) : (
                pendingItems.map((item) => (
                  <div
                    key={item.id}
                    className="dispense-popover-item"
                    onClick={() => {
                      setSelectedItemForDispense(item);
                      setPopoverOpen(false);
                    }}
                    role="button"
                    tabIndex={0}
                  >
                    <div className="popover-item-left">
                      <div className="popover-item-name">
                        <strong>{item.patientName}</strong>
                        <span className="popover-id-pill">{item.patientNumber}</span>
                      </div>
                      <div className="popover-item-meta">
                        <span>{item.doctorName}</span>
                        <span>· {item.medicines.length} medicines</span>
                      </div>
                      {item.cardPhotoUrl && (
                        <span className="popover-card-attached-chip">
                          <ImageIcon size={11} />
                          <span>Card photo attached</span>
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      className="popover-dispense-btn"
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedItemForDispense(item);
                        setPopoverOpen(false);
                      }}
                    >
                      <span>Dispense</span>
                      <ChevronRight size={14} />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </div>

      {/* FULL DISPENSE MODAL */}
      {selectedItemForDispense && (
        <PrescriptionDispenseModal
          item={selectedItemForDispense}
          onClose={() => setSelectedItemForDispense(null)}
          onDispensed={() => {
            setSelectedItemForDispense(null);
            void refresh();
            broadcastDispenseChange();
          }}
        />
      )}
    </>
  );
}

export function PrescriptionDispenseModal({
  item,
  onClose,
  onDispensed,
}: {
  item: PrescriptionDispenseItem;
  onClose: () => void;
  onDispensed?: () => void;
}) {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");
  const dialogRef = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = dialogRef.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);
  const [dispensingStaff, setDispensingStaff] = useState("Receptionist");
  const [dispensingNotes, setDispensingNotes] = useState("");
  const [checkedMeds, setCheckedMeds] = useState<Record<number, boolean>>(() => Object.fromEntries(item.medicines.map((_, index) => [index, true])));
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);

  // Reception Medicine Transcription & Update State
  const [medsList, setMedsList] = useState<DispenseMedicine[]>(item.medicines || []);
  const [savingMeds, setSavingMeds] = useState(false);
  const [medsSavedNotice, setMedsSavedNotice] = useState("");

  // Reception Lab Request State
  const [showLabSection, setShowLabSection] = useState(false);
  const [availableLabTests, setAvailableLabTests] = useState<{ id: string; name: string; department?: string }[]>([]);
  const [selectedLabTestId, setSelectedLabTestId] = useState("");
  const [labNotes, setLabNotes] = useState("");
  const [labOrderSubmitting, setLabOrderSubmitting] = useState(false);
  const [labOrderNotice, setLabOrderNotice] = useState("");

  useEffect(() => {
    async function loadLabOptions() {
      try {
        const res = await fetch(`/api/lab/orders/options?branchId=${encodeURIComponent(item.branchId)}`);
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data.tests)) {
            setAvailableLabTests(data.tests);
            if (data.tests.length > 0) setSelectedLabTestId(data.tests[0].id);
          }
        }
      } catch {
        // Fallback or ignore
      }
    }
    void loadLabOptions();
  }, [item.branchId]);

  async function handleSaveMeds() {
    setSavingMeds(true);
    setMedsSavedNotice("");
    setError("");
    try {
      const res = await fetch("/api/prescriptions/dispense", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: item.id,
          action: "update_medicines",
          medicines: medsList,
        }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || "Failed to update medicines.");
      setMedsSavedNotice("Medicine records updated and saved!");
      broadcastDispenseChange();
      setTimeout(() => setMedsSavedNotice(""), 4000);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error saving medicine changes.");
    } finally {
      setSavingMeds(false);
    }
  }

  async function handleCreateLabOrder() {
    if (!selectedLabTestId) return;
    setLabOrderSubmitting(true);
    setLabOrderNotice("");
    setError("");
    try {
      const res = await fetch("/api/lab/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          idempotencyKey: crypto.randomUUID(),
          branchId: item.branchId,
          patientId: item.patientId,
          referringDoctorId: item.doctorId,
          visitId: item.visitId || undefined,
          testIds: [selectedLabTestId],
          notes: labNotes || undefined,
        }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || "Could not create lab request.");
      setLabOrderNotice(`Lab test requested successfully! Sent to Lab Technician dashboard (Ref: ${body.order?.reference ?? "OK"}).`);
      setTimeout(() => setLabOrderNotice(""), 6000);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create lab request.");
    } finally {
      setLabOrderSubmitting(false);
    }
  }

  function addPresetMedicine(name: string, dosage: string, frequency: string, duration: string, instructions: string, quantity = 10) {
    setMedsList((prev) => [
      ...prev,
      { name, dosage, frequency, duration, instructions, quantity },
    ]);
  }

  function updateMedicineField(index: number, field: keyof DispenseMedicine, val: string | number) {
    setMedsList((prev) =>
      prev.map((m, idx) => (idx === index ? { ...m, [field]: val } : m))
    );
  }

  function removeMedicineRow(index: number) {
    setMedsList((prev) => prev.filter((_, idx) => idx !== index));
  }

  async function handleConfirmDispense() {
    setIsSubmitting(true);
    setError("");
    try {
      const res = await fetch("/api/prescriptions/dispense", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: item.id,
          action: "dispense",
          dispensedBy: dispensingStaff,
          dispensingNotes,
        }),
      });

      const body = await res.json();
      if (!res.ok) throw new Error(body.error || "Failed to confirm medicine dispensing.");

      setIsSuccess(true);
      broadcastDispenseChange();
      setTimeout(() => {
        if (onDispensed) onDispensed();
        else onClose();
      }, 1200);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error confirming dispense.");
      setIsSubmitting(false);
    }
  }

  return createPortal(
    <dialog ref={dialogRef} className="dispense-dialog" aria-labelledby="dispense-title"
      onCancel={event => {
        event.preventDefault();
        if (lightboxOpen) setLightboxOpen(false);
        else onClose();
      }}>
      <div className="dispense-modal-box">
        {/* MODAL HEADER */}
        <div className="dispense-modal-header">
          <div className="modal-header-left">
            <div className="dispense-header-pill-badge">
              <Pill size={18} />
            </div>
            <div>
              <h2 id="dispense-title">Dispense Prescription Medicines</h2>
              <p>
                Review prescribed medications and doctor-uploaded physical treatment card photo before handing over to patient.
              </p>
            </div>
          </div>
          <button type="button" className="dispense-modal-close" onClick={onClose} aria-label="Close modal">
            <X size={20} />
          </button>
        </div>

        {/* SUCCESS STATE */}
        {isSuccess ? (
          <div className="dispense-success-screen">
            <CheckCircle2 size={48} className="text-emerald animate-bounce" />
            <h3>Medicines Successfully Dispensed!</h3>
            <p>
              The prescription for <strong>{item.patientName}</strong> has been marked as completed and handed over to the patient.
            </p>
          </div>
        ) : (
          <>
          <div className="dispense-modal-body">
            {error && (
              <div className="dispense-modal-error" role="alert">
                <AlertCircle size={16} />
                <span>{error}</span>
              </div>
            )}

            {/* PATIENT INFO BANNER */}
            <div className="dispense-patient-banner">
              <div className="banner-avatar">
                {item.patientName.split(" ").map((n) => n[0]).slice(0, 2).join("")}
              </div>
              <div className="banner-details">
                <div className="banner-title-row">
                  <h3>{item.patientName}</h3>
                  <span className="banner-patient-id">{item.patientNumber}</span>
                  <span className="banner-branch-tag">{item.branchName}</span>
                </div>
                <div className="banner-sub-info">
                  {item.phone && <span><Phone size={12} style={{ display: "inline", verticalAlign: "-2px" }} /> {item.phone}</span>}
                  {(item.age || item.gender) && (
                    <span>· {[item.age ? `${item.age} Yrs` : null, item.gender === "M" ? "Male" : item.gender === "F" ? "Female" : item.gender].filter(Boolean).join(", ")}</span>
                  )}
                  <span>· <Stethoscope size={12} style={{ display: "inline", verticalAlign: "-2px" }} /> Prescribed by <strong>{item.doctorName}</strong></span>
                  <span>· <Clock size={12} style={{ display: "inline", verticalAlign: "-2px" }} /> {new Date(item.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</span>
                </div>
              </div>
            </div>

            {/* 2-COLUMN WORKSTATION: CARD PHOTO ON LEFT, MEDICINE CHECKLIST ON RIGHT */}
            <div className="dispense-workstation-grid">
              {/* LEFT: DOCTOR'S UPLOADED TREATMENT CARD PHOTO */}
              <div className="dispense-card-photo-panel">
                <div className="panel-subhead">
                  <div className="subhead-left">
                    <ImageIcon size={16} className="text-blue" />
                    <h4>Physical OPD Treatment Card Photo</h4>
                  </div>
                  {item.cardPhotoUrl && (
                    <button
                      type="button"
                      className="zoom-btn"
                      onClick={() => setLightboxOpen(true)}
                      title="Enlarge treatment card photo"
                    >
                      <ZoomIn size={14} />
                      <span>Enlarge Card</span>
                    </button>
                  )}
                </div>

                <p className="card-photo-desc">
                  Photo taken by <strong>{item.doctorName}</strong> of the physical card provided by Reception:
                </p>

                {item.cardPhotoUrl ? (
                  <div
                    className="card-photo-preview-wrap"
                    onClick={() => setLightboxOpen(true)}
                    title="Click to view full resolution"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={item.cardPhotoUrl}
                      alt={item.cardPhotoName || "Physical Treatment Card Photo"}
                      className="card-photo-img"
                    />
                    <div className="card-photo-overlay-tag">
                      <ZoomIn size={14} />
                      <span>Click to Zoom &amp; Inspect Handwriting</span>
                    </div>
                  </div>
                ) : (
                  <div className="card-photo-missing">
                    <ImageIcon size={32} className="text-slate" />
                    <p>No card photo was attached for this prescription.</p>
                  </div>
                )}

                {item.cardPhotoCaption && (
                  <small className="card-photo-caption">
                    <FileText size={12} style={{ display: "inline", verticalAlign: "-2px" }} /> <em>{item.cardPhotoCaption}</em>
                  </small>
                )}

                {item.clinicalNotes && (
                  <div className="dispense-clinical-notes-box">
                    <strong>Doctor&apos;s Advice &amp; Instructions:</strong>
                    <p>{item.clinicalNotes}</p>
                  </div>
                )}
              </div>

              {/* RIGHT: MEDICINE TRANSCRIPTION & LAB / BILLING WORKSTATION */}
              <div className="dispense-medicines-panel">
                <div className="panel-subhead">
                  <div className="subhead-left">
                    <Pill size={16} className="text-emerald" />
                    <h4>Prescribed Medicines ({medsList.length})</h4>
                  </div>
                  <span className="checklist-hint">Transcribe from card photo</span>
                </div>

                {medsSavedNotice && (
                  <div style={{ background: "#dcfce7", color: "#166534", padding: "8px 12px", borderRadius: "6px", fontSize: "12px", fontWeight: 600, marginBottom: "8px" }}>
                    ✓ {medsSavedNotice}
                  </div>
                )}
                {labOrderNotice && (
                  <div style={{ background: "#eff6ff", color: "#1e40af", padding: "8px 12px", borderRadius: "6px", fontSize: "12px", fontWeight: 600, marginBottom: "8px" }}>
                    ✓ {labOrderNotice}
                  </div>
                )}

                {/* FAST PRESETS FOR RECEPTION STAFF */}
                <div style={{ marginBottom: "10px" }}>
                  <small style={{ display: "block", color: "#64748b", fontSize: "11px", fontWeight: 600, marginBottom: "4px" }}>
                    Quick presets to transcribe from doctor&apos;s physical card:
                  </small>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: "4px" }}>
                    <button
                      type="button"
                      style={{ fontSize: "11px", padding: "3px 8px", background: "#f1f5f9", border: "1px solid #cbd5e1", borderRadius: "4px", cursor: "pointer" }}
                      onClick={() => addPresetMedicine("Amoxicillin 500mg Capsule", "500 mg", "1-1-1 (TDS)", "5 Days", "After meals", 15)}
                    >
                      + Amoxicillin 500mg
                    </button>
                    <button
                      type="button"
                      style={{ fontSize: "11px", padding: "3px 8px", background: "#f1f5f9", border: "1px solid #cbd5e1", borderRadius: "4px", cursor: "pointer" }}
                      onClick={() => addPresetMedicine("Metronidazole 400mg Tablet", "400 mg", "1-1-1 (TDS)", "5 Days", "After meals", 15)}
                    >
                      + Metronidazole 400mg
                    </button>
                    <button
                      type="button"
                      style={{ fontSize: "11px", padding: "3px 8px", background: "#f1f5f9", border: "1px solid #cbd5e1", borderRadius: "4px", cursor: "pointer" }}
                      onClick={() => addPresetMedicine("Ibuprofen 400mg + Paracetamol 325mg", "400mg + 325mg", "1-0-1 (BD)", "5 Days", "After food PRN", 10)}
                    >
                      + Ibuprofen + Para
                    </button>
                    <button
                      type="button"
                      style={{ fontSize: "11px", padding: "3px 8px", background: "#f1f5f9", border: "1px solid #cbd5e1", borderRadius: "4px", cursor: "pointer" }}
                      onClick={() => addPresetMedicine("Ketorolac Tromethamine 10mg", "10 mg", "SOS (As needed)", "3 Days", "Severe pain only", 6)}
                    >
                      + Ketorolac 10mg
                    </button>
                    <button
                      type="button"
                      style={{ fontSize: "11px", padding: "3px 8px", background: "#f1f5f9", border: "1px solid #cbd5e1", borderRadius: "4px", cursor: "pointer" }}
                      onClick={() => addPresetMedicine("Pantoprazole 40mg Tablet", "40 mg", "1-0-0 (OD)", "5 Days", "Empty stomach", 5)}
                    >
                      + Pantoprazole 40mg
                    </button>
                    <button
                      type="button"
                      style={{ fontSize: "11px", padding: "3px 8px", background: "#f1f5f9", border: "1px solid #cbd5e1", borderRadius: "4px", cursor: "pointer" }}
                      onClick={() => addPresetMedicine("Chlorhexidine 0.2% Rinse", "10 ml", "1-0-1 (BD)", "7 Days", "Rinse 1 min", 1)}
                    >
                      + Chlorhexidine Rinse
                    </button>
                  </div>
                </div>

                <div className="dispense-medicines-list">
                  {medsList.length === 0 ? (
                    <div style={{ textAlign: "center", padding: "20px", color: "#64748b", background: "#f8fafc", borderRadius: "8px", border: "1px dashed #cbd5e1" }}>
                      <p style={{ margin: "0 0 6px", fontSize: "12.5px" }}>No structured medicines transcribed yet.</p>
                      <small>Review handwritten card photo on the left, then click a preset above or add medicine rows.</small>
                    </div>
                  ) : (
                    medsList.map((med, idx) => (
                      <div key={idx} className="med-check-card is-packed" style={{ cursor: "default" }}>
                        <div className="med-info" style={{ width: "100%" }}>
                          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "4px" }}>
                            <input
                              type="text"
                              value={med.name}
                              onChange={(e) => updateMedicineField(idx, "name", e.target.value)}
                              placeholder="Medicine Name & Strength"
                              style={{ fontWeight: 700, fontSize: "13px", border: "1px solid #cbd5e1", borderRadius: "4px", padding: "3px 6px", width: "70%" }}
                            />
                            <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                              <label style={{ fontSize: "11px", color: "#64748b" }}>Qty:</label>
                              <input
                                type="number"
                                value={med.quantity || 1}
                                min={1}
                                onChange={(e) => updateMedicineField(idx, "quantity", Number(e.target.value))}
                                style={{ width: "48px", padding: "3px", fontSize: "12px", borderRadius: "4px", border: "1px solid #cbd5e1" }}
                              />
                              <button
                                type="button"
                                onClick={() => removeMedicineRow(idx)}
                                style={{ background: "none", border: "none", color: "#dc2626", cursor: "pointer", padding: "2px" }}
                                title="Remove"
                              >
                                <Trash2 size={14} />
                              </button>
                            </div>
                          </div>
                          <div style={{ display: "flex", gap: "6px", fontSize: "11.5px" }}>
                            <input
                              type="text"
                              value={med.dosage}
                              onChange={(e) => updateMedicineField(idx, "dosage", e.target.value)}
                              placeholder="Dose (e.g. 500mg)"
                              style={{ width: "25%", padding: "2px 4px", fontSize: "11px", border: "1px solid #cbd5e1", borderRadius: "3px" }}
                            />
                            <input
                              type="text"
                              value={med.frequency}
                              onChange={(e) => updateMedicineField(idx, "frequency", e.target.value)}
                              placeholder="Freq (e.g. 1-1-1)"
                              style={{ width: "25%", padding: "2px 4px", fontSize: "11px", border: "1px solid #cbd5e1", borderRadius: "3px" }}
                            />
                            <input
                              type="text"
                              value={med.duration}
                              onChange={(e) => updateMedicineField(idx, "duration", e.target.value)}
                              placeholder="Duration (e.g. 5 Days)"
                              style={{ width: "25%", padding: "2px 4px", fontSize: "11px", border: "1px solid #cbd5e1", borderRadius: "3px" }}
                            />
                            <input
                              type="text"
                              value={med.instructions || ""}
                              onChange={(e) => updateMedicineField(idx, "instructions", e.target.value)}
                              placeholder="Instructions (e.g. After meals)"
                              style={{ width: "25%", padding: "2px 4px", fontSize: "11px", border: "1px solid #cbd5e1", borderRadius: "3px" }}
                            />
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </div>

                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: "8px", gap: "8px" }}>
                  <button
                    type="button"
                    onClick={() => addPresetMedicine("", "", "1-0-1 (BD)", "5 Days", "After meals", 10)}
                    style={{ fontSize: "12px", display: "inline-flex", alignItems: "center", gap: "4px", padding: "5px 10px", background: "#f8fafc", border: "1px solid #cbd5e1", borderRadius: "5px", cursor: "pointer", fontWeight: 600 }}
                  >
                    <Plus size={13} />
                    <span>+ Add Medicine Row</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => void handleSaveMeds()}
                    disabled={savingMeds}
                    style={{ fontSize: "12px", padding: "5px 12px", background: "#24358b", color: "#ffffff", border: "none", borderRadius: "5px", cursor: "pointer", fontWeight: 600 }}
                  >
                    {savingMeds ? "Saving…" : "Save Medicines to Record"}
                  </button>
                </div>

                {/* RECEPTION LAB TEST REQUEST SECTION */}
                <div style={{ marginTop: "14px", borderTop: "1px solid #e2e8f0", paddingTop: "10px" }}>
                  <button
                    type="button"
                    onClick={() => setShowLabSection(!showLabSection)}
                    style={{ display: "flex", alignItems: "center", gap: "6px", width: "100%", background: "#f8fafc", border: "1px solid #cbd5e1", padding: "8px 12px", borderRadius: "6px", cursor: "pointer", fontSize: "12.5px", fontWeight: 700, color: "#162456" }}
                  >
                    <FlaskConical size={15} className="text-blue" />
                    <span>{showLabSection ? "▼ Hide Lab Order Creation" : "▶ Create Laboratory / X-Ray Request"}</span>
                  </button>

                  {showLabSection && (
                    <div style={{ background: "#f8fafc", border: "1px solid #e2e8f0", borderTop: "none", padding: "12px", borderRadius: "0 0 6px 6px" }}>
                      <p style={{ margin: "0 0 8px", fontSize: "11.5px", color: "#64748b" }}>
                        Associate with this visit, patient and doctor, then send to Lab Technician queue:
                      </p>
                      <label style={{ display: "block", fontSize: "12px", fontWeight: 600, marginBottom: "4px" }}>
                        Select Lab / Imaging Test:
                        <select
                          value={selectedLabTestId}
                          onChange={(e) => setSelectedLabTestId(e.target.value)}
                          style={{ width: "100%", padding: "6px 8px", borderRadius: "5px", border: "1px solid #cbd5e1", marginTop: "3px", fontSize: "12px" }}
                        >
                          {availableLabTests.length > 0 ? (
                            availableLabTests.map((t) => (
                              <option key={t.id} value={t.id}>
                                {t.name} {t.department ? `(${t.department})` : ""}
                              </option>
                            ))
                          ) : (
                            <>
                              <option value="test-opg">Dental OPG Panoramic X-Ray</option>
                              <option value="test-iopa">IOPA Intra-Oral Periapical X-Ray</option>
                              <option value="test-cbc">Complete Blood Count (CBC)</option>
                              <option value="test-cast">Dental Study Cast / Diagnostic Wax-up</option>
                              <option value="test-biopsy">Oral Biopsy / Histopathology</option>
                            </>
                          )}
                        </select>
                      </label>

                      <label style={{ display: "block", fontSize: "12px", fontWeight: 600, marginTop: "8px", marginBottom: "4px" }}>
                        Clinical Notes for Lab Tech (optional):
                        <input
                          type="text"
                          value={labNotes}
                          onChange={(e) => setLabNotes(e.target.value)}
                          placeholder="e.g. Tooth #46 periapical view requested..."
                          style={{ width: "100%", padding: "6px 8px", borderRadius: "5px", border: "1px solid #cbd5e1", marginTop: "3px", fontSize: "12px" }}
                        />
                      </label>

                      <button
                        type="button"
                        onClick={() => void handleCreateLabOrder()}
                        disabled={labOrderSubmitting}
                        className="ws-btn ws-btn-primary"
                        style={{ marginTop: "10px", width: "100%", fontSize: "12px" }}
                      >
                        <Send size={13} />
                        <span>{labOrderSubmitting ? "Sending to Lab…" : "Send Request to Lab Technician"}</span>
                      </button>
                    </div>
                  )}
                </div>

                {/* DISPENSING METADATA */}
                <div className="dispense-staff-input-group" style={{ marginTop: "14px" }}>
                  <label htmlFor="dispensing-staff-name">Dispensed By (Staff):</label>
                  <input
                    id="dispensing-staff-name"
                    type="text"
                    value={dispensingStaff}
                    onChange={(e) => setDispensingStaff(e.target.value)}
                    placeholder="Enter staff name..."
                  />
                </div>

                <div className="dispense-staff-input-group">
                  <label htmlFor="dispensing-notes">Pharmacy / Dispensing Notes (Optional):</label>
                  <input
                    id="dispensing-notes"
                    type="text"
                    value={dispensingNotes}
                    onChange={(e) => setDispensingNotes(e.target.value)}
                    placeholder="e.g. Advised to take with plenty of water..."
                  />
                </div>
              </div>
            </div>

          </div>
            {/* MODAL FOOTER */}
            <div className="dispense-modal-footer">
              <button type="button" className="btn-cancel" onClick={onClose} disabled={isSubmitting}>
                Close
              </button>

              <Link
                href={`/app/live-billing?branchId=${encodeURIComponent(item.branchId)}&patientId=${encodeURIComponent(item.patientId)}&visitId=${encodeURIComponent(item.visitId || "")}`}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "6px",
                  padding: "8px 16px",
                  background: "#f58220",
                  color: "#ffffff",
                  borderRadius: "6px",
                  textDecoration: "none",
                  fontWeight: 700,
                  fontSize: "13px",
                }}
                onClick={onClose}
              >
                <ReceiptText size={16} />
                <span>Proceed to Billing ➔</span>
              </Link>

              <button
                type="button"
                className="btn-confirm-dispense"
                onClick={() => void handleConfirmDispense()}
                disabled={isSubmitting}
              >
                {isSubmitting ? (
                  <span>Dispensing…</span>
                ) : (
                  <>
                    <Check size={18} />
                    <span>Confirm &amp; Hand Medicines to Patient</span>
                  </>
                )}
              </button>
            </div>
          </>
        )}
      </div>

      {/* FULLSCREEN LIGHTBOX FOR CARD PHOTO */}
      {lightboxOpen && item.cardPhotoUrl && (
        <div className="lightbox-overlay" onClick={() => setLightboxOpen(false)}>
          <div className="lightbox-content" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              className="lightbox-close"
              onClick={() => setLightboxOpen(false)}
              aria-label="Close full view"
            >
              <X size={24} />
            </button>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={item.cardPhotoUrl} alt="Treatment Card Photo Fullscreen" className="lightbox-img" />
            <div className="lightbox-caption">
              <strong>{item.patientName} ({item.patientNumber})</strong> — Physical Treatment Card Photo (Dr. {item.doctorName})
            </div>
          </div>
        </div>
      )}
    </dialog>, document.body
  );
}
