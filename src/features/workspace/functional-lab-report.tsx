"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import QRCode from "qrcode";
import {
  Printer,
  ArrowLeft,
  ShieldCheck,
  CheckCircle2,
  FileText,
  FlaskConical,
  Activity,
  Layers,
  ChevronRight,
} from "lucide-react";
import "./functional-lab-report.css";

interface TestItem {
  name: string;
  result: string;
  flag?: "" | "L" | "H" | "NORMAL" | "PASSED";
  unit?: string;
  range?: string;
  method?: string;
  isGroupHeader?: boolean;
  isSubHeader?: boolean;
}

interface DepartmentPage {
  departmentTitle: string;
  pageNumber: number;
  totalPages: number;
  tests: TestItem[];
}

interface ReportPreset {
  id: string;
  tabLabel: string;
  title: string;
  patientName: string;
  patientNumber: string;
  reportNumber: string;
  ageGender: string;
  address: string;
  referredBy: string;
  collectedDate: string;
  reportedDate: string;
  collectionSite?: string;
  specimen?: string;
  testingDate?: string;
  barcodeNumber?: string;
  signatories?: {
    assistant?: { name: string; title: string; sign?: string };
    technologist?: { name: string; title: string; sign?: string };
    pathologist?: { name: string; title: string; sign?: string };
  };
  pages: DepartmentPage[];
}

const LUMBINI_HOSPITAL_LFT_TESTS: TestItem[] = [
  { name: "LFT", result: "", flag: "", unit: "", range: "", method: "", isGroupHeader: true },
  { name: "BILIRUBIN Total", result: "1.10", flag: "", unit: "mg/dl", range: "0.3-1.2", method: "Diazo with Sulphanilic Acid" },
  { name: "Bilirubin Direct", result: "0.40", flag: "", unit: "mg/dl", range: "0.0 - 0.4", method: "Diazo with Sulphanilic Acid" },
  { name: "SGPT", result: "21.00", flag: "", unit: "IU/L", range: "<40", method: "Spectrophotometry Method" },
  { name: "SGOT", result: "26.00", flag: "", unit: "IU/L", range: "< 37", method: "Spectrophotometry Method" },
  { name: "ALKALINE PHOSPHATASE", result: "77.00", flag: "", unit: "IU/L", range: "44-147 Adult / 90-340 Child", method: "Spectrophotometry Method" },
  { name: "TOTAL PROTEIN", result: "7.50", flag: "", unit: "gm/dl", range: "6.4-8.3", method: "Biuret reaction End Point" },
  { name: "ALBUMIN", result: "4.30", flag: "", unit: "gm/dl", range: "3.5-5.4", method: "Bromocresol Green" },
];

const LUMBINI_HOSPITAL_STOOL_TESTS: TestItem[] = [
  { name: "STOOL R/E", result: "", flag: "", unit: "", range: "", method: "", isGroupHeader: true },
  { name: "Stool Examination", result: "", flag: "", unit: "", range: "", method: "", isSubHeader: true },
  { name: "Physical Examination", result: "", flag: "", unit: "", range: "", method: "", isSubHeader: true },
  { name: "STOOL COLOR", result: "Brownish", flag: "", unit: "", range: "Brownish", method: "Visual Inspection" },
  { name: "Blood", result: "Absent", flag: "", unit: "", range: "Absent", method: "Chemical / Visual" },
  { name: "Mucus", result: "Absent", flag: "", unit: "", range: "Absent", method: "Visual Inspection" },
  { name: "Consistency", result: "Semi solid", flag: "", unit: "", range: "Formed / Soft", method: "Macroscopic" },
  { name: "Microscopic Examination", result: "", flag: "", unit: "", range: "", method: "", isSubHeader: true },
  { name: "RBC", result: "Nil", flag: "", unit: "/HPF", range: "Nil", method: "High Power Field" },
  { name: "Pus", result: "0-2", flag: "", unit: "/HPF", range: "0-5 /HPF", method: "High Power Field" },
  { name: "Protozoal Parasites", result: "Not found", flag: "", unit: "", range: "Not Found", method: "Direct Wet Mount" },
  { name: "Helminthic Parasites", result: "Not Found", flag: "", unit: "", range: "Not Found", method: "Saline / Iodine Mount" },
];

