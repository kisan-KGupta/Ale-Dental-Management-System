"use client";

import React, { useState, useMemo } from "react";
import {
  Pencil,
  Eye,
  Search,
  Printer,
  X,
  Sliders,
} from "lucide-react";
import "./medimaster-investigation-todolist.css";

export interface InvestigationResultItem {
  testName: string;
  resultValue: string;
  unit: string;
  normalRange: string;
  flag: "NORMAL" | "HIGH" | "LOW" | "ABNORMAL" | "";
  remarks?: string;
}

export interface InvestigationRecord {
  id: string;
  sn: number;
  reportNo: string; // e.g. AL/00986/B
  patientId: string; // e.g. AL/00980/P
  date: string;
  patientName: string;
  agentName: string; // referring doctor/partner
  age?: string;
  gender?: string;
  reportStatus: "Pending" | "Completed" | "Dispatch" | "Partial";
  approvalStatus: "All" | "Pending" | "Approved" | "Hold" | "Canceled";
  results: InvestigationResultItem[];
  verifiedBy?: string;
  verifiedAt?: string;
}

interface MediMasterInvestigationTodoListProps {
  branchName?: string;
}

export function MediMasterInvestigationTodoList({
  branchName = "ALE MEDICAL HALL & ALE DENTAL CLINIC - 115",
}: MediMasterInvestigationTodoListProps) {
  // Filter states
  const [approvalStatusFilter, setApprovalStatusFilter] = useState<string>("All");
  const [reportTypeFilter, setReportTypeFilter] = useState<"Bill Wise" | "Test Wise">("Bill Wise");
  const [reportStatusBottomFilter, setReportStatusBottomFilter] = useState<string>("All");
  const [searchCategory, setSearchCategory] = useState("All");
  const [searchQuery, setSearchQuery] = useState("");
  const [entriesPerPage, setEntriesPerPage] = useState(10);
  const [notice, setNotice] = useState("");

  // Modals
  const [editingRecord, setEditingRecord] = useState<InvestigationRecord | null>(null);
  const [viewingRecord, setViewingRecord] = useState<InvestigationRecord | null>(null);

  // Seed records directly from MediMaster Screenshot 2 (b11a4bc6.png)
  const [records, setRecords] = useState<InvestigationRecord[]>([
    {
      id: "inv-19",
      sn: 19,
      reportNo: "AL/00986/B",
      patientId: "AL/00980/P",
      date: "10/28/2026",
      patientName: "Mrs. Kamala Gyawali",
      agentName: "Bhupu Sainik Dental Pvt. Ltd.",
      age: "42",
      gender: "F",
      reportStatus: "Pending",
      approvalStatus: "Pending",
      results: [
        { testName: "Urea", resultValue: "28", unit: "mg/dL", normalRange: "15 - 45", flag: "NORMAL" },
        { testName: "Creatinine", resultValue: "0.9", unit: "mg/dL", normalRange: "0.6 - 1.2", flag: "NORMAL" },
        { testName: "Uric Acid", resultValue: "5.4", unit: "mg/dL", normalRange: "3.5 - 7.2", flag: "NORMAL" },
      ],
    },
    {
      id: "inv-18",
      sn: 18,
      reportNo: "AL/00940/B",
      patientId: "AL/00934/P",
      date: "10/12/2026",
      patientName: "Mr. Gyan Bahadur Gurung",
      agentName: "ALE MEDICAL HALL",
      age: "58",
      gender: "M",
      reportStatus: "Pending",
      approvalStatus: "Pending",
      results: [
        { testName: "CBC (Complete Blood Count)", resultValue: "", unit: "Profile", normalRange: "Standard", flag: "" },
        { testName: "ESR", resultValue: "", unit: "mm/hr", normalRange: "0 - 20", flag: "" },
      ],
    },
    {
      id: "inv-17",
      sn: 17,
      reportNo: "AL/00929/B",
      patientId: "AL/00923/P",
      date: "10/09/2026",
      patientName: "Mrs. Sita Dhakal",
      agentName: "Dr. Manoj Ale",
      age: "35",
      gender: "F",
      reportStatus: "Pending",
      approvalStatus: "Pending",
      results: [
        { testName: "THYROID FUNCTION TEST (TFT)", resultValue: "", unit: "Profile", normalRange: "Standard", flag: "" },
      ],
    },
    {
      id: "inv-16",
      sn: 16,
      reportNo: "AL/00869/B",
      patientId: "AL/00863/P",
      date: "09/20/2026",
      patientName: "Miss. Putali Singh",
      agentName: "Bhupu Sainik Dental Pvt. Ltd.",
      age: "24",
      gender: "F",
      reportStatus: "Pending",
      approvalStatus: "Pending",
      results: [
        { testName: "VITAMIN D (VIT.D)", resultValue: "18.5", unit: "ng/mL", normalRange: "30 - 100", flag: "LOW", remarks: "Deficiency noted" },
      ],
    },
    {
      id: "inv-15",
      sn: 15,
      reportNo: "AL/00861/B",
      patientId: "AL/00855/P",
      date: "09/18/2026",
      patientName: "Mr. Amrit Singh Chhetri",
      agentName: "Dr. Barsha Thapa",
      age: "49",
      gender: "M",
      reportStatus: "Pending",
      approvalStatus: "Pending",
      results: [
        { testName: "LIPID PROFILE", resultValue: "", unit: "Profile", normalRange: "Standard", flag: "" },
      ],
    },
    {
      id: "inv-14",
      sn: 14,
      reportNo: "AL/00823/B",
      patientId: "AL/00817/P",
      date: "09/02/2026",
      patientName: "Mrs. Mina Poudel",
      agentName: "ALE MEDICAL HALL",
      age: "61",
      gender: "F",
      reportStatus: "Pending",
      approvalStatus: "Pending",
      results: [
        { testName: "Blood Sugar (R)", resultValue: "165", unit: "mg/dL", normalRange: "70 - 140", flag: "HIGH" },
        { testName: "HbA1C", resultValue: "7.2", unit: "%", normalRange: "< 5.7", flag: "HIGH" },
      ],
    },
    {
      id: "inv-13",
      sn: 13,
      reportNo: "AL/00785/B",
      patientId: "AL/00779/P",
      date: "08/21/2026",
      patientName: "Mrs. Dhan Kumari Tharu",
      agentName: "Bhupu Sainik Dental Pvt. Ltd.",
      age: "53",
      gender: "F",
      reportStatus: "Pending",
      approvalStatus: "Pending",
      results: [
        { testName: "Urine R/E", resultValue: "Pus cells 2-4 / hpf, Albumin Nil", unit: "Exam", normalRange: "Normal", flag: "NORMAL" },
      ],
    },
    {
      id: "inv-12",
      sn: 12,
      reportNo: "AL/00779/B",
      patientId: "AL/00773/P",
      date: "08/20/2026",
      patientName: "Mr. Netra Bdr Surar",
      agentName: "Dr. Bishnu Poudel",
      age: "47",
      gender: "M",
      reportStatus: "Pending",
      approvalStatus: "Pending",
      results: [
        { testName: "LFT (Liver Function Test)", resultValue: "", unit: "Profile", normalRange: "Standard", flag: "" },
      ],
    },
    {
      id: "inv-11",
      sn: 11,
      reportNo: "AL/00754/B",
      patientId: "AL/00748/P",
      date: "08/11/2026",
      patientName: "Mr. Prakash Kumar Neupane",
      agentName: "Self / Walk-in",
      age: "38",
      gender: "M",
      reportStatus: "Pending",
      approvalStatus: "Pending",
      results: [
        { testName: "Dental Radiograph (RVG)", resultValue: "Periapical radiolucency #46, alveolar bone loss grade 1", unit: "Image", normalRange: "Diagnostic", flag: "ABNORMAL" },
      ],
    },
    {
      id: "inv-10",
      sn: 10,
      reportNo: "AL/00745/B",
      patientId: "AL/00739/P",
      date: "08/07/2026",
      patientName: "Ms. Manju Gayawali",
      agentName: "Bhupu Sainik Dental Pvt. Ltd.",
      age: "32",
      gender: "F",
      reportStatus: "Pending",
      approvalStatus: "Pending",
      results: [
        { testName: "Zirconia Crown Single Unit", resultValue: "Shade A2, Margin verified, CAD/CAM milled", unit: "Unit", normalRange: "Custom Fit", flag: "NORMAL" },
      ],
    },
  ]);

  // Filtered Records
  const filteredRecords = useMemo(() => {
    return records.filter((r) => {
      if (approvalStatusFilter !== "All" && r.approvalStatus !== approvalStatusFilter) return false;
      if (reportStatusBottomFilter !== "All" && r.reportStatus !== reportStatusBottomFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchName = r.patientName.toLowerCase().includes(q);
        const matchRep = r.reportNo.toLowerCase().includes(q);
        const matchPid = r.patientId.toLowerCase().includes(q);
        if (!matchName && !matchRep && !matchPid) return false;
      }
      return true;
    });
  }, [records, approvalStatusFilter, reportStatusBottomFilter, searchQuery]);

  // Handle Result Value Change in Editing Modal
  function handleResultChange(index: number, val: string) {
    if (!editingRecord) return;
    const nextResults = [...editingRecord.results];
    const curr = nextResults[index];
    if (!curr) return;

    let autoFlag: "NORMAL" | "HIGH" | "LOW" | "ABNORMAL" | "" = curr.flag;
    const num = parseFloat(val);
    if (!isNaN(num) && curr.normalRange.includes("-")) {
      const parts = curr.normalRange.split("-").map((p) => parseFloat(p.trim()));
      const low = parts[0];
      const high = parts[1];
      if (low !== undefined && high !== undefined) {
        if (num < low) autoFlag = "LOW";
        else if (num > high) autoFlag = "HIGH";
        else autoFlag = "NORMAL";
      }
    } else if (val.trim()) {
      autoFlag = "NORMAL";
    }

    nextResults[index] = { ...curr, resultValue: val, flag: autoFlag };
    setEditingRecord({ ...editingRecord, results: nextResults });
  }

  // Save Results & Approve
  function handleSaveResults() {
    if (!editingRecord) return;
    const allFilled = editingRecord.results.every((r) => r.resultValue.trim() !== "");
    const updated: InvestigationRecord = {
      ...editingRecord,
      reportStatus: allFilled ? "Completed" : "Partial",
      approvalStatus: "Approved",
      verifiedBy: "Dr. S. K. Pathologist, NMC #1104",
      verifiedAt: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    };

    setRecords((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
    setNotice(`Results for ${updated.reportNo} (${updated.patientName}) updated & marked Approved.`);
    setEditingRecord(null);
  }

  return (
    <div className="mm-inv-container">
      {/* HEADER */}
      <div className="mm-inv-header">
        <div className="mm-inv-breadcrumb">
          <span className="root">Master /</span>
          <span>Investigation</span>
          <span style={{ fontSize: "12px", background: "#e0f2fe", color: "#0369a1", padding: "2px 8px", borderRadius: "12px", marginLeft: "6px" }}>
            To Do List
          </span>
        </div>
      </div>

      {notice && (
        <div style={{ padding: "8px 12px", background: "#f0fdf4", color: "#166534", borderRadius: "6px", fontSize: "12px", marginBottom: "12px" }}>
          {notice}
        </div>
      )}

      {/* TOOLBAR ROW 1: APPROVAL STATUS & REPORT TYPE (Matching Screenshot 2) */}
      <div className="mm-inv-toolbar-row1">
        <div className="mm-inv-approval-group">
          <span className="label">Approval Status:</span>
          {["All", "Pending", "Approved", "Hold", "Canceled"].map((st) => (
            <button
              key={st}
              type="button"
              className={`mm-inv-pill-btn ${approvalStatusFilter === st ? `active-${st.toLowerCase()}` : ""}`}
              onClick={() => setApprovalStatusFilter(st)}
            >
              {st}
            </button>
          ))}
        </div>

        <div className="mm-inv-toolbar-right">
          <div className="mm-inv-agent-select">
            <span>Agent/Client:</span>
            <select aria-label="Agent or Client Filter">
              <option value="All">All</option>
              <option value="Bhupu Sainik Dental Pvt. Ltd.">Bhupu Sainik Dental Pvt. Ltd.</option>
              <option value="ALE MEDICAL HALL">ALE MEDICAL HALL</option>
              <option value="Dr. Manoj Ale">Dr. Manoj Ale</option>
            </select>
          </div>

          <div className="mm-inv-report-type-group">
            <span style={{ fontSize: "12px", fontWeight: 700, color: "#475569", marginRight: "4px" }}>Report Type:</span>
            <button
              type="button"
              className={`mm-inv-report-type-btn ${reportTypeFilter === "Bill Wise" ? "active" : ""}`}
              onClick={() => setReportTypeFilter("Bill Wise")}
            >
              Bill Wise
            </button>
            <button
              type="button"
              className={`mm-inv-report-type-btn ${reportTypeFilter === "Test Wise" ? "active" : ""}`}
              onClick={() => setReportTypeFilter("Test Wise")}
            >
              Test Wise
            </button>
          </div>

          <button type="button" className="mm-inv-btn-config" onClick={() => setNotice("Investigation config opened.")}>
            <Sliders size={13} />
            <span>Config</span>
          </button>
        </div>
      </div>

      {/* TOOLBAR ROW 2: ENTRIES, DATE, COMPOUND SEARCH */}
      <div className="mm-inv-toolbar-row2">
        <div className="mm-inv-entries-and-date">
          <div style={{ display: "flex", alignItems: "center", gap: "6px", fontSize: "12px" }}>
            <span>Show</span>
            <select
              value={entriesPerPage}
              onChange={(e) => setEntriesPerPage(Number(e.target.value))}
              aria-label="Entries per page"
              style={{ height: "30px", border: "1px solid #cbd5e1", borderRadius: "4px" }}
            >
              <option value={10}>10</option>
              <option value={25}>25</option>
            </select>
            <span>entries</span>
          </div>

          <label style={{ display: "inline-flex", alignItems: "center", gap: "5px", fontSize: "12px", cursor: "pointer" }}>
            <input type="checkbox" />
            <span>Today</span>
          </label>

          <select style={{ height: "30px", border: "1px solid #cbd5e1", borderRadius: "4px", fontSize: "12px" }} aria-label="Date range selector">
            <option value="All dates">All dates</option>
            <option value="This Month">This Month</option>
            <option value="Last 30 Days">Last 30 Days</option>
          </select>
        </div>

        <div className="mm-inv-search-compound">
          <select
            value={searchCategory}
            onChange={(e) => setSearchCategory(e.target.value)}
            aria-label="Search filter category"
          >
            <option value="All">All</option>
            <option value="Patient Name">Patient Name</option>
            <option value="Report No">Report No</option>
            <option value="Patient Id">Patient Id</option>
          </select>
          <input
            type="text"
            placeholder="Search any... (Enter)"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            aria-label="Search input"
          />
          <button type="button" title="Execute search">
            <Search size={14} />
          </button>
        </div>
      </div>

      {/* INVESTIGATION TO DO TABLE */}
      <div className="mm-inv-table-wrap">
        <table className="mm-inv-table">
          <thead>
            <tr>
              <th style={{ width: "40px" }}>SN</th>
              <th style={{ width: "115px" }}>Report No</th>
              <th style={{ width: "115px" }}>Patient Id</th>
              <th style={{ width: "95px" }}>Date</th>
              <th style={{ minWidth: "180px" }}>Patient Name</th>
              <th style={{ minWidth: "160px" }}>AgentName</th>
              <th style={{ width: "35px", textAlign: "center" }}>
                <input type="checkbox" aria-label="Select all" />
              </th>
              <th style={{ width: "95px" }}>Report Status</th>
              <th style={{ width: "105px" }}>Approval Status</th>
              <th style={{ width: "35px", textAlign: "center" }}>#</th>
              <th style={{ width: "35px", textAlign: "center" }}>#</th>
            </tr>
          </thead>
          <tbody>
            {filteredRecords.length === 0 ? (
              <tr>
                <td colSpan={11} style={{ textAlign: "center", padding: "24px", color: "#64748b" }}>
                  No investigation records found matching current criteria.
                </td>
              </tr>
            ) : (
              filteredRecords.map((r) => (
                <tr key={r.id}>
                  <td style={{ fontWeight: 700, color: "#64748b" }}>{r.sn}</td>
                  <td style={{ fontWeight: 700, color: "#0369a1", fontFamily: "monospace" }}>{r.reportNo}</td>
                  <td style={{ fontFamily: "monospace", color: "#475569" }}>{r.patientId}</td>
                  <td>{r.date}</td>
                  <td>
                    <strong style={{ color: "#0f172a" }}>{r.patientName}</strong>
                    {r.age && <span style={{ fontSize: "11px", color: "#64748b", marginLeft: "4px" }}>({r.age} {r.gender})</span>}
                  </td>
                  <td>{r.agentName || "-"}</td>
                  <td style={{ textAlign: "center" }}>
                    <input type="checkbox" aria-label={`Select ${r.reportNo}`} />
                  </td>
                  <td>
                    {r.reportStatus === "Completed" ? (
                      <span className="mm-badge-inv-completed">Completed</span>
                    ) : (
                      <span className="mm-badge-inv-pending">{r.reportStatus}</span>
                    )}
                  </td>
                  <td>
                    <span style={{ fontSize: "11.5px", fontWeight: 700, color: r.approvalStatus === "Approved" ? "#166534" : "#ea580c" }}>
                      {r.approvalStatus}
                    </span>
                  </td>
                  <td style={{ textAlign: "center" }}>
                    {/* Green Pencil: Enter results */}
                    <button
                      type="button"
                      className="mm-inv-btn-edit"
                      onClick={() => setEditingRecord(r)}
                      title="Enter / Edit test results"
                    >
                      <Pencil size={13} />
                    </button>
                  </td>
                  <td style={{ textAlign: "center" }}>
                    {/* Teal Eye: Print / View Report */}
                    <button
                      type="button"
                      className="mm-inv-btn-view"
                      onClick={() => setViewingRecord(r)}
                      title="View & Print Official Lab Report"
                    >
                      <Eye size={13} />
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* BOTTOM REPORT STATUS PILLS BAR (Matching Screenshot 2) */}
      <div className="mm-inv-bottom-bar">
        <div className="mm-inv-report-status-pills">
          <span style={{ fontSize: "12px", fontWeight: 700, color: "#64748b" }}>Report Status:</span>
          {["All", "Pending", "Completed", "Dispatch", "Partial"].map((btn) => (
            <button
              key={btn}
              type="button"
              className={`mm-inv-rep-pill ${reportStatusBottomFilter === btn ? "active" : ""}`}
              onClick={() => setReportStatusBottomFilter(btn)}
            >
              {btn}
            </button>
          ))}
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: "6px", fontSize: "12px" }}>
          <span>Showing 1 to {filteredRecords.length} of {records.length} entries</span>
          <button type="button" style={{ padding: "4px 8px", border: "1px solid #cbd5e1", borderRadius: "4px", background: "#ffffff" }} disabled>
            Previous
          </button>
          <button type="button" style={{ padding: "4px 10px", background: "#0d9488", color: "#ffffff", border: "1px solid #0d9488", borderRadius: "4px", fontWeight: 700 }}>
            1
          </button>
          <button type="button" style={{ padding: "4px 8px", border: "1px solid #cbd5e1", borderRadius: "4px", background: "#ffffff" }}>
            2
          </button>
          <button type="button" style={{ padding: "4px 8px", border: "1px solid #cbd5e1", borderRadius: "4px", background: "#ffffff" }}>
            Next
          </button>
        </div>
      </div>

      {/* MODAL 1: ENTER / EDIT TEST RESULTS */}
      {editingRecord && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(15, 23, 42, 0.75)",
            backdropFilter: "blur(4px)",
            zIndex: 9999,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "16px",
          }}
          onClick={() => setEditingRecord(null)}
          role="dialog"
          aria-modal="true"
        >
          <div
            style={{
              background: "#ffffff",
              borderRadius: "10px",
              maxWidth: "680px",
              width: "100%",
              padding: "20px",
              boxShadow: "0 20px 40px rgba(0,0,0,0.2)",
              maxHeight: "90vh",
              overflowY: "auto",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "14px", borderBottom: "1px solid #e2e8f0", paddingBottom: "10px" }}>
              <h3 style={{ margin: 0, fontSize: "16px", fontWeight: 750 }}>
                Enter Findings: {editingRecord.reportNo} ({editingRecord.patientName})
              </h3>
              <button type="button" onClick={() => setEditingRecord(null)} style={{ background: "none", border: "none", cursor: "pointer" }}>
                <X size={18} />
              </button>
            </div>

            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "12.5px", marginBottom: "16px" }}>
              <thead>
                <tr style={{ background: "#f8fafc", textAlign: "left" }}>
                  <th style={{ padding: "8px" }}>Test Name</th>
                  <th style={{ padding: "8px", width: "130px" }}>Result Value</th>
                  <th style={{ padding: "8px", width: "70px" }}>Unit</th>
                  <th style={{ padding: "8px", width: "120px" }}>Reference Range</th>
                  <th style={{ padding: "8px", width: "90px" }}>Flag</th>
                </tr>
              </thead>
              <tbody>
                {editingRecord.results.map((res, idx) => (
                  <tr key={idx} style={{ borderBottom: "1px solid #e2e8f0" }}>
                    <td style={{ padding: "8px", fontWeight: 700 }}>{res.testName}</td>
                    <td style={{ padding: "8px" }}>
                      <input
                        type="text"
                        value={res.resultValue}
                        onChange={(e) => handleResultChange(idx, e.target.value)}
                        placeholder="e.g. 1.1"
                        style={{ width: "100%", height: "30px", padding: "4px 8px", border: "1px solid #cbd5e1", borderRadius: "4px", fontSize: "12.5px" }}
                      />
                    </td>
                    <td style={{ padding: "8px", color: "#64748b" }}>{res.unit}</td>
                    <td style={{ padding: "8px", color: "#64748b" }}>{res.normalRange}</td>
                    <td style={{ padding: "8px" }}>
                      <span
                        className={
                          res.flag === "HIGH" ? "mm-flag-high" : res.flag === "LOW" ? "mm-flag-low" : res.flag === "NORMAL" ? "mm-flag-normal" : ""
                        }
                      >
                        {res.flag || "-"}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div style={{ display: "flex", justifyContent: "flex-end", gap: "8px" }}>
              <button
                type="button"
                onClick={() => setEditingRecord(null)}
                style={{ padding: "8px 14px", border: "1px solid #cbd5e1", background: "#ffffff", borderRadius: "6px", fontSize: "12.5px" }}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSaveResults}
                style={{ padding: "8px 16px", background: "#059669", color: "#ffffff", border: "none", borderRadius: "6px", fontSize: "12.5px", fontWeight: 700 }}
              >
                Save & Approve Findings
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 2: OFFICIAL CLINICAL LABORATORY REPORT PRINT */}
      {viewingRecord && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(15, 23, 42, 0.75)",
            backdropFilter: "blur(4px)",
            zIndex: 9999,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "16px",
          }}
          onClick={() => setViewingRecord(null)}
          role="dialog"
          aria-modal="true"
        >
          <div
            style={{
              background: "#ffffff",
              borderRadius: "10px",
              maxWidth: "800px",
              width: "100%",
              maxHeight: "90vh",
              overflowY: "auto",
              boxShadow: "0 20px 40px rgba(0,0,0,0.2)",
              padding: "24px",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "16px" }} className="no-print">
              <span style={{ fontSize: "13px", fontWeight: 700, color: "#64748b" }}>Official Laboratory Diagnostic Report</span>
              <div style={{ display: "flex", gap: "8px" }}>
                <button
                  type="button"
                  onClick={() => window.print()}
                  style={{ display: "flex", alignItems: "center", gap: "6px", padding: "6px 14px", background: "#059669", color: "#ffffff", border: "none", borderRadius: "6px", fontSize: "12px", fontWeight: 700, cursor: "pointer" }}
                >
                  <Printer size={14} />
                  Print Report
                </button>
                <button
                  type="button"
                  onClick={() => setViewingRecord(null)}
                  style={{ background: "none", border: "none", cursor: "pointer" }}
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            {/* THE PRINT SHEET */}
            <div className="mm-official-report-sheet">
              <div className="mm-report-letterhead">
                <div>
                  <h1 className="mm-report-title-h1">ALE MEDICAL HALL & ALE DENTAL CLINIC</h1>
                  <p className="mm-report-subhead">Department of Pathology & Dental Diagnostics</p>
                  <p style={{ margin: "2px 0 0 0", fontSize: "11px", color: "#475569" }}>
                    Branch: {branchName} &bull; Reg: 609845123 &bull; Rupandehi, Nepal
                  </p>
                </div>
                <div style={{ textAlign: "right", fontSize: "11.5px", color: "#475569" }}>
                  <div>Report No: <strong style={{ color: "#172451" }}>{viewingRecord.reportNo}</strong></div>
                  <div>Date: {viewingRecord.date}</div>
                  <div>Miti: 18-07-2083 BS</div>
                </div>
              </div>

              <div className="mm-report-patient-banner">
                <div><strong>Patient Name:</strong> {viewingRecord.patientName}</div>
                <div><strong>Patient ID:</strong> {viewingRecord.patientId}</div>
                <div><strong>Age / Gender:</strong> {viewingRecord.age || "35"} Y / {viewingRecord.gender || "M"}</div>
                <div><strong>Referred By:</strong> {viewingRecord.agentName || "Self / Walk-in"}</div>
                <div><strong>Specimen:</strong> Serum / Whole Blood</div>
                <div><strong>Status:</strong> {viewingRecord.approvalStatus}</div>
              </div>

              <table className="mm-report-tests-table">
                <thead>
                  <tr>
                    <th>Investigation Test</th>
                    <th style={{ width: "120px" }}>Result</th>
                    <th style={{ width: "90px" }}>Unit</th>
                    <th style={{ width: "130px" }}>Biological Ref Interval</th>
                    <th style={{ width: "80px" }}>Flag</th>
                  </tr>
                </thead>
                <tbody>
                  {viewingRecord.results.map((res, i) => (
                    <tr key={i}>
                      <td><strong>{res.testName}</strong></td>
                      <td><strong>{res.resultValue || "Awaiting entry"}</strong></td>
                      <td>{res.unit}</td>
                      <td>{res.normalRange}</td>
                      <td>
                        <span
                          className={
                            res.flag === "HIGH" ? "mm-flag-high" : res.flag === "LOW" ? "mm-flag-low" : res.flag === "NORMAL" ? "mm-flag-normal" : ""
                          }
                        >
                          {res.flag || "-"}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <div className="mm-report-signatures">
                <div className="mm-sig-box">
                  <div style={{ fontWeight: 700, color: "#172451" }}>Medical Lab Technologist</div>
                  <div style={{ fontSize: "11px", color: "#64748b" }}>Prepared & Examined</div>
                </div>
                <div className="mm-sig-box">
                  <div style={{ fontWeight: 700, color: "#172451" }}>Consultant Pathologist / Dental Surgeon</div>
                  <div style={{ fontSize: "11px", color: "#64748b" }}>{viewingRecord.verifiedBy || "Clinically Verified"}</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
