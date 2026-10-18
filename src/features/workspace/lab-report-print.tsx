"use client";
export function LabReportPrint() {
  return <button className="no-print" type="button" onClick={() => window.print()}>Print released report</button>;
}