const OFFICIAL_HAEMATOLOGY_TESTS: TestItem[] = [
  { name: "CBC", result: "", flag: "", unit: "", range: "", method: "Coulter Counter", isGroupHeader: true },
  { name: "Total Leukocytes Count", result: "9900", flag: "", unit: "/cumm", range: "4000 - 11000", method: "" },
  { name: "Differential Leukocytes Count", result: "", flag: "", unit: "", range: "", method: "", isSubHeader: true },
  { name: "Neutrophils", result: "60", flag: "", unit: "%", range: "40 - 60", method: "h" },
  { name: "Lymphocytes", result: "35", flag: "", unit: "%", range: "20 - 40", method: "i" },
  { name: "Monocytes", result: "03", flag: "", unit: "%", range: "2 - 10", method: "j" },
  { name: "Eosinophils", result: "02", flag: "", unit: "%", range: "1 - 6", method: "k" },
  { name: "Basophils", result: "00", flag: "", unit: "%", range: "0 - 1", method: "l" },
  { name: "Haemoglobin", result: "14.2", flag: "", unit: "g/dl", range: "12.0 - 16.5", method: "" },
  { name: "Total RBC Count", result: "4.9", flag: "", unit: "million/cumm", range: "3.8 - 5.8", method: "" },
  { name: "Packed Cell Volume/Haematocrit", result: "45.0", flag: "", unit: "%", range: "36.0 - 48.0", method: "" },
  { name: "RBC Indices", result: "", flag: "", unit: "", range: "", method: "", isSubHeader: true },
  { name: "Mean Cell Volume", result: "91.0", flag: "", unit: "ft", range: "80 - 101", method: "" },
  { name: "Mean Cell Heamoglobin", result: "28.0", flag: "", unit: "pg/mL", range: "27 - 32", method: "" },
  { name: "Mean Cell Heamoglobin Concentration", result: "31.0", flag: "", unit: "g/dl", range: "31 - 37", method: "" },
  { name: "Platelets Count", result: "311000", flag: "", unit: "/cumm", range: "1,50,000 - 4,00,000", method: "" },
];

const OFFICIAL_BIOCHEMISTRY_TESTS: TestItem[] = [
  { name: "RFT (Renal Function Test)", result: "", flag: "", unit: "", range: "", method: "", isGroupHeader: true },
  { name: "UREA", result: "20.0", flag: "", unit: "mg/dL", range: "15 - 45", method: "Urease-UV/GLDH" },
  { name: "CREATININE", result: "0.9", flag: "", unit: "mg/dL", range: "0.4 - 1.4", method: "Jaffes Kinetic" },
  { name: "SODIUM", result: "138.0", flag: "", unit: "mEq/L", range: "135 - 146", method: "ISE-Direct" },
  { name: "POTASSIUM", result: "3.4", flag: "L", unit: "mEq/L", range: "3.5 - 5.5", method: "ISE-Direct" },

  { name: "LFT (Liver Function Test)", result: "", flag: "", unit: "", range: "", method: "", isGroupHeader: true },
  { name: "Total Bilirubin", result: "0.2", flag: "", unit: "mg/dL", range: "0.2 - 1.2", method: "Diazo Method" },
  { name: "Direct Bilirubin", result: "0.1", flag: "", unit: "mg/dL", range: "0.1 - 0.3", method: "Diazo Method" },
  { name: "SGPT (ALT)", result: "25.0", flag: "", unit: "IU/ml", range: "0 - 49", method: "UV Kinetic" },
  { name: "SGOT (AST)", result: "28.0", flag: "", unit: "IU/ml", range: "0 - 46", method: "UV Kinetic" },
  { name: "Alkaline Phosphatase", result: "165.0", flag: "", unit: "g/dl", range: "108 - 306", method: "PNP-AMP Kinetic" },
  { name: "Total Protein", result: "-", flag: "", unit: "g/dl", range: "6 - 8", method: "Biuret" },
  { name: "Albumin", result: "-", flag: "", unit: "g/dl", range: "3.4 - 4.7", method: "BCG" },

  { name: "LIPID PROFILE", result: "", flag: "", unit: "", range: "", method: "", isGroupHeader: true },
  { name: "CHOLESTEROL", result: "119.0", flag: "", unit: "mg/dL", range: "0 - 200", method: "CHOD-PAP" },
  { name: "TRIGLYCERIDE", result: "100.0", flag: "", unit: "mg/dL", range: "0 - 150", method: "GPO-PAP" },
  { name: "HDL", result: "38.0", flag: "", unit: "mg/dL", range: "40 -", method: "Precipitation" },
  { name: "LDL", result: "61.0", flag: "", unit: "mg/dL", range: "0 - 100", method: "Calculated" },
  { name: "VLDL", result: "20.0", flag: "", unit: "mg/dL", range: "5 - 40", method: "Calculated" },
  { name: "Fasting Blood Sugar (FBS)", result: "90.0", flag: "", unit: "mg/dL", range: "60 - 110", method: "GOD-POD" },
];

