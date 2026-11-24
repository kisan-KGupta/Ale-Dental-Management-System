"use client";

import { useState, useRef, useEffect } from "react";
import QRCode from "qrcode";
import {
  Camera,
  Upload,
  CheckCircle2,
  X,
  AlertTriangle,
  RotateCw,
  Sparkles,
  Trash2,
  Send,
  Check,
  QrCode,
  Smartphone,
  ExternalLink,
} from "lucide-react";
import { broadcastDispenseChange } from "./prescription-dispense-notifications";
import "./doctor-consultation-modal.css";

export type PrescriptionMedicineInput = {
  name: string;
  dosage: string;
  frequency: string;
  duration: string;
  instructions: string;
  quantity?: number;
};

export type DoctorConsultationModalProps = {
  isOpen: boolean;
  onClose: () => void;
  patient: {
    id: string;
    patientId: string;
    patientNumber: string;
    patientName: string;
    phone?: string | null;
    age?: number | null;
    gender?: string | null;
    medicalAlerts?: string | null;
    serviceName?: string | null;
    branchId: string;
    branchName: string;
    visitId?: string | null;
  };
  activeDoctor: {
    id: string;
    name: string;
    designation?: string;
  };
  onSuccess?: () => void;
};

export function DoctorConsultationModal({
  isOpen,
  onClose,
  patient,
  activeDoctor,
  onSuccess,
}: DoctorConsultationModalProps) {
  const [cardPhotoUrl, setCardPhotoUrl] = useState<string | null>(null);
  const [cardPhotoName, setCardPhotoName] = useState<string>("");
  const [clinicalNotes, setClinicalNotes] = useState<string>("");
  const [cameraActive, setCameraActive] = useState<boolean>(false);
  const [cameraError, setCameraError] = useState<string>("");
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [isSuccess, setIsSuccess] = useState<boolean>(false);
  const [formError, setFormError] = useState<string>("");

  // Mobile QR upload state
  const [qrActive, setQrActive] = useState<boolean>(false);
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [mobileUploadLink, setMobileUploadLink] = useState<string>("");
  const [mobileReceivedNotice, setMobileReceivedNotice] = useState<boolean>(false);

  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const uploadTokenRef = useRef<string>("");

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, []);

  function stopCamera() {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  }

  async function startCamera() {
    setCameraError("");
    setQrActive(false);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 } },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.play();
      }
      setCameraActive(true);
    } catch (err) {
      setCameraError(
        err instanceof Error
          ? err.message
          : "Could not access camera. Please check browser permissions or upload a file."
      );
      setCameraActive(false);
    }
  }

  function capturePhotoFromCamera() {
    if (!videoRef.current || !canvasRef.current) return;
    const video = videoRef.current;
    const canvas = canvasRef.current;
    canvas.width = video.videoWidth || 800;
    canvas.height = video.videoHeight || 600;
    const ctx = canvas.getContext("2d");
    if (ctx) {
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      const dataUrl = canvas.toDataURL("image/jpeg", 0.85);
      setCardPhotoUrl(dataUrl);
      setCardPhotoName(`TreatmentCard_${patient.patientNumber.replace(/[\/\\#]/g, "-")}_${Date.now()}.jpg`);
    }
    stopCamera();
  }

  function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      const result = event.target?.result as string;
      setCardPhotoUrl(result);
      setCardPhotoName(file.name || "Treatment_Card.jpg");
    };
    reader.readAsDataURL(file);
  }

  async function handleOpenMobileQr() {
    stopCamera();
    const token = crypto.randomUUID();
    uploadTokenRef.current = token;
    const origin = typeof window !== "undefined" ? window.location.origin : "http://localhost:3000";
    const uploadUrl = `${origin}/upload-card?token=${encodeURIComponent(token)}`;
    setMobileUploadLink(uploadUrl);

    try {
      await fetch("/api/card-photos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "register",
          token,
          branchId: patient.branchId,
          patientId: patient.patientId,
          patientName: patient.patientName,
          patientNumber: patient.patientNumber,
          visitId: patient.visitId,
        }),
      });

      const qr = await QRCode.toDataURL(uploadUrl, {
        width: 240,
        margin: 2,
        color: { dark: "#162456", light: "#ffffff" },
      });
      setQrDataUrl(qr);
      setQrActive(true);
    } catch {
      setFormError("Could not generate mobile QR uploader session. Please upload a file instead.");
    }
  }

  // Poll for mobile phone photo upload
  useEffect(() => {
    if (!qrActive) return;
    const token = uploadTokenRef.current;
    if (!token) return;

    const interval = window.setInterval(async () => {
      try {
        const res = await fetch(`/api/card-photos?token=${encodeURIComponent(token)}`, {
          cache: "no-store",
        });
        if (res.ok) {
          const d = await res.json();
          if (d.ready && d.cardPhotoUrl) {
            setCardPhotoUrl(d.cardPhotoUrl);
            setCardPhotoName(d.cardPhotoName || "Treatment_Card_Mobile.jpg");
            setMobileReceivedNotice(true);
            setQrActive(false);
          }
        }
      } catch {}
    }, 2000);

    return () => window.clearInterval(interval);
  }, [qrActive]);

  function handleUseSampleCard() {
    const svg = `
      <svg xmlns="http://www.w3.org/2000/svg" width="640" height="420" viewBox="0 0 640 420" fill="#f8fafc">
        <rect width="640" height="420" fill="#ffffff" stroke="#94a3b8" stroke-width="3" rx="10"/>
        <rect x="0" y="0" width="640" height="60" fill="#162456"/>
        <text x="25" y="38" font-family="sans-serif" font-size="18" font-weight="bold" fill="#ffffff">ALE DENTAL CLINIC — OPD TREATMENT CARD</text>
        <text x="530" y="38" font-family="sans-serif" font-size="13" font-weight="bold" fill="#f58220">${patient.patientNumber}</text>
        <text x="25" y="90" font-family="sans-serif" font-size="13" font-weight="bold" fill="#0f172a">Patient: ${patient.patientName}</text>
        <text x="360" y="90" font-family="sans-serif" font-size="13" fill="#475569">Age/Sex: ${patient.age || "—"} Y / ${patient.gender || "—"}</text>
        <text x="25" y="112" font-family="sans-serif" font-size="12" fill="#64748b">Branch: ${patient.branchName} · Phone: ${patient.phone || "—"}</text>
        <line x1="25" y1="125" x2="615" y2="125" stroke="#cbd5e1" stroke-width="1.5"/>
        <text x="25" y="152" font-family="sans-serif" font-size="13" font-weight="bold" fill="#1e293b">Clinical Examination &amp; Dental Findings:</text>
        <text x="25" y="175" font-family="sans-serif" font-size="12" font-style="italic" fill="#334155">• Chief Complaint: Severe dental sensitivity and throbbing pain on chewing.</text>
        <text x="25" y="196" font-family="sans-serif" font-size="12" font-style="italic" fill="#334155">• Intra-oral Exam: Tooth #46 deep disto-occlusal decay involving pulp. TTP (+ve).</text>
        <rect x="25" y="225" width="590" height="110" fill="#f0fdf4" stroke="#86efac" stroke-width="1.5" rx="8"/>
        <text x="38" y="250" font-family="sans-serif" font-size="13" font-weight="bold" fill="#166534">Doctor's Handwritten Prescription (Rx):</text>
        <text x="38" y="272" font-family="sans-serif" font-size="12" fill="#14532d">1. Amoxicillin 500mg Cap — 1 TDS x 5 days (After food) [15 caps]</text>
        <text x="38" y="292" font-family="sans-serif" font-size="12" fill="#14532d">2. Metronidazole 400mg Tab — 1 TDS x 5 days (After food) [15 tabs]</text>
        <text x="38" y="312" font-family="sans-serif" font-size="12" fill="#14532d">3. Ibuprofen + Paracetamol — 1 BD PRN for pain [10 tabs]</text>
        <text x="25" y="375" font-family="sans-serif" font-size="12" fill="#64748b">Date: ${new Date().toISOString().slice(0, 10)}</text>
        <text x="420" y="375" font-family="sans-serif" font-size="13" font-weight="bold" fill="#162456">${activeDoctor.name}</text>
        <text x="420" y="392" font-family="sans-serif" font-size="11" fill="#64748b">${activeDoctor.designation || "Dental Surgeon"}</text>
      </svg>
    `;
    setCardPhotoUrl("data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg));
    setCardPhotoName(`Sample_OPD_Card_${patient.patientNumber.replace(/[\/\\#]/g, "-")}.svg`);
  }

  async function handleSubmitConsultation() {
    setFormError("");
    if (!cardPhotoUrl) {
      setFormError("Please snap or upload the physical prescription card photo before submitting.");
      return;
    }

    setIsSubmitting(true);
    try {
      if (!patient.visitId) {
        throw new Error("Active chairside visit required. Please confirm visit attendance first.");
      }

      const payload = {
        visitId: patient.visitId,
        patientId: patient.patientId,
        patientNumber: patient.patientNumber,
        patientName: patient.patientName,
        phone: patient.phone,
        age: patient.age,
        gender: patient.gender,
        branchId: patient.branchId,
        branchName: patient.branchName,
        doctorId: activeDoctor.id,
        doctorName: activeDoctor.name,
        cardPhotoUrl,
        cardPhotoName: cardPhotoName || "Doctor_Prescription_Card.jpg",
        cardPhotoCaption: `Physical Treatment Card (Card completed by ${activeDoctor.name})`,
        medicines: [],
        clinicalNotes: clinicalNotes.trim() || undefined,
      };

      const response = await fetch("/api/prescriptions/dispense", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const body = await response.json();
      if (!response.ok) {
        throw new Error(body.error || "Failed to submit prescription.");
      }

      broadcastDispenseChange();
      setIsSuccess(true);
      setTimeout(() => {
        stopCamera();
        if (onSuccess) onSuccess();
        onClose();
      }, 1500);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Error saving consultation.");
      setIsSubmitting(false);
    }
  }

  if (!isOpen) return null;

  return (
    <div className="doc-consult-backdrop" role="dialog" aria-modal="true" aria-labelledby="consult-title">
      <div className="doc-consult-modal simplified-consult-modal">
        {/* MODAL HEADER */}
        <div className="doc-consult-header">
          <div className="header-badge-title">
            <div className="doc-consult-icon">
              <Camera size={20} />
            </div>
            <div>
              <h2 id="consult-title">Consult &amp; Prescribe</h2>
              <p>
                Photograph the physical OPD card with your handwritten prescription and submit.
              </p>
            </div>
          </div>
          <button
            type="button"
            className="doc-consult-close-btn"
            onClick={() => {
              stopCamera();
              onClose();
            }}
            aria-label="Close consultation modal"
          >
            <X size={20} />
          </button>
        </div>

        {/* SUCCESS CONFIRMATION */}
        {isSuccess ? (
          <div className="doc-consult-success-screen">
            <CheckCircle2 size={54} className="text-emerald animate-bounce" />
            <h3>Prescription Card Photo Submitted!</h3>
            <p>
              The prescription for <strong>{patient.patientName}</strong> has been saved to their clinical record.
              A notification has been sent to the <strong>Reception Desk</strong> for medicine dispensing.
            </p>
          </div>
        ) : (
          <div className="doc-consult-body">
            {formError && (
              <div className="doc-consult-alert-error" role="alert">
                <AlertTriangle size={16} />
                <span>{formError}</span>
              </div>
            )}

            {/* PATIENT CONTEXT STRIP */}
            <div className="doc-consult-patient-card">
              <div className="consult-patient-avatar">
                {patient.patientName.split(" ").map((n) => n[0]).slice(0, 2).join("")}
              </div>
              <div className="consult-patient-details">
                <div className="patient-title-line">
                  <h3>{patient.patientName}</h3>
                  <span className="consult-id-tag">{patient.patientNumber}</span>
                  <span className="consult-branch-tag">{patient.branchName}</span>
                </div>
                <div className="patient-meta-line">
                  {patient.phone && <span>📞 {patient.phone}</span>}
                  {(patient.age || patient.gender) && (
                    <span>· {[patient.age ? `${patient.age} Yrs` : null, patient.gender].filter(Boolean).join(", ")}</span>
                  )}
                  <span>· Attending: <strong>Dr. {activeDoctor.name}</strong></span>
                </div>
              </div>
              <div className="reception-card-pill">
                <Check size={14} className="text-emerald" />
                <span>Physical Clinic Card</span>
              </div>
            </div>

            {/* CARD PHOTO CAPTURE WORKBENCH */}
            <div className="simplified-capture-workbench">
              <div className="workbench-heading">
                <h4>Physical OPD Card &amp; Prescription Photo</h4>
                <p>
                  Point camera at the patient&apos;s physical card with your handwritten findings, advice, and medicines.
                </p>
              </div>

              {/* CAMERA STREAM VIEW */}
              {cameraActive && (
                <div className="camera-stream-container">
                  <video ref={videoRef} className="camera-video-stream" autoPlay playsInline muted />
                  <div className="camera-stream-controls">
                    <button
                      type="button"
                      className="cal-primary-btn btn-snap-photo"
                      onClick={capturePhotoFromCamera}
                    >
                      <Camera size={16} />
                      <span>📸 Capture Photo</span>
                    </button>
                    <button type="button" className="cal-btn-secondary" onClick={stopCamera}>
                      Cancel
                    </button>
                  </div>
                </div>
              )}

              <canvas ref={canvasRef} style={{ display: "none" }} />

              {/* PHOTO PREVIEW IF CAPTURED */}
              {!cameraActive && cardPhotoUrl ? (
                <div className="card-photo-captured-box">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={cardPhotoUrl} alt="Captured Prescription Card" className="captured-img-preview" />
                  <div className="captured-overlay-bar">
                    <span className="captured-name-tag">✓ {cardPhotoName || "Treatment_Card.jpg"}</span>
                    <div className="captured-actions">
                      <button
                        type="button"
                        className="btn-retake"
                        onClick={() => {
                          setCardPhotoUrl(null);
                          void startCamera();
                        }}
                        title="Retake photo"
                      >
                        <RotateCw size={13} />
                        <span>Retake</span>
                      </button>
                      <button
                        type="button"
                        className="btn-delete-photo"
                        onClick={() => setCardPhotoUrl(null)}
                        title="Remove photo"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                </div>
              ) : null}

              {/* MOBILE NOTICE */}
              {mobileReceivedNotice && (
                <div className="mobile-received-banner" role="status">
                  <CheckCircle2 size={16} className="text-emerald" />
                  <span>✅ Treatment Card photo received from Mobile Phone!</span>
                </div>
              )}

              {/* QR CODE DRAWER */}
              {qrActive && qrDataUrl && !cardPhotoUrl && (
                <div className="mobile-qr-drawer">
                  <div className="qr-drawer-header">
                    <div className="qr-drawer-title">
                      <Smartphone size={16} className="text-orange" />
                      <strong>Scan with Mobile Phone Camera</strong>
                    </div>
                    <button
                      type="button"
                      className="btn-close-qr"
                      onClick={() => setQrActive(false)}
                      aria-label="Close QR view"
                    >
                      <X size={16} />
                    </button>
                  </div>

                  <div className="qr-image-container">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={qrDataUrl} alt="Scan QR to upload card photo" className="mobile-qr-img" />
                    <div className="qr-live-pulse-indicator">
                      <span className="pulse-dot green" />
                      <span>📡 Waiting for photo from mobile phone…</span>
                    </div>
                  </div>

                  <p className="qr-instructions">
                    Scan with your phone to take a photo of the card. It uploads automatically.
                  </p>

                  <div className="qr-backup-row">
                    <a
                      href={mobileUploadLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn-open-mobile-link"
                    >
                      <ExternalLink size={13} />
                      <span>Open Mobile Uploader (Demo)</span>
                    </a>
                  </div>
                </div>
              )}

              {/* ACTION BUTTONS TO CAPTURE */}
              {!cameraActive && !cardPhotoUrl && (
                <div className="simplified-photo-actions">
                  <button
                    type="button"
                    className="action-card-btn primary-capture"
                    onClick={() => void startCamera()}
                  >
                    <Camera size={22} />
                    <div>
                      <strong>Snap Photo with Device Camera</strong>
                      <small>Take instant photo using chairside webcam or laptop camera</small>
                    </div>
                  </button>

                  <button
                    type="button"
                    className="action-card-btn secondary-capture"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <Upload size={22} />
                    <div>
                      <strong>Upload Card Image File</strong>
                      <small>Select JPEG/PNG photo from local computer files</small>
                    </div>
                  </button>

                  <button
                    type="button"
                    className="action-card-btn qr-capture"
                    onClick={() => void handleOpenMobileQr()}
                  >
                    <QrCode size={22} />
                    <div>
                      <strong>Snap with Mobile Phone (QR)</strong>
                      <small>Scan QR code with your mobile camera to shoot photo</small>
                    </div>
                  </button>

                  <button
                    type="button"
                    className="action-card-btn sample-capture"
                    onClick={handleUseSampleCard}
                  >
                    <Sparkles size={22} />
                    <div>
                      <strong>Use Sample Card (Test / Demo)</strong>
                      <small>Generates standard verified Ale Dental card for testing</small>
                    </div>
                  </button>

                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    capture="environment"
                    style={{ display: "none" }}
                    onChange={handleFileUpload}
                  />
                </div>
              )}

              {cameraError && (
                <p className="camera-error-msg">{cameraError}</p>
              )}

              {/* OPTIONAL CLINICAL MEMO */}
              <div className="consult-quick-notes">
                <label htmlFor="clinical-memo">
                  Clinical Handover Note / Special Instructions <em>(Optional)</em>
                </label>
                <input
                  id="clinical-memo"
                  type="text"
                  placeholder="e.g. Schedule root canal next Tuesday, patient allergic to penicillin"
                  value={clinicalNotes}
                  onChange={(e) => setClinicalNotes(e.target.value)}
                />
              </div>
            </div>

            {/* MODAL FOOTER */}
            <div className="doc-consult-footer">
              <button
                type="button"
                className="cal-btn-secondary"
                onClick={() => {
                  stopCamera();
                  onClose();
                }}
                disabled={isSubmitting}
              >
                Cancel
              </button>
              <button
                type="button"
                className="cal-primary-btn submit-rx-btn"
                onClick={handleSubmitConsultation}
                disabled={isSubmitting || !cardPhotoUrl}
              >
                {isSubmitting ? (
                  <span>Submitting Prescription…</span>
                ) : (
                  <>
                    <Send size={15} />
                    <span>Submit Prescription &amp; Notify Reception</span>
                  </>
                )}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
