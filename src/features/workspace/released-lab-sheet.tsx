import { Fragment } from "react";
import QRCode from "qrcode";
import { prisma } from "@/server/db/prisma";
import type { readLabOrder } from "@/server/lab/orders";
import "@/features/workspace/functional-lab-report.css";
import "@/features/workspace/lab-report.css";

export async function ReleasedLabSheet({ order }: { order: Awaited<ReturnType<typeof readLabOrder>> }) {
  if (order.status !== "RELEASED" && order.status !== "RESULTS_ENTERED" && order.status !== "VERIFIED") return null;
  const token = await prisma.labOrder.findUniqueOrThrow({ where: { id: order.id }, select: { qrToken: true } });
  const scanPath = `/lab/reports/scan/${token.qrToken}`;
  const baseUrl = process.env.BETTER_AUTH_URL || "https://aledental.com";
  const svg = await QRCode.toString(new URL(scanPath, baseUrl).toString(), {
    type: "svg",
    errorCorrectionLevel: "M",
    margin: 1,
  });

  const departments = [...new Set(order.items.map((item) => item.department))];

  return (
        <article className="official-lab-report-sheet dynamic-lab-sheet">
          {/* TOP OFFICIAL RECOGNITION STRIP */}


          {/* OFFICIAL HEADER BRANDING */}
          <header className="report-header-official">
            {/* LEFT OFFICIAL CIRCULAR SEAL LOGO */}
            <div className="report-logo-seal">
              <svg viewBox="0 0 160 160" width="80" height="80" className="seal-svg" aria-label="Ale Medical Hall Seal">
                <defs>
                  <path id={`dynTopArc-${order.id}`} d="M 20,80 A 60,60 0 0,1 140,80" fill="none" />
                  <path id={`dynBotArc-${order.id}`} d="M 140,80 A 60,60 0 0,1 20,80" fill="none" />
                </defs>
                <circle cx="80" cy="80" r="76" fill="#ffffff" stroke="#1a2b6b" strokeWidth="3.5" />
                <circle cx="80" cy="80" r="70" fill="none" stroke="#008450" strokeWidth="1.2" strokeDasharray="4 2" />
                <circle cx="80" cy="80" r="50" fill="#f8fafc" stroke="#1a2b6b" strokeWidth="2" />
                <text fontSize="11" fontWeight="700" fill="#1a2b6b" letterSpacing="0.8">
                  <textPath href={`#dynTopArc-${order.id}`} startOffset="50%" textAnchor="middle">
                    आले मेडिकल हल
                  </textPath>
                </text>
                <text fontSize="9.5" fontWeight="600" fill="#1a2b6b">
                  <textPath href={`#dynBotArc-${order.id}`} startOffset="50%" textAnchor="middle">
                    बुटवल-६, रुपन्देही
                  </textPath>
                </text>
                <path d="M 80,48 L 84,66 L 102,68 L 88,80 L 93,98 L 80,88 L 67,98 L 72,80 L 58,68 L 76,66 Z" fill="#008450" opacity="0.9" />
                <line x1="80" y1="52" x2="80" y2="108" stroke="#1a2b6b" strokeWidth="3" strokeLinecap="round" />
                <circle cx="80" cy="50" r="3.5" fill="#f58220" />
                <path d="M 74,68 C 86,72 86,80 74,84 C 86,88 86,96 74,100" fill="none" stroke="#1a2b6b" strokeWidth="1.8" strokeLinecap="round" />
              </svg>
            </div>

            {/* CLINIC TITLE */}
            <div className="report-title-block">
              <h1 className="clinic-nepali-title">आले मेडिकल हल एण्ड आले डेण्टल क्लिनिक</h1>
              <h2 className="clinic-english-title">ALE DENTAL CLINIC &amp; MEDICAL HALL</h2>
              <div className="clinic-branch-highlight" style={{ fontSize: "14px", fontWeight: "700", color: "#162456", marginTop: "2px" }}>
                {order.branch.name}
              </div>
              <p className="clinic-location">
                {[order.branch.address, order.branch.phone].filter(Boolean).join(" · ")}
              </p>
            </div>

            {/* SPECIMEN / REPORT BARCODE */}
            <div className="report-barcode-box">
              <strong>{order.reference}</strong>
            </div>
          </header>

          <div className="report-header-divider" />

          {/* PATIENT DEMOGRAPHICS (Exact Hospital Grid Structure) */}
          <section className="report-demographics-section hospital-grid-box">
            <div className="demo-col-left">
              <div className="demo-table-row">
                <span className="demo-prop">Name</span>
                <span className="demo-colon">:</span>
                <strong className="demo-val">{order.patientName}</strong>
              </div>
              <div className="demo-table-row">
                <span className="demo-prop">Address</span>
                <span className="demo-colon">:</span>
                <span className="demo-val">{order.patientAddress || "—"}</span>
              </div>
              <div className="demo-table-row">
                <span className="demo-prop">Clinic Branch</span>
                <span className="demo-colon">:</span>
                <strong className="demo-val" style={{ color: "#162456" }}>{order.branch.name}</strong>
              </div>
              <div className="demo-table-row">
                <span className="demo-prop">Requested By</span>
                <span className="demo-colon">:</span>
                <strong className="demo-val" style={{ color: "#162456" }}>
                  {order.referringDoctorName ? `Dr. ${order.referringDoctorName.replace(/^Dr\.?\s*/i, "")}` : "Dr. On-Duty Specialist"}
                </strong>
              </div>
              <div className="demo-table-row">
                <span className="demo-prop">Collection Site</span>
                <span className="demo-colon">:</span>
                <span className="demo-val">{order.branch.name}</span>
              </div>
              <div className="demo-table-row">
                <span className="demo-prop">Lab No</span>
                <span className="demo-colon">:</span>
                <strong className="demo-val">{order.reference}</strong>
              </div>
              <div className="demo-table-row">
                <span className="demo-prop">Specimen</span>
                <span className="demo-colon">:</span>
                <span className="demo-val">{order.sampleType || "—"}</span>
              </div>
            </div>

            <div className="demo-col-right">
              <div className="demo-table-row">
                <span className="demo-prop">Patient No.</span>
                <span className="demo-colon">:</span>
                <strong className="demo-val">{order.registerNumber || order.patientNumber} (outpatient)</strong>
              </div>
              <div className="demo-table-row">
                <span className="demo-prop">Age/Sex</span>
                <span className="demo-colon">:</span>
                <span className="demo-val">
                  {order.age ?? "—"} / {order.gender || "Not recorded"}
                </span>
              </div>
              <div className="demo-table-row">
                <span className="demo-prop">Collected</span>
                <span className="demo-colon">:</span>
                <span className="demo-val">
                  {order.collectedAt
                    ? new Date(order.collectedAt).toLocaleString("en-NP", { timeZone: "Asia/Kathmandu" })
                    : "—"}
                </span>
              </div>

              <div className="demo-table-row">
                <span className="demo-prop">Reporting Date</span>
                <span className="demo-colon">:</span>
                <span className="demo-val">
                  {order.releasedAt
                    ? new Date(order.releasedAt).toLocaleString("en-NP", { timeZone: "Asia/Kathmandu" })
                    : "—"}
                </span>
              </div>
            </div>
          </section>

          <div className="report-section-divider" />

          {/* RESULTS TABLES BY DEPARTMENT */}
          {departments.map((department) => (
            <section key={department} className="department-report-section">
              <div className="department-title-banner">
                <h3>DEPARTMENT OF {department.toUpperCase()} TEST</h3>
              </div>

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
                  {order.items
                    .filter((item) => item.department === department)
                    .map((item, index, items) => {
                      const flag = item.latestResult?.flag || "";
                      const isFlagged = ["LOW", "HIGH", "ABNORMAL", "CRITICAL"].includes(flag);
                      return (
                        <Fragment key={item.id}>
                        {item.panelHeading && item.panelHeading !== items[index - 1]?.panelHeading && <tr className="panel-heading"><th colSpan={5}>{item.panelHeading}</th></tr>}
                        {item.subheading && (item.panelHeading !== items[index - 1]?.panelHeading || item.subheading !== items[index - 1]?.subheading) && <tr className="panel-subheading"><th colSpan={5}>{item.subheading}</th></tr>}
                        <tr className={`result-row ${isFlagged ? "flagged-row" : ""}`}>
                          <td className="td-test">
                            <span className="test-name-cell">{item.testName}</span>
                          </td>
                          <td className="td-result">
                            <span className={`result-value ${isFlagged ? "flag-val" : ""}`}>
                              {item.latestResult?.value || "—"}
                            </span>
                            {flag ? (
                              <strong className={`flag-badge ${flag.toLowerCase()}`} style={{ marginLeft: "6px" }}>{flag}</strong>
                            ) : null}
                          </td>
                          <td className="td-unit">{item.latestResult?.unit || item.unit || "—"}</td>
                          <td className="td-range">
                            {item.latestResult?.referenceRange || item.referenceRange || "—"}
                          </td>
                          <td className="td-method">{item.latestResult?.method || item.method || "—"}</td>
                        </tr>
                        </Fragment>
                      );
                    })}
                </tbody>
              </table>
            </section>
          ))}

          {/* CLINICAL NOTE & END OF REPORT */}
          <div className="report-end-statement">
            <p className="clinical-correlation-note">
              Note: {order.reportNotes || "Please correlate with clinical conditions."}
            </p>
            <div className="end-of-report-line">--- End Of Report ---</div>
          </div>

          {/* MLT / LAB TECHNICIAN SIGNATURE & VERIFICATION FOOTER */}
          <footer className="report-signature-footer-container">
            <div className="report-signature-left">
              <div className="sig-meta-line">
                <span>Branch: <strong>{order.branch.name}</strong></span>
                <span> · </span>
                <span>Sample: <strong>{order.sampleType || "Clinical Specimen"}</strong></span>
              </div>
              <div className="sig-meta-entered">
                Results Entered By: <strong>{[...new Set(order.items.map(item => item.latestResult?.enteredByName).filter(Boolean))].join(", ") || "MLT Lab Personnel"}</strong>
              </div>
              {order.verifierName && (
                <div className="sig-meta-verified">
                  Verified By: <strong>{order.verifierName}</strong>
                </div>
              )}
            </div>

            <div className="report-mlt-signature-block">
              <div className="mlt-title-label">MLT / Lab Technician</div>
              <div className="mlt-tech-name">
                {[...new Set(order.items.map(item => item.latestResult?.enteredByName).filter(Boolean))].join(", ") || "Authorized Lab Technologist"}
              </div>
              <div className="mlt-dots-line">..................................................</div>
              <div className="mlt-sign-label">Signature</div>
            </div>
          </footer>

          {/* QR CODE & VERIFICATION BADGE */}
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: "16px", paddingTop: "12px", borderTop: "1px solid #e5e7eb" }}>
            <div className="footer-qr-container">
              {svg ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={`data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`}
                  alt="Official Protected Report Verification QR"
                  width={75}
                  height={75}
                  className="qr-img"
                />
              ) : null}
            </div>
            <div className="report-running-footer" style={{ borderTop: "none", marginTop: 0, padding: 0 }}>
              <span>Printed from MediMaster / Ale Dental LIMS · {new Date().toLocaleString("en-NP", { timeZone: "Asia/Kathmandu" })}</span>
            </div>
          </div>

          {/* BOTTOM MARGIN RUNNING INFO */}
          <div className="report-running-footer">
            <span>
              Printed On: {new Date().toLocaleString("en-NP", { timeZone: "Asia/Kathmandu" })}
            </span>
            <span className="page-number-text">Official Clinical Report</span>
          </div>
        </article>
  );
}