const DENTAL_PROSTHETICS_TESTS: TestItem[] = [
  { name: "Zirconia Crown (Monolithic Multi-Unit)", result: "Pass", flag: "PASSED", unit: "Unit", range: "Anterior Arch #11", method: "5-Axis CAD/CAM Milling", isGroupHeader: true },
  { name: "VITA Classical Shade Match", result: "A2 / Cervical Gradient A3", flag: "PASSED", unit: "Scale", range: "Matched to #21", method: "Spectrophotometer" },
  { name: "Marginal Fit Integrity", result: "< 25 µm (Hermetic Seal)", flag: "PASSED", unit: "µm", range: "< 50 µm", method: "Microscopic Die Check" },
  { name: "Occlusal Clearance & Contact", result: "0.2 mm relief / Canine Guidance", flag: "PASSED", unit: "mm", range: "Calibrated Articulator", method: "Semi-adjustable Articulator" },
  { name: "Glaze & Surface Polish", result: "Diamond High-Gloss Liquid Glaze", flag: "PASSED", unit: "Finish", range: "Mirror Smooth", method: "Sintering 1530°C" },
];

const RADIOLOGY_OPG_TESTS: TestItem[] = [
  { name: "Digital Orthopantomogram (Full Arch OPG)", result: "Reported", flag: "NORMAL", unit: "Status", range: "Normal Anatomy", method: "Direct Digital Sensor", isGroupHeader: true },
  { name: "Maxillary Dentition #18 to #28", result: "Intact restorations, no coronal caries", flag: "NORMAL", unit: "Status", range: "Normal anatomy", method: "Direct Digital Sensor" },
  { name: "Mandibular Dentition #38 to #48", result: "#38, #48 Mesioangular impaction", flag: "NORMAL", unit: "Status", range: "Asymptomatic", method: "Direct Digital Sensor" },
  { name: "Temporomandibular Joints (TMJ)", result: "Bilateral condyles smooth and symmetric", flag: "NORMAL", unit: "Status", range: "Normal translation", method: "Panoramic Digital" },
  { name: "Maxillary Sinuses", result: "Clear bilaterally, no mucosal thickening", flag: "NORMAL", unit: "Status", range: "Pneumatized normally", method: "Direct Digital Sensor" },
];

