"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Download, Upload } from "lucide-react";
import { paymentMethods } from "@/lib/money";
import { LivePrintSheet } from "./live-print";
import { ProfessionalInvoicePrint } from "./billing-invoice-print";
import { DataExportImportModal } from "./data-export-import-modal";
import { SavedWorkspaceHeader } from "./saved-workspace-header";
import "./live-patients.css";
import "./live-appointments.css";
import "./live-billing.css";

type Branch = { id: string; code: string; name: string };
type Options = { branch: { id: string; name: string }; patients: { id: string; patientNumber: string; name: string }[]; visits: { id: string; patientId: string; date: string; procedures: { id: string; serviceId: string; procedure: string; billed: boolean }[] }[]; prices: { serviceId: string; code: string; name: string; amountPaisa: string }[]; labItems: { id: string; orderId: string; orderReference: string; patientId: string; testName: string; pricePaisa: string | null }[] };
type LineInput = { serviceId: string; quantity: number; treatmentItemId?: string };
type Receipt = { id: string; reference: string; amountPaisa: string; method: string; paidDate: string; receivedBy: string; invoiceReference: string; patientName: string; patientNumber: string; branchName: string };
type Invoice = { id: string; reference: string; patientId: string; patientName: string; patientNumber: string; branchName: string; visitId: string | null; invoiceDate: string; status: string; category: string; totalPaisa: string; paidPaisa: string; outstandingPaisa: string; lines: { id: string; description: string; quantity: number; unitPricePaisa: string; totalPaisa: string }[]; receipts: Receipt[] };
type Statement = { totalPaisa: string; paidPaisa: string; outstandingPaisa: string; invoices: Invoice[] };
const npr = (paisa: string) => { const amount = BigInt(paisa); return `NPR ${(amount / BigInt(100)).toLocaleString("en-IN")}.${(amount % BigInt(100)).toString().padStart(2, "0")}`; };

