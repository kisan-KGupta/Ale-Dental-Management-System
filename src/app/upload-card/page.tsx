"use client";

import { useState, useRef, useEffect, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import {
  Camera,
  Upload,
  CheckCircle2,
  AlertTriangle,
  RotateCw,
  Image as ImageIcon,
  Check,
  Send,
  X,
  Sparkles,
} from "lucide-react";
import "./upload-card.css";

function MobileUploadCardContent() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token") || "";
  const patientName = searchParams.get("patientName") || "Patient";
  const patientNumber = searchParams.get("patientNumber") || "ALE-PATIENT";
  const branchName = searchParams.get("branchName") || "Ale Dental Clinic";

  const [cardPhotoUrl, setCardPhotoUrl] = useState<string | null>(null);
  const [cardPhotoName, setCardPhotoName] = useState<string>("");
  const [isCompressing, setIsCompressing] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [error, setError] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Compress high-resolution smartphone photos down to fast, lightweight JPEG Data URL
  function processFile(file: File) {
    setIsCompressing(true);
    setError("");
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        const maxWidth = 1280;
        let width = img.width;
        let height = img.height;
        if (width > maxWidth) {
          height = Math.round((height * maxWidth) / width);
          width = maxWidth;
        }

        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (ctx) {
          ctx.drawImage(img, 0, 0, width, height);
          const compressed = canvas.toDataURL("image/jpeg", 0.82);
          setCardPhotoUrl(compressed);
          setCardPhotoName(file.name || `Treatment_Card_${patientNumber}.jpg`);
        }
        setIsCompressing(false);
      };
      img.onerror = () => {
        setError("Could not read image file. Please try taking another photo.");
        setIsCompressing(false);
      };
      img.src = e.target?.result as string;
    };
    reader.readAsDataURL(file);
  }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file) {
      processFile(file);
    }
  }

  function handleUseSample() {
    const svg = `
      <svg xmlns="http://www.w3.org/2000/svg" width="640" height="420" viewBox="0 0 640 420" fill="#f8fafc">
        <rect width="640" height="420" fill="#ffffff" stroke="#94a3b8" stroke-width="3" rx="10"/>
        <rect x="0" y="0" width="640" height="60" fill="#24358b"/>
        <text x="25" y="38" font-family="sans-serif" font-size="18" font-weight="bold" fill="#ffffff">ALE DENTAL CLINIC — TREATMENT CARD (MOBILE)</text>
        <text x="520" y="38" font-family="sans-serif" font-size="13" font-weight="bold" fill="#f58220">${patientNumber}</text>
        
        <text x="25" y="90" font-family="sans-serif" font-size="13" font-weight="bold" fill="#0f172a">Patient: ${patientName}</text>
        <text x="360" y="90" font-family="sans-serif" font-size="13" fill="#475569">Branch: ${branchName}</text>
        <line x1="25" y1="120" x2="615" y2="120" stroke="#cbd5e1" stroke-width="1.5"/>

        <text x="25" y="150" font-family="sans-serif" font-size="13" font-weight="bold" fill="#1e293b">Doctor Clinical Findings &amp; Handwritten Notes:</text>
        <text x="25" y="175" font-family="sans-serif" font-size="12" font-style="italic" fill="#334155">• Tooth #46: Deep disto-occlusal caries. Pulpal exposure (+ve).</text>
        <text x="25" y="198" font-family="sans-serif" font-size="12" font-style="italic" fill="#334155">• Procedure: Biomechanical prep completed. Formocresol cotton placed. Temp Cavit.</text>
        
        <rect x="25" y="225" width="590" height="110" fill="#f0fdf4" stroke="#86efac" stroke-width="1.5" rx="8"/>
        <text x="38" y="250" font-family="sans-serif" font-size="13" font-weight="bold" fill="#166534">Prescribed Medicines (Rx):</text>
        <text x="38" y="272" font-family="sans-serif" font-size="12" fill="#14532d">1. Amoxicillin 500mg Cap — 1 TDS x 5 days (After food)</text>
        <text x="38" y="292" font-family="sans-serif" font-size="12" fill="#14532d">2. Metronidazole 400mg Tab — 1 TDS x 5 days (After food)</text>
        <text x="38" y="312" font-family="sans-serif" font-size="12" fill="#14532d">3. Ibuprofen + Paracetamol — 1 BD PRN for pain</text>
        
        <text x="25" y="375" font-family="sans-serif" font-size="12" fill="#64748b">Date: ${new Date().toISOString().slice(0, 10)}</text>
        <text x="440" y="375" font-family="sans-serif" font-size="13" font-weight="bold" fill="#24358b">Dr. Attending</text>
      </svg>
    `;
    setCardPhotoUrl("data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg));
    setCardPhotoName(`Mobile_Sample_Card_${patientNumber}.svg`);
  }

  async function handleSendPhoto() {
    if (!token || !cardPhotoUrl) {
      setError("Please take a photo of the card before uploading.");
      return;
    }

    setIsSubmitting(true);
    setError("");
    try {
      const res = await fetch("/api/card-photos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          token,
          cardPhotoUrl,
          cardPhotoName: cardPhotoName || `Treatment_Card_${patientNumber}.jpg`,
          patientName,
          patientNumber,
        }),
      });

      const body = await res.json();
      if (!res.ok) throw new Error(body.error || "Failed to upload photo.");

      setIsSuccess(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error uploading card photo.");
      setIsSubmitting(false);
    }
  }

  return (
    <div className="mobile-upload-container">
      {/* BRAND HEADER */}
      <header className="mobile-brand-header">
        <div className="header-logo-row">
          <div className="clinic-badge">ALE DENTAL</div>
          <span className="header-tag">Mobile Treatment Card Camera</span>
        </div>
      </header>

      {/* PATIENT CONTEXT CARD */}
      <section className="mobile-patient-strip">
        <div className="patient-avatar-circle">
          {patientName.split(" ").map((n) => n[0]).slice(0, 2).join("")}
        </div>
        <div className="patient-info-text">
          <h2>{patientName}</h2>
          <div className="patient-sub-tags">
            <span className="patient-id-chip">{patientNumber}</span>
            <span className="branch-chip">{branchName}</span>
          </div>
        </div>
      </section>

      {/* MAIN UPLOAD WORKBENCH */}
      <main className="mobile-card-workbench">
        {isSuccess ? (
          <div className="mobile-success-state">
            <div className="success-icon-wrap">
              <CheckCircle2 size={54} className="text-emerald" />
            </div>
            <h2>Treatment Card Photo Uploaded!</h2>
            <p>
              The photo has been sent to your <strong>Desktop Doctor Station</strong> and added to <strong>{patientName}</strong>&apos;s profile.
            </p>
            <div className="success-next-steps">
              <Check size={18} className="text-emerald" />
              <span>You can now look at your computer screen to complete the prescription.</span>
            </div>
            <button
              type="button"
              className="btn-upload-another"
              onClick={() => {
                setCardPhotoUrl(null);
                setIsSuccess(false);
              }}
            >
              Take Another Photo
            </button>
          </div>
        ) : (
          <div className="mobile-form-box">
            <div className="instruction-box">
              <h3>📸 Snap Physical OPD Card</h3>
              <p>
                Point your phone camera directly at the physical treatment card issued by reception. Ensure handwritten notes and doctor advice are clear.
              </p>
            </div>

            {error && (
              <div className="mobile-error-alert" role="alert">
                <AlertTriangle size={16} />
                <span>{error}</span>
              </div>
            )}

            {/* PREVIEW BOX */}
            {cardPhotoUrl ? (
              <div className="mobile-photo-preview-wrap">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={cardPhotoUrl} alt="Captured Treatment Card" className="mobile-preview-img" />
                <div className="preview-action-overlay">
                  <button
                    type="button"
                    className="btn-retake-mobile"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <RotateCw size={14} />
                    <span>Retake Photo</span>
                  </button>
                  <button
                    type="button"
                    className="btn-clear-mobile"
                    onClick={() => setCardPhotoUrl(null)}
                    aria-label="Remove photo"
                  >
                    <X size={16} />
                  </button>
                </div>
              </div>
            ) : (
              <div
                className="mobile-camera-trigger-zone"
                onClick={() => fileInputRef.current?.click()}
              >
                <div className="camera-icon-bubble">
                  <Camera size={38} />
                </div>
                <strong>Tap to Open Phone Camera</strong>
                <span>Snap crisp photo of patient OPD card</span>
              </div>
            )}

            {isCompressing && (
              <p className="compressing-text">Optimizing card photo for instant sync…</p>
            )}

            {/* HIDDEN INPUT FOR NATIVE SMARTPHONE CAMERA */}
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              style={{ display: "none" }}
              onChange={handleFileChange}
            />

            {/* ACTION BUTTONS */}
            <div className="mobile-action-buttons">
              {!cardPhotoUrl ? (
                <>
                  <button
                    type="button"
                    className="btn-primary-camera"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <Camera size={20} />
                    <span>📸 Snap Photo with Mobile Camera</span>
                  </button>

                  <button
                    type="button"
                    className="btn-secondary-demo"
                    onClick={handleUseSample}
                  >
                    <Sparkles size={16} />
                    <span>✨ Use Sample OPD Card (Demo)</span>
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  className="btn-upload-to-desktop"
                  disabled={isSubmitting}
                  onClick={() => void handleSendPhoto()}
                >
                  {isSubmitting ? (
                    <span>Uploading to Desktop…</span>
                  ) : (
                    <>
                      <Send size={18} />
                      <span>🚀 Upload Card Photo to Desktop Station</span>
                    </>
                  )}
                </button>
              )}
            </div>
          </div>
        )}
      </main>

      <footer className="mobile-footer">
        <p>Ale Dental Workspace · Secure Chairside Clinical Camera</p>
      </footer>
    </div>
  );
}

export default function MobileUploadCardPage() {
  return (
    <Suspense fallback={<div className="mobile-loading-screen">Loading Treatment Card Camera…</div>}>
      <MobileUploadCardContent />
    </Suspense>
  );
}