const REPORT_PRESETS: ReportPreset[] = [
  {
    id: "lph-official-report",
    tabLabel: "🏥 Lumbini Provincial Hospital Standard (LFT + Stool R/E)",
    title: "Clinical Laboratory Investigation Report",
    patientName: "BHARAT POUDEL",
    patientNumber: "26111076086 (outpatient)",
    reportNumber: "OP-615/3",
    ageGender: "34Y/M",
    address: ", Rupandehi",
    referredBy: "SELF",
    collectionSite: "LPH Hospital / Ale Dental Clinic",
    specimen: "Serum, Stool",
    collectedDate: "2026-11-19 13:11 PM (2083-08-04)",
    testingDate: "2026-11-19 14:11 PM",
    reportedDate: "2026-11-19 14:11 PM (2083-08-04)",
    barcodeNumber: "23522672352",
    signatories: {
      assistant: { name: "Mr. Rabindra Raman Puri / Prisa Lamichhane", title: "Lab Technician", sign: "R.R. Puri" },
      technologist: { name: "Kapil Mani Gyawali / Srijana Gaha", title: "Lab Technician", sign: "K.M. Gyawali" },
      pathologist: { name: "Consultant Pathologist / Dr. Manoj Ale", title: "Pathologist", sign: "Verified" },
    },
    pages: [
      {
        departmentTitle: "BIOCHEMISTRY",
        pageNumber: 1,
        totalPages: 1,
        tests: LUMBINI_HOSPITAL_LFT_TESTS,
      },
      {
        departmentTitle: "PARASITOLOGY",
        pageNumber: 1,
        totalPages: 1,
        tests: LUMBINI_HOSPITAL_STOOL_TESTS,
      },
    ],
  },
  {
    id: "full-official",
    tabLabel: "📋 Complete Official Report (2 Pages)",
    title: "Official Clinical Laboratory Investigation Report",
    patientName: "Mrs. Amit Kumar",
    patientNumber: "AL/00559/P",
    reportNumber: "AL/00561/B",
    ageGender: "24 Y/M",
    address: "Gaidahawa -3",
    referredBy: "Self",
    collectedDate: "18/06/2026 02:49 PM (04-03-2083)",
    reportedDate: "18/06/2026 3:02 PM",
    pages: [
      {
        departmentTitle: "DEPARTMENT OF HAEMATOLOGY TEST",
        pageNumber: 1,
        totalPages: 2,
        tests: OFFICIAL_HAEMATOLOGY_TESTS,
      },
      {
        departmentTitle: "DEPARTMENT OF BIOCHEMISTRY TEST",
        pageNumber: 2,
        totalPages: 2,
        tests: OFFICIAL_BIOCHEMISTRY_TESTS,
      },
    ],
  },
  {
    id: "page-1-haematology",
    tabLabel: "🩸 Page 1: Haematology (CBC)",
    title: "Department of Haematology Test",
    patientName: "Mrs. Amit Kumar",
    patientNumber: "AL/00559/P",
    reportNumber: "AL/00561/B",
    ageGender: "24 Y/M",
    address: "Gaidahawa -3",
    referredBy: "Self",
    collectedDate: "18/06/2026 02:49 PM (04-03-2083)",
    reportedDate: "18/06/2026 3:02 PM",
    pages: [
      {
        departmentTitle: "DEPARTMENT OF HAEMATOLOGY TEST",
        pageNumber: 1,
        totalPages: 1,
        tests: OFFICIAL_HAEMATOLOGY_TESTS,
      },
    ],
  },
  {
    id: "page-2-biochemistry",
    tabLabel: "🧪 Page 2: Biochemistry (RFT/LFT)",
    title: "Department of Biochemistry Test",
    patientName: "Mrs. Amit Kumar",
    patientNumber: "AL/00559/P",
    reportNumber: "AL/00561/B",
    ageGender: "24 Y/M",
    address: "Gaidahawa -3",
    referredBy: "Self",
    collectedDate: "18/06/2026 02:49 PM (04-03-2083)",
    reportedDate: "18/06/2026 3:02 PM",
    pages: [
      {
        departmentTitle: "DEPARTMENT OF BIOCHEMISTRY TEST",
        pageNumber: 1,
        totalPages: 1,
        tests: OFFICIAL_BIOCHEMISTRY_TESTS,
      },
    ],
  },
  {
    id: "prosthetics",
    tabLabel: "🦷 Dental Prosthetics (CAD/CAM)",
    title: "Department of Dental Prosthetics & CAD-CAM Record",
    patientName: "Barsha Bohora",
    patientNumber: "AL/00560/P",
    reportNumber: "AL/00562/B",
    ageGender: "26 Y/F",
    address: "Tansen -2, Palpa",
    referredBy: "Dr. Santosh Kandel (Prosthodontist)",
    collectedDate: "18/06/2026 03:15 PM (04-03-2083)",
    reportedDate: "18/06/2026 04:30 PM",
    pages: [
      {
        departmentTitle: "DEPARTMENT OF DENTAL PROSTHETICS & CAD-CAM",
        pageNumber: 1,
        totalPages: 1,
        tests: DENTAL_PROSTHETICS_TESTS,
      },
    ],
  },
  {
    id: "radiology",
    tabLabel: "📷 Radiology (Digital OPG)",
    title: "Department of Maxillofacial Radiology & Imaging",
    patientName: "Rolisha Rana",
    patientNumber: "AL/00561/P",
    reportNumber: "AL/00563/B",
    ageGender: "31 Y/F",
    address: "Butwal -6, Rupandehi",
    referredBy: "Dr. Manoj Ale (Consultant Dental Surgeon)",
    collectedDate: "18/06/2026 01:20 PM (04-03-2083)",
    reportedDate: "18/06/2026 01:45 PM",
    pages: [
      {
        departmentTitle: "DEPARTMENT OF MAXILLOFACIAL RADIOLOGY & IMAGING",
        pageNumber: 1,
        totalPages: 1,
        tests: RADIOLOGY_OPG_TESTS,
      },
    ],
  },
];

