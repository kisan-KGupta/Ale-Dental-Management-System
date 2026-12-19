"use client";
import {BsDate} from "@/components/bs-date";


import React, { useState, useMemo } from "react";
import {
  List,
  Eye,
  FlaskConical,
  CheckCircle2,
  Settings,
  X,
} from "lucide-react";
import { SpecimenLabelPrint, type SpecimenLabelData } from "./lab-specimen-label-print";
import "./medimaster-sample-collection.css";

export interface SampleCollectionRecord {
  id: string;
  sn: number;
  billNo: string;
  sampleNo: string;
  patientId: string;
  patientName: string;
  address: string;
  mobile?: string;
  age?: string;
  gender?: string;
  date: string;
  group: "BL" | "IM" | "UR" | "FL"; // Blood, Impression, Urine, Fluid
  status: "PENDING" | "COLLECTED";
  tests: string[];
  referredBy?: string;
  collectedAt?: string;
  collectedBy?: string;
}

interface MediMasterSampleCollectionProps {
  branchName?: string;
  onSampleCollected?: (sample: SampleCollectionRecord) => void;
}

export function MediMasterSampleCollection({
  branchName = "ALE MEDICAL HALL & ALE DENTAL CLINIC - 115",
  onSampleCollected,
}: MediMasterSampleCollectionProps) {
  // Filter States
  const [statusFilter, setStatusFilter] = useState<"PENDING" | "COLLECTED" | "ALL">("PENDING");
  const [todayChecked, setTodayChecked] = useState(false);
  const [yesterdayChecked, setYesterdayChecked] = useState(false);
  const [dateFrom, setDateFrom] = useState("2026-11-04");
  const [dateTo, setDateTo] = useState("2026-11-04");
  const [searchQuery, setSearchQuery] = useState("");
  const [entriesPerPage, setEntriesPerPage] = useState(10);

  // Modals
  const [selectedRecordForDetail, setSelectedRecordForDetail] = useState<SampleCollectionRecord | null>(null);
  const [labelModalData, setLabelModalData] = useState<SpecimenLabelData | null>(null);
  const [notice, setNotice] = useState("");

  // Seed sample collection records strictly matching MediMaster Screenshot 1 (84c980ab.png)
  const [samples, setSamples] = useState<SampleCollectionRecord[]>([
    {
      id: "sc-1",
      sn: 1,
      billNo: "AL/01019/B",
      sampleNo: "",
      patientId: "AL/01013/P",
      patientName: "Mr. Baburam Adhikari",
      address: "Butwal",
      mobile: "9857011223",
      age: "68",
      gender: "M",
      date: "11/04/2026",
      group: "BL",
      status: "PENDING",
      tests: ["Creatinine", "Urea", "Complete Blood Count (CBC)"],
      referredBy: "Bhupu Sainik Dental Pvt. Ltd.",
    },
    {
      id: "sc-2",
      sn: 2,
      billNo: "AL/01018/B",
      sampleNo: "",
      patientId: "AL/01012/P",
      patientName: "Ms. Rajni Gurung",
      address: "Buddhapath",
      mobile: "9847022334",
      age: "36",
      gender: "F",
      date: "11/04/2026",
      group: "IM",
      status: "PENDING",
      tests: ["Zirconia Crown Single Unit", "Dental Radiograph (RVG)"],
      referredBy: "ALE MEDICAL HALL",
    },
    {
      id: "sc-3",
      sn: 3,
      billNo: "AL/01017/B",
      sampleNo: "SMP-1017",
      patientId: "AL/01011/P",
      patientName: "Mrs. Sumitra Gurung",
      address: "Sainamaina",
      mobile: "9867033445",
      age: "45",
      gender: "F",
      date: "11/04/2026",
      group: "BL",
      status: "COLLECTED",
      tests: ["VITAMIN D (VIT.D)", "Lipid Profile"],
      referredBy: "Dr. Manoj Ale",
      collectedAt: "10:30 AM",
      collectedBy: "Lab Technician",
    },
  ]);

  // Filtered List
  const filteredSamples = useMemo(() => {
    return samples.filter((s) => {
      if (statusFilter !== "ALL" && s.status !== statusFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchName = s.patientName.toLowerCase().includes(q);
        const matchBill = s.billNo.toLowerCase().includes(q);
        const matchPid = s.patientId.toLowerCase().includes(q);
        const matchAddr = s.address.toLowerCase().includes(q);
        if (!matchName && !matchBill && !matchPid && !matchAddr) return false;
      }
      return true;
    });
  }, [samples, statusFilter, searchQuery]);

  // Action: Mark Sample Collected & Trigger Thermal Label Sticker
  function handleCollectAction(sample: SampleCollectionRecord) {
    const generatedSampleNo = sample.sampleNo || `SMP-${sample.billNo.replace(/[^0-9]/g, "")}`;
    const updatedSample: SampleCollectionRecord = {
      ...sample,
      status: "COLLECTED",
      sampleNo: generatedSampleNo,
      collectedAt: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      collectedBy: "On-duty Technician",
    };

    setSamples((prev) => prev.map((s) => (s.id === sample.id ? updatedSample : s)));
    onSampleCollected?.(updatedSample);

    // Open 50mm x 30mm specimen tube label modal immediately
    setLabelModalData({
      voucherNo: sample.billNo,
      miti: "18-07-2083",
      patientName: sample.patientName,
      patientNumber: sample.patientId,
      age: sample.age || "35",
      gender: sample.gender || "M",
      sampleType: sample.group === "BL" ? "Fluoride / EDTA Blood" : sample.group === "IM" ? "Dental Impression" : "Clinical Specimen",
      tests: sample.tests,
      referredBy: sample.referredBy,
      branchName,
    });

    setNotice(`Sample for ${sample.patientName} collected successfully! Assigned Sample ID: ${generatedSampleNo}`);
  }

  // Action: View/Print Tube Label directly
  function handlePreviewLabel(sample: SampleCollectionRecord) {
    setLabelModalData({
      voucherNo: sample.billNo,
      miti: "18-07-2083",
      patientName: sample.patientName,
      patientNumber: sample.patientId,
      age: sample.age || "35",
      gender: sample.gender || "M",
      sampleType: sample.group === "BL" ? "Blood Specimen" : "Dental Impression",
      tests: sample.tests,
      referredBy: sample.referredBy,
      branchName,
    });
  }

  return (
    <div className="mm-sc-container">
      {/* HEADER & BREADCRUMB */}
      <div className="mm-sc-header">
        <div className="mm-sc-breadcrumb">
          <span className="root">Pathology Lab /</span>
          <span>Sample Collection List</span>
        </div>

        <button
          type="button"
          className="mm-sc-settings-btn"
          onClick={() => setNotice("Collection station settings synced.")}
        >
          <Settings size={14} />
          <span>Settings</span>
        </button>
      </div>

      {notice && (
        <div style={{ padding: "8px 12px", background: "#f0fdf4", color: "#166534", borderRadius: "6px", fontSize: "12px", marginBottom: "12px" }}>
          {notice}
        </div>
      )}

      {/* FILTER CONTROLS BAR (Matching Image 1) */}
      <div className="mm-sc-filters-bar">
        <div className="mm-sc-filters-left">
          <div className="mm-sc-entries-select">
            <span>Show</span>
            <select
              value={entriesPerPage}
              onChange={(e) => setEntriesPerPage(Number(e.target.value))}
              aria-label="Show entries per page"
            >
              <option value={10}>10</option>
              <option value={25}>25</option>
              <option value={50}>50</option>
            </select>
            <span>entries</span>
          </div>

          <label className="mm-sc-checkbox-label">
            <input
              type="checkbox"
              checked={todayChecked}
              onChange={(e) => setTodayChecked(e.target.checked)}
            />
            <span>Today</span>
          </label>

          <label className="mm-sc-checkbox-label">
            <input
              type="checkbox"
              checked={yesterdayChecked}
              onChange={(e) => setYesterdayChecked(e.target.checked)}
            />
            <span>Yestdy</span>
          </label>

          <div className="mm-sc-date-range">
            <span>Date:</span>
            <BsDate
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              aria-label="From date"
            />
            <BsDate
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              aria-label="To date"
            />
          </div>

          <div className="mm-sc-status-pills">
            <span style={{ fontSize: "12px", fontWeight: 700, color: "#64748b", marginRight: "4px" }}>Status:</span>
            <button
              type="button"
              className={`mm-sc-status-pill ${statusFilter === "PENDING" ? "active-pending" : ""}`}
              onClick={() => setStatusFilter("PENDING")}
            >
              <span style={{ width: "6px", height: "6px", borderRadius: "50%", background: "#ffffff" }} />
              Pending
            </button>
            <button
              type="button"
              className={`mm-sc-status-pill ${statusFilter === "COLLECTED" ? "active-collected" : ""}`}
              onClick={() => setStatusFilter("COLLECTED")}
            >
              <CheckCircle2 size={12} />
              Collected
            </button>
            <button
              type="button"
              className={`mm-sc-status-pill ${statusFilter === "ALL" ? "active-all" : ""}`}
              onClick={() => setStatusFilter("ALL")}
            >
              <List size={12} />
              All
            </button>
          </div>
        </div>

        <div className="mm-sc-search-wrap">
          <label htmlFor="mm-sc-search">Search:</label>
          <input
            id="mm-sc-search"
            type="text"
            placeholder="Search patient, bill.."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
      </div>

      {/* SAMPLES TABLE */}
      <div className="mm-sc-table-wrap">
        <table className="mm-sc-table">
          <thead>
            <tr>
              <th style={{ width: "45px" }}>SN</th>
              <th style={{ width: "110px" }}>BillNo</th>
              <th style={{ width: "110px" }}>Sample No</th>
              <th style={{ width: "110px" }}>Patient Id</th>
              <th style={{ width: "95px" }}>Date</th>
              <th style={{ minWidth: "180px" }}>Patient Name</th>
              <th style={{ width: "120px" }}>Address</th>
              <th style={{ width: "70px", textAlign: "center" }}>Group</th>
              <th style={{ width: "90px" }}>Status</th>
              <th style={{ width: "110px", textAlign: "center" }}>Action</th>
            </tr>
          </thead>
          <tbody>
            {filteredSamples.length === 0 ? (
              <tr>
                <td colSpan={10} style={{ textAlign: "center", padding: "24px", color: "#64748b" }}>
                  No sample collection records found matching filter criteria.
                </td>
              </tr>
            ) : (
              filteredSamples.map((row) => (
                <tr key={row.id}>
                  <td style={{ fontWeight: 700, color: "#64748b" }}>{row.sn}</td>
                  <td style={{ fontWeight: 700, color: "#0369a1", fontFamily: "monospace" }}>{row.billNo}</td>
                  <td style={{ fontFamily: "monospace", color: row.sampleNo ? "#059669" : "#94a3b8" }}>
                    {row.sampleNo || "-"}
                  </td>
                  <td style={{ fontFamily: "monospace", color: "#475569" }}>{row.patientId}</td>
                  <td>{row.date}</td>
                  <td>
                    <strong style={{ color: "#0f172a" }}>{row.patientName}</strong>
                    {row.age && (
                      <span style={{ fontSize: "11px", color: "#64748b", marginLeft: "4px" }}>
                        ({row.age} {row.gender})
                      </span>
                    )}
                  </td>
                  <td>{row.address}</td>
                  <td style={{ textAlign: "center" }}>
                    <span style={{ fontSize: "11px", fontWeight: 750, padding: "2px 6px", background: "#f1f5f9", borderRadius: "3px" }}>
                      {row.group}
                    </span>
                  </td>
                  <td>
                    {row.status === "PENDING" ? (
                      <span className="mm-badge-sc-pending">Pending</span>
                    ) : (
                      <span className="mm-badge-sc-collected">Collected</span>
                    )}
                  </td>
                  <td>
                    <div className="mm-sc-actions-cell" style={{ justifyContent: "center" }}>
                      {/* Blue list icon -> View detail */}
                      <button
                        type="button"
                        className="mm-sc-act-btn mm-sc-act-list"
                        onClick={() => setSelectedRecordForDetail(row)}
                        title="View tests & details"
                      >
                        <List size={14} />
                      </button>

                      {/* Orange eye icon -> Preview tube label sticker */}
                      <button
                        type="button"
                        className="mm-sc-act-btn mm-sc-act-eye"
                        onClick={() => handlePreviewLabel(row)}
                        title="Print / Preview Specimen Tube Sticker"
                      >
                        <Eye size={14} />
                      </button>

                      {/* Blue flask icon -> Collect Sample */}
                      <button
                        type="button"
                        className="mm-sc-act-btn mm-sc-act-flask"
                        onClick={() => handleCollectAction(row)}
                        title="Collect sample & print tube barcode label"
                      >
                        <FlaskConical size={14} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* PAGINATION */}
      <div className="mm-sc-pagination">
        <span>
          Showing 1 to {filteredSamples.length} of {filteredSamples.length} entries
        </span>
        <div className="mm-sc-pag-controls">
          <button type="button" className="mm-sc-pag-btn" disabled>
            Previous
          </button>
          <button type="button" className="mm-sc-pag-btn active">
            1
          </button>
          <button type="button" className="mm-sc-pag-btn" disabled>
            Next
          </button>
        </div>
      </div>

      {/* DETAILS MODAL */}
      {selectedRecordForDetail && (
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
          onClick={() => setSelectedRecordForDetail(null)}
          role="dialog"
          aria-modal="true"
        >
          <div
            style={{
              background: "#ffffff",
              borderRadius: "10px",
              maxWidth: "520px",
              width: "100%",
              padding: "20px",
              boxShadow: "0 20px 40px rgba(0,0,0,0.2)",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "14px", borderBottom: "1px solid #e2e8f0", paddingBottom: "10px" }}>
              <h3 style={{ margin: 0, fontSize: "16px", fontWeight: 750 }}>
                Sample Details: {selectedRecordForDetail.billNo}
              </h3>
              <button type="button" onClick={() => setSelectedRecordForDetail(null)} style={{ background: "none", border: "none", cursor: "pointer" }}>
                <X size={18} />
              </button>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: "8px", fontSize: "13px" }}>
              <div><strong>Patient:</strong> {selectedRecordForDetail.patientName} ({selectedRecordForDetail.patientId})</div>
              <div><strong>Address & Mobile:</strong> {selectedRecordForDetail.address} &bull; {selectedRecordForDetail.mobile || "N/A"}</div>
              <div><strong>Referred By:</strong> {selectedRecordForDetail.referredBy || "Self / Walk-in"}</div>
              <div><strong>Collection Status:</strong> {selectedRecordForDetail.status} {selectedRecordForDetail.collectedAt ? `at ${selectedRecordForDetail.collectedAt}` : ""}</div>

              <div style={{ marginTop: "10px" }}>
                <strong>Requested Laboratory Tests:</strong>
                <ul style={{ margin: "6px 0 0 18px", padding: 0 }}>
                  {selectedRecordForDetail.tests.map((t, idx) => (
                    <li key={idx} style={{ padding: "2px 0" }}>{t}</li>
                  ))}
                </ul>
              </div>

              <div style={{ display: "flex", justifyContent: "flex-end", gap: "8px", marginTop: "16px" }}>
                <button
                  type="button"
                  onClick={() => setSelectedRecordForDetail(null)}
                  style={{ padding: "8px 14px", border: "1px solid #cbd5e1", background: "#ffffff", borderRadius: "6px", fontSize: "12.5px" }}
                >
                  Close
                </button>
                <button
                  type="button"
                  onClick={() => {
                    handleCollectAction(selectedRecordForDetail);
                    setSelectedRecordForDetail(null);
                  }}
                  style={{ padding: "8px 16px", background: "#0284c7", color: "#ffffff", border: "none", borderRadius: "6px", fontSize: "12.5px", fontWeight: 700 }}
                >
                  Collect & Print Sticker
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SPECIMEN TUBE STICKER PRINT MODAL */}
      {labelModalData && (
        <SpecimenLabelPrint
          data={labelModalData}
          onClose={() => setLabelModalData(null)}
        />
      )}
    </div>
  );
}
