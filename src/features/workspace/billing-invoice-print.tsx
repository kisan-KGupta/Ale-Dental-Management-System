"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { Printer, X, CheckCircle, ShieldCheck } from "lucide-react";
import { adToBs } from "@/lib/bikram-sambat";
import "./billing-invoice-print.css";

interface InvoiceLineItem {
  id: string;
  description: string;
  quantity: number;
  unitPricePaisa: string;
  totalPaisa: string;
}

interface ReceiptItem {
  id: string;
  reference: string;
  amountPaisa: string;
  method: string;
  paidDate: string;
  receivedBy: string;
}

interface ProfessionalInvoiceProps {
  invoice: {
    id: string;
    reference: string;
    category?: string;
    invoiceDate: string;
    patientName: string;
    patientNumber: string;
    branchName: string;
    subtotalPaisa?: string;
    discountPaisa?: string;
    totalPaisa: string;
    paidPaisa: string;
    outstandingPaisa: string;
    lines: InvoiceLineItem[];
    receipts?: ReceiptItem[];
  };
  onClose?: () => void;
  reports?: ReactNode;
  reportCount?: number;
  branchId?: string;
}

const formatNpr = (paisa: string | bigint | number) => {
  const amount = BigInt(paisa.toString());
  const rupees = amount / BigInt(100);
  const cents = amount % BigInt(100);
  return `NPR ${Number(rupees).toLocaleString("en-IN")}.${cents.toString().padStart(2, "0")}`;
};

