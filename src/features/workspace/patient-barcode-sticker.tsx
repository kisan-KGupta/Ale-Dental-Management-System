"use client";

import { useMemo } from "react";
import { Printer, X, Tag } from "lucide-react";
import { encodeCode128 } from "@/lib/barcode/code128";
import "./patient-barcode-sticker.css";

export type PatientBarcodeData = {
  id: string;
  patientNumber: string;
  name: string;
  phone?: string | null;
  age?: number | null;
  gender?: string | null;
  branchName?: string | null;
  createdAt?: string | Date | null;
};

export function PatientBarcodeSticker({
  patient,
  onClose,
}: {
  patient: PatientBarcodeData;
  onClose?: () => void;
}) {
  const { bars, totalWidth } = useMemo(() => {
    return encodeCode128(patient.patientNumber || "P-00000");
  }, [patient.patientNumber]);

  const quietZone = 6;
  const moduleWidth = 1.4;
  const svgWidth = (totalWidth + quietZone * 2) * moduleWidth;
  const barcodeHeight = 32;

  const formattedDate = useMemo(() => {
    if (!patient.createdAt) return new Date().toISOString().slice(0, 10);
    return new Date(patient.createdAt).toISOString().slice(0, 10);
  }, [patient.createdAt]);

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="barcode-sticker-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="sticker-title">
      <div className="barcode-sticker-modal">
        <div className="barcode-sticker-modal-header no-print">
          <div className="barcode-sticker-title-wrap">
            <Tag size={18} className="text-orange" />
            <h3 id="sticker-title">Patient Barcode Sticker</h3>
          </div>
          <div className="barcode-sticker-actions">
            <button
              type="button"
              className="barcode-print-btn"
              onClick={handlePrint}
              aria-label="Print Barcode Sticker"
            >
              <Printer size={15} />
              <span>Print Sticker</span>
            </button>
            {onClose && (
              <button
                type="button"
                className="barcode-close-btn"
                onClick={onClose}
                aria-label="Close dialog"
              >
                <X size={18} />
              </button>
            )}
          </div>
        </div>

        <p className="barcode-sticker-hint no-print">
          Formatted for standard 50mm × 25mm (2&quot; × 1&quot;) thermal sticker label. Paste onto physical clinic card.
        </p>

        {/* PRINTABLE STICKER SURFACE */}
        <div className="barcode-sticker-container">
          <div className="barcode-sticker-label" id="printable-barcode-sticker">
            {/* Header */}
            <div className="sticker-header">
              <span className="sticker-clinic-name">ALE DENTAL CLINIC</span>
              <span className="sticker-branch">{patient.branchName || "Kathmandu"}</span>
            </div>

            {/* Barcode SVG */}
            <div className="sticker-barcode-wrap">
              <svg
                viewBox={`0 0 ${svgWidth} ${barcodeHeight}`}
                width={svgWidth}
                height={barcodeHeight}
                shapeRendering="crispEdges"
                className="sticker-barcode-svg"
              >
                {bars.map((bar, idx) => (
                  <rect
                    key={idx}
                    x={(bar.x + quietZone) * moduleWidth}
                    y={0}
                    width={bar.width * moduleWidth}
                    height={barcodeHeight}
                    fill="#000000"
                  />
                ))}
              </svg>
              <div className="sticker-barcode-num">{patient.patientNumber}</div>
            </div>

            {/* Patient Info */}
            <div className="sticker-info">
              <div className="sticker-patient-name">{patient.name}</div>
              <div className="sticker-patient-meta">
                <span>{patient.age ? `${patient.age}Y` : "—"} / {patient.gender ? patient.gender.toUpperCase().slice(0, 1) : "—"}</span>
                {patient.phone && <span>Ph: {patient.phone}</span>}
                <span>{formattedDate}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
