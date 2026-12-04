"use client";

import { useMemo, useRef } from "react";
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

  const quietZone = 10;
  const moduleWidth = 1.4;
  const svgWidth = (totalWidth + quietZone * 2) * moduleWidth;
  const barcodeHeight = 32;

  const formattedDate = useMemo(() => {
    if (!patient.createdAt) return new Date().toISOString().slice(0, 10);
    return new Date(patient.createdAt).toISOString().slice(0, 10);
  }, [patient.createdAt]);

  const labelRef = useRef<HTMLDivElement>(null);
  const handlePrint = () => {
    if (!labelRef.current) return;
    const frame = document.createElement("iframe");
    frame.title = "Print two patient labels";
    frame.style.cssText = "position:fixed;left:-10000px;width:60mm;height:30mm;border:0";
    document.body.appendChild(frame);
    const doc = frame.contentDocument;
    const printer = frame.contentWindow;
    if (!doc || !printer) { frame.remove(); return; }
    const style = doc.createElement("style");
    style.textContent = `
      @page { size: 60mm 30mm; margin: 0; }
      * { box-sizing: border-box; }
      html, body { margin: 0; padding: 0; font: 6pt/1.1 Arial, sans-serif; color: black; }
      .barcode-sticker-label { width:60mm; height:30mm; display:grid; grid-template-rows:20mm 3mm 7mm; overflow:hidden; }
      .barcode-sticker-label + .barcode-sticker-label { break-before:page; }
      .sticker-barcode-wrap { grid-row:1;padding:1mm 2mm;text-align:center; }
      svg { display:block; width:100%; height:15mm; }
      .sticker-barcode-num { font:bold 7pt/1 monospace; }
      .sticker-header { grid-row:2;display:flex;justify-content:space-between;gap:1mm;padding:0 2mm;font-size:5pt;font-weight:bold;white-space:nowrap; }
      .sticker-info { grid-row:3;min-width:0;padding:0 2mm; }
      .sticker-branch,.sticker-patient-name { overflow:hidden;text-overflow:ellipsis;white-space:nowrap; }
      .sticker-patient-name { font:bold 8pt/1.2 Arial,sans-serif; }
      .sticker-patient-meta { display:flex;justify-content:space-between;gap:1mm;font-size:5.5pt;line-height:1.2; }
    `;
    doc.head.appendChild(style);
    doc.body.append(labelRef.current.cloneNode(true), labelRef.current.cloneNode(true));
    printer.addEventListener("afterprint", () => frame.remove(), { once: true });
    printer.focus();
    printer.print();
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
              <span>Print 2 stickers</span>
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
          Two copies. Each label has a 60 × 20 mm barcode area and a 60 × 10 mm patient-details area below.
        </p>

        {/* PRINTABLE STICKER SURFACE */}
        <div className="barcode-sticker-container">
          <div className="barcode-sticker-label" ref={labelRef}>
            {/* Header */}
            <div className="sticker-header">
              <span className="sticker-clinic-name">ALE DENTAL CLINIC</span>
              <span className="sticker-branch">{patient.branchName || ""}</span>
            </div>

            {/* Barcode SVG */}
            <div className="sticker-barcode-wrap">
              <svg
                viewBox={`0 0 ${svgWidth} ${barcodeHeight}`}
                width={svgWidth}
                height={barcodeHeight}
                shapeRendering="crispEdges"
                preserveAspectRatio="none"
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
