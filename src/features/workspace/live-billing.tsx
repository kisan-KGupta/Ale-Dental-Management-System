"use client";

import { useRouter } from "next/navigation";
import { useState, useMemo, type FormEvent, useEffect, useRef } from "react";
import { paymentMethods } from "@/lib/money";
import { adToBs } from "@/lib/bikram-sambat";
import { LivePrintSheet } from "./live-print";
import { DataExportImportModal } from "./data-export-import-modal";
import { ToothScopePicker } from "./tooth-scope-picker";
import { SendPatientNotificationModal } from "./send-patient-notification-modal";
import { validateToothScope } from "@/lib/tooth-scope";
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
  CreditCard,
  Smartphone,
  Banknote,
  QrCode,
  UserPlus,
  FileText,
  Sparkles,
  ShieldCheck,
  AlertCircle,
  Calendar,
  Building2,
  X,
  Stethoscope,
  ChevronDown,
  ArrowRight,
  Check,
  Layers,
  TrendingUp,
  Zap,
  FlaskConical,
  Package,
} from "lucide-react";
import "./live-patients.css";
import "./live-billing.css";

function npr(paisa: bigint | string | number) {
  const num = typeof paisa === "bigint" ? Number(paisa) : Number(paisa);
  return `NPR ${(num / 100).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

type Branch = { id: string; name: string };
type PatientOption = {
  id: string;
  patientNumber: string;
  name: string;
  phone?: string | null;
  registerNumber?: string;
  age?: number | null;
  gender?: string | null;
};
type VisitOption = {
  id: string;
  patientId: string;
  date: string;
  procedures: { id: string; serviceId: string; procedure: string; billed: boolean }[];
};
type PriceOption = {
  serviceId: string;
  code: string;
  name: string;
  categoryName?: string;
  amountPaisa: string;
};
type LabItemOption = {
  id: string;
  orderId: string;
  orderReference: string;
  patientId: string;
  testName: string;
  pricePaisa: string | null;
};
type Options = {
  dayClose: { today: string; invoiceCount: number; due: string; payments: { method: string; count: number; amount: string }[] };
  branch: Branch;
  patients: PatientOption[];
  visits: VisitOption[];
  prices: PriceOption[];
  labItems?: LabItemOption[];
};
type Line = {
  id: string;
  serviceId: string | null;
  treatmentItemId: string | null;
  labOrderItemId: string | null;
  serviceCode: string;
  description: string;
  quantity: number;
  unitPricePaisa: string;
  totalPaisa: string;
};
type Receipt = {
  id: string;
  reference: string;
  amountPaisa: string;
  method: string;
  paidDate: string;
  receivedBy: string;
  receivedAt: string;
  invoiceReference: string;
  patientName: string;
  patientNumber: string;
  branchName: string;
};
type Invoice = {
  id: string;
  reference: string;
  branchId: string;
  branchName: string;
  branchCode: string;
  patientId: string;
  patientName: string;
  patientNumber: string;
  visitId: string | null;
  visitDate: string | null;
  createdBy: string;
  invoiceDate: string;
  status: string;
  category?: "DENTAL" | "LAB" | "COMBINED";
  subtotalPaisa: string;
  discountPaisa: string;
  totalPaisa: string;
  paidPaisa: string;
  outstandingPaisa: string;
  lines: Line[];
  receipts: Receipt[];
};
type Statement = {
  branchId: string;
  patientId: string;
  invoices: Invoice[];
  totalPaisa: string;
  paidPaisa: string;
  outstandingPaisa: string;
};
type LineInput = {
  serviceId: string;
  quantity: number;
  toothNumber?: string;
  treatmentItemId?: string;
};

export function LiveBilling({
  branches,
  initialBranchId,
  initialInvoices,
  initialOptions,
  initialPatientId,
  initialVisit,
  initialVisitId,
  initialCategory = "DENTAL",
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
  initialCategory?: "LAB" | "DENTAL";
  isCentral: boolean;
  canWrite: boolean;
  navigationPermissions: string[];
}) {
  const router = useRouter();
  const invoiceAttempt = useRef({ payload: "", key: "" });

  // Active Billing Tab Navigation:
  // "counter" = Billing Counter (POS)
  // "invoices" = Invoice Register & Ledger
  // "statement" = Patient Ledger Statement
  // "dayclose" = Cashier Day-Close Summary
  const [activeTab, setActiveTab] = useState<"counter" | "invoices" | "statement" | "dayclose">("counter");

  const [branchId, setBranchId] = useState(initialBranchId ?? branches[0]?.id ?? "");
  const [options, setOptions] = useState(initialOptions);
  const [invoices, setInvoices] = useState(initialInvoices);

  // Patient Selection
  const [patientId, setPatientId] = useState(initialPatientId ?? "");
  const [patientSearch, setPatientSearch] = useState("");
  const [isPatientDropdownOpen, setIsPatientDropdownOpen] = useState(false);
  const patientDropdownRef = useRef<HTMLDivElement>(null);

  // Performing Doctor & Metadata
  const [category, setCategory] = useState<"DENTAL" | "LAB" | "COMBINED">(initialCategory);
  const [visitId, setVisitId] = useState(initialVisitId ?? initialVisit?.id ?? "");

  // Line items
  const [lines, setLines] = useState<LineInput[]>([]);
  const [labItemIds, setLabItemIds] = useState<string[]>([]);

  // Item builder inputs
  const [currentServiceId, setCurrentServiceId] = useState("");
  const [procedureQuery, setProcedureQuery] = useState("");
  const [isProcDropdownOpen, setIsProcDropdownOpen] = useState(false);
  const procDropdownRef = useRef<HTMLDivElement>(null);

  const [currentTooth, setCurrentTooth] = useState("");
  const [toothError, setToothError] = useState<string | null>(null);

  const [currentQuantity, setCurrentQuantity] = useState(1);

  // Discounts & Tax
  const [discountType, setDiscountType] = useState<"AMOUNT" | "PERCENT">("AMOUNT");
  const [discountValue, setDiscountValue] = useState("");
  const [discountReason, setDiscountReason] = useState("General Concession");

  // Counter Settlement & Payment
  const [paymentMode, setPaymentMode] = useState<"Cash" | "Fonepay" | "Card" | "Bank transfer" | "Credit / Due">("Cash");
  const [tenderOverride, setTenderOverride] = useState<{ total: string; mode: string; value: string } | null>(null);
  const [cashGivenNpr, setCashGivenNpr] = useState("");
  const [showFonepayQrModal, setShowFonepayQrModal] = useState(false);

  // Quick Walk-In Registration Modal
  const [showQuickPatientModal, setShowQuickPatientModal] = useState(false);
  const [followUpRecipient, setFollowUpRecipient] = useState<string | null>(null);
  const [quickName, setQuickName] = useState("");
  const [quickPhone, setQuickPhone] = useState("");
  const [quickAge, setQuickAge] = useState("");
  const [quickGender, setQuickGender] = useState("M");
  const [quickAddress, setQuickAddress] = useState("");
  const [registeringPatient, setRegisteringPatient] = useState(false);

  // Invoice Register Search & Filters
  const [invoiceSearch, setInvoiceSearch] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "UNPAID" | "PAID" | "DENTAL" | "LAB">("ALL");

  // Selected Invoice Detail / Receipt Modal
  const [selectedId, setSelectedId] = useState("");
  const [receipt, setReceipt] = useState<Receipt | null>(null);
  const [printMode, setPrintMode] = useState<"statement" | "">("");

  // Payment Collection Drawer for past invoices
  const [collection, setCollection] = useState<{ key: string; value: string } | null>(null);
  const [collectMethod, setCollectMethod] = useState<(typeof paymentMethods)[number]>(paymentMethods[0]);

  // Statements
  const [statement, setStatement] = useState<Statement | null>(null);
  const [busyStatement, setBusyStatement] = useState(false);

  // Transfer Modal
  const [showTransferModal, setShowTransferModal] = useState(false);

  // Feedback states
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  // Today's Date in AD and BS Miti
  const todayAd = options.dayClose.today;
  const todayBs = useMemo(() => adToBs(todayAd), [todayAd]);

  // Selected patient object & summary
  const selectedPatient = useMemo(
    () => options.patients.find((p) => p.id === patientId),
    [options.patients, patientId]
  );

  // Filtered patients for smart autocomplete
  const patientSearchResults = useMemo(() => {
    if (!patientSearch.trim()) return options.patients.slice(0, 8);
    const q = patientSearch.toLowerCase().trim();
    return options.patients.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.patientNumber.toLowerCase().includes(q) ||
        (p.phone && p.phone.includes(q))
    ).slice(0, 10);
  }, [options.patients, patientSearch]);

  // Close patient, procedure, and tooth dropdowns when clicking outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (patientDropdownRef.current && !patientDropdownRef.current.contains(event.target as Node)) {
        setIsPatientDropdownOpen(false);
      }
      if (procDropdownRef.current && !procDropdownRef.current.contains(event.target as Node)) {
        setIsProcDropdownOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Previous balance for selected patient
  const [balance, setBalance] = useState<{ key: string; value: string | null; nextFollowUpDate?: string | null } | null>(null);
  const balanceKey = branchId + "/" + patientId;
  useEffect(() => {
    if (!patientId) return;
    const controller = new AbortController();
    fetch("/api/billing/statement?" + new URLSearchParams({ branchId, patientId }), { signal: controller.signal, cache: "no-store" })
      .then(async response => { if (!response.ok) throw new Error(); return response.json(); })
      .then(body => setBalance({ key: balanceKey, value: body.statement.outstandingPaisa, nextFollowUpDate: body.statement.nextFollowUpDate }))
      .catch(() => { if (!controller.signal.aborted) setBalance({ key: balanceKey, value: null }); });
    return () => controller.abort();
  }, [branchId, patientId, balanceKey, invoices]);
  const patientPreviousDuePaisa = balance?.key === balanceKey && balance.value != null ? BigInt(balance.value) : null;

  // Visit details
  const visit = useMemo(
    () => options.visits.find((item) => item.id === visitId) ?? null,
    [options.visits, visitId]
  );

  // Line preview
  const linePreview = useMemo(
    () =>
      lines.map((line) => {
        const price = options.prices.find((item) => item.serviceId === line.serviceId);
        return { ...line, price };
      }),
    [lines, options.prices]
  );

  // Group procedures by clinical category
  const groupedPrices = useMemo(() => {
    const map: Record<string, PriceOption[]> = {};
    for (const p of options.prices) {
      const cat = p.categoryName || "General Dental Care";
      if (!map[cat]) map[cat] = [];
      map[cat].push(p);
    }
    return map;
  }, [options.prices]);

  const filteredGroupedPrices = useMemo(() => {
    const q = procedureQuery.trim().toLowerCase();
    const map: Record<string, PriceOption[]> = {};
    for (const [cat, procs] of Object.entries(groupedPrices)) {
      const matches = q
        ? procs.filter(
            (p) =>
              p.name.toLowerCase().includes(q) ||
              p.code.toLowerCase().includes(q) ||
              cat.toLowerCase().includes(q)
          )
        : procs;
      if (matches.length > 0) map[cat] = matches;
    }
    return map;
  }, [groupedPrices, procedureQuery]);


  // Financial calculations
  const subtotalPaisa = useMemo(() => {
    const dentalTotal = linePreview.reduce((sum, line) => {
      if (!line.price) return sum;
      return sum + BigInt(line.price.amountPaisa) * BigInt(line.quantity);
    }, BigInt(0));

    const labTotal = labItemIds.reduce((sum, id) => {
      const item = options.labItems?.find((i) => i.id === id);
      if (!item || !item.pricePaisa) return sum;
      return sum + BigInt(item.pricePaisa);
    }, BigInt(0));

    return dentalTotal + labTotal;
  }, [linePreview, labItemIds, options.labItems]);

  const discountPaisa = useMemo(() => {
    if (!discountValue || subtotalPaisa === BigInt(0)) return BigInt(0);
    const val = Number(discountValue);
    if (isNaN(val) || val <= 0) return BigInt(0);

    if (discountType === "PERCENT") {
      const pct = Math.min(100, Math.max(0, val));
      return (subtotalPaisa * BigInt(Math.round(pct * 100))) / BigInt(10000);
    } else {
      const paisaVal = BigInt(Math.round(val * 100));
      return paisaVal > subtotalPaisa ? subtotalPaisa : paisaVal;
    }
  }, [discountValue, discountType, subtotalPaisa]);

  const taxablePaisa = useMemo(() => {
    const afterDiscount = subtotalPaisa - discountPaisa;
    return afterDiscount > BigInt(0) ? afterDiscount : BigInt(0);
  }, [subtotalPaisa, discountPaisa]);

  const grandTotalPaisa = taxablePaisa;
  const grandTotalNpr = useMemo(() => {
    return (Number(grandTotalPaisa) / 100).toFixed(2);
  }, [grandTotalPaisa]);

  const tenderedPaidNpr = paymentMode === "Credit / Due" ? "0.00" :
    tenderOverride?.total === grandTotalNpr && tenderOverride.mode === paymentMode ? tenderOverride.value : grandTotalNpr;

  // Balance due calculation for the current bill
  const calculatedDueNpr = useMemo(() => {
    const total = Number(grandTotalNpr) || 0;
    const paid = Number(tenderedPaidNpr) || 0;
    const due = Math.max(0, total - paid);
    return due.toFixed(2);
  }, [grandTotalNpr, tenderedPaidNpr]);

  // Cash change return
  const cashChangeReturnNpr = useMemo(() => {
    if (paymentMode !== "Cash" || Number(tenderedPaidNpr) <= 0) return null;
    const given = Number(cashGivenNpr) || 0;
    const paid = Number(tenderedPaidNpr) || 0;
    if (given <= paid) return null;
    return (given - paid).toFixed(2);
  }, [paymentMode, cashGivenNpr, tenderedPaidNpr]);

  // Selected invoice
  const selected = useMemo(
    () => invoices.find((item) => item.id === selectedId) ?? null,
    [invoices, selectedId]
  );

  const collectionKey = selectedId + "/" + selected?.outstandingPaisa;
  const collectAmountNpr = collection?.key === collectionKey ? collection.value : (Number(selected?.outstandingPaisa ?? 0) / 100).toFixed(2);
  function setCollectAmountNpr(value: string) { setCollection({ key: collectionKey, value }); }

  // Metric strip calculations
  const metrics = useMemo(() => {
    const totalInvoiced = invoices.reduce((sum, inv) => sum + BigInt(inv.totalPaisa), BigInt(0));
    const totalPaid = invoices.reduce((sum, inv) => sum + BigInt(inv.paidPaisa), BigInt(0));
    const totalOutstanding = invoices.reduce((sum, inv) => sum + BigInt(inv.outstandingPaisa), BigInt(0));
    return {
      invoiced: npr(totalInvoiced),
      paid: npr(totalPaid),
      outstanding: npr(totalOutstanding),
    };
  }, [invoices]);

  // Day-Close summary calculations (for today's cashier shift)
  const dayCloseSummary = useMemo(() => {
    const summary = options.dayClose;
    const amount = (method: string) => npr(summary.payments.find(row => row.method === method)?.amount ?? 0);
    return {
      invoiceCount: summary.invoiceCount, receiptCount: summary.payments.reduce((sum, row) => sum + row.count, 0),
      cash: amount("Cash"), card: amount("Card"), bank: amount("Bank transfer"), fonepay: amount("Fonepay"),
      due: npr(summary.due), totalRevenue: npr(summary.payments.reduce((sum, row) => sum + BigInt(row.amount), BigInt(0))),
    };
  }, [options.dayClose]);

  const [dateRows, setDateRows] = useState<{key: string; rows: typeof invoices} | null>(null);
  const dateKey = [branchId,fromDate,toDate].join("/");
  useEffect(() => {
    if (!branchId || (!fromDate && !toDate)) return;
    const controller = new AbortController();
    const query = new URLSearchParams({branchId, from: fromDate, through: toDate});
    fetch("/api/invoices?" + query, { signal: controller.signal, cache: "no-store" })
      .then(async response => {
        const data = await response.json();
        if (!response.ok) throw Error(data.error || "Could not load the invoice period.");
        if (!controller.signal.aborted) setDateRows({key:dateKey, rows:data.invoices});
      }).catch(error => { if (!controller.signal.aborted) setError(error.message); });
    return () => controller.abort();
  }, [branchId,fromDate,toDate,dateKey,invoices]);
  // Filtered invoices for Invoice Register table
  const filteredInvoices = useMemo(() => {
    const period = fromDate || toDate ? (dateRows?.key === dateKey ? dateRows.rows : []) : invoices;
    return period.filter((inv) => {
      if ((fromDate && inv.invoiceDate < fromDate) || (toDate && inv.invoiceDate > toDate)) return false;
      if (statusFilter === "UNPAID" && BigInt(inv.outstandingPaisa) <= BigInt(0)) return false;
      if (statusFilter === "PAID" && BigInt(inv.outstandingPaisa) > BigInt(0)) return false;
      if (statusFilter === "DENTAL" && inv.category === "LAB") return false;
      if (statusFilter === "LAB" && inv.category === "DENTAL") return false;

      if (!invoiceSearch.trim()) return true;
      const q = invoiceSearch.toLowerCase().trim();
      return (
        inv.reference.toLowerCase().includes(q) ||
        inv.patientName.toLowerCase().includes(q) ||
        inv.patientNumber.toLowerCase().includes(q)
      );
    });
  }, [invoices, statusFilter, invoiceSearch, fromDate, toDate, dateRows, dateKey]);

  // Load fresh data
  async function load(targetBranchId = branchId) {
    setLoading(true);
    setError("");
    try {
      const [optRes, invRes] = await Promise.all([
        fetch(`/api/billing/options?branchId=${encodeURIComponent(targetBranchId)}`, { cache: "no-store" }),
        fetch(`/api/invoices?branchId=${encodeURIComponent(targetBranchId)}`, { cache: "no-store" }),
      ]);
      const [optBody, invBody] = await Promise.all([optRes.json(), invRes.json()]);
      if (!optRes.ok || !invRes.ok) throw new Error(optBody.error || invBody.error || "Failed to load billing records.");
      setOptions(optBody);
      setInvoices(invBody.invoices ?? []);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Billing records could not be refreshed.");
    } finally {
      setLoading(false);
    }
  }

  // Quick procedure addition
  function handleAddServiceLine() {
    if (!currentServiceId) return;
    const validationErr = validateToothScope(currentTooth);
    if (validationErr) {
      setToothError(validationErr);
      return;
    }
    setToothError(null);
    const trimmedTooth = currentTooth.trim();
    const normalizedTooth =
      trimmedTooth && trimmedTooth !== "General / Not Specific" ? trimmedTooth : undefined;

    const existing = lines.find(
      (l) => l.serviceId === currentServiceId && l.toothNumber === normalizedTooth
    );
    if (existing) {
      setLines((cur) =>
        cur.map((l) =>
          l.serviceId === currentServiceId && l.toothNumber === normalizedTooth
            ? { ...l, quantity: l.quantity + currentQuantity }
            : l
        )
      );
    } else {
      setLines((cur) => [
        ...cur,
        {
          serviceId: currentServiceId,
          quantity: currentQuantity,
          toothNumber: normalizedTooth,
        },
      ]);
    }
    setCurrentServiceId("");
    setProcedureQuery("");
    setCurrentTooth("");
    setCurrentQuantity(1);
  }

  // Populate the procedure form when clicking a Quick Add Common Treatment chip
  function handleQuickAddProcedure(serviceId: string) {
    const proc = options.prices.find((p) => p.serviceId === serviceId);
    setCurrentServiceId(serviceId);
    if (proc) {
      setProcedureQuery(`${proc.name} (${proc.code})`);
    }
    setIsProcDropdownOpen(false);
  }

  // Import from doctor's visit
  function handleImportVisitProcedures() {
    if (!visit || !visit.procedures.length) return;
    const unbilled = visit.procedures.filter(
      (proc) => !proc.billed && !lines.some((l) => l.treatmentItemId === proc.id)
    );
    if (!unbilled.length) {
      setNotice("All procedures from this clinical visit have already been added.");
      return;
    }
    const newLines: LineInput[] = unbilled.map((item) => ({
      serviceId: item.serviceId,
      quantity: 1,
      treatmentItemId: item.id,
    }));
    setLines((cur) => [...cur, ...newLines]);
    setNotice(`Imported ${newLines.length} procedure(s) from today's clinical encounter.`);
  }

  // Quick Walk-In Patient Registration
  async function handleQuickRegister(e: FormEvent) {
    e.preventDefault();
    if (!quickName.trim()) return;
    setRegisteringPatient(true);
    setError("");
    try {
      const res = await fetch("/api/patients", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          branchId,
          name: quickName.trim(),
          phone: quickPhone.trim() || undefined,
          age: quickAge ? Number(quickAge) : undefined,
          gender: quickGender,
          address: quickAddress.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.patient) {
        throw new Error(data.error || "Failed to register walk-in patient.");
      }

      // Add to options and auto-select
      const newP: PatientOption = {
        id: data.patient.id,
        patientNumber: data.patient.patientNumber,
        name: data.patient.name,
        phone: data.patient.phone,
        age: data.patient.age,
        gender: data.patient.gender,
      };
      setOptions((cur) => ({ ...cur, patients: [newP, ...cur.patients] }));
      setVisitId("");
      setLines([]);
      setLabItemIds([]);
      setPatientId(newP.id);
      setShowQuickPatientModal(false);
      setQuickName("");
      setQuickPhone("");
      setQuickAge("");
      setQuickAddress("");
      setNotice(`Patient ${newP.name} (${newP.patientNumber}) registered and selected for billing.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not register patient.");
    } finally {
      setRegisteringPatient(false);
    }
  }

  // CREATE INVOICE (With integrated optional payment settlement)
  async function handleCreateInvoice(andPrint = false) {
    if (!patientId) {
      setError("Please search and select a patient first.");
      return;
    }
    if (!Number.isFinite(Number(tenderedPaidNpr)) || Number(tenderedPaidNpr) < 0 || Number(tenderedPaidNpr) > Number(grandTotalNpr)) {
      setError("Enter an amount received between zero and the invoice total.");
      return;
    }
    if (paymentMode === "Cash" && cashGivenNpr && Number(cashGivenNpr) < Number(tenderedPaidNpr)) {
      setError("Cash given must cover the amount received.");
      return;
    }
    if (category !== "DENTAL" && !labItemIds.length) {
      setError("Please select at least one lab test to bill.");
      return;
    }
    if (category !== "LAB" && !lines.length) {
      setError("Please add at least one dental service or procedure line.");
      return;
    }

    setSaving(true);
    setError("");
    setNotice("");

    try {
      const invoicePayload =
        category === "DENTAL"
          ? {
              category: "DENTAL",
              branchId,
              patientId,
              ...(visitId ? { visitId } : {}),
              lines: lines.map((l) => ({
                serviceId: l.serviceId,
                quantity: l.quantity,
                treatmentItemId: l.treatmentItemId,
                toothScope: l.toothNumber,
              })),
              discountPaisa: Number(discountPaisa),
              discountReason: discountReason || undefined,
            }
          : category === "LAB"
          ? {
              category: "LAB",
              branchId,
              patientId,
              labOrderItemIds: labItemIds,
              discountPaisa: Number(discountPaisa),
              discountReason: discountReason || undefined,
            }
          : {
              category: "COMBINED",
              branchId,
              patientId,
              ...(visitId ? { visitId } : {}),
              lines: lines.map((l) => ({
                serviceId: l.serviceId,
                quantity: l.quantity,
                treatmentItemId: l.treatmentItemId,
                toothScope: l.toothNumber,
              })),
              labOrderItemIds: labItemIds,
              discountPaisa: Number(discountPaisa),
              discountReason: discountReason || undefined,
            };

      const fingerprint = JSON.stringify(invoicePayload);
      if (invoiceAttempt.current.payload !== fingerprint) invoiceAttempt.current = { payload: fingerprint, key: crypto.randomUUID() };
      const invRes = await fetch("/api/invoices", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...invoicePayload, idempotencyKey: invoiceAttempt.current.key }),
      });

      if (invRes.status === 401) {
        router.replace("/login");
        return;
      }
      const invBody = (await invRes.json()) as { invoice?: Invoice; error?: string };
      if (!invRes.ok || !invBody.invoice) {
        throw new Error(invBody.error || "Invoice generation failed.");
      }

      invoiceAttempt.current = { payload: "", key: "" };
      const createdInvoice = invBody.invoice;
      let finalInvoice = createdInvoice;
      let paymentWarning = "";

      // Settle payment if tendered > 0 and not Credit/Due
      const paidAmount = Number(tenderedPaidNpr) || 0;
      if (paidAmount > 0 && paymentMode !== "Credit / Due") {
        try {
          const payRes = await fetch("/api/payments", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              invoiceId: createdInvoice.id,
              amountNpr: paidAmount.toFixed(2),
              method: paymentMode,
              idempotencyKey: crypto.randomUUID(),
            }),
          });
          if (!payRes.ok) throw new Error("Payment declined");
          const payBody = await payRes.json();
          if (!payBody.invoice) throw new Error("Missing receipt");
          finalInvoice = payBody.invoice;
        } catch {
          paymentWarning = "Invoice " + createdInvoice.reference + " was issued. Check its receipts before collecting again. Payment could not be confirmed.";
        }
      }

      // Reset counter form
      setTenderOverride(null);
      setLines([]);
      setLabItemIds([]);
      setDiscountValue("");

      setCashGivenNpr("");

      // Update invoice list & select
      await load();
      setSelectedId(finalInvoice.id);

      if (paymentWarning) setError(paymentWarning);
      else if (andPrint) {
        router.push(`/app/live-billing/${finalInvoice.id}/print`);
      } else {
        setNotice(
          `Tax Invoice ${finalInvoice.reference} issued successfully for ${finalInvoice.patientName}. Total: ${npr(
            finalInvoice.totalPaisa
          )}.`
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error creating invoice.");
    } finally {
      setSaving(false);
    }
  }

  // COLLECT PAYMENT ON EXISTING INVOICE
  async function handleCollectPaymentOnInvoice(e: FormEvent) {
    e.preventDefault();
    if (!selected) return;
    const amount = Number(collectAmountNpr);
    if (!amount || amount <= 0) {
      setError("Please enter a valid payment amount.");
      return;
    }

    setSaving(true);
    setError("");
    setNotice("");
    try {
      const res = await fetch("/api/payments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          invoiceId: selected.id,
          amountNpr: amount.toFixed(2),
          method: collectMethod,
          idempotencyKey: crypto.randomUUID(),
        }),
      });

      if (res.status === 401) {
        router.replace("/login");
        return;
      }
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Payment collection failed.");

      setNotice(`Payment of NPR ${amount.toFixed(2)} recorded on ${selected.reference}.`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not record payment.");
    } finally {
      setSaving(false);
    }
  }

  // Load patient statement
  async function handleLoadPatientStatement() {
    if (!patientId) {
      setError("Please select a patient first to view their ledger statement.");
      return;
    }
    setBusyStatement(true);
    setError("");
    try {
      const res = await fetch(
        `/api/billing/statement?branchId=${encodeURIComponent(branchId)}&patientId=${encodeURIComponent(patientId)}`,
        { cache: "no-store" }
      );
      const data = await res.json();
      if (!res.ok || !data.statement) throw new Error(data.error || "Failed to load statement.");
      setStatement(data.statement);
      setActiveTab("statement");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not generate statement.");
    } finally {
      setBusyStatement(false);
    }
  }

  return (
    <div className="live-billing-page">
      {/* EXPORT / IMPORT MODAL */}
      <DataExportImportModal
        isOpen={showTransferModal}
        defaultEntity="billing"
        branchId={branchId}
        branchName={branches.find((b) => b.id === branchId)?.name ?? "All branches"}
        onClose={() => {
          setShowTransferModal(false);
          void load();
        }}
        onImportComplete={() => {
          void load();
        }}
      />

      {/* TOPBAR ACTION STRIP */}
      <div className="billing-topbar-strip">
        <div className="billing-topbar-left">
          <span className="billing-kicker">NEPALI CLINIC ERP BILLING</span>
          <h1 className="billing-main-title">Dental Billing & Cash Counter</h1>
          <p className="billing-sub-desc">
            Invoices, manually recorded digital payments, Dental & Lab Treatment Ledger
          </p>
        </div>

        <div className="billing-topbar-actions">
          <button
            type="button"
            className="billing-action-btn secondary"
            onClick={() => setShowTransferModal(true)}
          >
            <Download size={14} />
            <span>Export / Backup</span>
          </button>
          <button
            type="button"
            className="billing-action-btn secondary"
            disabled={loading}
            onClick={() => void load()}
          >
            <Clock size={14} />
            <span>{loading ? "Refreshing…" : "Refresh"}</span>
          </button>
        </div>
      </div>

      {/* FINANCIAL KPI STRIP */}
      <div className="billing-kpi-grid">
        <div className="billing-kpi-card invoiced">
          <span className="billing-kpi-label">Total Invoiced</span>
          <strong className="billing-kpi-value text-navy">{metrics.invoiced}</strong>
          <span className="billing-kpi-sub">Across all registered bills</span>
        </div>
        <div className="billing-kpi-card paid">
          <span className="billing-kpi-label">Total Collected</span>
          <strong className="billing-kpi-value text-emerald">{metrics.paid}</strong>
          <span className="billing-kpi-sub">Cash, Fonepay & POS Cards</span>
        </div>
        <div className="billing-kpi-card outstanding">
          <span className="billing-kpi-label">Balance Due (Udharo)</span>
          <strong className="billing-kpi-value text-rose">{metrics.outstanding}</strong>
          <span className="billing-kpi-sub">Pending receivables</span>
        </div>
        <div className="billing-kpi-card branch">
          <span className="billing-kpi-label">Operating Branch</span>
          <strong className="billing-kpi-value text-amber">
            {branches.find((b) => b.id === branchId)?.name ?? "Head Office"}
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

      {/* PRIMARY WORKFLOW TABS - 4 DISTINCT MODULES */}
      <nav className="billing-tabs-nav" role="tablist" aria-label="Billing Workflows">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "counter"}
          className={`billing-tab-btn ${activeTab === "counter" ? "active" : ""}`}
          onClick={() => setActiveTab("counter")}
        >
          <ReceiptIcon size={16} />
          <span>Billing Counter (POS)</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "invoices"}
          className={`billing-tab-btn ${activeTab === "invoices" ? "active" : ""}`}
          onClick={() => setActiveTab("invoices")}
        >
          <FileText size={16} />
          <span>Invoices Register & Ledger</span>
          <span className="billing-tab-count">{invoices.length}</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "statement"}
          className={`billing-tab-btn ${activeTab === "statement" ? "active" : ""}`}
          onClick={() => {
            if (patientId) void handleLoadPatientStatement();
            else setActiveTab("statement");
          }}
        >
          <Layers size={16} />
          <span>Patient Account Statement</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "dayclose"}
          className={`billing-tab-btn ${activeTab === "dayclose" ? "active" : ""}`}
          onClick={() => { setActiveTab("dayclose"); void load(); }}
        >
          <TrendingUp size={16} />
          <span>Cashier Day-Close Summary</span>
        </button>
      </nav>

      {/* FEEDBACK ALERTS */}
      {error && (
        <div className="billing-alert error" role="alert">
          <AlertCircle size={18} />
          <span>{error}</span>
        </div>
      )}
      {notice && (
        <div className="billing-alert notice" role="status">
          <CheckCircle2 size={18} />
          <span>{notice}</span>
        </div>
      )}

      {/* ====================================================================
          TAB 1: BILLING COUNTER (POS) - THE CORE BILLING WORKBENCH
          ==================================================================== */}
      {activeTab === "counter" && (
        <div className="billing-counter-view">
          <label className="billing-category-field">
            Invoice type
            <select value={category} onChange={event => {
              const next = event.target.value as typeof category;
              setCategory(next);
              if (next === "LAB") setLines([]);
              if (next === "DENTAL") setLabItemIds([]);
            }}>
              <option value="DENTAL">Dental only</option>
              <option value="LAB">Laboratory only</option>
              <option value="COMBINED">Dental and laboratory</option>
            </select>
          </label>

          {/* PATIENT SELECTION & BILLING CARD */}
          <div className="counter-patient-card">
            {!selectedPatient ? (
              <div className="patient-search-deck" ref={patientDropdownRef}>
                <div className="patient-search-input-wrap">
                  <Search size={18} className="search-icon" />
                  <input
                    type="text"
                    placeholder="Search registered patient by Name, Phone Number, or Patient ID (e.g. AL/01014/P)..."
                    value={patientSearch}
                    onFocus={() => setIsPatientDropdownOpen(true)}
                    onChange={(e) => {
                      setPatientSearch(e.target.value);
                      setIsPatientDropdownOpen(true);
                    }}
                    className="smart-patient-input"
                  />
                  {patientSearch && (
                    <button
                      type="button"
                      className="clear-search-btn"
                      onClick={() => setPatientSearch("")}
                    >
                      <X size={15} />
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  className="quick-patient-btn"
                  onClick={() => setShowQuickPatientModal(true)}
                >
                  <UserPlus size={16} />
                  <span>+ Quick Walk-In</span>
                </button>

                {/* Instant Autocomplete Results */}
                {isPatientDropdownOpen && (
                  <div className="patient-autocomplete-dropdown">
                    <div className="dropdown-header">
                      <span>Recent Registered Patients ({options.patients.length})</span>
                      <small>Click to select for billing</small>
                    </div>
                    {patientSearchResults.length > 0 ? (
                      patientSearchResults.map((p) => (
                        <div
                          key={p.id}
                          className="patient-result-row"
                          onClick={() => {
                            setVisitId("");
                            setPatientId(p.id);
                            setIsPatientDropdownOpen(false);
                            setPatientSearch("");
                            setLines([]);
                            setLabItemIds([]);
                          }}
                        >
                          <div className="p-avatar">
                            {p.name
                              .split(" ")
                              .map((n) => n[0])
                              .join("")
                              .slice(0, 2)
                              .toUpperCase()}
                          </div>
                          <div className="p-info">
                            <strong>{p.name}</strong>
                            <div className="p-meta">
                              <span>ID: {p.patientNumber}</span>
                              {p.phone && <span>· Mobile: {p.phone}</span>}
                              {p.age && <span>· Age: {p.age}</span>}
                            </div>
                          </div>
                          <span className="select-tag">Select &rarr;</span>
                        </div>
                      ))
                    ) : (
                      <div className="no-patient-found">
                        <span>No registered patients found matching &quot;{patientSearch}&quot;.</span>
                        <button
                          type="button"
                          className="add-walkin-link"
                          onClick={() => {
                            setShowQuickPatientModal(true);
                            setIsPatientDropdownOpen(false);
                          }}
                        >
                          + Register New Walk-in Patient
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            ) : (
              /* Selected Patient Verified Profile Card */
              <div className="selected-patient-verified-card">
                <div className="patient-avatar-box">
                  {selectedPatient.name
                    .split(" ")
                    .map((n) => n[0])
                    .join("")
                    .slice(0, 2)
                    .toUpperCase()}
                </div>
                <div className="patient-details-box">
                  <div className="p-name-row">
                    <h3>{selectedPatient.name}</h3>
                    <span className="p-id-pill">{selectedPatient.patientNumber}</span>
                    {selectedPatient.registerNumber && (
                      <span className="p-reg-tag">Reg: {selectedPatient.registerNumber}</span>
                    )}
                  </div>
                  <div className="p-sub-row">
                    <span>Phone: {selectedPatient.phone || "No phone listed"}</span>
                    {selectedPatient.age && (
                      <span>· Age: {selectedPatient.age} Y / {selectedPatient.gender || "M"}</span>
                    )}
                    <span>· Branch: {branches.find((b) => b.id === branchId)?.name ?? "Current"}</span>
                  </div>
                </div>

                {/* Account Status / Due Indicator */}
                <div className="patient-account-status-box">
                  {patientPreviousDuePaisa === null ? <span>{balance?.key === balanceKey ? "Balance unavailable" : "Loading balance…"}</span> : patientPreviousDuePaisa > BigInt(0) ? (
                    <div className="status-due-pill">
                      <AlertCircle size={15} />
                      <div>
                        <small>Prior Outstanding Balance</small>
                        <strong>{npr(patientPreviousDuePaisa)}</strong>
                      </div>
                    </div>
                  ) : (
                    <div className="status-clear-pill">
                      <CheckCircle2 size={15} />
                      <div>
                        <small>Account Ledger</small>
                        <strong>No Previous Due (Clear)</strong>
                      </div>
                    </div>
                  )}
                </div>

                <div className="patient-actions-box">
                  <button
                    type="button"
                    className="patient-switch-btn"
                    onClick={() => {
                      setPatientId("");
                      setLines([]);
                      setLabItemIds([]);
                    }}
                  >
                    Change Patient
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* PARTICULARS & PROCEDURES TABLE */}
          {selectedPatient && canWrite && options.branch.id === branchId && (
            <div>
              <button type="button" className="import-visit-btn" disabled={balance?.key !== balanceKey} onClick={() => setFollowUpRecipient(balanceKey)}>
                <Calendar size={15} /> Follow-up reminder{balance?.key === balanceKey && balance.nextFollowUpDate ? ` · ${balance.nextFollowUpDate}` : ""}
              </button>
            </div>
          )}
          <div className="counter-procedures-deck">
            <div className="procedures-deck-header">
              <div className="deck-title">
                <Stethoscope size={18} className="text-navy" />
                <h2>Particulars & Dental Procedures</h2>
              </div>

              {/* Convenience Quick Imports */}
              <div className="deck-quick-imports">
                {category !== "LAB" && visit && visit.procedures.length > 0 && (
                  <button
                    type="button"
                    className="import-visit-btn"
                    onClick={handleImportVisitProcedures}
                  >
                    <Check size={14} />
                    <span>Import from Doctor Visit (#{visit.id.slice(-5)})</span>
                  </button>
                )}
              </div>
            </div>

            {/* Quick Add Toolbar */}
            {category !== "LAB" && (
              <div className="procedure-quickadd-bar-container">
                <div className="procedure-quickadd-bar">
                  {/* Searchable Procedure Combobox */}
                  <div className="select-proc-col" ref={procDropdownRef}>
                    <label htmlFor="billing-procedure-search">
                      <span>Select Dental Procedure / Service</span>
                      {options.prices.length > 0 && (
                        <span className="available-count"> ({options.prices.length} available)</span>
                      )}
                    </label>
                    <div className="combobox-wrap">
                      <Search size={15} className="combobox-lead-icon" aria-hidden="true" />
                      <input
                        id="billing-procedure-search"
                        type="text"
                        role="combobox"
                        aria-expanded={isProcDropdownOpen}
                        aria-autocomplete="list"
                        aria-controls="billing-procedure-listbox"
                        placeholder="Search procedure (e.g. RCT, Scaling, Extraction)..."
                        value={procedureQuery}
                        onFocus={() => setIsProcDropdownOpen(true)}
                        onChange={(e) => {
                          setProcedureQuery(e.target.value);
                          setCurrentServiceId("");
                          setIsProcDropdownOpen(true);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === "Escape") {
                            setIsProcDropdownOpen(false);
                          } else if (e.key === "Enter" && isProcDropdownOpen) {
                            const firstCat = Object.values(filteredGroupedPrices)[0];
                            if (firstCat && firstCat.length > 0) {
                              e.preventDefault();
                              const first = firstCat[0];
                              setCurrentServiceId(first.serviceId);
                              setProcedureQuery(`${first.name} (${first.code})`);
                              setIsProcDropdownOpen(false);
                            }
                          }
                        }}
                        className="ws-control combobox-input"
                      />
                      {procedureQuery ? (
                        <button
                          type="button"
                          className="combobox-clear-btn"
                          aria-label="Clear procedure search"
                          onClick={() => {
                            setProcedureQuery("");
                            setCurrentServiceId("");
                            setIsProcDropdownOpen(true);
                          }}
                        >
                          <X size={14} />
                        </button>
                      ) : (
                        <button
                          type="button"
                          className="combobox-toggle-btn"
                          aria-label="Toggle procedure list"
                          onClick={() => setIsProcDropdownOpen((o) => !o)}
                        >
                          <ChevronDown size={15} />
                        </button>
                      )}

                      {isProcDropdownOpen && (
                        <div
                          id="billing-procedure-listbox"
                          role="listbox"
                          className="combobox-dropdown"
                        >
                          {Object.keys(filteredGroupedPrices).length > 0 ? (
                            Object.entries(filteredGroupedPrices).map(([catName, procs]) => (
                              <div key={catName} className="combobox-group">
                                <div className="combobox-group-label">{catName}</div>
                                {procs.map((p) => (
                                  <button
                                    key={p.serviceId}
                                    type="button"
                                    role="option"
                                    aria-selected={currentServiceId === p.serviceId}
                                    className={`combobox-option ${currentServiceId === p.serviceId ? "is-selected" : ""}`}
                                    onClick={() => {
                                      setCurrentServiceId(p.serviceId);
                                      setProcedureQuery(`${p.name} (${p.code})`);
                                      setIsProcDropdownOpen(false);
                                    }}
                                  >
                                    <span className="combobox-opt-main">
                                      <strong>{p.name}</strong>
                                      <small>{p.code}</small>
                                    </span>
                                    <span className="combobox-opt-price">{npr(p.amountPaisa)}</span>
                                  </button>
                                ))}
                              </div>
                            ))
                          ) : (
                            <div className="combobox-empty">
                              No matching procedures for &ldquo;{procedureQuery}&rdquo;.
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                    {!options.prices.length && (
                      <p role="status">Configure service prices for this branch before issuing a dental bill.</p>
                    )}
                  </div>

                  {/* Tooth and mouth area picker */}
                  <div className="tooth-col">
                    <ToothScopePicker
                      value={currentTooth}
                      error={toothError}
                      onChange={(value, validationError) => {
                        setCurrentTooth(value);
                        setToothError(validationError);
                      }}
                    />
                  </div>

                  {/* Compact Quantity Field */}
                  <div className="qty-col">
                    <label htmlFor="billing-qty-input">Qty</label>
                    <input
                      id="billing-qty-input"
                      type="number"
                      min="1"
                      max="20"
                      value={currentQuantity}
                      onChange={(e) => setCurrentQuantity(Math.max(1, Number(e.target.value)))}
                      className="ws-control qty-input"
                    />
                  </div>

                  <div className="add-btn-col">
                    <button
                      type="button"
                      className={`add-procedure-btn ${currentServiceId ? "pulse-ready" : ""}`}
                      disabled={!currentServiceId || Boolean(toothError)}
                      onClick={handleAddServiceLine}
                    >
                      <Plus size={15} />
                      <span>Add to Bill</span>
                    </button>
                  </div>
                </div>

                {/* Selected procedure highlight badge */}
                {currentServiceId && (
                  <div className="selected-proc-callout">
                    <span>
                      Selected: <strong>{options.prices.find((p) => p.serviceId === currentServiceId)?.name}</strong> &middot; {npr(options.prices.find((p) => p.serviceId === currentServiceId)?.amountPaisa || "0")} (Qty: {currentQuantity}{currentTooth.trim() ? `, Area: ${currentTooth.trim()}` : ""})
                    </span>
                    <button type="button" onClick={handleAddServiceLine} className="quick-confirm-btn">
                      Add to Bill
                    </button>
                  </div>
                )}

                {/* Quick Add Common Treatments */}
                {options.prices.length > 0 && (
                  <div className="quick-service-chips-row">
                    <span className="chips-label">
                      <Zap size={13} className="text-orange" />
                      <span>Quick Add:</span>
                    </span>
                    {options.prices
                      .filter((p) =>
                        ["RCT-03", "CLN-01", "FIL-01", "EXT-01", "OPD-01"].includes(p.code)
                      )
                      .slice(0, 5)
                      .map((p) => (
                        <button
                          key={p.serviceId}
                          type="button"
                          className={`quick-service-chip ${currentServiceId === p.serviceId ? "is-active" : ""}`}
                          onClick={() => handleQuickAddProcedure(p.serviceId)}
                          title={`Select ${p.name}`}
                        >
                          {p.name.replace("Root Canal Treatment - ", "RCT ").replace("Ultrasonic ", "")} ({npr(p.amountPaisa)})
                        </button>
                      ))}
                  </div>
                )}
              </div>
            )}

            {/* Lab Items Checklist (for Lab or Combined category) */}
            {category !== "DENTAL" && (
              <div className="lab-checklist-card">
                <div className="lab-card-title">
                  <strong style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
                    <FlaskConical size={15} />
                    <span>Unbilled Lab Tests for this Patient</span>
                  </strong>
                  <small>Select completed pathology or diagnostic tests to bill</small>
                </div>
                {options.labItems && options.labItems.filter((i) => i.patientId === patientId).length > 0 ? (
                  <div className="lab-items-grid">
                    {options.labItems
                      .filter((i) => i.patientId === patientId)
                      .map((item) => (
                        <label key={item.id} className="lab-test-item-card">
                          <input
                            type="checkbox"
                            checked={labItemIds.includes(item.id)}
                            disabled={item.pricePaisa === null}
                            onChange={() =>
                              setLabItemIds((cur) =>
                                cur.includes(item.id)
                                  ? cur.filter((id) => id !== item.id)
                                  : [...cur, item.id]
                              )
                            }
                          />
                          <div className="test-meta">
                            <strong>{item.testName}</strong>
                            <small>{item.orderReference}</small>
                          </div>
                          <span className="test-price">
                            {item.pricePaisa ? npr(item.pricePaisa) : "Price not set"}
                          </span>
                        </label>
                      ))}
                  </div>
                ) : (
                  <p className="no-lab-items-note">
                    No unbilled lab orders pending for this patient.
                  </p>
                )}
              </div>
            )}

            {/* The Live Billing Items Table */}
            <div className="particulars-table-wrap">
              <table className="particulars-table">
                <thead>
                  <tr>
                    <th style={{ width: "40px" }}>#</th>
                    <th>Procedure / Particulars</th>
                    <th style={{ width: "160px" }}>Tooth / Area</th>
                    <th style={{ width: "130px", textAlign: "right" }}>Rate (NPR)</th>
                    <th style={{ width: "90px", textAlign: "center" }}>Qty</th>
                    <th style={{ width: "140px", textAlign: "right" }}>Amount (NPR)</th>
                    <th style={{ width: "50px", textAlign: "center" }}>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {lines.map((line, idx) => {
                    const price = options.prices.find((p) => p.serviceId === line.serviceId);
                    const lineTotal =
                      price ? BigInt(price.amountPaisa) * BigInt(line.quantity) : BigInt(0);

                    return (
                      <tr key={idx}>
                        <td style={{ color: "#64748b", fontWeight: 600 }}>{idx + 1}</td>
                        <td>
                          <strong>{price?.name || "Dental Service"}</strong>
                          <span className="table-code-badge">{price?.code}</span>
                        </td>
                        <td>
                          <span className="tooth-badge">
                            {line.toothNumber || "General"}
                          </span>
                        </td>
                        <td style={{ textAlign: "right" }}>
                          {price ? npr(price.amountPaisa) : "0.00"}
                        </td>
                        <td style={{ textAlign: "center" }}>
                          <input
                            type="number"
                            min="1"
                            max="20"
                            value={line.quantity}
                            onChange={(e) => {
                              const q = Math.max(1, Number(e.target.value));
                              setLines((cur) =>
                                cur.map((l, i) => (i === idx ? { ...l, quantity: q } : l))
                              );
                            }}
                            className="table-qty-input"
                          />
                        </td>
                        <td style={{ textAlign: "right", fontWeight: 700, color: "#172451" }}>
                          {npr(lineTotal)}
                        </td>
                        <td style={{ textAlign: "center" }}>
                          <button
                            type="button"
                            className="del-line-btn"
                            title="Remove line"
                            onClick={() => setLines((cur) => cur.filter((_, i) => i !== idx))}
                          >
                            <Trash2 size={15} />
                          </button>
                        </td>
                      </tr>
                    );
                  })}

                  {/* Lab Items in Table */}
                  {labItemIds.map((id, idx) => {
                    const item = options.labItems?.find((i) => i.id === id);
                    return (
                      <tr key={id} className="lab-table-row">
                        <td style={{ color: "#0369a1", fontWeight: 600 }}>{lines.length + idx + 1}</td>
                        <td>
                          <strong>🧪 {item?.testName || "Pathology Test"}</strong>
                          <span className="table-code-badge">{item?.orderReference}</span>
                        </td>
                        <td>
                          <span className="tooth-badge lab">Lab Specimen</span>
                        </td>
                        <td style={{ textAlign: "right" }}>
                          {item?.pricePaisa ? npr(item.pricePaisa) : "0.00"}
                        </td>
                        <td style={{ textAlign: "center" }}>1</td>
                        <td style={{ textAlign: "right", fontWeight: 700, color: "#0369a1" }}>
                          {item?.pricePaisa ? npr(item.pricePaisa) : "0.00"}
                        </td>
                        <td style={{ textAlign: "center" }}>
                          <button
                            type="button"
                            className="del-line-btn"
                            title="Remove lab test"
                            onClick={() => setLabItemIds((cur) => cur.filter((x) => x !== id))}
                          >
                            <Trash2 size={15} />
                          </button>
                        </td>
                      </tr>
                    );
                  })}

                  {lines.length === 0 && labItemIds.length === 0 && (
                    <tr className="empty-lines-row">
                      <td colSpan={7}>
                        <div className="empty-cart-box">
                          <ReceiptIcon size={28} className="text-gray" />
                          <strong style={{ fontSize: "14px", color: "#1e293b" }}>No procedures or tests added yet.</strong>
                          <p style={{ margin: "4px 0 10px", fontSize: "12.5px", color: "#64748b" }}>
                            Select a dental procedure from the dropdown above (e.g. Root Canal Treatment, Scaling,
                            Fillings) or click one of the quick options below:
                          </p>
                          {options.prices.length > 0 && (
                            <div className="empty-state-quick-actions">
                              {options.prices
                                .filter((p) => ["OPD-01", "CLN-01", "RCT-03", "FIL-01"].includes(p.code))
                                .map((p) => (
                                  <button
                                    key={p.serviceId}
                                    type="button"
                                    className="empty-quick-add-btn"
                                    onClick={() => handleQuickAddProcedure(p.serviceId)}
                                  >
                                    + Add {p.name} ({npr(p.amountPaisa)})
                                  </button>
                                ))}
                            </div>
                          )}
                        </div>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* BOTTOM SETTLEMENT & PAYMENT DECK */}
          <div className="counter-settlement-grid">
            {/* LEFT: DISCOUNT CONCESSIONS & NOTES */}
            <div className="settlement-left-card">
              <div className="discount-deck">
                <div className="discount-title-row">
                  <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                    <Percent size={17} className="text-orange" />
                    <strong>Discount & Concessions</strong>
                  </div>
                  <div className="discount-toggle-pills">
                    <button
                      type="button"
                      className={`disc-btn ${discountType === "AMOUNT" ? "active" : ""}`}
                      onClick={() => setDiscountType("AMOUNT")}
                    >
                      Flat NPR (रू)
                    </button>
                    <button
                      type="button"
                      className={`disc-btn ${discountType === "PERCENT" ? "active" : ""}`}
                      onClick={() => setDiscountType("PERCENT")}
                    >
                      Percent (%)
                    </button>
                  </div>
                </div>

                <div className="discount-input-group">
                  <input
                    type="number"
                    min="0"
                    placeholder={discountType === "PERCENT" ? "e.g. 10 (for 10%)" : "Amount in NPR"}
                    value={discountValue}
                    onChange={(e) => setDiscountValue(e.target.value)}
                    className="discount-field"
                  />
                  <select
                    value={discountReason}
                    onChange={(e) => setDiscountReason(e.target.value)}
                    className="discount-reason-field"
                  >
                    <option value="General Concession">General Concession</option>
                    <option value="Senior Citizen Privilege">Senior Citizen Privilege</option>
                    <option value="Dental Camp Referral">Dental Camp Referral</option>
                    <option value="Staff & Family Privilege">Staff & Family Privilege</option>
                    <option value="Executive Privilege">Executive Privilege</option>
                    <option value="Doctor Discretion">Doctor Discretion</option>
                    <option value="Package Deal">Package Deal</option>
                  </select>
                </div>

                {/* Quick Presets */}
                <div className="quick-discount-chips">
                  {[5, 10, 15, 20, 25, 50].map((pct) => (
                    <button
                      key={pct}
                      type="button"
                      className="pct-chip"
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
                      className="pct-chip clear"
                      onClick={() => setDiscountValue("")}
                    >
                      Clear
                    </button>
                  )}
                </div>

              </div>

            </div>

            {/* RIGHT: LIVE CALCULATION & PAYMENT COLLECTION */}
            <div className="settlement-right-card">
              <div className="bill-summary-list">
                <div className="summary-row">
                  <span>Gross Subtotal:</span>
                  <strong>{npr(subtotalPaisa)}</strong>
                </div>

                {discountPaisa > BigInt(0) && (
                  <div className="summary-row discount">
                    <span>Discount ({discountReason}):</span>
                    <strong className="text-orange">- {npr(discountPaisa)}</strong>
                  </div>
                )}



                <div className="summary-row grand-total-row">
                  <span>Net Payable Amount:</span>
                  <strong className="text-navy">{npr(grandTotalPaisa)}</strong>
                </div>
              </div>

              {/* PAYMENT COLLECTION SECTION */}
              <div className="payment-collection-deck">
                <span className="pay-section-label">Payment Mode & Settle:</span>
                <div className="payment-methods-grid">
                  <button
                    type="button"
                    className={`pay-mode-btn ${paymentMode === "Cash" ? "active" : ""}`}
                    onClick={() => setPaymentMode("Cash")}
                  >
                    <Banknote size={15} />
                    <span>Cash</span>
                  </button>
                  <button
                    type="button"
                    className={`pay-mode-btn ${paymentMode === "Fonepay" ? "active" : ""}`}
                    onClick={() => {
                      setPaymentMode("Fonepay");
                      setShowFonepayQrModal(true);
                    }}
                  >
                    <Smartphone size={15} />
                    <span>Fonepay / QR</span>
                  </button>
                  <button
                    type="button"
                    className={`pay-mode-btn ${paymentMode === "Card" ? "active" : ""}`}
                    onClick={() => setPaymentMode("Card")}
                  >
                    <CreditCard size={15} />
                    <span>POS Card</span>
                  </button>
                  <button
                    type="button"
                    className={`pay-mode-btn ${paymentMode === "Credit / Due" ? "active credit" : ""}`}
                    onClick={() => setPaymentMode("Credit / Due")}
                  >
                    <Clock size={15} />
                    <span>Credit / Due</span>
                  </button>
                </div>

                {/* Amount Received / Tendered Input */}
                <div className="amount-tendered-deck">
                  <div className="tendered-row">
                    <label>Amount Received (NPR):</label>
                    <input
                      type="number"
                      step="0.01"
                      value={tenderedPaidNpr}
                      min="0" max={grandTotalNpr} aria-label="Amount received in NPR"
                      disabled={paymentMode === "Credit / Due" || grandTotalPaisa === BigInt(0)}
                      onChange={(e) => setTenderOverride({ total: grandTotalNpr, mode: paymentMode, value: e.target.value })}
                      className="tendered-input"
                    />
                  </div>

                  {/* Cash Change return helper */}
                  {paymentMode === "Cash" && Number(tenderedPaidNpr) > 0 && (
                    <div className="cash-given-row">
                      <label>Cash Given by Patient:</label>
                      <input
                        type="number"
                        min="0" step="0.01" aria-label="Cash given by patient"
                        value={cashGivenNpr}
                        onChange={(e) => setCashGivenNpr(e.target.value)}
                        className="cash-given-input"
                      />
                      {cashChangeReturnNpr && (
                        <span className="cash-change-badge">
                          Return Change: <strong>NPR {cashChangeReturnNpr}</strong>
                        </span>
                      )}
                    </div>
                  )}

                  {/* Outstanding Balance Indicator */}
                  {Number(calculatedDueNpr) > 0 && (
                    <div className="balance-due-alert">
                      <span>Remaining Balance Due (Udharo):</span>
                      <strong>NPR {calculatedDueNpr}</strong>
                    </div>
                  )}
                </div>
              </div>

              {/* ACTION BUTTONS */}
              {lines.length === 0 && labItemIds.length === 0 && (
                <div className="empty-billing-hint">
                  Add a billable item to issue an invoice.
                </div>
              )}
              <div className="counter-action-buttons">
                <button
                  type="button"
                  disabled={
                    saving ||
                    !patientId ||
                    (category !== "DENTAL" && !labItemIds.length) ||
                    (category !== "LAB" && !lines.length)
                  }
                  onClick={() => handleCreateInvoice(true)}
                  className="issue-print-btn"
                >
                  <Printer size={18} />
                  <span>{saving ? "Processing…" : "Issue & print"}</span>
                </button>

                <button
                  type="button"
                  disabled={
                    saving ||
                    !patientId ||
                    (category !== "DENTAL" && !labItemIds.length) ||
                    (category !== "LAB" && !lines.length)
                  }
                  onClick={() => handleCreateInvoice(false)}
                  className="issue-only-btn"
                >
                  <CheckCircle2 size={16} />
                  <span>Save & Issue Bill</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ====================================================================
          TAB 2: INVOICES REGISTER & LEDGER (FULL-WIDTH DATA TABLE)
          ==================================================================== */}
      {activeTab === "invoices" && (
        <div className="billing-register-view">
          <div className="register-filter-bar"><label>From date <input type="date" value={fromDate} max={toDate || undefined} onChange={e => setFromDate(e.target.value)} /></label><label>Through date <input type="date" value={toDate} min={fromDate || undefined} onChange={e => setToDate(e.target.value)} /></label>
            <div className="register-search-box">
              <Search size={16} />
              <input
                type="text"
                placeholder="Search by Invoice reference (e.g. AL/...), Patient Name, or Phone..."
                value={invoiceSearch}
                onChange={(e) => setInvoiceSearch(e.target.value)}
              />
            </div>

            <div className="register-pills-row">
              <button
                type="button"
                className={`reg-pill ${statusFilter === "ALL" ? "active" : ""}`}
                onClick={() => setStatusFilter("ALL")}
              >
                All Invoices ({invoices.length})
              </button>
              <button
                type="button"
                className={`reg-pill due ${statusFilter === "UNPAID" ? "active" : ""}`}
                onClick={() => setStatusFilter("UNPAID")}
              >
                <AlertCircle size={13} />
                <span>Balance Due / Udharo</span>
              </button>
              <button
                type="button"
                className={`reg-pill paid ${statusFilter === "PAID" ? "active" : ""}`}
                onClick={() => setStatusFilter("PAID")}
              >
                <CheckCircle2 size={13} />
                <span>Paid in Full</span>
              </button>
              <button
                type="button"
                className={`reg-pill ${statusFilter === "DENTAL" ? "active" : ""}`}
                onClick={() => setStatusFilter("DENTAL")}
              >
                <Stethoscope size={13} />
                <span>Dental</span>
              </button>
              <button
                type="button"
                className={`reg-pill ${statusFilter === "LAB" ? "active" : ""}`}
                onClick={() => setStatusFilter("LAB")}
              >
                <FlaskConical size={13} />
                <span>Lab</span>
              </button>
            </div>
          </div>

          <div className="register-table-card">
            <div className="table-responsive">
              <table className="register-data-table">
                <thead>
                  <tr>
                    <th>Invoice No</th>
                    <th>Date / Miti</th>
                    <th>Patient Name & ID</th>
                    <th>Category</th>
                    <th style={{ textAlign: "right" }}>Bill Amount</th>
                    <th style={{ textAlign: "right" }}>Paid Amount</th>
                    <th style={{ textAlign: "right" }}>Balance Due</th>
                    <th style={{ textAlign: "center" }}>Status</th>
                    <th style={{ textAlign: "center" }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredInvoices.map((inv) => {
                    const isPaid = BigInt(inv.outstandingPaisa) <= BigInt(0);
                    const isPartial = !isPaid && BigInt(inv.paidPaisa) > BigInt(0);
                    const bsInvDate = adToBs(inv.invoiceDate);

                    return (
                      <tr key={inv.id}>
                        <td>
                          <strong>{inv.reference}</strong>
                        </td>
                        <td>
                          <span>{inv.invoiceDate}</span>
                          <small style={{ display: "block", color: "#64748b", fontSize: "11px" }}>
                            {bsInvDate?.formattedEn} BS
                          </small>
                        </td>
                        <td>
                          <strong>{inv.patientName}</strong>
                          <small style={{ display: "block", color: "#64748b", fontSize: "11px" }}>
                            {inv.patientNumber}
                          </small>
                        </td>
                        <td>
                          <span className={`cat-tag ${inv.category?.toLowerCase()}`}>
                            {inv.category === "LAB"
                              ? "Lab"
                              : inv.category === "COMBINED"
                              ? "Combined"
                              : "Dental"}
                          </span>
                        </td>
                        <td style={{ textAlign: "right", fontWeight: 700 }}>
                          {npr(inv.totalPaisa)}
                        </td>
                        <td style={{ textAlign: "right", color: "#059669", fontWeight: 600 }}>
                          {npr(inv.paidPaisa)}
                        </td>
                        <td style={{ textAlign: "right", color: isPaid ? "#64748b" : "#e11d48", fontWeight: 700 }}>
                          {isPaid ? "NPR 0.00" : npr(inv.outstandingPaisa)}
                        </td>
                        <td style={{ textAlign: "center" }}>
                          <span
                            className={`status-chip ${
                              isPaid ? "chip-paid" : isPartial ? "chip-partial" : "chip-due"
                            }`}
                          >
                            {isPaid ? "Paid" : isPartial ? "Partial" : "Due"}
                          </span>
                        </td>
                        <td style={{ textAlign: "center" }}>
                          <div className="table-actions-group">
                            <button
                              type="button"
                              className="tbl-btn view"
                              title="View & Settle Payment"
                              onClick={() => {
                                setSelectedId(inv.id);
                                setReceipt(null);
                              }}
                            >
                              View / Settle
                            </button>
                            <button
                              type="button"
                              className="tbl-btn print"
                              title="Print invoice"
                              onClick={() => {
                                setSelectedId(inv.id);
                                router.push(`/app/live-billing/${inv.id}/print`);
                              }}
                            >
                              <Printer size={13} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}

                  {filteredInvoices.length === 0 && (
                    <tr>
                      <td colSpan={9} style={{ textAlign: "center", padding: "40px" }}>
                        <div className="empty-cart-box">
                          <ReceiptIcon size={28} className="text-gray" />
                          <strong>No invoices found matching criteria.</strong>
                        </div>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ====================================================================
          TAB 3: PATIENT LEDGER STATEMENT VIEW
          ==================================================================== */}
      {activeTab === "statement" && (
        <div className="billing-statement-view">
          <div className="statement-control-card">
            <div>
              <h3>Patient Financial Statement</h3>
              <p>Review total billed procedures, payments made, and current running balance.</p>
            </div>
            <div style={{ display: "flex", gap: "10px" }}>
              <button
                type="button"
                className="cal-primary-btn"
                disabled={!patientId || busyStatement}
                onClick={handleLoadPatientStatement}
              >
                {busyStatement ? "Generating…" : "Generate Statement for Current Patient"}
              </button>
            </div>
          </div>

          {statement ? (
            <div className="statement-results-card">
              <div className="statement-head">
                <div>
                  <h2>Statement of Account</h2>
                  <p>Ale Dental Care — {branches.find((b) => b.id === branchId)?.name}</p>
                </div>
                <button
                  type="button"
                  className="cal-secondary-btn"
                  onClick={() => setPrintMode("statement")}
                >
                  <Printer size={15} />
                  <span>Print Statement</span>
                </button>
              </div>

              <div className="statement-summary-bar">
                <div className="stat-box">
                  <span>Total Invoiced:</span>
                  <strong>{npr(statement.totalPaisa)}</strong>
                </div>
                <div className="stat-box paid">
                  <span>Total Paid:</span>
                  <strong>{npr(statement.paidPaisa)}</strong>
                </div>
                <div className="stat-box outstanding">
                  <span>Net Outstanding Balance:</span>
                  <strong>{npr(statement.outstandingPaisa)}</strong>
                </div>
              </div>

              <table className="register-data-table">
                <thead>
                  <tr>
                    <th>Invoice No</th>
                    <th>Date</th>
                    <th>Category</th>
                    <th style={{ textAlign: "right" }}>Total</th>
                    <th style={{ textAlign: "right" }}>Paid</th>
                    <th style={{ textAlign: "right" }}>Outstanding</th>
                  </tr>
                </thead>
                <tbody>
                  {statement.invoices.map((inv) => (
                    <tr key={inv.id}>
                      <td><strong>{inv.reference}</strong></td>
                      <td>{inv.invoiceDate}</td>
                      <td>{inv.category || "DENTAL"}</td>
                      <td style={{ textAlign: "right" }}>{npr(inv.totalPaisa)}</td>
                      <td style={{ textAlign: "right", color: "#059669" }}>{npr(inv.paidPaisa)}</td>
                      <td style={{ textAlign: "right", color: "#e11d48", fontWeight: 700 }}>
                        {npr(inv.outstandingPaisa)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="empty-statement-card">
              <Layers size={32} className="text-gray" />
              <strong>No statement generated yet.</strong>
              <p>Select a patient in the Billing Counter tab and click &quot;Generate Statement&quot;.</p>
            </div>
          )}
        </div>
      )}

      {/* ====================================================================
          TAB 4: CASHIER DAY-CLOSE SUMMARY (SHIFT RECONCILIATION)
          ==================================================================== */}
      {activeTab === "dayclose" && (
        <div className="billing-dayclose-view">
          <div className="dayclose-header-card">
            <div>
              <span className="billing-kicker">DAILY RECONCILIATION</span>
              <h2>Cashier Day-Close Report</h2>
              <p>
                Summary of collections for {todayAd} AD ({todayBs?.formattedEn} BS) at{" "}
                {branches.find((b) => b.id === branchId)?.name}.
              </p>
            </div>
            <button
              type="button"
              className="cal-primary-btn"
              onClick={() => window.print()}
            >
              <Printer size={15} />
              <span>Print Day-Close Sheet</span>
            </button>
          </div>

          <div className="dayclose-grid">
            <div className="dayclose-stat-card total">
              <span>Total Revenue Collected Today</span>
              <strong>{dayCloseSummary.totalRevenue}</strong>
              <small>{dayCloseSummary.receiptCount} payment transaction(s) recorded</small>
            </div>

            <div className="dayclose-stat-card cash">
              <Banknote size={20} className="text-emerald" />
              <span>Cash in Hand</span>
              <strong>{dayCloseSummary.cash}</strong>
              <small>Physical currency in counter drawer</small>
            </div>

            <div className="dayclose-stat-card fonepay">
              <Smartphone size={20} className="text-blue" />
              <span>Fonepay / Digital QR</span>
              <strong>{dayCloseSummary.fonepay}</strong>
              <small>eSewa, Khalti, Mobile Banking transfers</small>
            </div>

            <div className="dayclose-stat-card card">
              <CreditCard size={20} className="text-purple" />
              <span>POS Card Machine</span>
              <strong>{dayCloseSummary.card}</strong>
              <small>Visa / Mastercard terminal settlements</small>
            </div>

            <div className="dayclose-stat-card bank">
              <Building2 size={20} className="text-teal" />
              <span>Direct Bank Transfer</span>
              <strong>{dayCloseSummary.bank}</strong>
              <small>NEFT / IPS / ConnectIPS accounts</small>
            </div>

            <div className="dayclose-stat-card due">
              <Clock size={20} className="text-rose" />
              <span>Credit / Balance Due (Udharo)</span>
              <strong>{dayCloseSummary.due}</strong>
              <small>From {dayCloseSummary.invoiceCount} invoices issued today</small>
            </div>
          </div>
        </div>
      )}

      {/* ====================================================================
          MODALS & DRAWERS
          ==================================================================== */}

      {/* 1. SELECTED INVOICE DETAIL & PAYMENT RECORDING DRAWER/MODAL */}
      {selected && !printMode && (
        <div className="invoice-detail-modal-backdrop" onClick={() => setSelectedId("")}>
          <div className="invoice-detail-modal" onClick={(e) => e.stopPropagation()}>
            {error && <p role="alert" className="billing-alert error">{error}</p>}
            <div className="modal-header">
              <div>
                <span className="modal-kicker">TAX INVOICE DETAILS</span>
                <h2>{selected.reference}</h2>
                <p>
                  Patient: <strong>{selected.patientName}</strong> ({selected.patientNumber}) · Date:{" "}
                  {selected.invoiceDate} · Branch: {selected.branchName}
                </p>
              </div>
              <button
                type="button"
                className="close-modal-btn"
                onClick={() => setSelectedId("")}
              >
                <X size={20} />
              </button>
            </div>

            {/* Line items list */}
            <div className="modal-table-wrap">
              <table className="particulars-table">
                <thead>
                  <tr>
                    <th>Procedure / Test</th>
                    <th>Code</th>
                    <th style={{ textAlign: "center" }}>Qty</th>
                    <th style={{ textAlign: "right" }}>Rate</th>
                    <th style={{ textAlign: "right" }}>Total</th>
                  </tr>
                </thead>
                <tbody>
                  {selected.lines.map((l) => (
                    <tr key={l.id}>
                      <td><strong>{l.description}</strong></td>
                      <td>{l.serviceCode}</td>
                      <td style={{ textAlign: "center" }}>{l.quantity}</td>
                      <td style={{ textAlign: "right" }}>{npr(l.unitPricePaisa)}</td>
                      <td style={{ textAlign: "right", fontWeight: 700 }}>{npr(l.totalPaisa)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Totals bar */}
            <div className="modal-totals-bar">
              <div className="m-stat">
                <span>Subtotal:</span>
                <strong>{npr(selected.subtotalPaisa)}</strong>
              </div>
              {BigInt(selected.discountPaisa) > BigInt(0) && (
                <div className="m-stat discount">
                  <span>Discount:</span>
                  <strong className="text-orange">- {npr(selected.discountPaisa)}</strong>
                </div>
              )}
              <div className="m-stat total">
                <span>Total:</span>
                <strong>{npr(selected.totalPaisa)}</strong>
              </div>
              <div className="m-stat paid">
                <span>Paid:</span>
                <strong className="text-emerald">{npr(selected.paidPaisa)}</strong>
              </div>
              <div className="m-stat due">
                <span>Outstanding:</span>
                <strong className="text-rose">{npr(selected.outstandingPaisa)}</strong>
              </div>
            </div>

            {/* RECORD PAYMENT (If balance is due) */}
            {canWrite && BigInt(selected.outstandingPaisa) > BigInt(0) && (
              <div className="modal-payment-form-card">
                <h4>Record Settle Payment / Installment Receipt</h4>
                <form onSubmit={handleCollectPaymentOnInvoice} className="modal-pay-form">
                  <div style={{ flex: 2 }}>
                    <label>Amount to Collect (NPR) *</label>
                    <input
                      type="number"
                      step="0.01"
                      required
                      value={collectAmountNpr}
                      onChange={(e) => setCollectAmountNpr(e.target.value)}
                      className="modal-pay-input"
                    />
                  </div>
                  <div style={{ flex: 2 }}>
                    <label>Payment Method *</label>
                    <select
                      value={collectMethod}
                      onChange={(e) => setCollectMethod(e.target.value as (typeof paymentMethods)[number])}
                      className="modal-pay-select"
                    >
                      {paymentMethods.map((m) => (
                        <option key={m} value={m}>
                          {m}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div style={{ flex: 1, display: "flex", gap: "8px", alignItems: "flex-end" }}>
                    <button
                      type="button"
                      className="full-settle-btn"
                      onClick={() =>
                        setCollectAmountNpr((Number(selected.outstandingPaisa) / 100).toFixed(2))
                      }
                    >
                      Full Settle
                    </button>
                    <button type="submit" disabled={saving} className="save-payment-btn">
                      {saving ? "Saving…" : "Record Receipt"}
                    </button>
                  </div>
                </form>
              </div>
            )}

            {/* Receipts List */}
            {selected.receipts && selected.receipts.length > 0 && (
              <div className="modal-receipts-list">
                <h4>Payment Transactions & Receipts</h4>
                <div className="receipt-items-row">
                  {selected.receipts.map((r) => (
                    <div key={r.id} className="receipt-chip">
                      <div>
                        <strong>{r.reference}</strong> · <span className="method">{r.method}</span>
                        <small>{r.paidDate} · by {r.receivedBy}</small>
                      </div>
                      <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                        <span className="amount">{npr(r.amountPaisa)}</span>
                        <button
                          type="button"
                          className="print-receipt-btn"
                          onClick={() => setReceipt(r)}
                        >
                          <Printer size={13} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="modal-footer">
              <button
                type="button"
                className="cal-primary-btn"
                onClick={() => router.push(`/app/live-billing/${selected.id}/print`)}
              >
                <Printer size={16} />
                <span>Print invoice</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 2. FONEPAY QR CODE PREVIEW MODAL */}
      {showFonepayQrModal && (
        <div className="invoice-detail-modal-backdrop" onClick={() => setShowFonepayQrModal(false)}>
          <div className="fonepay-qr-modal" onClick={(e) => e.stopPropagation()}>
            <div className="qr-header">
              <span className="fonepay-tag">fonepay</span>
              <h3>Digital QR Payment</h3>
              <p>Manual payment entry</p>
            </div>

            <p>Verify the payment in the clinic merchant account before recording the amount received.</p>
            <button
              type="button"
              className="cal-primary-btn"
              onClick={() => setShowFonepayQrModal(false)}
            >
              Return to billing counter
            </button>
          </div>
        </div>
      )}

      {/* 3. QUICK WALK-IN REGISTRATION MODAL */}
      {selectedPatient && followUpRecipient === balanceKey && (
        <SendPatientNotificationModal key={balanceKey} patient={selectedPatient} branchId={branchId}
          defaultTemplate="FOLLOW_UP" followUpDate={balance?.key === balanceKey ? balance.nextFollowUpDate : null}
          onClose={() => setFollowUpRecipient(null)} />
      )}
      {showQuickPatientModal && (
        <div className="invoice-detail-modal-backdrop" onClick={() => setShowQuickPatientModal(false)}>
          <div className="quick-patient-modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <span className="modal-kicker">WALK-IN COUNTER</span>
                <h2>Quick Patient Registration</h2>
                <p>Register a new walk-in patient in 15 seconds without leaving Billing.</p>
              </div>
              <button
                type="button"
                className="close-modal-btn"
                onClick={() => setShowQuickPatientModal(false)}
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleQuickRegister} className="quick-patient-form">
              <div className="form-group">
                <label>Full Patient Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Kisan Gupta"
                  value={quickName}
                  onChange={(e) => setQuickName(e.target.value)}
                  className="quick-input"
                />
              </div>

              <div className="form-row-2">
                <div className="form-group">
                  <label>Mobile Number (Nepal)</label>
                  <input
                    type="tel"
                    placeholder="98XXXXXXXX"
                    value={quickPhone}
                    onChange={(e) => setQuickPhone(e.target.value)}
                    className="quick-input"
                  />
                </div>
                <div className="form-group">
                  <label>Age (Years)</label>
                  <input
                    type="number"
                    min="1"
                    max="120"
                    placeholder="e.g. 28"
                    value={quickAge}
                    onChange={(e) => setQuickAge(e.target.value)}
                    className="quick-input"
                  />
                </div>
              </div>

              <div className="form-row-2">
                <div className="form-group">
                  <label>Gender</label>
                  <select
                    value={quickGender}
                    onChange={(e) => setQuickGender(e.target.value)}
                    className="quick-input"
                  >
                    <option value="M">Male</option>
                    <option value="F">Female</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
                <div className="form-group">
                  <label>Address / Municipality</label>
                  <input
                    type="text"
                    placeholder="e.g. Butwal-4, Traffic Chowk"
                    value={quickAddress}
                    onChange={(e) => setQuickAddress(e.target.value)}
                    className="quick-input"
                  />
                </div>
              </div>

              <div className="modal-footer">
                <button
                  type="button"
                  className="cal-secondary-btn"
                  onClick={() => setShowQuickPatientModal(false)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={registeringPatient || !quickName.trim()}
                  className="cal-primary-btn"
                >
                  {registeringPatient ? "Registering…" : "Register & Select for Billing"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 5. PAYMENT RECEIPT PRINT MODAL */}
      {receipt && (
        <LivePrintSheet title="Payment Receipt" branch={receipt.branchName} onClose={() => setReceipt(null)}>
          <div style={{ padding: "16px", fontFamily: "sans-serif" }}>
            <div style={{ textAlign: "center", marginBottom: "16px" }}>
              <h3 style={{ margin: 0, color: "#172451" }}>Ale Dental Care Pvt. Ltd.</h3>
              <p style={{ margin: "2px 0", fontSize: "12px", color: "#64748b" }}>Official Payment Receipt</p>
              <strong style={{ fontSize: "11px", color: "#059669" }}>RECEIPT #{receipt.reference}</strong>
            </div>
            <div style={{ fontSize: "12px", lineHeight: "1.6", borderBottom: "1px solid #e2e8f0", paddingBottom: "10px" }}>
              <p><strong>Patient:</strong> {receipt.patientName} ({receipt.patientNumber})</p>
              <p><strong>Invoice Ref:</strong> {receipt.invoiceReference}</p>
              <p><strong>Payment Date:</strong> {receipt.paidDate}</p>
              <p><strong>Payment Mode:</strong> {receipt.method}</p>
              <p><strong>Collected by:</strong> {receipt.receivedBy}</p>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", padding: "12px 0", fontSize: "14px", fontWeight: 700 }}>
              <span>Amount Received:</span>
              <span style={{ color: "#059669" }}>{npr(receipt.amountPaisa)}</span>
            </div>
          </div>
        </LivePrintSheet>
      )}

      {/* 6. PATIENT STATEMENT PRINT MODAL */}
      {statement && printMode === "statement" && (
        <LivePrintSheet title="Account Statement" branch="Ale Dental Care" onClose={() => setPrintMode("")}>
          <div style={{ padding: "16px", fontFamily: "sans-serif" }}>
            <div style={{ textAlign: "center", marginBottom: "16px" }}>
              <h3 style={{ margin: 0, color: "#172451" }}>Ale Dental Care Pvt. Ltd.</h3>
              <p style={{ margin: "2px 0", fontSize: "12px", color: "#64748b" }}>Comprehensive Patient Ledger Statement</p>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", margin: "16px 0", padding: "10px", background: "#f8fafc", borderRadius: "8px" }}>
              <div>Total Billed: <strong>{npr(statement.totalPaisa)}</strong></div>
              <div>Total Paid: <strong style={{ color: "#059669" }}>{npr(statement.paidPaisa)}</strong></div>
              <div>Balance Due: <strong style={{ color: "#e11d48" }}>{npr(statement.outstandingPaisa)}</strong></div>
            </div>
          </div>
        </LivePrintSheet>
      )}
    </div>
  );
}
