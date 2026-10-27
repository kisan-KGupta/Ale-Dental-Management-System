"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Printer,
  ArrowLeft,
  ShieldCheck,
  CheckCircle2,
  FileText,
  FlaskConical,
  Activity,
  Layers,
} from "lucide-react";
import "./functional-lab-report.css";

interface TestRow {
  test: string;
  result: string;
  flag: "NORMAL" | "HIGH" | "LOW" | "PASSED";
  unit: string;
  range: string;
  method: string;
}

interface ReportPreset {
  id: string;
  title: string;
  patientName: string;
  patientNumber: string;
  ageGender: string;
  doctor: string;
  branch: string;
  specimen: string;
  department: string;
  notes: string;
  tests: TestRow[];
}

const REPORT_PRESETS: ReportPreset[] = [
  {
    id: "pre-op",
    title: "Pre-Operative Dental Surgical & Coagulation Profile",
    patientName: "Tej Prasad Khanal",
    patientNumber: "ADBBM8Y3T3ZF",
    ageGender: "42 Y / Male",
    doctor: "Dr. Birat Thapa (Oral & Maxillofacial Surgeon)",
    branch: "Bhupu Sainik Branch, Rupandehi",
    specimen: "EDTA Whole Blood & Sodium Citrate Plasma",
    department: "Haematology & Diagnostic Pathology",
    notes: "Patient cleared for minor oral surgery / surgical extraction under local anesthesia.",
    tests: [
      { test: "Haemoglobin (Hb)", result: "14.8", flag: "NORMAL", unit: "g/dL", range: "13.0 – 17.5", method: "Cyanmethaemoglobin" },
      { test: "Total Leukocyte Count (TLC)", result: "7,800", flag: "NORMAL", unit: "/cumm", range: "4,000 – 11,000", method: "Automated Cell Counter" },
      { test: "Platelet Count", result: "245,000", flag: "NORMAL", unit: "/cumm", range: "150,000 – 450,000", method: "Automated Impedance" },
      { test: "Bleeding Time (BT)", result: "2 min 15 sec", flag: "NORMAL", unit: "Minutes", range: "1 – 5 min", method: "Duke's Method" },
      { test: "Clotting Time (CT)", result: "5 min 30 sec", flag: "NORMAL", unit: "Minutes", range: "4 – 9 min", method: "Lee-White Method" },
      { test: "Fasting Blood Sugar (FBS)", result: "94", flag: "NORMAL", unit: "mg/dL", range: "70 – 100", method: "GOD-POD" },
    ],
  },
  {
    id: "prosthetics",
    title: "Dental Laboratory Prosthetics & Cad-Cam Fabrication Record",
    patientName: "Barsha Bohora",
    patientNumber: "ADBB0AYBA78R",
    ageGender: "26 Y / Female",
    doctor: "Dr. Santosh Kandel (Prosthodontist & Implantologist)",
    branch: "Bhupu Sainik Branch, Rupandehi",
    specimen: "3D Intraoral Digital Scan & High-Precision PVS Impression",
    department: "Dental Prosthetic Laboratory & CAD/CAM Milling",
    notes: "High-translucent multilayer zirconia crown. Fit verified on master die with passive seating and harmonious occlusion.",
    tests: [
      { test: "Restoration Type", result: "Zirconia Crown (Monolithic Multi-Unit)", flag: "PASSED", unit: "Unit", range: "Anterior Arch #11", method: "5-Axis Milling" },
      { test: "VITA Classical Shade", result: "A2 / Gingival Gradient A3", flag: "PASSED", unit: "Scale", range: "Matched to #21", method: "Digital Spectrophotometer" },
      { test: "Marginal Fit Integrity", result: "Under 25 microns (Hermetic)", flag: "PASSED", unit: "µm", range: "< 50 µm", method: "Optical Microscopy" },
      { test: "Occlusal Clearance & Contact", result: "0.2 mm relief / Canine guidance", flag: "PASSED", unit: "mm", range: "Articulator calibrated", method: "Semi-adjustable Articulator" },
      { test: "Glaze & Surface Polish", result: "Diamond High-Gloss Liquid Glaze", flag: "PASSED", unit: "Finish", range: "Mirror smooth", method: "Sintering Furnace 1530°C" },
    ],
  },
  {
    id: "radiology",
    title: "Maxillofacial Digital Imaging & Panoramic Radiograph (OPG)",
    patientName: "Rolisha Rana",
    patientNumber: "ADBBWETT7J2U",
    ageGender: "31 Y / Female",
    doctor: "Dr. Manoj Ale (Consultant Dental Surgeon)",
    branch: "Butwal Head Office, Traffic Chowk",
    specimen: "Digital Orthopantomogram (Full Arch OPG)",
    department: "Radiology & Maxillofacial Imaging",
    notes: "No active periapical radiolucency. Alveolar bone crest levels within physiological limits. Lower third molars vertically impacted.",
    tests: [
      { test: "Maxillary Dentition #18 to #28", result: "Intact restorations, no coronal caries", flag: "NORMAL", unit: "Status", range: "Normal anatomy", method: "Direct Digital Sensor" },
      { test: "Mandibular Dentition #38 to #48", result: "#38, #48 Mesioangular impaction", flag: "NORMAL", unit: "Status", range: "Asymptomatic", method: "Direct Digital Sensor" },
      { test: "Temporomandibular Joints (TMJ)", result: "Bilateral condyles smooth and symmetric", flag: "NORMAL", unit: "Status", range: "Normal fossa translation", method: "Digital Panoramic" },
      { test: "Maxillary Sinuses", result: "Clear bilaterally, no mucosal thickening", flag: "NORMAL", unit: "Status", range: "Pneumatized normally", method: "Direct Digital Sensor" },
    ],
  },
];

