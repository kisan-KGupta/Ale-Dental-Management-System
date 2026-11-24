"use client";

import React from "react";
import { X, Printer, TestTube2 } from "lucide-react";
import "./lab-specimen-label-print.css";

export interface SpecimenLabelData {
  voucherNo: string;
  miti: string;
  patientName: string;
  patientNumber?: string;
  age: number | string;
  ageType?: string;
  gender: string;
  sampleType: string;
  tests: string[];
  referredBy?: string;
  branchName?: string;
}

interface SpecimenLabelPrintProps {
  data: SpecimenLabelData;
  onClose: () => void;
}

export function SpecimenLabelPrint({ data, onClose }: SpecimenLabelPrintProps) {
  function handlePrint() {
    window.print();
  }

  const ageDisplay = data.age ? `${data.age} ${data.ageType || "Y"}` : "-";
  const genderDisplay = data.gender ? data.gender.toUpperCase() : "-";

  return (
    <div className="specimen-label-modal-backdrop" onClick={onClose} role="dialog" aria-modal="true">
      <div className="specimen-label-modal" onClick={(e) => e.stopPropagation()}>
        <div className="specimen-modal-head">
          <h3>
            <TestTube2 size={18} />
            Laboratory Specimen Tube Label (Thermal Sticker)
          </h3>
          <button type="button" onClick={onClose} aria-label="Close dialog">
            <X size={18} />
          </button>
        </div>

        <div className="specimen-modal-body">
          <div className="specimen-sticker-sheet">
            <div className="sticker-header">
              <span className="sticker-clinic-name">ALE MEDICAL HALL & DENTAL</span>
              <span className="sticker-branch">{data.branchName || "PATHOLOGY LAB"}</span>
            </div>

            <div className="sticker-barcode-row">
              <span className="sticker-voucher-no">{data.voucherNo}</span>
              <span className="sticker-miti">Miti: {data.miti}</span>
            </div>

            {/* Visual Barcode representation for barcode scanners */}
            <div
              style={{
                fontFamily: "monospace",
                letterSpacing: "4px",
                fontSize: "13px",
                fontWeight: 900,
                textAlign: "center",
                background: "#0f172a",
                color: "#ffffff",
                padding: "2px 0",
                borderRadius: "2px",
                margin: "2px 0 5px 0",
              }}
            >
              ||| | |||| | ||| || |||
            </div>

            <div className="sticker-patient-line">
              {data.patientName} {data.patientNumber ? `(${data.patientNumber})` : ""}
            </div>

            <div className="sticker-meta-row">
              <span>Age/Sex: {ageDisplay} / {genderDisplay}</span>
              <span style={{ fontWeight: 700, color: "#ea580c" }}>{data.sampleType || "Specimen"}</span>
            </div>

            <div className="sticker-tests-box" title={data.tests.join(", ")}>
              <strong>Tests: </strong> {data.tests.length > 0 ? data.tests.join(", ") : "Diagnostic Profile"}
            </div>

            {data.referredBy && (
              <div className="sticker-ref-by">
                Ref: {data.referredBy}
              </div>
            )}
          </div>

          <p style={{ marginTop: "14px", fontSize: "11.5px", color: "#64748b", textAlign: "center" }}>
            Ready for 50mm × 30mm thermal label printers (Zebra, TSC, Xprinter). Fits blood vacutainer tubes & sample vials.
          </p>
        </div>

        <div className="specimen-modal-footer">
          <button
            type="button"
            onClick={onClose}
            style={{
              padding: "8px 14px",
              border: "1px solid #cbd5e1",
              background: "#ffffff",
              borderRadius: "8px",
              fontSize: "13px",
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            Cancel
          </button>
          <button type="button" className="btn-print-sticker" onClick={handlePrint}>
            <Printer size={15} />
            Print Tube Label
          </button>
        </div>
      </div>
    </div>
  );
}