export function LiveBilling({ branches, initialOptions, initialInvoices, initialVisitId, canWrite, isCentral, navigationPermissions }: { branches: Branch[]; initialOptions: Options; initialInvoices: Invoice[]; initialVisitId: string; canWrite: boolean; isCentral: boolean; navigationPermissions: string[] }) {
  const router = useRouter();
  const [branchId, setBranchId] = useState(initialOptions.branch.id);
  const [options, setOptions] = useState(initialOptions);
  const [invoices, setInvoices] = useState(initialInvoices);
  const initialVisit = initialOptions.visits.find((item) => item.id === initialVisitId);
  const [patientId, setPatientId] = useState(initialVisit?.patientId ?? "");
  const [visitId, setVisitId] = useState(initialVisit?.id ?? "");
  const [lines, setLines] = useState<LineInput[]>([]);
  const [category, setCategory] = useState<"DENTAL" | "LAB" | "COMBINED">("DENTAL");
  const [labItemIds, setLabItemIds] = useState<string[]>([]);
  const [statement, setStatement] = useState<Statement | null>(null);
  const [serviceId, setServiceId] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [selectedId, setSelectedId] = useState("");
  const [amountNpr, setAmountNpr] = useState("");
  const [method, setMethod] = useState<(typeof paymentMethods)[number]>(paymentMethods[0]);
  const [invoiceKey, setInvoiceKey] = useState("");
  const [paymentKey, setPaymentKey] = useState("");
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [busyStatement, setBusyStatement] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [receipt, setReceipt] = useState<Receipt | null>(null);
  const [printMode, setPrintMode] = useState<"" | "invoice" | "receipt" | "statement">("");
  const selected = invoices.find((invoice) => invoice.id === selectedId);
  const visit = options.visits.find((item) => item.id === visitId);
  const linePreview = lines.map((line) => ({ ...line, price: options.prices.find((price) => price.serviceId === line.serviceId) }));

  async function load(nextBranchId = branchId) {
    setLoading(true); setError("");
    try {
      const query = `?branchId=${encodeURIComponent(nextBranchId)}`;
      const responses = await Promise.all([fetch(`/api/billing/options${query}`, { cache: "no-store" }), fetch(`/api/invoices${query}`, { cache: "no-store" })]);
      if (responses.some((response) => response.status === 401)) { router.replace("/login"); return; }
      const bodies = await Promise.all(responses.map((response) => response.json())) as [Options & { error?: string }, { invoices?: Invoice[]; error?: string }];
      const failed = responses.findIndex((response) => !response.ok);
      if (failed !== -1) throw new Error(bodies[failed].error ?? "Billing records could not be loaded.");
      setOptions(bodies[0]); setInvoices(bodies[1].invoices ?? []);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Billing records could not be loaded."); }
    finally { setLoading(false); }
  }

  function addProcedure(item: NonNullable<typeof visit>["procedures"][number]) {
    if (item.billed || lines.some((line) => line.treatmentItemId === item.id)) return;
    setLines((current) => [...current, { serviceId: item.serviceId, quantity: 1, treatmentItemId: item.id }]);
  }
  function addService() {
    if (serviceId && quantity >= 1 && quantity <= 20) setLines((current) => [...current, { serviceId, quantity }]);
  }

  async function createInvoice(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!patientId || (category !== "LAB" && !visitId) || (category !== "LAB" && !lines.length) || (category !== "DENTAL" && !labItemIds.length)) { setError("Select a patient, required visit, and invoice items."); return; }
    const key = invoiceKey || crypto.randomUUID(); setInvoiceKey(key); setSaving(true); setError(""); setNotice("");
    try {
      const payload = category === "DENTAL" ? { visitId, lines, idempotencyKey: key } : category === "LAB" ? { category, branchId, patientId, labOrderItemIds: labItemIds, idempotencyKey: key } : { category, visitId, lines, labOrderItemIds: labItemIds, idempotencyKey: key };
      const response = await fetch("/api/invoices", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      if (response.status === 401) { router.replace("/login"); return; }
      const body = await response.json() as { invoice?: Invoice; error?: string };
      if (!response.ok || !body.invoice) throw new Error(body.error ?? "Invoice could not be created.");
      setInvoiceKey(""); setLines([]); setLabItemIds([]); setSelectedId(body.invoice.id); setNotice(`Invoice ${body.invoice.reference} created.`);
      await load();
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Invoice could not be created."); }
    finally { setSaving(false); }
  }

  async function loadStatement() {
    if (!patientId) { setError("Select a patient first."); return; }
    setBusyStatement(true); setError("");
    try {
      const response = await fetch(`/api/billing/statement?branchId=${encodeURIComponent(branchId)}&patientId=${encodeURIComponent(patientId)}`, { cache: "no-store" });
      if (response.status === 401) { router.replace("/login"); return; }
      const body = await response.json() as { statement?: Statement; error?: string };
      if (!response.ok || !body.statement) throw new Error(body.error || "Could not load statement.");
      setStatement(body.statement); setPrintMode("statement");
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not load statement."); }
    finally { setBusyStatement(false); }
  }

  async function collect(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!selected) return;
    const key = paymentKey || crypto.randomUUID(); setPaymentKey(key); setSaving(true); setError(""); setNotice("");
    try {
      const response = await fetch("/api/payments", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ invoiceId: selected.id, amountNpr, method, idempotencyKey: key }) });
      if (response.status === 401) { router.replace("/login"); return; }
      const body = await response.json() as { invoice?: Invoice; paymentId?: string; error?: string };
      if (!response.ok || !body.invoice) throw new Error(body.error ?? "Payment could not be recorded.");
      setPaymentKey(""); setAmountNpr(""); setNotice(`Payment recorded for ${body.invoice.reference}.`);
      setReceipt(body.invoice.receipts.find((item) => item.id === body.paymentId) ?? null); setPrintMode("");
      await load();
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Payment could not be recorded."); }
    finally { setSaving(false); }
  }

  const [showTransferModal, setShowTransferModal] = useState(false);

  return <main className="live-patients-page live-billing-page"><SavedWorkspaceHeader permissions={navigationPermissions} onError={setError} />
    <div className="live-patients-content">
      <div className="live-patients-heading">
        <div>
          <p className="live-patients-kicker">PERSISTENT WORKSPACE · BILLING</p>
          <h1>Invoices and payments</h1>
          <p>Branch prices, professional tax invoices, partial payments and official receipts.</p>
        </div>
        <div className="live-patients-actions-bar" style={{ display: "flex", gap: "8px", alignItems: "center" }}>
          <button
            type="button"
            className="live-appointments-refresh"
            onClick={() => setShowTransferModal(true)}
            style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}
          >
            <Download size={14} />
            <span>Export Financial Ledger</span>
          </button>
        </div>
      </div>
      {error && <p className="live-patients-error" role="alert">{error}</p>}{notice && <p className="live-patients-notice" role="status">{notice}</p>}
      <section className="live-patients-card" aria-label="Billing scope"><div className="live-patients-controls">{isCentral && <label className="ws-module-branch-control">Branch<select value={branchId} onChange={(event) => { const next = event.target.value; setBranchId(next); setPatientId(""); setVisitId(""); setLines([]); setLabItemIds([]); setStatement(null); setSelectedId(""); setReceipt(null); setPrintMode(""); void load(next); }}>{branches.map((branch) => <option key={branch.id} value={branch.id}>{branch.name}</option>)}</select></label>}<button type="button" className="live-appointments-refresh" disabled={loading} onClick={() => void load()}>{loading ? "Loading…" : "Refresh billing"}</button></div></section>
      <div className="live-appointments-grid"><section className="live-patients-card live-clinical-workspace" aria-label="Saved invoices"><h2>Saved invoices</h2>{loading ? <p>Loading invoices…</p> : invoices.length ? <div className="live-patients-table-wrap"><table><thead><tr><th>Invoice</th><th>Patient</th><th>Total</th><th>Paid</th><th>Outstanding</th><th></th></tr></thead><tbody>{invoices.map((invoice) => <tr key={invoice.id}><td>{invoice.reference}<br />{invoice.invoiceDate}</td><td>{invoice.patientNumber}<br />{invoice.patientName}</td><td>{npr(invoice.totalPaisa)}</td><td>{npr(invoice.paidPaisa)}</td><td>{npr(invoice.outstandingPaisa)}</td><td><button type="button" className="live-appointments-refresh" onClick={() => { setSelectedId(invoice.id); setReceipt(null); setPrintMode(""); }}>View invoice</button></td></tr>)}</tbody></table></div> : <p>No saved invoices at this branch.</p>}</section>
        <section className="live-patients-card live-clinical-workspace" aria-label="Create invoice"><h2>Create invoice</h2>{canWrite && <form onSubmit={(event) => void createInvoice(event)}><label>Invoice type<select value={category} onChange={event => { setCategory(event.target.value as typeof category); setLines([]); setLabItemIds([]); setInvoiceKey(""); }}><option value="DENTAL">Dental</option><option value="LAB">Lab</option><option value="COMBINED">Dental + lab</option></select></label><label>Registered patient<select required value={patientId} onChange={(event) => { setPatientId(event.target.value); setVisitId(""); setLines([]); setLabItemIds([]); setStatement(null); }}><option value="">Select patient</option>{options.patients.map((patient) => <option key={patient.id} value={patient.id}>{patient.patientNumber} · {patient.name}</option>)}</select></label>{category !== "LAB" && <label>Patient visit<select required value={visitId} onChange={(event) => { setVisitId(event.target.value); setLines([]); }}><option value="">Select visit</option>{options.visits.filter((item) => item.patientId === patientId).map((item) => <option key={item.id} value={item.id}>{item.date} · {item.id.slice(-6)}</option>)}</select></label>}
          {category !== "LAB" && visit && <><h3>Completed procedures</h3>{visit.procedures.length ? visit.procedures.map((item) => <div key={item.id} className="live-billing-choice"><span>{item.procedure} · {npr(options.prices.find((price) => price.serviceId === item.serviceId)?.amountPaisa ?? "0")}</span><button type="button" disabled={item.billed || lines.some((line) => line.treatmentItemId === item.id)} onClick={() => addProcedure(item)}>{item.billed ? "Invoiced" : "Add procedure"}</button></div>) : <p>No completed procedures for this visit.</p>}<h3>Other branch services</h3><label>Service<select value={serviceId} onChange={(event) => setServiceId(event.target.value)}><option value="">Select service</option>{options.prices.map((price) => <option key={price.serviceId} value={price.serviceId}>{price.name} · {npr(price.amountPaisa)}</option>)}</select></label><label>Quantity<input type="number" min="1" max="20" value={quantity} onChange={(event) => setQuantity(Number(event.target.value))} /></label><button type="button" onClick={addService}>Add service line</button></>}
          {category !== "DENTAL" && <><h3>Unbilled lab tests</h3>{(options.labItems ?? []).filter(item => item.patientId === patientId).length ? (options.labItems ?? []).filter(item => item.patientId === patientId).map(item => <label className="live-billing-choice" key={item.id}><span><input type="checkbox" checked={labItemIds.includes(item.id)} disabled={item.pricePaisa === null} onChange={() => setLabItemIds(current => current.includes(item.id) ? current.filter(id => id !== item.id) : [...current, item.id])} /> {item.orderReference} · {item.testName}</span><span>{item.pricePaisa === null ? "Price not configured" : npr(item.pricePaisa)}</span></label>) : <p>No unbilled lab tests for this patient at this branch.</p>}</>}
          <h3>Invoice lines</h3>{linePreview.length ? <ul className="live-treatment-items">{linePreview.map((line, index) => <li key={index}>{line.price?.name ?? "Service"} × {line.quantity} · {npr((BigInt(line.price?.amountPaisa ?? "0") * BigInt(line.quantity)).toString())}<button type="button" onClick={() => setLines((current) => current.filter((_, at) => at !== index))}>Remove</button></li>)}</ul> : <p>No dental lines added.</p>}<p><strong>Estimated total: {npr((linePreview.reduce((sum, line) => sum + BigInt(line.price?.amountPaisa ?? "0") * BigInt(line.quantity), BigInt(0)) + labItemIds.reduce((sum, id) => sum + BigInt(options.labItems?.find(item => item.id === id)?.pricePaisa ?? "0"), BigInt(0))).toString())}</strong></p><p>Final price is confirmed by the server when saved.</p><button type="submit" disabled={saving || !patientId || category !== "LAB" && !visitId || category !== "LAB" && !lines.length || category !== "DENTAL" && !labItemIds.length}>{saving ? "Saving…" : "Create invoice"}</button></form>}{!canWrite && <p>You can view invoices but cannot create them.</p>}</section>
      </div>
      <section className="live-patients-card"><h2>Dental + lab statement</h2><p>Select a registered patient above to view existing invoices together. This is a statement, not another invoice or payment.</p><button type="button" disabled={!patientId || busyStatement} onClick={() => void loadStatement()}>{busyStatement ? "Loading…" : "Preview combined statement"}</button></section>
      {selected && <section className="live-patients-card live-clinical-workspace" aria-label="Invoice details"><h2>Invoice {selected.reference}</h2><p>Category: {selected?.category ?? "DENTAL"}</p><p>{selected.patientNumber} · {selected.patientName} · {selected.branchName} · {selected.invoiceDate}</p><table className="live-billing-table"><thead><tr><th>Service</th><th>Qty</th><th>Unit</th><th>Total</th></tr></thead><tbody>{selected.lines.map((line) => <tr key={line.id}><td>{line.description}</td><td>{line.quantity}</td><td>{npr(line.unitPricePaisa)}</td><td>{npr(line.totalPaisa)}</td></tr>)}</tbody></table><p><strong>Total {npr(selected.totalPaisa)} · Paid {npr(selected.paidPaisa)} · Outstanding {npr(selected.outstandingPaisa)}</strong></p><button type="button" onClick={() => setPrintMode("invoice")}>Preview invoice print</button>
        {canWrite && BigInt(selected.outstandingPaisa) > BigInt(0) && <form onSubmit={(event) => void collect(event)}><h3>Record partial payment</h3><label>Amount received (NPR)<input required inputMode="decimal" value={amountNpr} onChange={(event) => setAmountNpr(event.target.value)} placeholder="4000.00" /></label><label>Method<select value={method} onChange={(event) => setMethod(event.target.value as typeof method)}>{paymentMethods.map((item) => <option key={item}>{item}</option>)}</select></label><button type="submit" disabled={saving}>{saving ? "Saving…" : "Record payment"}</button></form>}
        <h3>Receipts</h3>{selected.receipts.length ? selected.receipts.map((item) => <div key={item.id} className="live-clinical-note"><p><strong>{item.reference}</strong> · {item.paidDate} · {npr(item.amountPaisa)} · {item.method}</p><p>Received by {item.receivedBy}</p><button type="button" onClick={() => setReceipt(item)}>View receipt</button></div>) : <p>No payments recorded.</p>}
      </section>}
      {receipt && <section className="live-patients-card live-billing-receipt" aria-label="Payment receipt"><h2>Payment receipt</h2><p>Ale Dental · {receipt.branchName}</p><dl><dt>Internal receipt reference</dt><dd>{receipt.reference}</dd><dt>Invoice category</dt><dd>{selected?.category ?? "DENTAL"}</dd><dt>Internal invoice reference</dt><dd>{receipt.invoiceReference}</dd><dt>Patient</dt><dd>{receipt.patientNumber} · {receipt.patientName}</dd><dt>Date</dt><dd>{receipt.paidDate}</dd><dt>Method</dt><dd>{receipt.method}</dd><dt>Received by</dt><dd>{receipt.receivedBy}</dd><dt>Amount received</dt><dd><strong>{npr(receipt.amountPaisa)}</strong></dd></dl><p>Internal payment receipt; official numbering policy pending.</p><button type="button" onClick={() => setPrintMode("receipt")}>Preview receipt print</button></section>}
      {selected && printMode === "invoice" && (
        <ProfessionalInvoicePrint invoice={selected} onClose={() => setPrintMode("")} />
      )}
      {receipt && printMode === "receipt" && <LivePrintSheet title="Receipt" branch={receipt.branchName} onClose={() => setPrintMode("")}>
        <dl className="live-print-details"><dt>Internal receipt reference</dt><dd>{receipt.reference}</dd><dt>Invoice category</dt><dd>{selected?.category ?? "DENTAL"}</dd><dt>Internal invoice reference</dt><dd>{receipt.invoiceReference}</dd><dt>Payment date</dt><dd>{receipt.paidDate}</dd><dt>Patient</dt><dd>{receipt.patientNumber} · {receipt.patientName}</dd><dt>Method</dt><dd>{receipt.method}</dd><dt>Received by</dt><dd>{receipt.receivedBy}</dd><dt>Amount received</dt><dd><strong>{npr(receipt.amountPaisa)}</strong></dd>{selected && selected.reference === receipt.invoiceReference && <><dt>Current invoice balance</dt><dd>{npr(selected.outstandingPaisa)}</dd></>}</dl>
        <p>Internal payment receipt. Official numbering and finance policy await clinic approval.</p>
      </LivePrintSheet>}
      {statement && printMode === "statement" && <LivePrintSheet title="Dental and lab statement" branch={options.branch.name} onClose={() => setPrintMode("")}><p>Patient: {options.patients.find(item => item.id === patientId)?.name}</p><p>Existing invoices only; no new charge is created by this view.</p><table><thead><tr><th>Invoice</th><th>Type</th><th>Total</th><th>Paid</th><th>Balance</th></tr></thead><tbody>{statement.invoices.map(item => <tr key={item.id}><td>{item.reference}</td><td>{item.category}</td><td>{npr(item.totalPaisa)}</td><td>{npr(item.paidPaisa)}</td><td>{npr(item.outstandingPaisa)}</td></tr>)}</tbody></table><div className="live-print-totals"><p>Total: {npr(statement.totalPaisa)}</p><p>Paid: {npr(statement.paidPaisa)}</p><p>Outstanding: {npr(statement.outstandingPaisa)}</p></div></LivePrintSheet>}
      <DataExportImportModal
        isOpen={showTransferModal}
        onClose={() => setShowTransferModal(false)}
        defaultEntity="billing"
        branchId={branchId}
        branchName={branches.find((b) => b.id === branchId)?.name ?? "All branches"}
      />
    </div></main>;
}