export function FunctionalLabReport({ returnUrl = "/app/live-lab" }: { returnUrl?: string }) {
  const [selectedPresetId, setSelectedPresetId] = useState<string>("lph-official-report");
  const current = REPORT_PRESETS.find((p) => p.id === selectedPresetId) ?? REPORT_PRESETS[0];
  const [qrCodeDataUrl, setQrCodeDataUrl] = useState<string>("");

  useEffect(() => {
    const verificationUrl = `https://aledental.com/verify-report?rep=${encodeURIComponent(current.reportNumber)}&pat=${encodeURIComponent(current.patientNumber)}`;
    QRCode.toDataURL(verificationUrl, {
      width: 130,
      margin: 1,
      color: { dark: "#000000", light: "#ffffff" },
    })
      .then(setQrCodeDataUrl)
      .catch(() => {});
  }, [current.reportNumber, current.patientNumber]);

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
              {REPORT_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  className={`preset-btn ${selectedPresetId === preset.id ? "active" : ""}`}
                  onClick={() => setSelectedPresetId(preset.id)}
                >
                  <span>{preset.tabLabel}</span>
                </button>
              ))}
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

      {/* MULTI-PAGE CONTAINER */}
      <div className="report-sheets-container">
        {current.pages.map((page, pIdx) => (
          <article
            key={pIdx}
            className={`official-lab-report-sheet ${pIdx > 0 ? "page-break-before" : ""}`}
          >
            {/* BACKGROUND EMBEDDED WATERMARK */}
            <div className="report-watermark-overlay" aria-hidden="true">
              <svg viewBox="0 0 400 400" width="340" height="340" className="watermark-svg">
                <circle cx="200" cy="200" r="185" fill="none" stroke="#24358b" strokeWidth="8" strokeOpacity="0.05" />
                <circle cx="200" cy="200" r="165" fill="none" stroke="#008450" strokeWidth="3" strokeDasharray="6 4" strokeOpacity="0.05" />
                <circle cx="200" cy="200" r="120" fill="none" stroke="#24358b" strokeWidth="4" strokeOpacity="0.05" />
                <path d="M 200,90 L 225,160 L 300,165 L 245,210 L 265,285 L 200,245 L 135,285 L 155,210 L 100,165 L 175,160 Z" fill="#24358b" fillOpacity="0.03" />
                <text x="200" y="325" textAnchor="middle" fontSize="22" fontWeight="700" fill="#24358b" fillOpacity="0.05" fontFamily="sans-serif">
                  ALE MEDICAL & DENTAL
                </text>
              </svg>
            </div>

            {/* TOP OFFICIAL RECOGNITION STRIP */}
            <div className="report-top-strip">
              <span className="top-regd">Regd. : 12740</span>
              <span className="top-recognition">नेपाल सरकारद्वारा पश्चिम नेपालमै पहिलो मान्यता प्राप्त</span>
              <span className="top-pan">PAN No. 300783582</span>
            </div>

            {/* OFFICIAL HEADER BRANDING */}
            <header className="report-header-official">
              {/* LEFT OFFICIAL CIRCULAR SEAL LOGO */}
              <div className="report-logo-seal">
                <svg viewBox="0 0 160 160" width="84" height="84" className="seal-svg" aria-label="Ale Medical Hall Official Seal">
                  <defs>
                    <path id={`topArc-${pIdx}`} d="M 20,80 A 60,60 0 0,1 140,80" fill="none" />
                    <path id={`botArc-${pIdx}`} d="M 140,80 A 60,60 0 0,1 20,80" fill="none" />
                  </defs>
                  <circle cx="80" cy="80" r="76" fill="#ffffff" stroke="#1a2b6b" strokeWidth="3.5" />
                  <circle cx="80" cy="80" r="70" fill="none" stroke="#008450" strokeWidth="1.2" strokeDasharray="4 2" />
                  <circle cx="80" cy="80" r="50" fill="#f8fafc" stroke="#1a2b6b" strokeWidth="2" />
                  
                  {/* Top curved text in Nepali */}
                  <text fontSize="11" fontWeight="700" fill="#1a2b6b" letterSpacing="0.8">
                    <textPath href={`#topArc-${pIdx}`} startOffset="50%" textAnchor="middle">
                      आले मेडिकल हल
                    </textPath>
                  </text>
                  
                  {/* Bottom curved text */}
                  <text fontSize="9.5" fontWeight="600" fill="#1a2b6b">
                    <textPath href={`#botArc-${pIdx}`} startOffset="50%" textAnchor="middle">
                      बुटवल-६, रुपन्देही
                    </textPath>
                  </text>

                  {/* Medical Emblem Star & Rod */}
                  <path d="M 80,48 L 84,66 L 102,68 L 88,80 L 93,98 L 80,88 L 67,98 L 72,80 L 58,68 L 76,66 Z" fill="#008450" opacity="0.9" />
                  {/* Caduceus / Rod of Asclepius */}
                  <line x1="80" y1="52" x2="80" y2="108" stroke="#1a2b6b" strokeWidth="3" strokeLinecap="round" />
                  <circle cx="80" cy="50" r="3.5" fill="#f58220" />
                  <path d="M 74,68 C 86,72 86,80 74,84 C 86,88 86,96 74,100" fill="none" stroke="#1a2b6b" strokeWidth="1.8" strokeLinecap="round" />
                </svg>
              </div>

              {/* CENTER OFFICIAL CLINIC TITLE & ADDRESS */}
              <div className="report-title-block">
                <h1 className="clinic-nepali-title">आले मेडिकल हल एण्ड आले डेण्टल क्लिनिक</h1>
                <h2 className="clinic-english-title">ALE MEDICAL HALL & ALE DENTAL CLINIC</h2>
                <p className="clinic-location">Butwal-6, Hospital Line, Rupandehi</p>
                <p className="clinic-phone">Ph. No. 071-539557</p>
              </div>

              {/* RIGHT BARCODE FOR REPORT / SPECIMEN */}
              <div className="report-barcode-box">
                <svg viewBox="0 0 160 52" width="130" height="42" className="barcode-svg" aria-label="Report Barcode">
                  <rect x="0" y="0" width="160" height="52" fill="#ffffff" />
                  {/* Precise realistic Code-128 barcode bars */}
                  {[
                    2, 5, 8, 10, 14, 16, 18, 22, 26, 28, 32, 36, 38, 40, 44, 48,
                    52, 54, 58, 62, 66, 68, 72, 74, 76, 80, 84, 88, 92, 94, 98,
                    102, 104, 108, 112, 114, 118, 122, 126, 128, 132, 136, 140, 144, 148, 152, 156
                  ].map((pos, i) => (
                    <line
                      key={i}
                      x1={pos}
                      y1="4"
                      x2={pos}
                      y2="38"
                      stroke="#000000"
                      strokeWidth={i % 4 === 0 ? 3.2 : i % 2 === 0 ? 2 : 1.2}
                    />
                  ))}
                  <text x="80" y="49" textAnchor="middle" fontSize="9" fontWeight="700" fill="#000000" letterSpacing="1.2">
                    {current.reportNumber}
                  </text>
                </svg>
              </div>
            </header>

            <div className="report-header-divider" />

            {/* PATIENT & INVESTIGATION DEMOGRAPHICS TABLE (Exact Hospital Format) */}
            <section className="report-demographics-section hospital-grid-box">
              <div className="demo-col-left">
                <div className="demo-table-row">
                  <span className="demo-prop">Name</span>
                  <span className="demo-colon">:</span>
                  <strong className="demo-val">{current.patientName}</strong>
                </div>
                <div className="demo-table-row">
                  <span className="demo-prop">Address</span>
                  <span className="demo-colon">:</span>
                  <span className="demo-val">{current.address}</span>
                </div>
                <div className="demo-table-row">
                  <span className="demo-prop">Referred By</span>
                  <span className="demo-colon">:</span>
                  <span className="demo-val">{current.referredBy}</span>
                </div>
                <div className="demo-table-row">
                  <span className="demo-prop">Collection Site</span>
                  <span className="demo-colon">:</span>
                  <span className="demo-val">{current.collectionSite || "LPH Hospital / Ale Dental Clinic"}</span>
                </div>
                <div className="demo-table-row">
                  <span className="demo-prop">Lab No</span>
                  <span className="demo-colon">:</span>
                  <strong className="demo-val">{current.reportNumber}</strong>
                </div>
                <div className="demo-table-row">
                  <span className="demo-prop">Specimen</span>
                  <span className="demo-colon">:</span>
                  <span className="demo-val">{current.specimen || "Serum, Stool"}</span>
                </div>
              </div>

              <div className="demo-col-right">
                <div className="demo-table-row">
                  <span className="demo-prop">Patient No.</span>
                  <span className="demo-colon">:</span>
                  <strong className="demo-val">{current.patientNumber}</strong>
                </div>
                <div className="demo-table-row">
                  <span className="demo-prop">Age/Sex</span>
                  <span className="demo-colon">:</span>
                  <span className="demo-val">{current.ageGender}</span>
                </div>
                <div className="demo-table-row">
                  <span className="demo-prop">Receiving Date</span>
                  <span className="demo-colon">:</span>
                  <span className="demo-val">{current.collectedDate}</span>
                </div>
                <div className="demo-table-row">
                  <span className="demo-prop">Testing Date</span>
                  <span className="demo-colon">:</span>
                  <span className="demo-val">{current.testingDate || current.reportedDate}</span>
                </div>
                <div className="demo-table-row">
                  <span className="demo-prop">Reporting Date</span>
                  <span className="demo-colon">:</span>
                  <span className="demo-val">{current.reportedDate}</span>
                </div>
              </div>
            </section>

            <div className="report-section-divider" />

            {/* DEPARTMENT TITLE BANNER (Centered bold uppercase like PDF) */}
            <div className="department-title-banner">
              <h3>{page.departmentTitle}</h3>
            </div>

            {/* INVESTIGATION RESULTS TABLE */}
            <table className="report-results-table-official">
              <thead>
                <tr>
                  <th className="th-test">Test(s)</th>
                  <th className="th-result">Finding(s)</th>
                  <th className="th-unit">Unit</th>
                  <th className="th-range">Ref. Range</th>
                  <th className="th-method">Method</th>
                </tr>
              </thead>
              <tbody>
                {page.tests.map((row, idx) => {
                  if (row.isGroupHeader) {
                    return (
                      <tr key={idx} className="group-header-row">
                        <td colSpan={4} className="group-header-title">
                          <strong>{row.name}</strong>
                        </td>
                        <td className="group-header-method">
                          {row.method ? <em>{row.method}</em> : null}
                        </td>
                      </tr>
                    );
                  }

                  if (row.isSubHeader) {
                    return (
                      <tr key={idx} className="sub-header-row">
                        <td colSpan={5} className="sub-header-title">
                          <u>{row.name}</u>
                        </td>
                      </tr>
                    );
                  }

                  const isFlagged = row.flag === "L" || row.flag === "H";

                  return (
                    <tr key={idx} className={`result-row ${isFlagged ? "flagged-row" : ""}`}>
                      <td className="td-test">
                        <span className="test-name-cell">{row.name}</span>
                      </td>
                      <td className="td-result">
                        <span className={`result-value ${isFlagged ? "flag-val" : ""}`}>
                          {row.result}
                        </span>
                        {row.flag ? (
                          <strong className={`flag-badge ${row.flag.toLowerCase()}`} style={{ marginLeft: "6px" }}>
                            {row.flag}
                          </strong>
                        ) : null}
                      </td>
                      <td className="td-unit">{row.unit}</td>
                      <td className="td-range">{row.range}</td>
                      <td className="td-method">{row.method || ""}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>

            {/* CLINICAL NOTE & END OF REPORT */}
            <div className="report-end-statement">
              <p className="clinical-correlation-note">Note: Please correlate with clinical conditions.</p>
              <div className="end-of-report-line">--- End Of Report ---</div>
            </div>

            {/* 3-TIER OFFICIAL HOSPITAL VERIFICATION FOOTER */}
            <footer className="report-bottom-signatures-grid">
              <div className="hospital-sig-box">
                <div className="sig-line-area">
                  <span className="sig-scribble">{current.signatories?.assistant?.sign || "R.R. Puri"}</span>
                </div>
                <strong className="sig-role">Lab Assistant / Technician</strong>
                <span className="sig-name">{current.signatories?.assistant?.name || "Mr. Rabindra Raman Puri / Prisa Lamichhane"}</span>
                <small className="sig-sub">{current.signatories?.assistant?.title || "Lab Technician"}</small>
              </div>

              <div className="hospital-sig-box">
                <div className="sig-line-area">
                  <span className="sig-scribble">{current.signatories?.technologist?.sign || "K.M. Gyawali"}</span>
                </div>
                <strong className="sig-role">Lab Technologist</strong>
                <span className="sig-name">{current.signatories?.technologist?.name || "Kapil Mani Gyawali / Srijana Gaha"}</span>
                <small className="sig-sub">{current.signatories?.technologist?.title || "Lab Technician"}</small>
              </div>

              <div className="hospital-sig-box">
                <div className="sig-line-area">
                  <span className="sig-verified-badge">✓ Verified &amp; Signed</span>
                </div>
                <strong className="sig-role">Pathologist</strong>
                <span className="sig-name">{current.signatories?.pathologist?.name || "Consultant Pathologist / Dr. Manoj Ale"}</span>
                <small className="sig-sub">Authorized Consultant Pathologist</small>
              </div>
            </footer>

            {/* BOTTOM MARGIN RUNNING INFO */}
            <div className="report-running-footer">
              <span>Printed from Lab Vending Machine · MediMaster LIMS ({new Date().toISOString().slice(0, 10)})</span>
              <span className="page-number-text">
                Page - {page.pageNumber}/{page.totalPages}
              </span>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
