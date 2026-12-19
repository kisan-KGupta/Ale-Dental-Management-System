import { formatNepalStamp } from "@/lib/dates";
import { cbcReportRows } from "@/lib/cbc-report";
import { Fragment } from "react";
import Image from "next/image";
import { encodeCode128 } from "@/lib/barcode/code128";
import QRCode from "qrcode";
import { prisma } from "@/server/db/prisma";
import type { readLabOrder } from "@/server/lab/orders";
import "@/features/workspace/functional-lab-report.css";
import "@/features/workspace/lab-report.css";

export async function ReleasedLabSheet({
  order,
  signature,
}: {
  signature: string;
  order: Awaited<ReturnType<typeof readLabOrder>>;
}) {
  if (
    order.status !== "RELEASED" &&
    order.status !== "RESULTS_ENTERED" &&
    order.status !== "VERIFIED"
  )
    return null;
  const token = await prisma.labOrder.findUniqueOrThrow({
    where: { id: order.id },
    select: { qrToken: true },
  });
  const scanPath = `/lab/reports/scan/${token.qrToken}`;
  const baseUrl = process.env.BETTER_AUTH_URL || "https://aledental.com";
  const svg = await QRCode.toString(new URL(scanPath, baseUrl).toString(), {
    type: "svg",
    errorCorrectionLevel: "M",
    margin: 1,
  });

  const barcode = encodeCode128(order.reference);
  const date = (stamp: string | null) =>
    stamp ? formatNepalStamp(stamp) : "—";
  const completion = order.events
    .filter((event) =>
      ["RESULTS_ENTERED", "VERIFIED", "RELEASED"].includes(event.toStatus),
    )
    .at(-1);
  const demographics = [
    [
      "Name",
      order.patientName,
      "Patient No",
      order.registerNumber || order.patientNumber,
    ],
    [
      "Age/Gender",
      [order.age, order.gender].filter((value) => value != null).join(" / ") ||
        "—",
      "Collected Date",
      date(order.collectedAt),
    ],
    [
      "Address",
      order.patientAddress || "—",
      "Reported Date",
      date(order.releasedAt ?? completion?.createdAt ?? null),
    ],
    [
      "Referred By",
      order.referringDoctorName || "—",
      "Branch",
      order.branch.name,
    ],
  ];
  const reportItems = cbcReportRows(order.items);
  const groups = new Map<string, typeof reportItems>();
  for (const item of reportItems) {
    const key = JSON.stringify([item.department, item.panelHeading || ""]);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(item);
  }

  return (
    <>
      {Array.from(groups, ([key, items]) => (
        <article
          key={key}
          className="official-lab-report-sheet dynamic-lab-sheet"
        >
          <header className="report-header-official reference-letterhead">
            <Image
              unoptimized
              src="/brand/lab-letterhead.png"
              alt="Ale Medical Hall & Ale Dental Clinic"
              width={726}
              height={152}
            />
            <svg
              aria-label="Report barcode"
              viewBox={"-10 0 " + (barcode.totalWidth + 20) + " 26"}
              preserveAspectRatio="none"
            >
              {barcode.bars.map((bar) => (
                <rect key={bar.x} x={bar.x} width={bar.width} height="26" />
              ))}
            </svg>
          </header>
          <table className="investigation-identity">
            <thead>
              <tr>
                <th colSpan={2}>INVESTIGATION REPORT</th>
                <th>REPORT NO</th>
                <th>{order.reference}</th>
              </tr>
            </thead>
            <tbody>
              {demographics.map(([label, value, label2, value2]) => (
                <tr key={label}>
                  <th>{label}</th>
                  <td>{value}</td>
                  <th>{label2}</th>
                  <td>{value2}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <Image
            unoptimized
            aria-hidden
            alt=""
            className="investigation-watermark"
            src="/brand/lab-watermark.png"
            width={484}
            height={481}
          />
          {/* RESULTS TABLES BY DEPARTMENT */}

          <section className="department-report-section">
            <div className="department-title-banner">
              <h3>DEPARTMENT OF {items[0]!.department.toUpperCase()} TEST</h3>
            </div>

            <table className="report-results-table-official">
              <thead>
                <tr>
                  <th className="th-test">Test</th>
                  <th className="th-result">Result</th>
                  <th className="th-flag">Flag</th>
                  <th className="th-unit">Unit</th>
                  <th className="th-range">Ref. Range</th>
                  <th className="th-method">Method</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item, index, items) => {
                  const flag = item.latestResult?.flag || "";
                  const isFlagged = [
                    "LOW",
                    "HIGH",
                    "ABNORMAL",
                    "CRITICAL",
                  ].includes(flag);
                  return (
                    <Fragment key={item.id}>
                      {item.panelHeading &&
                        item.panelHeading !==
                          items[index - 1]?.panelHeading && (
                          <tr className="panel-heading">
                            <th colSpan={6}>{item.panelHeading}</th>
                          </tr>
                        )}
                      {item.subheading &&
                        (item.panelHeading !== items[index - 1]?.panelHeading ||
                          item.subheading !== items[index - 1]?.subheading) && (
                          <tr className="panel-subheading">
                            <th colSpan={6}>{item.subheading}</th>
                          </tr>
                        )}
                      <tr
                        className={`result-row ${isFlagged ? "flagged-row" : ""}`}
                      >
                        <td
                          className="td-test"
                          style={
                            item.subheading
                              ? { paddingInlineStart: 20 }
                              : undefined
                          }
                        >
                          <span className="test-name-cell">
                            {item.testName}
                          </span>
                        </td>
                        <td className="td-result">
                          <span
                            className={`result-value ${isFlagged ? "flag-val" : ""}`}
                          >
                            {item.latestResult?.value ?? "Not recorded"}
                          </span>
                        </td>
                        <td className="td-flag">
                          {flag ? (
                            <strong
                              className={`flag-badge ${flag.toLowerCase()}`}
                            >
                              {flag === "NORMAL"
                                ? ""
                                : flag === "HIGH"
                                  ? "H"
                                  : flag === "LOW"
                                    ? "L"
                                    : flag}
                            </strong>
                          ) : (
                            ""
                          )}
                        </td>
                        <td className="td-unit">
                          {item.latestResult?.unit || item.unit || "—"}
                        </td>
                        <td className="td-range">
                          {(item.latestResult?.referenceRange ??
                            item.referenceRange) ||
                            "—"}
                        </td>
                        <td className="td-method">
                          {item.latestResult?.method || item.method || "—"}
                        </td>
                      </tr>
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </section>

          {/* CLINICAL NOTE & END OF REPORT */}
          <div className="report-end-statement">
            <p className="clinical-correlation-note">
              Note:{" "}
              {order.reportNotes ||
                "Please correlate with clinical conditions."}
            </p>
            <div className="end-of-report-line">--- End Of Report ---</div>
          </div>

          <footer className="investigation-footer">
            <Image
              unoptimized
              src={
                "data:image/svg+xml;base64," +
                Buffer.from(svg).toString("base64")
              }
              alt="Protected report verification QR"
              width={70}
              height={70}
            />
            <div className="sig-meta-verified">
              {signature && order.status === "RELEASED" && (
                <Image
                  unoptimized
                  alt="Authorized signature"
                  src={signature}
                  width={132}
                  height={46}
                  style={{ objectFit: "contain" }}
                />
              )}
              <strong>
                {order.verifierName || completion?.actorName || "—"}
              </strong>
              <span>Lab Tech / MLT</span>
            </div>
          </footer>
          <div className="investigation-print-time">
            Printed on {date(new Date().toISOString())}
          </div>
        </article>
      ))}
    </>
  );
}
