"use client";

import { useState, useRef, useEffect } from "react";
import QRCode from "qrcode";
import {
  Camera,
  Upload,
  Image as ImageIcon,
  Pill,
  CheckCircle2,
  X,
  AlertTriangle,
  RotateCw,
  Sparkles,
  Trash2,
  Plus,
  Send,
  User,
  Check,
  ZoomIn,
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

// Standard dental presets widely prescribed in Nepal clinics
const DENTAL_PRESETS: { label: string; item: PrescriptionMedicineInput }[] = [
  {
    label: "+ Amoxicillin 500mg",
    item: {
      name: "Amoxicillin 500mg Capsule",
      dosage: "500 mg",
      frequency: "1-1-1 (TDS)",
      duration: "5 Days",
      instructions: "Take after meals / खाना पछि",
      quantity: 15,
    },
  },
  {
    label: "+ Metronidazole 400mg",
    item: {
      name: "Metronidazole 400mg Tablet",
      dosage: "400 mg",
      frequency: "1-1-1 (TDS)",
      duration: "5 Days",
      instructions: "Take after meals / खाना पछि",
      quantity: 15,
    },
  },
  {
    label: "+ Ibuprofen + Paracetamol",
    item: {
      name: "Ibuprofen 400mg + Paracetamol 325mg",
      dosage: "400mg + 325mg",
      frequency: "1-0-1 (BD)",
      duration: "5 Days",
      instructions: "Take after food if in pain / दुखाई भएमा खाना पछि",
      quantity: 10,
    },
  },
  {
    label: "+ Ketorolac 10mg",
    item: {
      name: "Ketorolac Tromethamine 10mg",
      dosage: "10 mg",
      frequency: "SOS (As needed)",
      duration: "3 Days",
      instructions: "Take for severe dental pain / कडा दुखाई भएमा मात्र",
      quantity: 6,
    },
  },
  {
    label: "+ Chlorhexidine 0.2% Rinse",
    item: {
      name: "Chlorhexidine Gluconate 0.2% Mouthwash",
      dosage: "10 ml",
      frequency: "1-0-1 (BD)",
      duration: "7 Days",
      instructions: "Rinse mouth for 1 minute after brushing. Do not swallow.",
      quantity: 1,
    },
  },
  {
    label: "+ Pantoprazole 40mg",
    item: {
      name: "Pantoprazole 40mg Tablet",
      dosage: "40 mg",
      frequency: "1-0-0 (OD)",
      duration: "5 Days",
      instructions: "Take 30 mins before breakfast on empty stomach / खाली पेटमा",
      quantity: 5,
    },
  },
  {
    label: "+ Augmentin 625mg",
    item: {
      name: "Amoxicillin + Clavulanic Acid 625mg",
      dosage: "625 mg",
      frequency: "1-0-1 (BD)",
      duration: "5 Days",
      instructions: "Take with or immediately after food / खानासँग वा खाना पछि",
      quantity: 10,
    },
  },
  {
    label: "+ Candid Mouth Paint",
    item: {
      name: "Clotrimazole Mouth Paint (Candid)",
      dosage: "Apply drops",
      frequency: "QDS (4 times/day)",
      duration: "7 Days",
      instructions: "Apply on oral lesions with clean finger or applicator.",
      quantity: 1,
    },
  },
];

export function DoctorConsultationModal({
  isOpen,
  onClose,
  patient,
  activeDoctor,
  onSuccess,
}: DoctorConsultationModalProps) {
  // Camera & Photo State
  const [cameraActive, setCameraActive] = useState(false);
  const [cardPhotoUrl, setCardPhotoUrl] = useState<string | null>(null);
  const [cardPhotoName, setCardPhotoName] = useState<string>("");
  const [cameraError, setCameraError] = useState("");
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  // Mobile QR Upload State
  const [qrActive, setQrActive] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [uploadSessionToken, setUploadSessionToken] = useState<string>("");
  const [mobileUploadLink, setMobileUploadLink] = useState<string>("");
  const [mobileReceivedNotice, setMobileReceivedNotice] = useState(false);

  async function handleOpenMobileQr() {
    stopCamera();
    const token = crypto.randomUUID();
    setUploadSessionToken(token);

    try {
      const registration = await fetch("/api/card-photos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "register",
          token,
          patientId: patient.patientId,
          patientNumber: patient.patientNumber,
          patientName: patient.patientName,
          branchId: patient.branchId,
        }),
      });
      if (!registration.ok) throw new Error();
    } catch {
      setCameraError("Could not start a mobile upload session.");
      return;
    }

    const origin = typeof window !== "undefined" ? window.location.origin : "http://localhost:3000";
    const uploadUrl = `${origin}/upload-card?token=${encodeURIComponent(token)}`;
    setMobileUploadLink(uploadUrl);

    try {
      const qrImage = await QRCode.toDataURL(uploadUrl, {
        width: 220,
        margin: 2,
        color: { dark: "#24358b", light: "#ffffff" },
      });
      setQrDataUrl(qrImage);
      setQrActive(true);
    } catch {
      setCameraError("Could not generate QR code.");
    }
  }

  // Poll for mobile card photo upload
  useEffect(() => {
    if (!qrActive || !uploadSessionToken) return;
    const interval = window.setInterval(async () => {
      try {
        const res = await fetch(`/api/card-photos?token=${encodeURIComponent(uploadSessionToken)}`, {
          cache: "no-store",
        });
        if (res.ok) {
          const data = await res.json();
          if (data.ready && data.cardPhotoUrl) {
            setCardPhotoUrl(data.cardPhotoUrl);
            setCardPhotoName(data.cardPhotoName || "Mobile_Treatment_Card.jpg");
            setQrActive(false);
            setMobileReceivedNotice(true);
            setTimeout(() => setMobileReceivedNotice(false), 5000);
          }
        }
      } catch {}
    }, 2000);
    return () => window.clearInterval(interval);
  }, [qrActive, uploadSessionToken]);

  // Prescription Form State (Optional for doctor: receptionist transcribes from card photo)
  const [medicines, setMedicines] = useState<PrescriptionMedicineInput[]>([]);
  const [clinicalNotes, setClinicalNotes] = useState(
    "Written on physical clinic treatment card. See attached card photo."
  );

  // Submission State
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState("");
  const [isSuccess, setIsSuccess] = useState(false);

  // Stop camera on unmount or close
  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  };

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, []);

  if (!isOpen) return null;

  async function startCamera() {
    setCameraError("");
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
        err instanceof Error ? err.message : "Could not access camera. Please check browser permissions or upload a file."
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

  function handleUseSampleCard() {
    // Generates a clear, authentic Ale Dental physical treatment card SVG Data URI
    const svg = `
      <svg xmlns="http://www.w3.org/2000/svg" width="640" height="420" viewBox="0 0 640 420" fill="#f8fafc">
        <rect width="640" height="420" fill="#ffffff" stroke="#94a3b8" stroke-width="3" rx="10"/>
        <rect x="0" y="0" width="640" height="60" fill="#24358b"/>
        <text x="25" y="38" font-family="sans-serif" font-size="18" font-weight="bold" fill="#ffffff">ALE DENTAL CLINIC — PATIENT OPD TREATMENT CARD</text>
        <text x="530" y="38" font-family="sans-serif" font-size="13" font-weight="bold" fill="#f58220">${patient.patientNumber}</text>
        
        <text x="25" y="90" font-family="sans-serif" font-size="13" font-weight="bold" fill="#0f172a">Patient: ${patient.patientName}</text>
        <text x="360" y="90" font-family="sans-serif" font-size="13" fill="#475569">Age/Sex: ${patient.age || "—"} Y / ${patient.gender || "—"}</text>
        <text x="25" y="112" font-family="sans-serif" font-size="12" fill="#64748b">Branch: ${patient.branchName} · Phone: ${patient.phone || "—"}</text>
        <line x1="25" y1="125" x2="615" y2="125" stroke="#cbd5e1" stroke-width="1.5"/>

        <text x="25" y="152" font-family="sans-serif" font-size="13" font-weight="bold" fill="#1e293b">Clinical Examination &amp; Dental Findings:</text>
        <text x="25" y="175" font-family="sans-serif" font-size="12" font-style="italic" fill="#334155">• Chief Complaint: Severe dental sensitivity and throbbing pain on chewing.</text>
        <text x="25" y="196" font-family="sans-serif" font-size="12" font-style="italic" fill="#334155">• Intra-oral Exam: Tooth #46 deep disto-occlusal decay involving pulp. TTP (+ve).</text>
        <text x="25" y="217" font-family="sans-serif" font-size="12" font-style="italic" fill="#334155">• Chairside Procedure: Pulpectomy initiated under local infiltration. Canals dressed.</text>
        
        <rect x="25" y="235" width="590" height="110" fill="#f0fdf4" stroke="#86efac" stroke-width="1.5" rx="8"/>
        <text x="38" y="260" font-family="sans-serif" font-size="13" font-weight="bold" fill="#166534">Doctor's Prescription (Rx):</text>
        <text x="38" y="282" font-family="sans-serif" font-size="12" fill="#14532d">1. Amoxicillin 500mg Cap — 1 TDS x 5 days (After food) [15 caps]</text>
        <text x="38" y="302" font-family="sans-serif" font-size="12" fill="#14532d">2. Metronidazole 400mg Tab — 1 TDS x 5 days (After food) [15 tabs]</text>
        <text x="38" y="322" font-family="sans-serif" font-size="12" fill="#14532d">3. Ibuprofen + Paracetamol — 1 BD PRN for pain [10 tabs]</text>
        
        <text x="25" y="375" font-family="sans-serif" font-size="12" fill="#64748b">Date: ${new Date().toISOString().slice(0, 10)}</text>
        <text x="420" y="375" font-family="sans-serif" font-size="13" font-weight="bold" fill="#24358b">${activeDoctor.name}</text>
        <text x="420" y="392" font-family="sans-serif" font-size="11" fill="#64748b">${activeDoctor.designation || "Dental Surgeon"}</text>
      </svg>
    `;
    setCardPhotoUrl("data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg));
    setCardPhotoName(`Sample_OPD_Card_${patient.patientNumber.replace(/[\/\\#]/g, "-")}.svg`);
  }

  function addPresetMedicine(item: PrescriptionMedicineInput) {
    setMedicines((prev) => [...prev, { ...item }]);
  }

  function handleMedicineChange(index: number, field: keyof PrescriptionMedicineInput, val: string | number) {
    setMedicines((prev) =>
      prev.map((med, idx) => (idx === index ? { ...med, [field]: val } : med))
    );
  }

  function removeMedicine(index: number) {
    setMedicines((prev) => prev.filter((_, idx) => idx !== index));
  }

  function addNewBlankMedicine() {
    setMedicines((prev) => [
      ...prev,
      {
        name: "",
        dosage: "",
        frequency: "1-1-1 (TDS)",
        duration: "5 Days",
        instructions: "Take after meals / खाना पछि",
        quantity: 10,
      },
    ]);
  }

  async function handleSubmitConsultation() {
    setFormError("");
    if (!cardPhotoUrl && medicines.length === 0) {
      setFormError("Please snap or upload the physical prescription card photo before submitting.");
      return;
    }

    setIsSubmitting(true);
    try {
      if (!patient.visitId) throw new Error("Start the chairside visit before submitting the consultation.");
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
        cardPhotoCaption: `Physical Treatment Card (Card handed by Reception, completed by ${activeDoctor.name})`,
        medicines,
        clinicalNotes,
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

      // Also trigger browser event and broadcast to Reception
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

  return (
    <div className="doc-consult-backdrop" role="dialog" aria-modal="true" aria-labelledby="consult-title">
      <div className="doc-consult-modal">
        {/* MODAL HEADER */}
        <div className="doc-consult-header">
          <div className="header-badge-title">
            <div className="doc-consult-icon">
              <Pill size={20} />
            </div>
            <div>
              <h2 id="consult-title">Doctor Consultation &amp; Prescription Station</h2>
              <p>
                Consult with patient, snap physical treatment card photo, prescribe medications, and notify Reception for dispensing.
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
            <h3>Prescription &amp; Card Photo Submitted!</h3>
            <p>
              The prescription for <strong>{patient.patientName}</strong> has been saved to their clinical profile.
              A real-time notification has been sent to the <strong>Reception Desk</strong> for medicine dispensing.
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

            {/* PATIENT & APPOINTMENT CONTEXT STRIP */}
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
                    <span>· {[patient.age ? `${patient.age} Yrs` : null, patient.gender === "M" ? "Male" : patient.gender === "F" ? "Female" : patient.gender].filter(Boolean).join(", ")}</span>
                  )}
                  <span>· 🦷 Complaint: <strong>{patient.serviceName || "Consultation"}</strong></span>
                  <span>· 👨‍⚕️ Attending: <strong>{activeDoctor.name}</strong></span>
                </div>
              </div>
              <div className="reception-card-pill">
                <Check size={14} className="text-emerald" />
                <span>Physical Treatment Card Provided by Receptionist</span>
              </div>
            </div>

            {/* 2-SECTION WORKBENCH: CARD PHOTO CAPTURE & PRESCRIPTION WRITER */}
            <div className="doc-consult-grid">
              {/* SECTION 1: PHYSICAL CARD PHOTO CAPTURE */}
              <div className="doc-consult-photo-card">
                <div className="section-head">
                  <div className="head-title">
                    <Camera size={16} className="text-blue" />
                    <h4>Physical OPD Treatment Card Photo</h4>
                  </div>
                  <span className="head-hint">Uploads to Patient Profile</span>
                </div>

                <p className="section-desc">
                  Take a photo of the physical patient card handed by reception with your clinical findings and handwritten notes:
                </p>

                {/* CAMERA STREAM VIEW */}
                {cameraActive && (
                  <div className="camera-stream-container">
                    <video ref={videoRef} className="camera-video-stream" autoPlay playsInline muted />
                    <div className="camera-stream-controls">
                      <button
                        type="button"
                        className="btn-snap-photo"
                        onClick={capturePhotoFromCamera}
                      >
                        <Camera size={16} />
                        <span>📸 Capture Photo</span>
                      </button>
                      <button type="button" className="btn-cancel-camera" onClick={stopCamera}>
                        Cancel
                      </button>
                    </div>
                  </div>
                )}

                {/* HIDDEN CANVAS FOR CAPTURE */}
                <canvas ref={canvasRef} style={{ display: "none" }} />

                {/* PHOTO PREVIEW IF CAPTURED */}
                {!cameraActive && cardPhotoUrl ? (
                  <div className="card-photo-captured-box">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={cardPhotoUrl} alt="Captured Card Photo" className="captured-img-preview" />
                    <div className="captured-overlay-bar">
                      <span className="captured-name-tag">{cardPhotoName || "Treatment_Card.jpg"}</span>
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

                {/* MOBILE PHOTO RECEIVED BANNER */}
                {mobileReceivedNotice && (
                  <div className="mobile-received-banner" role="status">
                    <CheckCircle2 size={16} className="text-emerald" />
                    <span>✅ Treatment Card photo received from Mobile Phone!</span>
                  </div>
                )}

                {/* QR CODE DRAWER FOR SCANNING WITH PHONE */}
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
                      Point your phone camera at this QR code. It will open your mobile camera to snap the physical treatment card.
                    </p>

                    <div className="qr-backup-row">
                      <a
                        href={mobileUploadLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn-open-mobile-link"
                      >
                        <ExternalLink size={13} />
                        <span>Open Mobile Uploader in New Tab (Demo)</span>
                      </a>
                    </div>
                  </div>
                )}

                {/* BUTTONS TO LAUNCH CAMERA / FILE UPLOAD */}
                {!cameraActive && !cardPhotoUrl && (
                  <div className="photo-launch-buttons">
                    <button
                      type="button"
                      className="btn-launch-mobile-qr"
                      onClick={() => void handleOpenMobileQr()}
                      title="Scan QR code with your mobile camera to take and upload photo of physical card"
                    >
                      <QrCode size={18} />
                      <span>📱 Snap with Mobile (Scan QR)</span>
                    </button>

                    <button
                      type="button"
                      className="btn-launch-camera"
                      onClick={() => void startCamera()}
                    >
                      <Camera size={16} />
                      <span>📸 Snap Photo with Device Camera</span>
                    </button>

                    <button
                      type="button"
                      className="btn-launch-upload"
                      onClick={() => fileInputRef.current?.click()}
                    >
                      <Upload size={16} />
                      <span>📁 Upload Card Image File</span>
                    </button>

                    <button
                      type="button"
                      className="btn-launch-sample"
                      onClick={handleUseSampleCard}
                      title="Use pre-generated Ale Dental sample treatment card for testing"
                    >
                      <Sparkles size={15} />
                      <span>✨ Use Sample Treatment Card (Demo)</span>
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
              </div>

              {/* SECTION 2: PRESCRIPTION WRITER */}
              <div className="doc-consult-rx-card">
                <div className="section-head">
                  <div className="head-title">
                    <Pill size={16} className="text-emerald" />
                    <h4>Prescribe Medications (Rx)</h4>
                  </div>
                  <span className="head-hint">{medicines.length} medicines added</span>
                </div>

                {/* FAST PRESET CHIPS */}
                <div className="preset-chips-strip">
                  <span className="preset-label">Quick Nepali Dental Presets:</span>
                  <div className="preset-chips-list">
                    {DENTAL_PRESETS.map((p, idx) => (
                      <button
                        key={idx}
                        type="button"
                        className="preset-chip-btn"
                        onClick={() => addPresetMedicine(p.item)}
                        title={`Add ${p.item.name} (${p.item.frequency})`}
                      >
                        {p.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* MEDICINE ROWS LIST */}
                <div className="rx-items-table-container">
                  {medicines.map((med, index) => (
                    <div key={index} className="rx-item-editor-row">
                      <div className="rx-row-top">
                        <span className="rx-row-num">#{index + 1}</span>
                        <input
                          type="text"
                          className="rx-input-name"
                          placeholder="Medicine name (e.g. Amoxicillin 500mg)"
                          value={med.name}
                          onChange={(e) => handleMedicineChange(index, "name", e.target.value)}
                        />
                        <button
                          type="button"
                          className="rx-btn-remove"
                          onClick={() => removeMedicine(index)}
                          title="Remove medicine"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>

                      <div className="rx-row-bottom">
                        <div className="rx-field">
                          <label>Dosage</label>
                          <input
                            type="text"
                            placeholder="e.g. 500 mg"
                            value={med.dosage}
                            onChange={(e) => handleMedicineChange(index, "dosage", e.target.value)}
                          />
                        </div>

                        <div className="rx-field">
                          <label>Frequency</label>
                          <select
                            value={med.frequency}
                            onChange={(e) => handleMedicineChange(index, "frequency", e.target.value)}
                          >
                            <option value="1-1-1 (TDS)">1-1-1 (TDS · Thrice daily)</option>
                            <option value="1-0-1 (BD)">1-0-1 (BD · Twice daily)</option>
                            <option value="1-0-0 (OD)">1-0-0 (OD · Once daily)</option>
                            <option value="0-0-1 (Night)">0-0-1 (Night / Bedtime)</option>
                            <option value="1-1-1-1 (QDS)">1-1-1-1 (QDS · 4 times daily)</option>
                            <option value="SOS (As needed)">SOS (As needed / दुखाई भएमा)</option>
                          </select>
                        </div>

                        <div className="rx-field">
                          <label>Duration</label>
                          <select
                            value={med.duration}
                            onChange={(e) => handleMedicineChange(index, "duration", e.target.value)}
                          >
                            <option value="3 Days">3 Days</option>
                            <option value="5 Days">5 Days</option>
                            <option value="7 Days">7 Days</option>
                            <option value="10 Days">10 Days</option>
                            <option value="14 Days">14 Days</option>
                          </select>
                        </div>

                        <div className="rx-field flex-2">
                          <label>Instructions</label>
                          <input
                            type="text"
                            placeholder="e.g. After food / खाना पछि"
                            value={med.instructions}
                            onChange={(e) => handleMedicineChange(index, "instructions", e.target.value)}
                          />
                        </div>
                      </div>
                    </div>
                  ))}

                  <button
                    type="button"
                    className="btn-add-medicine-row"
                    onClick={addNewBlankMedicine}
                  >
                    <Plus size={15} />
                    <span>Add Another Medicine Row</span>
                  </button>
                </div>

                {/* DOCTOR CLINICAL ADVICE & INSTRUCTIONS */}
                <div className="rx-advice-group">
                  <label htmlFor="doc-advice-text">
                    👨‍⚕️ Clinical Advice &amp; Patient Post-Care Instructions:
                  </label>
                  <textarea
                    id="doc-advice-text"
                    rows={2}
                    placeholder="Enter instructions for patient (e.g. warm saline gargle, follow-up after 5 days...)"
                    value={clinicalNotes}
                    onChange={(e) => setClinicalNotes(e.target.value)}
                  />
                </div>
              </div>
            </div>

            {/* MODAL FOOTER */}
            <div className="doc-consult-footer">
              <button
                type="button"
                className="btn-close-consult"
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
                className="btn-submit-consult"
                onClick={() => void handleSubmitConsultation()}
                disabled={isSubmitting}
              >
                {isSubmitting ? (
                  <span>Submitting &amp; Alerting Reception…</span>
                ) : (
                  <>
                    <Send size={16} />
                    <span>🚀 Submit Prescription &amp; Send to Reception</span>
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
