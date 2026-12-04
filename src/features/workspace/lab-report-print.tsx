"use client";
import { useEffect, useState } from "react";

export function LabReportPrint({ defaultFormat, defaultHeader }: { defaultFormat: "OFFICIAL" | "COMPACT"; defaultHeader: boolean }) {
  const [format, setFormat] = useState(defaultFormat);
  const [header, setHeader] = useState(defaultHeader);
  useEffect(() => {
    document.documentElement.dataset.labReportFormat = format.toLowerCase();
    document.documentElement.dataset.labPrintHeader = header ? "show" : "hide";
    return () => {
      delete document.documentElement.dataset.labReportFormat;
      delete document.documentElement.dataset.labPrintHeader;
    };
  }, [format, header]);
  return <div className="lab-print-options no-print">
    <label>Format <select aria-label="Report format for this print" value={format} onChange={(event) => setFormat(event.target.value as "OFFICIAL" | "COMPACT")}><option value="OFFICIAL">Official</option><option value="COMPACT">Compact</option></select></label>
    <label>Clinic header <select aria-label="Clinic header for this print" value={header ? "show" : "hide"} onChange={(event) => setHeader(event.target.value === "show")}><option value="show">With header</option><option value="hide">Without header</option></select></label>
    <button type="button" onClick={() => window.print()}>Print report / Save PDF</button>
  </div>;
}