export function FunctionalLabReport({ returnUrl = "/app/live-lab" }: { returnUrl?: string }) {
  const [selectedPresetId, setSelectedPresetId] = useState<string>("pre-op");
  const current = REPORT_PRESETS.find((p) => p.id === selectedPresetId) ?? REPORT_PRESETS[0];

  return (
    <div className="functional-lab-report-wrapper">
      {/* CONTROL TOOLBAR (Hidden in Print) */}
      <div className="report-action-toolbar no-print">
        <div className="toolbar-left">
          <Link href={returnUrl} className="btn-back-link">
            <ArrowLeft size={16} />
            <span>Back to Laboratory</span>
          </Link>
          <div className="preset-selector-group">
            <label>Template View:</label>
            <div className="preset-buttons">
              <button
                type="button"
                className={`preset-btn ${selectedPresetId === "pre-op" ? "active" : ""}`}
                onClick={() => setSelectedPresetId("pre-op")}
              >
                <Activity size={14} />
                <span>Surgical Coagulation</span>
              </button>
              <button
                type="button"
                className={`preset-btn ${selectedPresetId === "prosthetics" ? "active" : ""}`}
                onClick={() => setSelectedPresetId("prosthetics")}
              >
                <Layers size={14} />
                <span>Dental Prosthetics / Crown</span>
              </button>
              <button
                type="button"
                className={`preset-btn ${selectedPresetId === "radiology" ? "active" : ""}`}
                onClick={() => setSelectedPresetId("radiology")}
              >
                <FlaskConical size={14} />
                <span>Digital OPG X-Ray</span>
              </button>
            </div>
          </div>
        </div>

        <div className="toolbar-right">
          <button type="button" className="btn-print-official" onClick={() => window.print()}>
            <Printer size={16} />
            <span>Print Official Report (A4)</span>
          </button>
        </div>
      </div>

      {/* A4 REPORT SHEET */}
      <article className="official-lab-report-sheet" id="official-lab-report-document">
        {/* CLINIC HEADER */}
        <header className="report-header">
          <div className="report-brand">
            <h1>ALE DENTAL CARE & DIAGNOSTIC LAB</h1>
            <p className="brand-sub">Comprehensive Dental Clinical & Oral Pathology Services</p>
            <p className="brand-branch">
              <strong>{current.branch}</strong> · Butwal / Palpa, Nepal
            </p>
            <p className="brand-meta">
              Regd. No: <strong>48912/078/079</strong> · PAN: <strong>609845123</strong> · Phone: 071-540123 / 9857063223
            </p>
          </div>
          <div className="report-auth-stamp">
            <div className="report-type-badge">OFFICIAL CLINICAL REPORT</div>
            <div className="report-verified-pill">
              <ShieldCheck size={14} />
              <span>VERIFIED & RELEASED</span>
            </div>
          </div>
        </header>

        {/* PATIENT DEMOGRAPHICS BAR */}
        <section className="report-demographics-grid">
          <div className="demographics-col">
            <div className="demo-item">
              <span className="demo-label">Patient Name:</span>
              <strong className="demo-val patient-highlight">{current.patientName}</strong>
            </div>
            <div className="demo-item">
              <span className="demo-label">Patient / Reg. ID:</span>
              <strong className="demo-val">{current.patientNumber}</strong>
            </div>
            <div className="demo-item">
              <span className="demo-label">Age / Gender:</span>
              <span className="demo-val">{current.ageGender}</span>
            </div>
            <div className="demo-item">
              <span className="demo-label">Referred By:</span>
              <span className="demo-val doctor-highlight">{current.doctor}</span>
            </div>
          </div>

          <div className="demographics-col right">
            <div className="demo-item">
              <span className="demo-label">Report Number:</span>
              <strong className="demo-val">REP-2082-{current.patientNumber.slice(-4)}</strong>
            </div>
            <div className="demo-item">
              <span className="demo-label">Collected Date:</span>
              <span className="demo-val">2082/08/13 BS (2026-10-27 AD)</span>
            </div>
            <div className="demo-item">
              <span className="demo-label">Reported Date:</span>
              <span className="demo-val">2082/08/13 BS (2026-10-27 AD)</span>
            </div>
            <div className="demo-item">
              <span className="demo-label">Specimen / Matrix:</span>
              <span className="demo-val">{current.specimen}</span>
            </div>
          </div>
        </section>

        {/* DEPARTMENT HEADING */}
        <div className="report-department-banner">
          <h2>Department of {current.department}</h2>
          <span>Investigation: {current.title}</span>
        </div>

        {/* INVESTIGATION RESULTS TABLE */}
        <table className="report-results-table">
          <thead>
            <tr>
              <th style={{ width: "32%" }}>Test / Parameter</th>
              <th style={{ width: "20%" }}>Observed Result</th>
              <th style={{ width: "12%", textAlign: "center" }}>Flag</th>
              <th style={{ width: "12%" }}>Unit</th>
              <th style={{ width: "24%" }}>Biological Reference Interval</th>
            </tr>
          </thead>
          <tbody>
            {current.tests.map((item, idx) => (
              <tr key={idx}>
                <td>
                  <strong>{item.test}</strong>
                  <span className="method-note">Method: {item.method}</span>
                </td>
                <td>
                  <strong className="result-val">{item.result}</strong>
                </td>
                <td style={{ textAlign: "center" }}>
                  <span className={`flag-tag ${item.flag.toLowerCase()}`}>
                    {item.flag === "PASSED" ? "PASS" : item.flag}
                  </span>
                </td>
                <td>{item.unit}</td>
                <td>{item.range}</td>
              </tr>
            ))}
          </tbody>
        </table>

        {/* CLINICAL IMPRESSION / NOTES */}
        <section className="report-notes-box">
          <strong>Pathological Interpretation & Notes:</strong>
          <p>{current.notes}</p>
        </section>

        {/* SIGNATORIES & SECURITY FOOTER */}
        <footer className="report-signatures-footer">
          <div className="sign-column">
            <div className="sign-line" />
            <strong>Laboratory Technologist</strong>
            <span>Manoj Ale, Dental Lab Tech</span>
          </div>

          <div className="qr-security-column">
            <div className="qr-dummy-box">
              <ShieldCheck size={36} className="shield-icon" />
            </div>
            <span>Encrypted Verification Code</span>
            <small>Scan inside Ale Dental ERP</small>
          </div>

          <div className="sign-column">
            <div className="sign-line" />
            <strong>Consultant / Dental Verifier</strong>
            <span>Dr. Birat Thapa, MDS (NMC No. 43219800)</span>
          </div>
        </footer>

        <div className="report-disclaimer">
          <p>
            This report represents verified diagnostic observations under controlled clinical laboratory standards.
            For online patient verification, visit <strong>www.aledental.com</strong> or contact Ale Dental Head Office, Butwal.
          </p>
        </div>
      </article>
    </div>
  );
}