export function ProfessionalInvoicePrint({ invoice, reports, reportCount = 0, branchId, onClose }: ProfessionalInvoiceProps) {
  const bsDate = adToBs(invoice.invoiceDate);
  const isPaid = BigInt(invoice.outstandingPaisa) === BigInt(0);
  const total = BigInt(invoice.totalPaisa);
  const paid = BigInt(invoice.paidPaisa);
  const due = BigInt(invoice.outstandingPaisa);
  const discount = invoice.discountPaisa ? BigInt(invoice.discountPaisa) : BigInt(0);
  const subtotal = invoice.subtotalPaisa ? BigInt(invoice.subtotalPaisa) : total + discount;
  const [documents, setDocuments] = useState("invoice");
  const invoiceLabel = invoice.category === "LAB" ? "Laboratory invoice" : invoice.category === "COMBINED" ? "Dental and laboratory invoice" : "Dental invoice";

  return (
    <div className="invoice-print-overlay">
      <div className="invoice-print-actions-bar no-print">
        <div className="actions-info">
          <label className="print-document-choice">A4 documents
            <select value={documents} onChange={event => setDocuments(event.target.value)}>
              <option value="invoice">{invoiceLabel} only</option>
              {reportCount > 0 && <option value="reports">Released lab reports only ({reportCount})</option>}
              {reportCount > 0 && <option value="both">Invoice and released lab reports</option>}
            </select>
          </label>
          {!reportCount && invoice.category !== "DENTAL" && <span>No released lab report available for this invoice and login.</span>}
        </div>
        <div className="actions-buttons">
          <button type="button" className="btn-print-action" onClick={() => window.print()}>
            <Printer size={16} />
            <span>Print A4</span>
          </button>
          {onClose ? <button type="button" onClick={onClose} className="btn-close-action"><X size={16} />Close preview</button> : <Link className="btn-close-action" href={`/app/live-billing?branchId=${encodeURIComponent(branchId ?? "")}`}>
            <X size={16} />
            <span>Back to billing</span>
          </Link>}
        </div>
      </div>

      {documents !== "reports" && <article className="official-invoice-sheet" id="official-invoice-document">
        {/* CLINIC HEADER */}
        <header className="invoice-header">
          <div className="clinic-brand-info">
            <h1>ALE DENTAL CARE PVT. LTD.</h1>
            <p className="clinic-subhead">Multi-Specialty Dental Clinic & Oral Diagnostic Laboratory</p>
            <p className="clinic-details">
              <strong>{invoice.branchName}</strong>
            </p>
          </div>
          <div className="invoice-badge-block">
            <div className="invoice-title-pill">{invoiceLabel.toUpperCase()}</div>
            <div className={`payment-status-stamp ${isPaid ? "paid" : "due"}`}>
              {isPaid ? "PAID IN FULL" : "PARTIAL / DUE"}
            </div>
          </div>
        </header>

        {/* METADATA BAR */}
        <section className="invoice-meta-grid">
          <div className="meta-col">
            <span className="meta-label">Billed To (Patient):</span>
            <strong className="meta-value patient-name">{invoice.patientName}</strong>
            <span className="meta-sub">Patient ID: <strong>{invoice.patientNumber}</strong></span>
            <span className="meta-sub">Clinical Branch: {invoice.branchName}</span>
          </div>
          <div className="meta-col right">
            <div className="meta-row">
              <span className="meta-label">Invoice No:</span>
              <strong className="meta-value">{invoice.reference}</strong>
            </div>
            <div className="meta-row">
              <span className="meta-label">Issue Date (AD):</span>
              <span className="meta-value">{invoice.invoiceDate}</span>
            </div>
            {bsDate && (
              <div className="meta-row">
                <span className="meta-label">Issue Date (BS):</span>
                <span className="meta-value">{bsDate.formattedEn} BS ({bsDate.formattedNp})</span>
              </div>
            )}
            <div className="meta-row">
              <span className="meta-label">Invoice Category:</span>
              <span className="meta-value category-pill">{invoice.category ?? "DENTAL"} CARE</span>
            </div>
          </div>
        </section>

        {/* LINE ITEMS TABLE */}
        <table className="invoice-items-table">
          <thead>
            <tr>
              <th style={{ width: "45px" }}>S.N.</th>
              <th>Description / Procedure / Laboratory Service</th>
              <th style={{ width: "70px", textAlign: "center" }}>Qty</th>
              <th style={{ width: "125px", textAlign: "right" }}>Unit Price</th>
              <th style={{ width: "135px", textAlign: "right" }}>Amount (NPR)</th>
            </tr>
          </thead>
          <tbody>
            {invoice.lines.map((line, idx) => (
              <tr key={line.id || idx}>
                <td style={{ textAlign: "center" }}>{idx + 1}</td>
                <td>
                  <strong>{line.description}</strong>

                </td>
                <td style={{ textAlign: "center" }}>{line.quantity}</td>
                <td style={{ textAlign: "right" }}>{formatNpr(line.unitPricePaisa)}</td>
                <td style={{ textAlign: "right" }}>{formatNpr(line.totalPaisa)}</td>
              </tr>
            ))}
          </tbody>
        </table>

        {/* TOTALS & BREAKDOWN */}
        <section className="invoice-summary-section">
          <div className="summary-left">
            {invoice.receipts && invoice.receipts.length > 0 && (
              <div className="receipts-list-box">
                <strong>Recorded Payment Transactions:</strong>
                {invoice.receipts.map((rcpt) => (
                  <div key={rcpt.id} className="receipt-entry">
                    <span>
                      <CheckCircle size={13} className="text-emerald" /> Ref: {rcpt.reference} · {rcpt.method} ({rcpt.paidDate})
                    </span>
                    <strong>{formatNpr(rcpt.amountPaisa)}</strong>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="summary-right">
            <div className="calc-row">
              <span>Subtotal (Gross):</span>
              <span>{formatNpr(subtotal.toString())}</span>
            </div>
            {discount > BigInt(0) && (
              <div className="calc-row" style={{ color: "#ea580c" }}>
                <span>Discount / Concession:</span>
                <span>- {formatNpr(discount.toString())}</span>
              </div>
            )}
            <div className="calc-row grand-total">
              <span>Grand Total:</span>
              <span>{formatNpr(total.toString())}</span>
            </div>
            <div className="calc-row paid-row">
              <span>Total Received (Paid):</span>
              <span className="text-emerald">{formatNpr(paid.toString())}</span>
            </div>
            <div className="calc-row due-row">
              <span>Balance Due (Outstanding):</span>
              <span className={due > BigInt(0) ? "text-amber" : "text-emerald"}>
                {formatNpr(due.toString())}
              </span>
            </div>
          </div>
        </section>

        {/* SIGNATURE & STAMP FOOTER */}
        <footer className="invoice-footer">
          <div className="signature-box">
            <div className="sign-line" />
            <p>Prepared By / Cashier</p>
          </div>
          <div className="qr-stamp-box">
            <ShieldCheck size={36} className="security-icon" />
            <span>Official Computer Generated Invoice</span>
            <small>Ale Dental Care Pvt. Ltd.</small>
          </div>
          <div className="signature-box">
            <div className="sign-line" />
            <p>Authorized Signatory & Seal</p>
          </div>
        </footer>
      </article>}
      {documents !== "invoice" && reports}
    </div>
  );
}
