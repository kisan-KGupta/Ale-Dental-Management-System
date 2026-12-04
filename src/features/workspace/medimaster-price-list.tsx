"use client";

import { csvCell } from "@/lib/csv";

import React, { useState, useMemo } from "react";
import {
  Search,
  Printer,
  Download,
} from "lucide-react";
import { OFFICIAL_MEDIMASTER_PRICE_LIST } from "./medimaster-test-catalog";
import "./medimaster-price-list.css";

interface MediMasterPriceListProps {
  clinicName?: string;
}

export function MediMasterPriceList({
  clinicName = "ALE MEDICAL HALL & ALE DENTAL CLINIC - 115",
}: MediMasterPriceListProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string>("ALL");
  const [notice, setNotice] = useState("");

  const categories = [
    "ALL",
    "Biochemistry",
    "Hematology",
    "Immunology",
    "Microbiology",
    "Endocrinology",
    "Clinical Pathology",
    "Dental Lab",
    "Radiology",
  ];

  const filteredTests = useMemo(() => {
    return OFFICIAL_MEDIMASTER_PRICE_LIST.filter((item) => {
      if (selectedCategory !== "ALL" && item.category !== selectedCategory) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchName = item.productName.toLowerCase().includes(q);
        const matchAlt = item.altName.toLowerCase().includes(q);
        const matchRate = String(item.rate).includes(q);
        if (!matchName && !matchAlt && !matchRate) return false;
      }
      return true;
    });
  }, [selectedCategory, searchQuery]);

  // Export to CSV
  function handleExportCsv() {
    let csv = "SN,Product Name,Alt Name,Category,Sample Type,Normal Range,Rate (NPR)\n";
    for (const it of filteredTests) {
      csv += `${it.sn},${csvCell(it.productName)},${csvCell(it.altName)},${csvCell(it.category)},${csvCell(it.sampleType || "")},${csvCell(it.normalRange || "")},${it.rate.toFixed(2)}\n`;
    }
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `MediMaster_Lab_Test_Price_List.csv`;
    link.click();
    URL.revokeObjectURL(url);
    setNotice("Exported CSV price list file.");
  }

  function handlePrint() {
    window.print();
  }

  return (
    <div className="mm-plist-container">
      {/* HEADER */}
      <div className="mm-plist-header">
        <div className="mm-plist-breadcrumb">
          <span className="root">Pathology Lab /</span>
          <span>Test Price List</span>
          <span style={{ fontSize: "12px", background: "#f1f5f9", color: "#334155", padding: "2px 8px", borderRadius: "12px", marginLeft: "6px" }}>
            {OFFICIAL_MEDIMASTER_PRICE_LIST.length} Tests Loaded
          </span>
        </div>

        <div className="mm-plist-toolbar">
          <button
            type="button"
            className="mm-plist-btn mm-plist-btn-excel"
            onClick={handleExportCsv}
            title="Download Excel Sheet"
          >
            <Download size={14} />
            <span>Export Excel</span>
          </button>
          <button
            type="button"
            className="mm-plist-btn mm-plist-btn-print"
            onClick={handlePrint}
            title="Print Official 4-Page Rate Sheet"
          >
            <Printer size={14} />
            <span>Print Price List</span>
          </button>
        </div>
      </div>

      {notice && (
        <div style={{ padding: "8px 12px", background: "#f0fdf4", color: "#166534", borderRadius: "6px", fontSize: "12px", marginBottom: "12px" }}>
          {notice}
        </div>
      )}

      {/* FILTER CATEGORY PILLS & SEARCH */}
      <div className="mm-plist-filters">
        <div className="mm-plist-cats">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              className={`mm-plist-cat-btn ${selectedCategory === cat ? "active" : ""}`}
              onClick={() => setSelectedCategory(cat)}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="mm-plist-search">
          <Search size={14} style={{ color: "#94a3b8", marginRight: "6px" }} />
          <input
            type="text"
            placeholder="Search test name, code, rate.."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            aria-label="Search tests"
          />
        </div>
      </div>

      {/* TABLE MATCHING MEDIMASTER PDF (Dark navy header) */}
      <div className="mm-plist-table-wrap">
        <table className="mm-plist-table">
          <thead>
            <tr>
              <th style={{ width: "50px" }}>SN</th>
              <th style={{ minWidth: "240px" }}>Product Name</th>
              <th style={{ minWidth: "220px" }}>Alt Name</th>
              <th style={{ width: "140px" }}>Category</th>
              <th style={{ minWidth: "160px" }}>Specimen / Tube</th>
              <th style={{ width: "130px" }}>Normal Range</th>
              <th className="text-right" style={{ width: "110px" }}>Rate (NPR)</th>
            </tr>
          </thead>
          <tbody>
            {filteredTests.map((t) => (
              <tr key={t.sn}>
                <td style={{ fontWeight: 700, color: "#64748b" }}>{t.sn}</td>
                <td style={{ fontWeight: 700, color: "#0f172a" }}>{t.productName}</td>
                <td style={{ color: "#475569" }}>{t.altName}</td>
                <td>
                  <span style={{ fontSize: "11px", fontWeight: 700, padding: "2px 6px", background: "#f1f5f9", borderRadius: "4px" }}>
                    {t.category}
                  </span>
                </td>
                <td style={{ fontSize: "12px", color: "#64748b" }}>{t.sampleType || "-"}</td>
                <td style={{ fontSize: "12px", color: "#64748b" }}>{t.normalRange || "-"}</td>
                <td className="mm-plist-rate">{t.rate.toFixed(2)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: "12px", fontSize: "12px", color: "#64748b" }}>
        <span>Showing {filteredTests.length} of {OFFICIAL_MEDIMASTER_PRICE_LIST.length} tests</span>
        <span>&copy; {clinicName} &bull; FY-2083/84</span>
      </div>
    </div>
  );
}
