"use client";

import { useRouter } from "next/navigation";
import { useState, useMemo, type FormEvent } from "react";
import { paymentMethods } from "@/lib/money";
import { SavedWorkspaceHeader } from "./saved-workspace-header";
import { LivePrintSheet } from "./live-print";
import { ProfessionalInvoicePrint } from "./billing-invoice-print";
import { DataExportImportModal } from "./data-export-import-modal";
import {
  Download,
  Plus,
  Trash2,
  Receipt as ReceiptIcon,
  Search,
  Percent,
  CheckCircle2,
  Clock,
  Printer,
  ChevronRight,
  Filter,
} from "lucide-react";
import "./live-patients.css";
import "./live-billing.css";

function npr(paisa: bigint | string | number) {
  const num = typeof paisa === "bigint" ? Number(paisa) : Number(paisa);
  return `NPR ${(num / 100).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

type Branch = { id: string; name: string };
type PatientOption = { id: string; patientNumber: string; name: string; phone?: string | null; registerNumber?: string };
type VisitOption = { id: string; patientId: string; date: string; procedures: { id: string; serviceId: string; procedure: string; billed: boolean }[] };
type PriceOption = { serviceId: string; code: string; name: string; amountPaisa: string };
type LabItemOption = { id: string; orderId: string; orderReference: string; patientId: string; testName: string; pricePaisa: string | null };
type Options = { branch: Branch; patients: PatientOption[]; visits: VisitOption[]; prices: PriceOption[]; labItems?: LabItemOption[] };
type Line = { id: string; serviceId: string | null; treatmentItemId: string | null; labOrderItemId: string | null; serviceCode: string; description: string; quantity: number; unitPricePaisa: string; totalPaisa: string };
type Receipt = { id: string; reference: string; amountPaisa: string; method: string; paidDate: string; receivedBy: string; receivedAt: string; invoiceReference: string; patientName: string; patientNumber: string; branchName: string };
type Invoice = {
  id: string; reference: string; branchId: string; branchName: string; branchCode: string; patientId: string; patientName: string; patientNumber: string; visitId: string | null; visitDate: string | null; createdBy: string; invoiceDate: string; status: string; category?: "DENTAL" | "LAB" | "COMBINED"; subtotalPaisa: string; discountPaisa: string; totalPaisa: string; paidPaisa: string; outstandingPaisa: string; lines: Line[]; receipts: Receipt[];
};
type Statement = { branchId: string; patientId: string; invoices: Invoice[]; totalPaisa: string; paidPaisa: string; outstandingPaisa: string };
type LineInput = { serviceId: string; quantity: number; treatmentItemId?: string };

export function LiveBilling({
  branches,
  initialBranchId,
  initialInvoices,
  initialOptions,
  initialPatientId,
  initialVisit,
  initialVisitId,
  isCentral,
  canWrite,
  navigationPermissions,
}: {
  branches: Branch[];
  initialBranchId?: string;
  initialInvoices: Invoice[];
  initialOptions: Options;
  initialPatientId?: string;
  initialVisit?: VisitOption | null;
  initialVisitId?: string;
  isCentral: boolean;
  canWrite: boolean;
  navigationPermissions: string[];
}) {
  const router = useRouter();
  const [branchId, setBranchId] = useState(initialBranchId ?? branches[0]?.id ?? "");
  const [options, setOptions] = useState(initialOptions);
  const [invoices, setInvoices] = useState(initialInvoices);
  const [patientId, setPatientId] = useState(initialPatientId ?? "");
  const [patientSearch, setPatientSearch] = useState("");
  const [visitId, setVisitId] = useState(initialVisitId ?? initialVisit?.id ?? "");
  const [lines, setLines] = useState<LineInput[]>([]);
  const [category, setCategory] = useState<"DENTAL" | "LAB" | "COMBINED">("DENTAL");
  const [labItemIds, setLabItemIds] = useState<string[]>([]);
  const [statement, setStatement] = useState<Statement | null>(null);
  const [serviceId, setServiceId] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [selectedId, setSelectedId] = useState("");

  // Discount options
  const [discountType, setDiscountType] = useState<"AMOUNT" | "PERCENT">("AMOUNT");
  const [discountValue, setDiscountValue] = useState("");
  const [discountReason, setDiscountReason] = useState("General Concession");
  const [includeVat, setIncludeVat] = useState(false);

  // Invoices table search and filter
  const [invoiceSearch, setInvoiceSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "UNPAID" | "PAID" | "DENTAL" | "LAB">("ALL");

  // Payment collection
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
  const [showTransferModal, setShowTransferModal] = useState(false);

  const selected = invoices.find((invoice) => invoice.id === selectedId);
  const visit = options.visits.find((item) => item.id === visitId);
  const linePreview = lines.map((line) => ({
    ...line,
    price: options.prices.find((price) => price.serviceId === line.serviceId),
  }));

  // Calculations
  const dentalSubtotalPaisa = linePreview.reduce(
    (sum, line) => sum + BigInt(line.price?.amountPaisa ?? "0") * BigInt(line.quantity),
    BigInt(0)
  );
  const labSubtotalPaisa = labItemIds.reduce(
    (sum, id) => sum + BigInt(options.labItems?.find((item) => item.id === id)?.pricePaisa ?? "0"),
    BigInt(0)
  );
  const subtotalPaisa = dentalSubtotalPaisa + labSubtotalPaisa;

  const discountPaisa = useMemo(() => {
    const val = Number(discountValue);
    if (!val || isNaN(val) || val <= 0) return BigInt(0);
    if (discountType === "PERCENT") {
      const pct = Math.min(100, Math.max(0, val));
      return (subtotalPaisa * BigInt(Math.round(pct * 100))) / BigInt(10000);
    }
    return BigInt(Math.round(val * 100));
  }, [discountType, discountValue, subtotalPaisa]);

  const totalBeforeVat = subtotalPaisa > discountPaisa ? subtotalPaisa - discountPaisa : BigInt(0);
  const vatPaisa = includeVat ? (totalBeforeVat * BigInt(13)) / BigInt(100) : BigInt(0);
  const grandTotalPaisa = totalBeforeVat + vatPaisa;

  // Filtered patients for dropdown
  const filteredPatients = useMemo(() => {
    if (!patientSearch.trim()) return options.patients.slice(0, 50);
    const q = patientSearch.toLowerCase();
    return options.patients.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.patientNumber.toLowerCase().includes(q) ||
        (p.phone && p.phone.includes(q))
    ).slice(0, 50);
  }, [options.patients, patientSearch]);

  // Filtered invoices
  const filteredInvoices = useMemo(() => {
    return invoices.filter((inv) => {
      if (statusFilter === "UNPAID" && BigInt(inv.outstandingPaisa) <= BigInt(0)) return false;
      if (statusFilter === "PAID" && BigInt(inv.outstandingPaisa) > BigInt(0)) return false;
      if (statusFilter === "DENTAL" && inv.category === "LAB") return false;
      if (statusFilter === "LAB" && inv.category !== "LAB") return false;
      if (invoiceSearch.trim()) {
        const q = invoiceSearch.toLowerCase();
        return (
          inv.reference.toLowerCase().includes(q) ||
          inv.patientName.toLowerCase().includes(q) ||
          inv.patientNumber.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [invoices, statusFilter, invoiceSearch]);

  // Overall financial metrics
  const metrics = useMemo(() => {
    const totalInvoiced = invoices.reduce((sum, inv) => sum + BigInt(inv.totalPaisa), BigInt(0));
    const totalPaid = invoices.reduce((sum, inv) => sum + BigInt(inv.paidPaisa), BigInt(0));
    const totalOutstanding = invoices.reduce((sum, inv) => sum + BigInt(inv.outstandingPaisa), BigInt(0));
    return {
      count: invoices.length,
      invoiced: npr(totalInvoiced.toString()),
      paid: npr(totalPaid.toString()),
      outstanding: npr(totalOutstanding.toString()),
    };
  }, [invoices]);

  async function load(nextBranchId = branchId) {
    setLoading(true);
    setError("");
    try {
      const query = `?branchId=${encodeURIComponent(nextBranchId)}`;
      const responses = await Promise.all([
        fetch(`/api/billing/options${query}`, { cache: "no-store" }),
        fetch(`/api/invoices${query}`, { cache: "no-store" }),
      ]);
      if (responses.some((response) => response.status === 401)) {
        router.replace("/login");
        return;
      }
      const bodies = (await Promise.all(responses.map((response) => response.json()))) as [
        Options & { error?: string },
        { invoices?: Invoice[]; error?: string },
      ];
      const failed = responses.findIndex((response) => !response.ok);
      if (failed !== -1) throw new Error(bodies[failed].error ?? "Billing records could not be loaded.");
      setOptions(bodies[0]);
      setInvoices(bodies[1].invoices ?? []);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Billing records could not be loaded.");
    } finally {
      setLoading(false);
    }
  }

  function addProcedure(item: NonNullable<typeof visit>["procedures"][number]) {
    if (item.billed || lines.some((line) => line.treatmentItemId === item.id)) return;
    setLines((current) => [...current, { serviceId: item.serviceId, quantity: 1, treatmentItemId: item.id }]);
  }

  function addService() {
    if (serviceId && quantity >= 1 && quantity <= 20) {
      setLines((current) => [...current, { serviceId, quantity }]);
      setServiceId("");
      setQuantity(1);
    }
  }

  async function createInvoice(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!patientId) {
      setError("Please select a registered patient.");
      return;
    }
    if (category === "LAB" && !labItemIds.length) {
      setError("Select at least one unbilled lab test.");
      return;
    }
    if (category !== "LAB" && !lines.length) {
      setError("Add at least one dental procedure or service line.");
      return;
    }

    const key = invoiceKey || crypto.randomUUID();
    setInvoiceKey(key);
    setSaving(true);
    setError("");
    setNotice("");

    try {
      const payload =
        category === "DENTAL"
          ? {
              category: "DENTAL",
              branchId,
              patientId,
              ...(visitId ? { visitId } : {}),
              lines,
              discountPaisa: Number(discountPaisa),
              discountReason: discountReason || undefined,
              idempotencyKey: key,
            }
          : category === "LAB"
          ? {
              category: "LAB",
              branchId,
              patientId,
              labOrderItemIds: labItemIds,
              discountPaisa: Number(discountPaisa),
              discountReason: discountReason || undefined,
              idempotencyKey: key,
            }
          : {
              category: "COMBINED",
              branchId,
              patientId,
              ...(visitId ? { visitId } : {}),
              lines,
              labOrderItemIds: labItemIds,
              discountPaisa: Number(discountPaisa),
              discountReason: discountReason || undefined,
              idempotencyKey: key,
            };

      const response = await fetch("/api/invoices", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (response.status === 401) {
        router.replace("/login");
        return;
      }
      const body = (await response.json()) as { invoice?: Invoice; error?: string };
      if (!response.ok || !body.invoice) throw new Error(body.error ?? "Invoice could not be created.");

      setInvoiceKey("");
      setLines([]);
      setLabItemIds([]);
      setDiscountValue("");
      setSelectedId(body.invoice.id);
      setNotice(`Tax Invoice ${body.invoice.reference} created successfully.`);
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Invoice could not be created.");
    } finally {
      setSaving(false);
    }
  }

  async function loadStatement() {
    if (!patientId) {
      setError("Select a patient first.");
      return;
    }
    setBusyStatement(true);
    setError("");
    try {
      const response = await fetch(
        `/api/billing/statement?branchId=${encodeURIComponent(branchId)}&patientId=${encodeURIComponent(patientId)}`,
        { cache: "no-store" }
      );
      if (response.status === 401) {
        router.replace("/login");
        return;
      }
      const body = (await response.json()) as { statement?: Statement; error?: string };
      if (!response.ok || !body.statement) throw new Error(body.error || "Could not load statement.");
      setStatement(body.statement);
      setPrintMode("statement");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not load statement.");
    } finally {
      setBusyStatement(false);
    }
  }

  async function collect(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected) return;
    const key = paymentKey || crypto.randomUUID();
    setPaymentKey(key);
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/payments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ invoiceId: selected.id, amountNpr, method, idempotencyKey: key }),
      });
      if (response.status === 401) {
        router.replace("/login");
        return;
      }
      const body = (await response.json()) as { invoice?: Invoice; paymentId?: string; error?: string };
      if (!response.ok || !body.invoice) throw new Error(body.error ?? "Payment could not be recorded.");
      setPaymentKey("");
      setAmountNpr("");
      setNotice(`Payment of NPR ${amountNpr} recorded for ${body.invoice.reference}.`);
      setReceipt(body.invoice.receipts.find((item) => item.id === body.paymentId) ?? null);
      setPrintMode("");
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Payment could not be recorded.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="live-patients-page live-billing-page">
      <SavedWorkspaceHeader permissions={navigationPermissions} onError={setError} />
      <div className="live-patients-content">
        {/* HEADER BAR */}
        <div className="live-patients-heading">
          <div>
            <p className="live-patients-kicker">FINANCIAL MANAGEMENT & TAX INVOICING</p>
            <h1>Billing & Invoices</h1>
            <p>Official tax invoices, itemized dental and lab procedures, discounts, and payment receipts.</p>
          </div>
          <div className="live-patients-actions-bar" style={{ display: "flex", gap: "8px", alignItems: "center" }}>
            <button
              type="button"
              className="live-appointments-refresh"
              onClick={() => setShowTransferModal(true)}
              style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}
            >
              <Download size={14} />
              <span>Export Ledger</span>
            </button>
          </div>
        </div>

        {error && <p className="live-patients-error" role="alert">{error}</p>}
        {notice && <p className="live-patients-notice" role="status">{notice}</p>}

        {/* METRICS KPI STRIP */}
        <div className="billing-kpi-grid">
          <div className="billing-kpi-card">
            <span className="billing-kpi-label">Total Invoiced</span>
            <strong className="billing-kpi-value">{metrics.invoiced}</strong>
            <span className="billing-kpi-sub">{metrics.count} total invoices</span>
          </div>
          <div className="billing-kpi-card paid">
            <span className="billing-kpi-label">Total Collected</span>
            <strong className="billing-kpi-value text-emerald">{metrics.paid}</strong>
            <span className="billing-kpi-sub">Cash, Fonepay & POS</span>
          </div>
          <div className="billing-kpi-card outstanding">
            <span className="billing-kpi-label">Outstanding Balance</span>
            <strong className="billing-kpi-value text-rose">{metrics.outstanding}</strong>
            <span className="billing-kpi-sub">Receivables due</span>
          </div>
          <div className="billing-kpi-card branch">
            <span className="billing-kpi-label">Operating Branch</span>
            <strong className="billing-kpi-value" style={{ fontSize: "16px" }}>
              {branches.find((b) => b.id === branchId)?.name ?? "Current"}
            </strong>
            {isCentral && (
              <select
                value={branchId}
                onChange={(e) => {
                  const next = e.target.value;
                  setBranchId(next);
                  setPatientId("");
                  setVisitId("");
                  setLines([]);
                  setLabItemIds([]);
                  setStatement(null);
                  setSelectedId("");
                  setReceipt(null);
                  setPrintMode("");
                  void load(next);
                }}
                className="billing-branch-select"
              >
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            )}
          </div>
        </div>

        {/* TWO-COLUMN WORKBENCH */}
        <div className="billing-workbench-grid">
          {/* LEFT: INVOICE HISTORY & SEARCH */}
          <section className="live-patients-card billing-history-card">
            <div className="billing-card-header">
              <div>
                <h2>Saved Invoices</h2>
                <p>Tax invoices issued for this clinic</p>
              </div>
              <button
                type="button"
                className="live-appointments-refresh small"
                disabled={loading}
                onClick={() => void load()}
              >
                {loading ? "Loading…" : "Refresh"}
              </button>
            </div>

            {/* Filter Pills & Search */}
            <div className="billing-filter-bar">
              <div className="billing-search-box">
                <Search size={14} />
                <input
                  type="text"
                  placeholder="Search invoice # or patient..."
                  value={invoiceSearch}
                  onChange={(e) => setInvoiceSearch(e.target.value)}
                />
              </div>
              <div className="billing-pills">
                <button
                  type="button"
                  className={`pill-btn ${statusFilter === "ALL" ? "active" : ""}`}
                  onClick={() => setStatusFilter("ALL")}
                >
                  All ({invoices.length})
                </button>
                <button
                  type="button"
                  className={`pill-btn ${statusFilter === "UNPAID" ? "active" : ""}`}
                  onClick={() => setStatusFilter("UNPAID")}
                >
                  Due
                </button>
                <button
                  type="button"
                  className={`pill-btn ${statusFilter === "PAID" ? "active" : ""}`}
                  onClick={() => setStatusFilter("PAID")}
                >
                  Paid
                </button>
                <button
                  type="button"
                  className={`pill-btn ${statusFilter === "DENTAL" ? "active" : ""}`}
                  onClick={() => setStatusFilter("DENTAL")}
                >
                  Dental
                </button>
                <button
                  type="button"
                  className={`pill-btn ${statusFilter === "LAB" ? "active" : ""}`}
                  onClick={() => setStatusFilter("LAB")}
                >
                  Lab
                </button>
              </div>
            </div>

            {/* Invoice List */}
            {loading ? (
              <p className="billing-empty">Loading invoices…</p>
            ) : filteredInvoices.length ? (
              <div className="billing-invoices-list">
                {filteredInvoices.map((inv) => {
                  const isPaid = BigInt(inv.outstandingPaisa) <= BigInt(0);
                  const isPartial = !isPaid && BigInt(inv.paidPaisa) > BigInt(0);
                  const isSelected = inv.id === selectedId;

                  return (
                    <div
                      key={inv.id}
                      className={`billing-invoice-item ${isSelected ? "selected" : ""}`}
                      onClick={() => {
                        setSelectedId(inv.id);
                        setReceipt(null);
                        setPrintMode("");
                      }}
                    >
                      <div className="b-inv-top">
                        <strong className="b-inv-ref">{inv.reference}</strong>
                        <span
                          className={`b-inv-badge ${
                            isPaid ? "badge-paid" : isPartial ? "badge-partial" : "badge-due"
                          }`}
                        >
                          {isPaid ? "Paid in Full" : isPartial ? "Partial Paid" : "Balance Due"}
                        </span>
                      </div>
                      <div className="b-inv-patient">
                        <span>{inv.patientName}</span>
                        <span className="b-inv-num">({inv.patientNumber})</span>
                      </div>
                      <div className="b-inv-bottom">
                        <span className="b-inv-date">{inv.invoiceDate}</span>
                        <div className="b-inv-amounts">
                          <strong>{npr(inv.totalPaisa)}</strong>
                          {!isPaid && (
                            <span className="b-inv-due">Due: {npr(inv.outstandingPaisa)}</span>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="billing-empty">No invoices found matching criteria.</p>
            )}
          </section>

          {/* RIGHT: CREATE INVOICE & DISCOUNT BUILDER */}
          <section className="live-patients-card billing-create-card">
            <div className="billing-card-header">
              <div>
                <h2>Create Tax Invoice</h2>
                <p>Register procedures, configure discounts, and issue official bill</p>
              </div>
            </div>

            {canWrite ? (
              <form onSubmit={(e) => void createInvoice(e)} className="billing-form">
                {/* 1. Category Selector */}
                <div className="form-group">
                  <label>Invoice Category</label>
                  <div className="category-toggle-grid">
                    <button
                      type="button"
                      className={`cat-btn ${category === "DENTAL" ? "active" : ""}`}
                      onClick={() => {
                        setCategory("DENTAL");
                        setLines([]);
                        setLabItemIds([]);
                      }}
                    >
                      🦷 Dental Treatment
                    </button>
                    <button
                      type="button"
                      className={`cat-btn ${category === "LAB" ? "active" : ""}`}
                      onClick={() => {
                        setCategory("LAB");
                        setLines([]);
                        setLabItemIds([]);
                      }}
                    >
                      🧪 Laboratory Work
                    </button>
                    <button
                      type="button"
                      className={`cat-btn ${category === "COMBINED" ? "active" : ""}`}
                      onClick={() => {
                        setCategory("COMBINED");
                      }}
                    >
                      📦 Combined (Dental + Lab)
                    </button>
                  </div>
                </div>

                {/* 2. Registered Patient Picker */}
                <div className="form-group">
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
                    <label>Registered Patient *</label>
                    <span style={{ fontSize: "11px", color: "#64748b" }}>
                      Search by Name, Phone, or ID
                    </span>
                  </div>
                  <div style={{ marginBottom: "6px" }}>
                    <input
                      type="text"
                      placeholder="Type to filter registered patients..."
                      value={patientSearch}
                      onChange={(e) => setPatientSearch(e.target.value)}
                      className="patient-search-input"
                    />
                  </div>
                  <select
                    required
                    value={patientId}
                    onChange={(e) => {
                      setPatientId(e.target.value);
                      setVisitId("");
                      setLines([]);
                      setLabItemIds([]);
                      setStatement(null);
                    }}
                  >
                    <option value="">Select registered patient</option>
                    {filteredPatients.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.patientNumber} · {p.name} {p.phone ? `(${p.phone})` : ""}
                      </option>
                    ))}
                  </select>
                </div>

                {/* 3. Patient Visit (Optional for direct billing!) */}
                {category !== "LAB" && (
                  <div className="form-group">
                    <label>Patient Clinical Visit (Optional)</label>
                    <select
                      value={visitId}
                      onChange={(e) => {
                        setVisitId(e.target.value);
                        setLines([]);
                      }}
                    >
                      <option value="">Direct Procedure Billing (No prior scheduled visit)</option>
                      {options.visits
                        .filter((item) => item.patientId === patientId)
                        .map((item) => (
                          <option key={item.id} value={item.id}>
                            Visit date: {item.date} · #{item.id.slice(-6)} ({item.procedures.length} procedures)
                          </option>
                        ))}
                    </select>
                  </div>
                )}

                {/* Completed Visit Procedures (if visit selected) */}
                {category !== "LAB" && visit && visit.procedures.length > 0 && (
                  <div className="form-group">
                    <label>Completed Procedures from this Visit</label>
                    <div className="visit-procedures-box">
                      {visit.procedures.map((item) => {
                        const price = options.prices.find((p) => p.serviceId === item.serviceId);
                        const isAdded = lines.some((l) => l.treatmentItemId === item.id);
                        return (
                          <div key={item.id} className="visit-proc-chip">
                            <span>
                              <strong>{item.procedure}</strong> · {price ? npr(price.amountPaisa) : "Price not set"}
                            </span>
                            <button
                              type="button"
                              disabled={item.billed || isAdded}
                              onClick={() => addProcedure(item)}
                              className="add-proc-btn"
                            >
                              {item.billed ? "Invoiced" : isAdded ? "Added" : "+ Add"}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* 4. Dental Service Line Builder */}
                {category !== "LAB" && (
                  <div className="form-group">
                    <label>Add Dental Service / Procedure</label>
                    <div className="add-service-row">
                      <select
                        value={serviceId}
                        onChange={(e) => setServiceId(e.target.value)}
                        style={{ flex: 3 }}
                      >
                        <option value="">Select service from catalogue</option>
                        {options.prices.map((price) => (
                          <option key={price.serviceId} value={price.serviceId}>
                            {price.name} ({price.code}) · {npr(price.amountPaisa)}
                          </option>
                        ))}
                      </select>
                      <div className="qty-wrap" style={{ flex: 1 }}>
                        <input
                          type="number"
                          min="1"
                          max="20"
                          value={quantity}
                          onChange={(e) => setQuantity(Math.max(1, Number(e.target.value)))}
                          title="Quantity"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={addService}
                        disabled={!serviceId}
                        className="add-line-btn"
                      >
                        <Plus size={16} /> Add Line
                      </button>
                    </div>
                  </div>
                )}

                {/* 5. Unbilled Lab Items (for Lab or Combined) */}
                {category !== "DENTAL" && (
                  <div className="form-group">
                    <label>Unbilled Lab Orders for this Patient</label>
                    {options.labItems && options.labItems.filter((i) => i.patientId === patientId).length > 0 ? (
                      <div className="lab-items-checklist">
                        {options.labItems
                          .filter((i) => i.patientId === patientId)
                          .map((item) => (
                            <label key={item.id} className="lab-item-checkbox">
                              <input
                                type="checkbox"
                                checked={labItemIds.includes(item.id)}
                                disabled={item.pricePaisa === null}
                                onChange={() =>
                                  setLabItemIds((cur) =>
                                    cur.includes(item.id) ? cur.filter((id) => id !== item.id) : [...cur, item.id]
                                  )
                                }
                              />
                              <div style={{ flex: 1 }}>
                                <strong>{item.testName}</strong>
                                <span style={{ fontSize: "11px", color: "#64748b", marginLeft: "6px" }}>
                                  ({item.orderReference})
                                </span>
                              </div>
                              <span style={{ fontWeight: 700, color: "#047857" }}>
                                {item.pricePaisa ? npr(item.pricePaisa) : "No Price"}
                              </span>
                            </label>
                          ))}
                      </div>
                    ) : (
                      <p className="no-items-note">No unbilled lab items pending for this patient.</p>
                    )}
                  </div>
                )}

                {/* 6. Invoice Line Items Summary Table */}
                <div className="form-group">
                  <label>Current Invoice Items</label>
                  {linePreview.length > 0 || labItemIds.length > 0 ? (
                    <div className="billing-lines-table">
                      {linePreview.map((line, idx) => (
                        <div key={idx} className="billing-line-row">
                          <div className="b-line-name">
                            <span>{line.price?.name ?? "Service"}</span>
                            <span className="b-line-calc">
                              {npr(line.price?.amountPaisa ?? "0")} × {line.quantity}
                            </span>
                          </div>
                          <strong className="b-line-total">
                            {npr(
                              (BigInt(line.price?.amountPaisa ?? "0") * BigInt(line.quantity)).toString()
                            )}
                          </strong>
                          <button
                            type="button"
                            onClick={() => setLines((cur) => cur.filter((_, i) => i !== idx))}
                            className="b-line-del"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      ))}
                      {labItemIds.map((id) => {
                        const item = options.labItems?.find((i) => i.id === id);
                        return (
                          <div key={id} className="billing-line-row lab">
                            <div className="b-line-name">
                              <span>🧪 {item?.testName ?? "Lab Test"}</span>
                              <span className="b-line-calc">{item?.orderReference}</span>
                            </div>
                            <strong className="b-line-total">
                              {item?.pricePaisa ? npr(item.pricePaisa) : "NPR 0.00"}
                            </strong>
                            <button
                              type="button"
                              onClick={() => setLabItemIds((cur) => cur.filter((x) => x !== id))}
                              className="b-line-del"
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="no-items-note">No procedures or tests added yet.</p>
                  )}
                </div>

                {/* 7. DISCOUNT & CONCESSIONS SECTION */}
                <div className="discount-section-card">
                  <div className="discount-header">
                    <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                      <Percent size={16} className="text-orange" />
                      <strong>Discount & Concessions</strong>
                    </div>
                    <div className="discount-type-toggle">
                      <button
                        type="button"
                        className={discountType === "AMOUNT" ? "active" : ""}
                        onClick={() => setDiscountType("AMOUNT")}
                      >
                        NPR (रू)
                      </button>
                      <button
                        type="button"
                        className={discountType === "PERCENT" ? "active" : ""}
                        onClick={() => setDiscountType("PERCENT")}
                      >
                        % Off
                      </button>
                    </div>
                  </div>

                  <div className="discount-inputs-row">
                    <div style={{ flex: 1 }}>
                      <input
                        type="number"
                        min="0"
                        placeholder={discountType === "PERCENT" ? "e.g. 10 (for 10%)" : "e.g. 500"}
                        value={discountValue}
                        onChange={(e) => setDiscountValue(e.target.value)}
                        className="discount-val-input"
                      />
                    </div>
                    <div style={{ flex: 2 }}>
                      <select
                        value={discountReason}
                        onChange={(e) => setDiscountReason(e.target.value)}
                        className="discount-reason-select"
                      >
                        <option value="General Concession">General Concession</option>
                        <option value="Senior Citizen Concession">Senior Citizen Concession</option>
                        <option value="Dental Camp Concession">Dental Camp Concession</option>
                        <option value="Staff / Family Privilege">Staff / Family Privilege</option>
                        <option value="Executive Privilege">Executive Privilege</option>
                        <option value="Promotional Campaign">Promotional Campaign</option>
                        <option value="Management Discretion">Management Discretion</option>
                      </select>
                    </div>
                  </div>

                  {/* Quick Discount Presets */}
                  <div className="discount-quick-chips">
                    {[5, 10, 15, 20, 25, 50].map((pct) => (
                      <button
                        key={pct}
                        type="button"
                        className="quick-chip"
                        onClick={() => {
                          setDiscountType("PERCENT");
                          setDiscountValue(String(pct));
                        }}
                      >
                        {pct}%
                      </button>
                    ))}
                    {discountValue && (
                      <button
                        type="button"
                        className="quick-chip clear"
                        onClick={() => setDiscountValue("")}
                      >
                        Clear
                      </button>
                    )}
                  </div>
                </div>

                {/* 8. LIVE CALCULATION & SUMMARY BOX */}
                <div className="billing-summary-box">
                  <div className="b-sum-row">
                    <span>Subtotal Amount:</span>
                    <span>{npr(subtotalPaisa.toString())}</span>
                  </div>
                  {discountPaisa > BigInt(0) && (
                    <div className="b-sum-row discount">
                      <span>Discount ({discountReason}):</span>
                      <span>- {npr(discountPaisa.toString())}</span>
                    </div>
                  )}
                  <div className="b-sum-row vat-row">
                    <label className="vat-toggle-label">
                      <input
                        type="checkbox"
                        checked={includeVat}
                        onChange={(e) => setIncludeVat(e.target.checked)}
                      />
                      <span>Apply 13% VAT (Tax Invoice)</span>
                    </label>
                    {includeVat && <span>+ {npr(vatPaisa.toString())}</span>}
                  </div>
                  <div className="b-sum-row grand-total">
                    <strong>Total Payable:</strong>
                    <strong>{npr(grandTotalPaisa.toString())}</strong>
                  </div>
                </div>

                {/* SUBMIT BUTTON */}
                <button
                  type="submit"
                  disabled={
                    saving ||
                    !patientId ||
                    (category === "LAB" && !labItemIds.length) ||
                    (category !== "LAB" && !lines.length)
                  }
                  className="cal-primary-btn create-invoice-btn"
                >
                  {saving ? "Generating Invoice…" : "Generate Official Tax Invoice"}
                </button>
              </form>
            ) : (
              <p className="billing-empty">You can view invoices but do not have write access to create them.</p>
            )}
          </section>
        </div>

        {/* SELECTED INVOICE DETAILS & PAYMENT WORKBENCH */}
        {selected && (
          <section className="live-patients-card billing-detail-card" aria-label="Invoice details">
            <div className="billing-detail-head">
              <div>
                <span className="b-detail-kicker">SELECTED TAX INVOICE</span>
                <h2>{selected.reference}</h2>
                <p>
                  Patient: <strong>{selected.patientName}</strong> ({selected.patientNumber}) · Date:{" "}
                  {selected.invoiceDate} · Branch: {selected.branchName}
                </p>
              </div>
              <div style={{ display: "flex", gap: "8px" }}>
                <button
                  type="button"
                  className="cal-primary-btn"
                  onClick={() => setPrintMode("invoice")}
                  style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}
                >
                  <Printer size={16} />
                  <span>Preview & Print Tax Invoice</span>
                </button>
              </div>
            </div>

            {/* Itemized Table */}
            <div className="live-patients-table-wrap">
              <table className="live-billing-table">
                <thead>
                  <tr>
                    <th>Service / Procedure</th>
                    <th>Code</th>
                    <th>Qty</th>
                    <th>Unit Price</th>
                    <th>Total</th>
                  </tr>
                </thead>
                <tbody>
                  {selected.lines.map((line) => (
                    <tr key={line.id}>
                      <td>{line.description}</td>
                      <td>{line.serviceCode}</td>
                      <td>{line.quantity}</td>
                      <td>{npr(line.unitPricePaisa)}</td>
                      <td>{npr(line.totalPaisa)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Financial Summary & Payment Action */}
            <div className="b-detail-summary-bar">
              <div className="b-detail-stat">
                <span>Subtotal:</span>
                <strong>{npr(selected.subtotalPaisa)}</strong>
              </div>
              {BigInt(selected.discountPaisa) > BigInt(0) && (
                <div className="b-detail-stat discount">
                  <span>Discount:</span>
                  <strong className="text-orange">- {npr(selected.discountPaisa)}</strong>
                </div>
              )}
              <div className="b-detail-stat">
                <span>Invoice Total:</span>
                <strong>{npr(selected.totalPaisa)}</strong>
              </div>
              <div className="b-detail-stat paid">
                <span>Paid Amount:</span>
                <strong className="text-emerald">{npr(selected.paidPaisa)}</strong>
              </div>
              <div className="b-detail-stat outstanding">
                <span>Outstanding:</span>
                <strong className="text-rose">{npr(selected.outstandingPaisa)}</strong>
              </div>
            </div>

            {/* PAYMENT RECORDING FORM */}
            {canWrite && BigInt(selected.outstandingPaisa) > BigInt(0) && (
              <div className="record-payment-panel">
                <h3>Record Payment / Receipt</h3>
                <form onSubmit={(e) => void collect(e)} className="record-payment-form">
                  <div className="form-group" style={{ flex: 2 }}>
                    <label>Amount Received (NPR) *</label>
                    <input
                      required
                      inputMode="decimal"
                      value={amountNpr}
                      onChange={(e) => setAmountNpr(e.target.value)}
                      placeholder={`e.g. ${(Number(selected.outstandingPaisa) / 100).toFixed(2)}`}
                    />
                  </div>
                  <div className="form-group" style={{ flex: 1 }}>
                    <label>Payment Method *</label>
                    <select
                      value={method}
                      onChange={(e) => setMethod(e.target.value as (typeof paymentMethods)[number])}
                    >
                      {paymentMethods.map((m) => (
                        <option key={m} value={m}>
                          {m}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div style={{ display: "flex", alignItems: "flex-end", gap: "8px" }}>
                    <button
                      type="button"
                      className="cal-secondary-btn"
                      onClick={() => setAmountNpr((Number(selected.outstandingPaisa) / 100).toFixed(2))}
                    >
                      Full Settle
                    </button>
                    <button type="submit" disabled={saving} className="cal-primary-btn">
                      {saving ? "Saving…" : "Save Receipt & Settle"}
                    </button>
                  </div>
                </form>
              </div>
            )}

            {/* Receipts Log */}
            {selected.receipts.length > 0 && (
              <div className="invoice-receipts-list">
                <h4>Payment Transactions & Receipts</h4>
                <div className="receipts-grid">
                  {selected.receipts.map((item) => (
                    <div key={item.id} className="receipt-card">
                      <div className="receipt-card-top">
                        <strong className="text-blue">{item.reference}</strong>
                        <span className="receipt-method-badge">{item.method}</span>
                      </div>
                      <div className="receipt-amount">{npr(item.amountPaisa)}</div>
                      <div className="receipt-meta">
                        <span>Paid: {item.paidDate}</span>
                        <span>Received by: {item.receivedBy}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setReceipt(item)}
                        className="print-receipt-link"
                      >
                        <ReceiptIcon size={13} /> View Receipt
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>
        )}

        {/* COMBINED STATEMENT SECTION */}
        <section className="live-patients-card statement-banner-card">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <div>
              <h3>Dental & Lab Ledger Statement</h3>
              <p>Consolidate all historical dental invoices and lab orders for the selected patient.</p>
            </div>
            <button
              type="button"
              disabled={!patientId || busyStatement}
              onClick={() => void loadStatement()}
              className="cal-secondary-btn"
            >
              {busyStatement ? "Generating…" : "Generate Patient Statement"}
            </button>
          </div>
        </section>

        {/* PROFESSIONAL TAX INVOICE PRINT MODAL */}
        {selected && printMode === "invoice" && (
          <ProfessionalInvoicePrint invoice={selected} onClose={() => setPrintMode("")} />
        )}

        {/* PAYMENT RECEIPT PRINT MODAL */}
        {receipt && (
          <LivePrintSheet title="Payment Receipt" branch={receipt.branchName} onClose={() => setReceipt(null)}>
            <div style={{ padding: "12px", fontFamily: "sans-serif" }}>
              <div style={{ textAlign: "center", marginBottom: "16px" }}>
                <h3 style={{ margin: 0, color: "#172451" }}>Ale Dental Care Pvt. Ltd.</h3>
                <p style={{ margin: "2px 0", fontSize: "12px", color: "#64748b" }}>Official Payment Receipt</p>
                <p style={{ margin: "2px 0", fontSize: "12px" }}>Branch: {receipt.branchName}</p>
              </div>
              <table style={{ width: "100%", fontSize: "13px", borderCollapse: "collapse", marginBottom: "16px" }}>
                <tbody>
                  <tr>
                    <td style={{ padding: "4px 0", color: "#64748b" }}>Receipt No:</td>
                    <td style={{ padding: "4px 0", fontWeight: "bold" }}>{receipt.reference}</td>
                  </tr>
                  <tr>
                    <td style={{ padding: "4px 0", color: "#64748b" }}>Invoice Ref:</td>
                    <td style={{ padding: "4px 0" }}>{receipt.invoiceReference}</td>
                  </tr>
                  <tr>
                    <td style={{ padding: "4px 0", color: "#64748b" }}>Patient:</td>
                    <td style={{ padding: "4px 0" }}>
                      {receipt.patientName} ({receipt.patientNumber})
                    </td>
                  </tr>
                  <tr>
                    <td style={{ padding: "4px 0", color: "#64748b" }}>Payment Date:</td>
                    <td style={{ padding: "4px 0" }}>{receipt.paidDate}</td>
                  </tr>
                  <tr>
                    <td style={{ padding: "4px 0", color: "#64748b" }}>Payment Method:</td>
                    <td style={{ padding: "4px 0", fontWeight: "bold" }}>{receipt.method}</td>
                  </tr>
                  <tr>
                    <td style={{ padding: "4px 0", color: "#64748b" }}>Received By:</td>
                    <td style={{ padding: "4px 0" }}>{receipt.receivedBy}</td>
                  </tr>
                  <tr style={{ borderTop: "1px dashed #cbd5e1" }}>
                    <td style={{ padding: "8px 0", fontSize: "15px", fontWeight: "bold" }}>Amount Paid:</td>
                    <td style={{ padding: "8px 0", fontSize: "15px", fontWeight: "bold", color: "#047857" }}>
                      {npr(receipt.amountPaisa)}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </LivePrintSheet>
        )}

        {/* COMBINED STATEMENT PRINT */}
        {statement && printMode === "statement" && (
          <LivePrintSheet
            title="Consolidated Patient Statement"
            branch={options.branch.name}
            onClose={() => setPrintMode("")}
          >
            <p>
              Patient: <strong>{options.patients.find((item) => item.id === patientId)?.name}</strong>
            </p>
            <p style={{ fontSize: "12px", color: "#64748b" }}>Historical clinic ledger statement</p>
            <table style={{ width: "100%", fontSize: "12px", borderCollapse: "collapse" }}>
              <thead>
                <tr style={{ borderBottom: "1px solid #cbd5e1", textAlign: "left" }}>
                  <th style={{ padding: "6px" }}>Invoice Ref</th>
                  <th style={{ padding: "6px" }}>Category</th>
                  <th style={{ padding: "6px" }}>Total</th>
                  <th style={{ padding: "6px" }}>Paid</th>
                  <th style={{ padding: "6px" }}>Balance</th>
                </tr>
              </thead>
              <tbody>
                {statement.invoices.map((item) => (
                  <tr key={item.id} style={{ borderBottom: "1px solid #f1f5f9" }}>
                    <td style={{ padding: "6px" }}>{item.reference}</td>
                    <td style={{ padding: "6px" }}>{item.category}</td>
                    <td style={{ padding: "6px" }}>{npr(item.totalPaisa)}</td>
                    <td style={{ padding: "6px" }}>{npr(item.paidPaisa)}</td>
                    <td style={{ padding: "6px" }}>{npr(item.outstandingPaisa)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="live-print-totals" style={{ marginTop: "16px" }}>
              <p>Total Invoiced: {npr(statement.totalPaisa)}</p>
              <p>Total Paid: {npr(statement.paidPaisa)}</p>
              <p>Outstanding Due: {npr(statement.outstandingPaisa)}</p>
            </div>
          </LivePrintSheet>
        )}

        {/* DATA EXPORT/IMPORT MODAL */}
        <DataExportImportModal
          isOpen={showTransferModal}
          onClose={() => setShowTransferModal(false)}
          defaultEntity="billing"
          branchId={branchId}
          branchName={branches.find((b) => b.id === branchId)?.name ?? "All branches"}
        />
      </div>
    </main>
  );
}
