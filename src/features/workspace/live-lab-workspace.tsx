"use client";
import {formatNepalStamp} from "@/lib/dates";

import {BsDate} from "@/components/bs-date";


import Link from "next/link";
import { labFlag } from "@/lib/lab-flag";
import { useRouter } from "next/navigation";
import { Fragment, useState, useMemo, type FormEvent } from "react";
import {
  AlertCircle,
  CheckCircle2,
  ClipboardList,
  Download,
  FileCheck2,
  FileText,
  FlaskConical,
  Microscope,
  Plus,
  Printer,
  RefreshCw,
  Search,
  Settings,
  TestTube,
  Save,
  X,
  Tag,
} from "lucide-react";
import { LabPanels, type Panel } from "./lab-panels";
import { FoundationCatalogue, type BranchRow, type LabRow } from "./foundation-catalogue";
import { LiveLabOrders } from "./live-lab-orders";
import { DataExportImportModal } from "./data-export-import-modal";

import { MediMasterMisReport } from "./medimaster-mis-report";

import { MediMasterInvestigationTodoList } from "./medimaster-investigation-todolist";
import { MediMasterPriceList } from "./medimaster-price-list";
import { SpecimenLabelPrint, type SpecimenLabelData } from "./lab-specimen-label-print";
import { LabOrderDetailModal } from "./lab-order-detail-modal";
import { HierarchicalLabCatalogueManager } from "./hierarchical-lab-catalogue";
import "./live-lab-workspace.css";
import "./foundation.css";

export type LabTestItem = {
  id: string;
  name: string;
  department: string;
  pricePaisa: string | null;
  active?: boolean;
};

export type LabPanelItem = {
  id: string;
  name: string;
  testIds: string[];
};

export type LabOrderItem = {
  id: string;
  reference: string;
  branchId?: string;
  patientId: string;
  patientName: string;
  age?: number | null;
  gender?: string | null;
  patientNumber?: string | null;
  referringDoctorName: string;
  status: string;
  requestedAt: string;
  updatedAt?: string | null;
  plannedCollectionDate?: string | null;
  sampleType?: string | null;
  notes?: string | null;
  items: {
    id: string;
    testName: string;
    panelHeading?: string | null;
    subheading?: string | null;
    department: string;
    billed: boolean;
    unit?: string | null;
    referenceRange?: string | null;
    latestResult: {
      value: string;
      flag: string | null;
      revision: number;
      unit?: string | null;
      referenceRange?: string | null;
    } | null;
  }[];
};

export type LabBranch = {
  id: string;
  name: string;
  code?: string;
  updatedAt?: string;
};

export type LabOptions = {
  patients: { id: string; name: string; patientNumber: string }[];
  doctors: { id: string; name: string }[];
  tests: LabTestItem[];
  panels: LabPanelItem[];
};

interface LiveLabWorkspaceProps {
  branches: BranchRow[];
  currentBranchId: string;
  initialOptions: LabOptions;
  initialOrders: LabOrderItem[];
  catalogueTests: LabRow[];
  cataloguePanels: Panel[];
  permissions: string[];
}

type LabTab =
  | "all"
  | "overview"
  | "orders"
  | "collection"
  | "results"
  | "catalogue"
  | "billing"
  | "medimaster-collection"
  | "medimaster-todolist"
  | "medimaster-billing"
  | "medimaster-pricelist"
  | "medimaster-mis";

const npr = (value: string | null) =>
  value === null ? "Price not set" : `NPR ${(Number(value) / 100).toFixed(2)}`;

export function LiveLabWorkspace({
  branches,
  currentBranchId,
  initialOptions,
  initialOrders,
  catalogueTests,
  cataloguePanels,
  permissions,
}: LiveLabWorkspaceProps) {
  const router = useRouter();
  const [branchId, setBranchId] = useState(currentBranchId);
  const [activeTab, setActiveTab] = useState<LabTab>("overview");
  const [overrideOptions, setOverrideOptions] = useState<LabOptions | null>(null);
  const [overrideOrders, setOverrideOrders] = useState<LabOrderItem[] | null>(null);
  const options = overrideOptions ?? initialOptions;
  const orders = overrideOrders ?? initialOrders;

  // Filter & Search states
  const [orderSearch, setOrderSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [selectedOrderId, setSelectedOrderId] = useState("");
  const [activeDetailOrder, setActiveDetailOrder] = useState<LabOrderItem | null>(null);

  // New Order Modal state
  const [newOrderModalOpen, setNewOrderModalOpen] = useState(false);
  const [modalError, setModalError] = useState("");
  const [patientId, setPatientId] = useState("");
  const [doctorId, setDoctorId] = useState("");
  const [testIds, setTestIds] = useState<string[]>([]);
  const [panelIds, setPanelIds] = useState<string[]>([]);
  const [collectionDate, setCollectionDate] = useState("");
  const [notes, setNotes] = useState("");

  // Result entry state & worksheet
  const [resultItemId, setResultItemId] = useState("");
  const [resultValue, setResultValue] = useState("");
  const [resultFlag, setResultFlag] = useState("");
  const [worksheetResults, setWorksheetResults] = useState<Record<string, { value: string; flag: string; range?: string }>>({});
  const [resultsQueueSearch, setResultsQueueSearch] = useState("");

  // Async states
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [worksheetError, setWorksheetError] = useState("");
  const [resultsSubTab, setResultsSubTab] = useState<"queue" | "worksheet">("queue");
  const [selectedSpecimenData, setSelectedSpecimenData] = useState<SpecimenLabelData | null>(null);

  const reportRegister = "/app/live-lab/reports?branchId=" + encodeURIComponent(branchId);
  const can = (permission: string) => permissions.includes(permission);
  const canEnterResults = can("lab.result") || can("lab.write");
  const selectedOrder = orders.find((o) => o.id === selectedOrderId);

  // Metric counts for Lab Overview
  const metrics = useMemo(() => {
    return {
      total: orders.length,
      samplePending: orders.filter((o) => o.status === "REQUESTED").length,
      inAnalysis: orders.filter((o) => o.status === "SAMPLE_COLLECTED" || o.status === "IN_PROGRESS").length,
      released: orders.filter(o => ["RESULTS_ENTERED","VERIFIED","RELEASED"].includes(o.status)).length,
    };
  }, [orders]);

  async function api(path: string, init?: RequestInit) {
    const response = await fetch(path, { cache: "no-store", ...init });
    if (response.status === 401) {
      router.replace("/login");
      throw new Error("Sign in is required.");
    }
    const body = await response.json();
    if (!response.ok) throw new Error(body.error || "Lab request failed.");
    return body;
  }

  async function loadData(nextBranch = branchId) {
    setBusy(true);
    setError("");
    try {
      const query = `?branchId=${encodeURIComponent(nextBranch)}`;
      const [nextOptions, nextOrders] = await Promise.all([
        api(`/api/lab/orders/options${query}`),
        api(`/api/lab/orders${query}`),
      ]);
      setOverrideOptions(nextOptions);
      setOverrideOrders(nextOrders.orders);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not load lab data.");
    } finally {
      setBusy(false);
    }
  }

  void handleBranchChange;
  function handleBranchChange(next: string) {
    setBranchId(next);
    setSelectedOrderId("");
    void loadData(next);
  }

  function openNewOrderModal() {
    setModalError("");
    setError("");
    if (!doctorId && options.doctors.length > 0) {
      setDoctorId(options.doctors[0].id);
    }
    setNewOrderModalOpen(true);
  }

  async function handleCreateOrder(e: FormEvent) {
    e.preventDefault();
    setModalError("");
    setError("");
    setNotice("");

    if (!patientId) {
      setModalError("Please select a registered patient.");
      return;
    }
    if (!doctorId) {
      setModalError("Please select a referring doctor.");
      return;
    }
    if (testIds.length === 0 && panelIds.length === 0) {
      setModalError("Please select at least one test or panel.");
      return;
    }

    setBusy(true);
    try {
      const body = await api("/api/lab/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          branchId,
          patientId,
          referringDoctorId: doctorId,
          testIds,
          panelIds,
          ...(collectionDate ? { plannedCollectionDate: collectionDate } : {}),
          notes: notes || undefined,
          idempotencyKey: crypto.randomUUID(),
        }),
      });

      setNotice(`Lab order ${body.order.reference} created successfully.`);
      setPatientId("");
      setDoctorId("");
      setTestIds([]);
      setPanelIds([]);
      setCollectionDate("");
      setNotes("");
      setModalError("");
      setNewOrderModalOpen(false);
      await loadData();
      setSelectedOrderId(body.order.id);
    } catch (cause) {
      const msg = cause instanceof Error ? cause.message : "Could not save lab order.";
      setModalError(msg);
      setError(msg);
    } finally {
      setBusy(false);
    }
  }

  async function handleStatusChange(orderId: string, status: string, customSampleType?: string) {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const body = await api(`/api/lab/orders/${orderId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status,
          ...(status === "SAMPLE_COLLECTED" && customSampleType ? { sampleType: customSampleType } : {}),
        }),
      });

      setOverrideOrders((current) =>
        (current ?? initialOrders).map((order) => (order.id === body.order.id ? body.order : order))
      );
      setActiveDetailOrder((curr) => (curr && curr.id === body.order.id ? body.order : curr));
      setNotice(`${body.order.reference} updated to ${status.replaceAll("_", " ").toLowerCase()}.`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not update status.");
    } finally {
      setBusy(false);
    }
  }

  async function handleDirectSaveResult(itemId: string, val: string, flag: string | null) {
    if (!activeDetailOrder) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const body = await api(`/api/lab/orders/${activeDetailOrder.id}/results`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          itemId,
          value: val,
          flag,
        }),
      });

      setOverrideOrders((current) =>
        (current ?? initialOrders).map((order) => (order.id === body.order.id ? body.order : order))
      );
      setActiveDetailOrder(body.order);
      setNotice(`Result saved for ${body.order.reference}.`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save result.");
    } finally {
      setBusy(false);
    }
  }

  async function handleSaveResult(e: FormEvent) {
    e.preventDefault();
    if (!selectedOrder) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const body = await api(`/api/lab/orders/${selectedOrder.id}/results`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          itemId: resultItemId,
          value: resultValue,
          flag: resultFlag || null,
        }),
      });

      setOverrideOrders((current) =>
        (current ?? initialOrders).map((order) => (order.id === body.order.id ? body.order : order))
      );
      setResultValue("");
      setResultFlag("");
      setNotice("Draft result saved. Finalize when all findings are ready.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save result.");
    } finally {
      setBusy(false);
    }
  }

  // Reset local edits when the selected saved order changes.
  const [worksheetOrder, setWorksheetOrder] = useState(selectedOrder);
  if (selectedOrder !== worksheetOrder) {
    setWorksheetOrder(selectedOrder);
    const initial: Record<string, { value: string; flag: string; range?: string }> = {};
    for (const item of selectedOrder?.items ?? []) {
      initial[item.id] = {
        value: item.latestResult?.value || "",
        flag: item.latestResult?.flag || "",
        range: item.latestResult?.referenceRange ?? item.referenceRange ?? "",
      };
    }
    setWorksheetResults(initial);
  }

  function updateItemValue(itemId: string, value: string) {
    const item = selectedOrder?.items.find(row => row.id === itemId);
    setWorksheetResults((cur) => ({
      ...cur,
      [itemId]: {
        value,
        range: cur[itemId]?.range,
        flag: labFlag(value, cur[itemId]?.range ?? item?.referenceRange) || "",
      },
    }));
  }

  function updateItemFlag(itemId: string, flag: string) {
    setWorksheetResults((cur) => ({
      ...cur,
      [itemId]: {
        ...cur[itemId],
        value: cur[itemId]?.value || "",
        flag,
      },
    }));
  }

  // Save all modified test values from the multi-test worksheet
  async function handleSaveWorksheet(finalize = false) {
    if (!selectedOrder) return;
    setWorksheetError("");
    setError("");
    setNotice("");

    const missingForSubmit = selectedOrder.items.filter((item) => {
      const entered = worksheetResults[item.id]?.value?.trim();
      return !entered && !item.latestResult?.value;
    });

    if (finalize && missingForSubmit.length > 0) {
      const msg = `Please enter a finding for all ${selectedOrder.items.length} tests before finalizing the report (${missingForSubmit.length} remaining).`;
      setWorksheetError(msg);
      setError(msg);
      return;
    }

    const itemsToSave = selectedOrder.items.filter((item) => {
      const entry = worksheetResults[item.id];
      return (
        entry &&
        entry.value.trim() &&
        (entry.value.trim() !== (item.latestResult?.value || "") ||
          entry.range !== (item.latestResult?.referenceRange ?? item.referenceRange ?? "") ||
          entry.flag !== (item.latestResult?.flag || ""))
      );
    });

    if (!finalize && itemsToSave.length === 0) {
      setWorksheetError("Enter or modify at least one test finding before saving.");
      return;
    }

    setBusy(true);
    try {
      let updatedOrder = selectedOrder;
      let savedCount = 0;

      // 1. Save each test that has a new or modified value (auto-transitions SAMPLE_COLLECTED -> IN_PROGRESS)
      for (const item of itemsToSave) {
        const entry = worksheetResults[item.id];
        const body = await api(`/api/lab/orders/${selectedOrder.id}/results`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            itemId: item.id,
            value: entry.value.trim(),
            referenceRange: entry.range,
            flag: entry.flag || null,
          }),
        });
        if (body?.order) {
          updatedOrder = body.order;
          savedCount++;
        }
      }

      // Freeze the completed worksheet before opening its printable report.
      if (finalize) {
        if (updatedOrder.status === "SAMPLE_COLLECTED" || updatedOrder.status === "REQUESTED") {
          const progBody = await api(`/api/lab/orders/${selectedOrder.id}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ status: "IN_PROGRESS" }),
          });
          if (progBody?.order) updatedOrder = progBody.order;
        }
        const vBody = await api(`/api/lab/orders/${selectedOrder.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status: "RELEASED" }),
        });
        if (vBody?.order) updatedOrder = vBody.order;
        setNotice("Report finalized and ready to print.");
        router.push("/app/live-lab/reports/" + selectedOrder.id);
      } else {
        setNotice(`Test findings saved (${savedCount} updated).`);
      }

      setOverrideOrders((current) =>
        (current ?? initialOrders).map((order) => (order.id === updatedOrder.id ? updatedOrder : order))
      );
    } catch (cause) {
      const msg = cause instanceof Error ? cause.message : "Failed to save lab findings.";
      setWorksheetError(msg);
      setError(msg);
    } finally {
      setBusy(false);
    }
  }

  const toggleTest = (id: string) => {
    setTestIds((prev) => (prev.includes(id) ? prev.filter((t) => t !== id) : [...prev, id]));
  };

  const togglePanel = (id: string) => {
    setPanelIds((prev) => (prev.includes(id) ? prev.filter((p) => p !== id) : [...prev, id]));
  };

  const [showTransferModal, setShowTransferModal] = useState(false);

  // Filtered orders
  const filteredOrders = useMemo(() => {
    return orders.filter((order) => {
      if (statusFilter && order.status !== statusFilter) return false;
      if (orderSearch.trim()) {
        const q = orderSearch.toLowerCase();
        const matchesRef = order.reference.toLowerCase().includes(q);
        const matchesPat = order.patientName.toLowerCase().includes(q);
        const matchesDoc = order.referringDoctorName.toLowerCase().includes(q);
        if (!matchesRef && !matchesPat && !matchesDoc) return false;
      }
      return true;
    });
  }, [orders, statusFilter, orderSearch]);

  return (
    <div className="lab-workspace-container">
      <div className="lab-workspace-heading">
        <div>
          <h1>
            <FlaskConical size={24} color="#24358b" />
            <span>Lab</span>
          </h1>
          <p>Saved branch orders, sample collection, results, lab reports and catalogue.</p>
        </div>
        <div className="lab-workspace-actions">
          <div className="lab-lims-system-badge">
            <span className="lab-lims-dot" />
            <span className="lab-lims-text">LIMS Active · MediMaster Workflow</span>
          </div>
          <Link
            href={reportRegister}
            className="btn-print-report"
            style={{ textDecoration: "none", display: "inline-flex", alignItems: "center", gap: "6px" }}
          >
            <Printer size={14} />
            <span>Lab Report Print</span>
          </Link>
          <button
            type="button"
            className="btn-collect"
            onClick={() => setShowTransferModal(true)}
            style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}
          >
            <Download size={14} />
            <span>Export / Import</span>
          </button>
        </div>
      </div>

      {/* LAB NAVIGATION CONTAINER - ZERO HORIZONTAL SCROLLING ON DESKTOP */}
      <div className="lab-navigation-container" aria-label="Laboratory Workflows Navigation">
        {/* PRIMARY LAB WORKFLOW TABS - 8 equal-width responsive grid tabs visible at once without scrolling */}
        <nav className="lab-primary-nav-grid" role="tablist" aria-label="Primary Lab Workflows">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "all"}
            className={`lab-tab ${activeTab === "all" ? "active" : ""}`}
            onClick={() => setActiveTab("all")}
          >
            <Microscope size={15} />
            <span>All Workflows</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "overview"}
            className={`lab-tab ${activeTab === "overview" ? "active" : ""}`}
            onClick={() => setActiveTab("overview")}
          >
            <Microscope size={15} />
            <span>Overview</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "orders"}
            className={`lab-tab ${activeTab === "orders" ? "active" : ""}`}
            onClick={() => setActiveTab("orders")}
          >
            <FileText size={15} />
            <span>Orders</span>
            <span className="lab-tab-badge">{orders.length}</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "collection"}
            className={`lab-tab ${activeTab === "collection" ? "active" : ""}`}
            onClick={() => setActiveTab("collection")}
          >
            <TestTube size={15} />
            <span>Sample Collection</span>
            <span className="lab-tab-badge">{metrics.samplePending}</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "results"}
            className={`lab-tab ${activeTab === "results" ? "active" : ""}`}
            onClick={() => setActiveTab("results")}
          >
            <FlaskConical size={15} />
            <span>Result Entry</span>
            <span className="lab-tab-badge">{metrics.inAnalysis}</span>
          </button>
          {permissions.some(p=>["lab.result","lab.write"].includes(p)) && <Link className="lab-tab" href={"/app/live-lab/direct?branchId="+encodeURIComponent(branchId)}>Direct lab entry</Link>}
          <Link href={reportRegister} className="lab-tab"><Printer size={15} />Lab Report Print</Link>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "catalogue"}
            className={`lab-tab ${activeTab === "catalogue" ? "active" : ""}`}
            onClick={() => setActiveTab("catalogue")}
          >
            <Settings size={15} />
            <span>Tests & Panels</span>
          </button>
        </nav>
        <select aria-label="More laboratory tools" className="lab-more-tools"
          value={activeTab.startsWith("medimaster-") ? activeTab : ""}
          onChange={event => setActiveTab(event.target.value as LabTab)}>
          <option value="" disabled>More tools</option>
          <option value="medimaster-collection">Collection list</option>
          <option value="medimaster-todolist">Investigation list</option>
          {can("billing.read") && <option value="medimaster-billing">Lab billing</option>}
          <option value="medimaster-pricelist">Test price list</option>
          <option value="medimaster-mis">Referral report</option>
        </select>
      </div>

      {/* FEEDBACK ALERTS */}
      {error && (
        <div className="lab-alert error" role="alert">
          <AlertCircle size={16} />
          <span>{error}</span>
        </div>
      )}
      {notice && (
        <div className="lab-alert notice" role="status">
          <CheckCircle2 size={16} />
          <span>{notice}</span>
        </div>
      )}

      {/* TAB: ALL WORKFLOWS (Default comprehensive view for clinical staff) */}
      {activeTab === "all" && (
        <div className="lab-all-view">
          {/* Status Metrics Bar */}
          <div className="lab-stats-grid">
            <div className="lab-stat-card" onClick={() => setActiveTab("orders")}>
              <span className="stat-label">Total Orders</span>
              <strong className="stat-value">{metrics.total}</strong>
              <small>Click to filter</small>
            </div>
            <div className="lab-stat-card warning" onClick={() => setActiveTab("collection")}>
              <span className="stat-label">Sample Pending</span>
              <strong className="stat-value">{metrics.samplePending}</strong>
              <small>Click to collect</small>
            </div>
            <div className="lab-stat-card info" onClick={() => setActiveTab("results")}>
              <span className="stat-label">In Analysis</span>
              <strong className="stat-value">{metrics.inAnalysis}</strong>
              <small>Click for results</small>
            </div>
            <div className="lab-stat-card success" onClick={() => router.push(reportRegister)}>
              <span className="stat-label">Printable reports</span>
              <strong className="stat-value">{metrics.released}</strong>
              <small>Signed & printable</small>
            </div>
          </div>

          <LiveLabOrders
            key={`${branchId}:${[...catalogueTests, ...cataloguePanels].map(t => t.updatedAt).join(":")}`}
            branches={branches.map((b) => ({ id: b.id, name: b.name }))}
            initialBranchId={branchId}
            initialOptions={options}
            initialOrders={orders}
            permissions={permissions}
          />

          {branchId && (
            <LabPanels
              branchId={branchId}
              tests={catalogueTests.map((t) => ({ id: t.id, name: t.name, active: t.active }))}
              initialPanels={cataloguePanels}
              canWrite={can("lab.write")}
            />
          )}

          <FoundationCatalogue
            key={branchId}
            kind="lab"
            branches={branches}
            branchId={branchId}
            tests={catalogueTests}
            canWrite={can("lab.write")}
          />
        </div>
      )}

      {/* TAB 1: OVERVIEW */}
      {activeTab === "overview" && (
        <div className="lab-overview-view">
          {/* Status Metrics */}
          <div className="lab-stats-grid">
            <div className="lab-stat-card" onClick={() => setActiveTab("orders")}>
              <span className="stat-label">Total Orders</span>
              <strong className="stat-value">{metrics.total}</strong>
              <small>All logged requests</small>
            </div>
            <div className="lab-stat-card warning" onClick={() => setActiveTab("collection")}>
              <span className="stat-label">Sample Pending</span>
              <strong className="stat-value">{metrics.samplePending}</strong>
              <small>Awaiting collection</small>
            </div>
            <div className="lab-stat-card info" onClick={() => setActiveTab("results")}>
              <span className="stat-label">In Analysis</span>
              <strong className="stat-value">{metrics.inAnalysis}</strong>
              <small>Processing & draft results</small>
            </div>
            <div className="lab-stat-card success" onClick={() => router.push(reportRegister)}>
              <span className="stat-label">Printable reports</span>
              <strong className="stat-value">{metrics.released}</strong>
              <small>Signed & printable</small>
            </div>
          </div>

          {/* Quick Actions & Recent */}
          <div className="lab-overview-split">
            <div className="lab-card recent-orders-card">
              <div className="card-header">
                <h3>Recent Lab Orders</h3>
                <button
                  type="button"
                  className="cal-btn-icon"
                  disabled={busy}
                  onClick={() => void loadData()}
                  title="Refresh list"
                >
                  <RefreshCw size={15} />
                </button>
              </div>

              {orders.length === 0 ? (
                <p className="empty-notice">No lab orders logged at this branch yet.</p>
              ) : (
                <div className="lab-table-wrap">
                  <table className="lab-table">
                    <thead>
                      <tr>
                        <th>Order Ref</th>
                        <th>Patient</th>
                        <th>Tests</th>
                        <th>Status</th>
                        <th style={{ textAlign: "right" }}>Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {orders.slice(0, 5).map((ord) => (
                        <tr key={ord.id}>
                          <td>
                            <strong>{ord.reference}</strong>
                            <small>{formatNepalStamp(ord.requestedAt,false)}</small>
                          </td>
                          <td>{ord.patientName}</td>
                          <td>{ord.items.length} {ord.items.length === 1 ? "item" : "items"}</td>
                          <td>
                            <span className={`status-pill ${ord.status.toLowerCase()}`}>
                              {ord.status.replace("_", " ")}
                            </span>
                          </td>
                          <td style={{ textAlign: "right" }}>
                            <button
                              type="button"
                              className="btn-inspect"
                              onClick={() => {
                                setActiveDetailOrder(ord);
                                setSelectedOrderId(ord.id);
                                setResultItemId(ord.items[0]?.id ?? "");
                              }}
                            >
                              Open
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="lab-card quick-actions-card">
              <h3>Lab Quick Workflows</h3>
              <p>Execute authorized lab procedures respecting branch isolation and clinical safety.</p>

              <div className="quick-action-list">
                {can("lab.order") && (
                  <button
                    type="button"
                    className="quick-action-btn primary"
                    onClick={openNewOrderModal}
                  >
                    <Plus size={16} />
                    <span>Create New Lab Order</span>
                  </button>
                )}
                <button
                  type="button"
                  className="quick-action-btn"
                  onClick={() => setActiveTab("collection")}
                >
                  <TestTube size={16} />
                  <span>Sample Collection Queue ({metrics.samplePending})</span>
                </button>
                <button
                  type="button"
                  className="quick-action-btn"
                  onClick={() => setActiveTab("results")}
                >
                  <FlaskConical size={16} />
                  <span>Enter / Draft Test Results ({metrics.inAnalysis})</span>
                </button>
                <Link href={reportRegister} className="quick-action-btn">
                  <Printer size={16} />
                  <span>Lab Report Print</span>
                </Link>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: ORDERS */}
      {activeTab === "orders" && (
        <div className="lab-orders-view">
          <div className="lab-toolbar">
            <div className="toolbar-search">
              <Search size={14} />
              <input
                type="text"
                placeholder="Search reference, patient, doctor..."
                value={orderSearch}
                onChange={(e) => setOrderSearch(e.target.value)}
              />
            </div>

            <div className="toolbar-filters">
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
              >
                <option value="">All Statuses</option>
                <option value="REQUESTED">Requested</option>
                <option value="SAMPLE_COLLECTED">Sample Collected</option>
                <option value="IN_PROGRESS">In Progress</option>
                <option value="RESULTS_ENTERED">Results Entered</option>
                <option value="VERIFIED">Verified</option>
                <option value="RELEASED">Released</option>
                <option value="CANCELLED">Cancelled</option>
              </select>

              {can("lab.order") && (
                <button
                  type="button"
                  className="cal-primary-btn"
                  onClick={openNewOrderModal}
                >
                  <Plus size={15} />
                  <span>New Lab Order</span>
                </button>
              )}
            </div>
          </div>

          <div className="orders-split-layout">
            <div className="orders-table-card">
              {filteredOrders.length === 0 ? (
                <p className="empty-notice">No lab orders match the filters.</p>
              ) : (
                <div className="lab-table-wrap">
                  <table className="lab-table">
                    <thead>
                      <tr>
                        <th>Order</th>
                        <th>Patient</th>
                        <th>Doctor</th>
                        <th>Tests</th>
                        <th>Status</th>
                        <th></th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredOrders.map((ord) => (
                        <tr
                          key={ord.id}
                          className={ord.id === selectedOrderId ? "selected-row" : ""}
                        >
                          <td>
                            <strong>{ord.reference}</strong>
                            <small>{formatNepalStamp(ord.requestedAt,false)}</small>
                          </td>
                          <td>{ord.patientName}</td>
                          <td>{ord.referringDoctorName}</td>
                          <td>{ord.items.length} items</td>
                          <td>
                            <span className={`status-pill ${ord.status.toLowerCase()}`}>
                              {ord.status.replace("_", " ")}
                            </span>
                          </td>
                          <td>
                            <button
                              type="button"
                              className="btn-inspect"
                              onClick={() => {
                                setActiveDetailOrder(ord);
                                setSelectedOrderId(ord.id);
                                setResultItemId(ord.items[0]?.id ?? "");
                              }}
                            >
                              Inspect
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Selected Order Inspector */}
            {selectedOrder && (
              <div className="order-details-card">
                <div className="card-header">
                  <div>
                    <h3>{selectedOrder.reference}</h3>
                    <span className={`status-pill ${selectedOrder.status.toLowerCase()}`}>
                      {selectedOrder.status.replace("_", " ")}
                    </span>
                  </div>
                  <button
                    type="button"
                    className="cal-close-btn"
                    onClick={() => setSelectedOrderId("")}
                  >
                    <X size={16} />
                  </button>
                </div>

                <div className="details-body">
                  <div className="meta-row">
                    <span>Patient:</span>
                    <strong>{selectedOrder.patientName}</strong>
                  </div>
                  <div className="meta-row">
                    <span>Referring Doctor:</span>
                    <strong>{selectedOrder.referringDoctorName}</strong>
                  </div>
                  {selectedOrder.sampleType && (
                    <div className="meta-row">
                      <span>Sample Type:</span>
                      <span>{selectedOrder.sampleType}</span>
                    </div>
                  )}

                  {/* Actions according to lifecycle */}
                  <div className="lifecycle-actions">
                    {(selectedOrder.status === "REQUESTED" || selectedOrder.status === "SAMPLE_COLLECTED") && can("lab.result") && (
                      <button
                        type="button"
                        className="cal-primary-btn"
                        disabled={busy}
                        onClick={() => void handleStatusChange(selectedOrder.id, "IN_PROGRESS")}
                      >
                        Start Test
                      </button>
                    )}
                    {selectedOrder.status === "REQUESTED" && can("lab.collect") && (
                      <button
                        type="button"
                        className="cal-primary-btn"
                        style={{ background: "#475569" }}
                        disabled={busy}
                        onClick={() => void handleStatusChange(selectedOrder.id, "SAMPLE_COLLECTED")}
                      >
                        Sample Collected
                      </button>
                    )}
                    {(selectedOrder.status === "IN_PROGRESS" || selectedOrder.status === "RESULTS_ENTERED") && can("lab.result") && (
                      <button
                        type="button"
                        className="cal-primary-btn"
                        style={{ background: "#059669" }}
                        disabled={busy}
                        onClick={() => void handleStatusChange(selectedOrder.id, "RELEASED")}
                      >
                        Submit &amp; Finalize Result (Release)
                      </button>
                    )}
                    {["RESULTS_ENTERED","VERIFIED","RELEASED"].includes(selectedOrder.status) && (
                      <Link
                        href={`/app/live-lab/reports/${selectedOrder.id}`}
                        className="btn-print-report"
                      >
                        <Printer size={15} />
                        <span>Print Lab Report</span>
                      </Link>
                    )}
                  </div>

                  <h4>Investigation Tests ({selectedOrder.items.length})</h4>
                  <table className="mini-test-table">
                    <thead>
                      <tr>
                        <th>Test</th>
                        <th>Dept</th>
                        <th>Result</th>
                        <th>Billing</th>
                      </tr>
                    </thead>
                    <tbody>
                      {selectedOrder.items.map((item) => (
                        <tr key={item.id}>
                          <td>{item.testName}</td>
                          <td>{item.department}</td>
                          <td>
                            {item.latestResult ? (
                              <strong>
                                {item.latestResult.value}
                                {item.latestResult.flag && ` (${item.latestResult.flag})`}
                              </strong>
                            ) : (
                              <em className="awaiting">Awaiting result</em>
                            )}
                          </td>
                          <td>{item.billed ? "Invoiced" : "Unbilled"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: SAMPLE COLLECTION QUEUE */}
      {activeTab === "collection" && (
        <div className="lab-queue-view">
          <div className="queue-header">
            <h3>Sample Collection Queue</h3>
            <p>Orders awaiting physical sample collection from the patient before laboratory analysis.</p>
          </div>

          {orders.filter((o) => o.status === "REQUESTED").length === 0 ? (
            <div className="queue-empty">
              <CheckCircle2 size={32} className="success-icon" />
              <p>No samples pending collection. All orders have been collected!</p>
            </div>
          ) : (
            <div className="lab-table-wrap">
              <table className="lab-table">
                <thead>
                  <tr>
                    <th>Order Ref</th>
                    <th>Patient</th>
                    <th>Referring Doctor</th>
                    <th>Requested Tests</th>
                    <th>Planned Collection</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {orders
                    .filter((o) => o.status === "REQUESTED")
                    .map((ord) => (
                      <tr key={ord.id}>
                        <td><strong>{ord.reference}</strong></td>
                        <td>{ord.patientName}</td>
                        <td>{ord.referringDoctorName}</td>
                        <td>
                          {ord.items.map((it) => it.testName).join(", ")}
                        </td>
                        <td>{ord.plannedCollectionDate || "Immediate"}</td>
                        <td>
                          {can("lab.collect") ? (
                            <div style={{ display: "inline-flex", gap: "6px" }}>
                              <button
                                type="button"
                                className="btn-collect"
                                disabled={busy}
                                onClick={() => void handleStatusChange(ord.id, "SAMPLE_COLLECTED")}
                              >
                                Collect Sample
                              </button>
                              <button
                                type="button"
                                className="btn-collect"
                                style={{ background: "#0284c7" }}
                                title="Print 50mm x 30mm specimen tube sticker"
                                onClick={() => {
                                  setSelectedSpecimenData({
                                    voucherNo: ord.reference,
                                    miti: formatNepalStamp(ord.requestedAt,false),
                                    patientName: ord.patientName,
                                    patientNumber: ord.patientNumber || "—",
                                    age: ord.age == null ? "" : String(ord.age),
                                    ageType: "Y",
                                    gender: ord.gender || "",
                                    sampleType: ord.sampleType || "—",
                                    tests: ord.items.map((it) => it.testName),
                                    referredBy: ord.referringDoctorName,
                                    branchName: branches.find((b) => b.id === branchId)?.name,
                                  });
                                }}
                              >
                                <Tag size={12} style={{ marginRight: "3px" }} />
                                Label
                              </button>
                            </div>
                          ) : (
                            <span>Awaiting technician</span>
                          )}
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 4: RESULT ENTRY & ANALYSIS WORKSHEET */}
      {activeTab === "results" && (
        <div className="lab-results-view">
          <div className="queue-header">
            <div className="queue-header-titles">
              <h3>Result Entry &amp; Investigation Worksheet</h3>
              <p>Select an order from the Processing Queue, then enter findings and finalize the report.</p>
            </div>
            <div className="results-subtab-toggle" role="tablist" aria-label="Result entry view">
              <button
                type="button"
                role="tab"
                aria-selected={resultsSubTab === "queue"}
                className={`results-subtab-btn ${resultsSubTab === "queue" ? "is-active" : ""}`}
                onClick={() => setResultsSubTab("queue")}
              >
                <FlaskConical size={14} />
                <span>
                  Processing Queue ({orders.filter((o) => ["SAMPLE_COLLECTED", "IN_PROGRESS"].includes(o.status)).length})
                </span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={resultsSubTab === "worksheet"}
                className={`results-subtab-btn ${resultsSubTab === "worksheet" ? "is-active" : ""}`}
                onClick={() => setResultsSubTab("worksheet")}
              >
                <ClipboardList size={14} />
                <span>
                  Investigation Worksheet{selectedOrder ? ` · ${selectedOrder.reference}` : ""}
                </span>
              </button>
            </div>
          </div>

          {resultsSubTab === "queue" ? (
            <div className="queue-list-card queue-full-panel">
              <div className="queue-list-head-row">
                <div className="queue-list-head">
                  <h4>Processing Queue ({orders.filter((o) => ["SAMPLE_COLLECTED", "IN_PROGRESS"].includes(o.status)).length})</h4>
                  <small>Click any order to open its Investigation Worksheet</small>
                </div>

                <div className="queue-search-box queue-search-inline">
                  <Search size={14} className="queue-search-ico" />
                  <input
                    type="text"
                    placeholder="Filter by patient name, ID, or lab ref..."
                    value={resultsQueueSearch}
                    onChange={(e) => setResultsQueueSearch(e.target.value)}
                    className="queue-search-input"
                  />
                </div>
              </div>

              {orders.filter((o) => ["SAMPLE_COLLECTED", "IN_PROGRESS"].includes(o.status)).length === 0 ? (
                <p className="empty-notice">No orders currently awaiting result entry.</p>
              ) : (
                <div className="queue-cards-grid">
                  {orders
                    .filter((o) => ["SAMPLE_COLLECTED", "IN_PROGRESS"].includes(o.status))
                    .filter((o) => {
                      if (!resultsQueueSearch.trim()) return true;
                      const q = resultsQueueSearch.toLowerCase();
                      return (
                        o.patientName.toLowerCase().includes(q) ||
                        o.reference.toLowerCase().includes(q) ||
                        (o.patientNumber && o.patientNumber.toLowerCase().includes(q))
                      );
                    })
                    .map((ord) => {
                      const enteredCount = ord.items.filter((i) => i.latestResult?.value).length;
                      const totalCount = ord.items.length;
                      return (
                        <button
                          type="button"
                          key={ord.id}
                          className={`queue-order-item ${ord.id === selectedOrderId ? "active" : ""}`}
                          onClick={() => {
                            setSelectedOrderId(ord.id);
                            setWorksheetError("");
                            setResultsSubTab("worksheet");
                          }}
                        >
                          <div className="ord-top">
                            <span className="ord-ref-code">{ord.reference}</span>
                            <span className={`status-pill ${ord.status.toLowerCase()}`}>
                              {ord.status === "SAMPLE_COLLECTED" ? "Sample Collected" : "In Analysis"}
                            </span>
                          </div>
                          <div className="ord-pat">{ord.patientName}</div>
                          <div className="ord-meta-row">
                            <span className="ord-tests-count">{totalCount} tests</span>
                            <span className={`ord-progress-tag ${enteredCount === totalCount ? "done" : ""}`}>
                              {enteredCount}/{totalCount} entered
                            </span>
                          </div>
                        </button>
                      );
                    })}
                </div>
              )}
            </div>
          ) : (
            <div className="result-editor-card worksheet-card">
              {selectedOrder ? (
                <div>
                  <div className="worksheet-top-banner">
                    <div className="worksheet-patient-header">
                      <div className="worksheet-avatar">
                        {selectedOrder.patientName.charAt(0).toUpperCase()}
                      </div>
                      <div className="worksheet-titles">
                        <h4>
                          Investigation Worksheet: <strong>{selectedOrder.reference}</strong>
                        </h4>
                        <div className="worksheet-meta-strip">
                          <span>Patient: <strong>{selectedOrder.patientName}</strong></span>
                          {selectedOrder.patientNumber && <span>· ID: {selectedOrder.patientNumber}</span>}
                          <span>· Tests to enter: <strong>{selectedOrder.items.length} items</strong></span>
                          <span>
                            · Status:{" "}
                            <strong className={`status-pill ${selectedOrder.status.toLowerCase()}`}>
                              {selectedOrder.status === "SAMPLE_COLLECTED"
                                ? "Sample Collected"
                                : selectedOrder.status === "IN_PROGRESS"
                                ? "In Analysis"
                                : selectedOrder.status.replaceAll("_", " ")}
                            </strong>
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="worksheet-quick-info">
                      <button
                        type="button"
                        className="ws-btn ws-btn-secondary"
                        onClick={() => setResultsSubTab("queue")}
                      >
                        &larr; Back to Queue
                      </button>
                    </div>
                  </div>

                  {/* Multi-Test Table */}
                  <div className="worksheet-table-wrap">
                    <table className="worksheet-table">
                      <thead>
                        <tr>
                          <th style={{ width: "36px" }}>#</th>
                          <th>Test / Parameter</th>
                          <th>Department</th>
                          <th style={{ width: "200px" }}>Finding / Result Value *</th>
                          <th>Unit</th>
                          <th>Ref. Range</th>
                          <th style={{ width: "130px" }}>Clinical Flag</th>
                          <th style={{ width: "80px" }}>Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {selectedOrder.items.map((it, idx) => {
                          const entry = worksheetResults[it.id] || { value: "", flag: "" };
                          const hasSavedValue = Boolean(it.latestResult?.value);
                          const displayUnit = it.latestResult?.unit || it.unit || "—";
                          const displayRange = it.latestResult?.referenceRange || it.referenceRange || "—";

                          return (
                            <Fragment key={it.id}>
                            {it.panelHeading && it.panelHeading !== selectedOrder.items[idx - 1]?.panelHeading && <tr className="panel-heading"><th colSpan={8}>{it.panelHeading}</th></tr>}
                            {it.subheading && (it.panelHeading !== selectedOrder.items[idx - 1]?.panelHeading || it.subheading !== selectedOrder.items[idx - 1]?.subheading) && <tr className="panel-subheading"><th colSpan={8}>{it.subheading}</th></tr>}
                            <tr className={entry.value ? "row-has-val" : "row-empty-val"}>
                              <td style={{ color: "#64748b", fontWeight: 600 }}>{idx + 1}</td>
                              <td>
                                <strong className="ws-test-name">{it.testName}</strong>
                              </td>
                              <td>
                                <span className="ws-dept-tag">{it.department}</span>
                              </td>
                              <td>
                                <input
                                  type="text"
                                  className="ws-input-field"
                                  placeholder="Type finding (e.g. 14.2)..."
                                  value={entry.value}
                                  onChange={(e) => updateItemValue(it.id, e.target.value)}
                                />
                              </td>
                              <td style={{ color: "#475569", fontSize: "12px" }}>
                                {displayUnit}
                              </td>
                              <td style={{ color: "#64748b", fontSize: "12px" }}>
                                <input aria-label={`Reference range for ${it.testName}`} maxLength={160} value={entry.range ?? (displayRange === "—" ? "" : displayRange)} onChange={event => {
                                  const range = event.target.value;
                                  setWorksheetResults(current => ({ ...current, [it.id]: { ...entry, range, flag: labFlag(entry.value, range) || "" } }));
                                }} />
                              </td>
                              <td>
                                <select
                                  className={`ws-flag-dropdown ${entry.flag ? entry.flag.toLowerCase() : ""}`}
                                  value={entry.flag}
                                  onChange={(e) => updateItemFlag(it.id, e.target.value)}
                                >
                                  <option value="">Unflagged</option>
                                  <option value="NORMAL">NORMAL</option>
                                  <option value="HIGH">HIGH (↑)</option>
                                  <option value="LOW">LOW (↓)</option>
                                  <option value="ABNORMAL">ABNORMAL</option>
                                  <option value="CRITICAL">CRITICAL</option>
                                </select>
                              </td>
                              <td>
                                {hasSavedValue ? (
                                  <span className="ws-saved-rev">rev {it.latestResult?.revision}</span>
                                ) : (
                                  <span className="ws-pending-rev">Unsaved</span>
                                )}
                              </td>
                            </tr>
                            </Fragment>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  {worksheetError && (
                    <div className="ws-alert ws-alert-error" role="alert" style={{ marginBottom: "12px" }}>
                      {worksheetError}
                    </div>
                  )}

                  {!canEnterResults && (
                    <div className="ws-alert ws-alert-error" role="status" style={{ marginBottom: "12px" }}>
                      Your current role does not have permission to enter or submit lab results.
                    </div>
                  )}

                  {/* Worksheet Bottom Action Buttons */}
                  <div className="worksheet-actions-bar">
                    <button
                      type="button"
                      className="cal-primary-btn ws-btn-save"
                      disabled={busy || !canEnterResults}
                      onClick={() => void handleSaveWorksheet(false)}
                    >
                      <Save size={16} />
                      <span>{busy ? "Saving..." : "Save All Test Findings (ड्राफ्ट सेभ)"}</span>
                    </button>

                    <button
                      type="button"
                      className="btn-submit-verify ws-btn-submit"
                      disabled={busy || !canEnterResults}
                      onClick={() => void handleSaveWorksheet(true)}
                    >
                      <CheckCircle2 size={16} />
                      <span>{busy ? "Submitting..." : "Finalize & Print Lab Report"}</span>
                    </button>
                  </div>
                </div>
              ) : (
                <div className="empty-order-selection">
                  <TestTube size={36} className="text-gray" />
                  <h4>No Lab Order Selected</h4>
                  <p>Choose an order from the Processing Queue to load its investigation worksheet.</p>
                  <button
                    type="button"
                    className="ws-btn ws-btn-primary"
                    style={{ marginTop: "10px" }}
                    onClick={() => setResultsSubTab("queue")}
                  >
                    Open Processing Queue
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* TAB 7: CATALOGUE */}
      {activeTab === "catalogue" && (
        <div className="lab-catalogue-view">
          <div style={{ marginBottom: "24px" }}>
            <HierarchicalLabCatalogueManager canManage={can("lab.write")} />
          </div>
          <div className="catalogue-sections">
            {branchId && (
              <LabPanels
                branchId={branchId}
                tests={catalogueTests.map(t => ({ id: t.id, name: t.name, active: t.active }))}
                initialPanels={cataloguePanels}
                canWrite={can("lab.write")}
              />
            )}

            <FoundationCatalogue
              key={branchId}
              kind="lab"
              branches={branches}
              branchId={branchId}
              tests={catalogueTests}
              canWrite={can("lab.write")}
            />

          </div>
        </div>
      )}

      {/* TAB: MEDIMASTER SAMPLE COLLECTION LIST (Screenshot 1) */}
      {activeTab === "medimaster-collection" && (
        <div className="lab-medimaster-collection-view">
          <button onClick={() => setActiveTab("collection")}>Open saved sample collection queue</button>
        </div>
      )}

      {/* TAB: MEDIMASTER TO DO LIST / INVESTIGATION (Screenshot 2) */}
      {activeTab === "medimaster-todolist" && (
        <div className="lab-medimaster-todolist-view">
          <MediMasterInvestigationTodoList
            branchName={branches.find((b) => b.id === branchId)?.name || "ALE MEDICAL HALL & ALE DENTAL CLINIC - 115"}
          />
        </div>
      )}

      {/* TAB: LAB BILLING / MEDIMASTER BILLING DESK (Screenshot 4) */}
      {(activeTab === "billing" || activeTab === "medimaster-billing") && (
        <div className="lab-billing-view">
          <Link className="btn-primary" href={`/app/live-billing?category=LAB&branchId=${encodeURIComponent(branchId)}`}>Open lab billing counter</Link>
        </div>
      )}

      {/* TAB: MEDIMASTER TEST PRICE LIST (Official 170+ tests PDF) */}
      {activeTab === "medimaster-pricelist" && (
        <div className="lab-medimaster-pricelist-view">
          <MediMasterPriceList
            clinicName={branches.find((b) => b.id === branchId)?.name || "ALE MEDICAL HALL & ALE DENTAL CLINIC - 115"}
          />
        </div>
      )}

      {/* TAB: MEDIMASTER REF BY CATEGORY MIS REPORT (Screenshot 5) */}
      {activeTab === "medimaster-mis" && (
        <div className="lab-medimaster-mis-view">
          <MediMasterMisReport
            branchName={branches.find((b) => b.id === branchId)?.name || "ALE MEDICAL HALL & ALE DENTAL CLINIC - 115"}
          />
        </div>
      )}

      {/* MODAL: NEW LAB ORDER */}
      {newOrderModalOpen && (
        <div className="cal-modal-backdrop" onClick={() => setNewOrderModalOpen(false)}>
          <div className="cal-modal lab-order-modal" onClick={(e) => e.stopPropagation()}>
            <div className="cal-modal-head">
              <h3>Create New Lab Order</h3>
              <button
                type="button"
                className="cal-close-btn"
                onClick={() => setNewOrderModalOpen(false)}
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleCreateOrder} className="cal-modal-form">
              {modalError && (
                <div
                  role="alert"
                  style={{
                    background: "#fef2f2",
                    border: "1px solid #fecaca",
                    color: "#991b1b",
                    padding: "10px 14px",
                    borderRadius: "8px",
                    marginBottom: "14px",
                    display: "flex",
                    alignItems: "center",
                    gap: "8px",
                    fontSize: "13px",
                    fontWeight: 600,
                  }}
                >
                  <AlertCircle size={16} />
                  <span>{modalError}</span>
                </div>
              )}

              <div className="form-group">
                <label>Registered Patient *</label>
                <select
                  required
                  value={patientId}
                  onChange={(e) => {
                    setPatientId(e.target.value);
                    if (modalError) setModalError("");
                  }}
                >
                  <option value="">Select registered patient</option>
                  {options.patients.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.patientNumber} · {p.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-group">
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
                  <label>Referring Doctor *</label>
                  {!doctorId && (
                    <span style={{ fontSize: "11px", color: "#dc2626", fontWeight: 700 }}>
                      Required
                    </span>
                  )}
                </div>
                <select
                  required
                  value={doctorId}
                  onChange={(e) => {
                    setDoctorId(e.target.value);
                    if (modalError) setModalError("");
                  }}
                  style={{
                    borderColor: !doctorId && modalError ? "#ef4444" : undefined,
                    background: !doctorId && modalError ? "#fff5f5" : undefined,
                  }}
                >
                  <option value="">Select referring doctor</option>
                  {options.doctors.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* Individual Tests */}
              <div className="form-group">
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
                  <label>Select Tests *</label>
                  <span style={{ fontSize: "12px", color: "#64748b", fontWeight: 600 }}>
                    {testIds.length} selected
                  </span>
                </div>
                <div className="checkbox-scroll-box">
                  {options.tests.map((t) => (
                    <label key={t.id} className={`checkbox-item ${testIds.includes(t.id) ? "selected" : ""}`}>
                      <input
                        type="checkbox"
                        checked={testIds.includes(t.id)}
                        onChange={() => toggleTest(t.id)}
                      />
                      <span style={{ flex: 1, minWidth: 0 }}>
                        <strong style={{ color: "#0f172a" }}>{t.name}</strong>{" "}
                        <span style={{ fontSize: "10.5px", padding: "1px 6px", background: "#f1f5f9", borderRadius: "4px", color: "#475569" }}>
                          {t.department}
                        </span>
                      </span>
                      <span style={{ fontSize: "11.5px", fontWeight: 700, color: "#047857" }}>{npr(t.pricePaisa)}</span>
                    </label>
                  ))}
                </div>
              </div>

              {/* Test Panels */}
              {options.panels.length > 0 && (
                <div className="form-group">
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
                    <label>Or Configured Panels</label>
                    <span style={{ fontSize: "12px", color: "#64748b", fontWeight: 600 }}>
                      {panelIds.length} selected
                    </span>
                  </div>
                  <div className="checkbox-scroll-box">
                    {options.panels.map((p) => (
                      <label key={p.id} className={`checkbox-item ${panelIds.includes(p.id) ? "selected" : ""}`}>
                        <input
                          type="checkbox"
                          checked={panelIds.includes(p.id)}
                          onChange={() => togglePanel(p.id)}
                        />
                        <span style={{ flex: 1, minWidth: 0 }}>
                          <strong style={{ color: "#0f172a" }}>{p.name}</strong>{" "}
                          <span style={{ fontSize: "10.5px", padding: "1px 6px", background: "#eef2ff", borderRadius: "4px", color: "#24358b" }}>
                            {p.testIds.length} tests included
                          </span>
                        </span>
                      </label>
                    ))}
                  </div>
                </div>
              )}

              <div className="form-row">
                <div className="form-group">
                  <label>Planned Collection Date</label>
                  <BsDate
                    type="date"
                    value={collectionDate}
                    onChange={(e) => setCollectionDate(e.target.value)}
                  />
                </div>
              </div>

              <div className="form-group">
                <label>Clinical Notes</label>
                <textarea
                  placeholder="Optional indication or special handling notes"
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                />
              </div>

              {modalError && (
                <div
                  style={{
                    color: "#dc2626",
                    fontSize: "12px",
                    fontWeight: 700,
                    marginBottom: "10px",
                    textAlign: "right",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "flex-end",
                    gap: "6px",
                  }}
                >
                  <AlertCircle size={14} />
                  <span>{modalError}</span>
                </div>
              )}

              <div className="modal-actions">
                <button
                  type="button"
                  className="cal-btn-secondary"
                  onClick={() => setNewOrderModalOpen(false)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="cal-primary-btn"
                  disabled={busy}
                >
                  {busy ? "Saving Order…" : "Save Lab Order"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* DATA TRANSFER MODAL */}
      <DataExportImportModal
        isOpen={showTransferModal}
        onClose={() => setShowTransferModal(false)}
        defaultEntity="lab"
        branchId={currentBranchId}
        branchName={branches.find((b) => b.id === currentBranchId)?.name ?? "All branches"}
      />

      {/* SPECIMEN TUBE STICKER MODAL */}
      {selectedSpecimenData && (
        <SpecimenLabelPrint
          data={selectedSpecimenData}
          onClose={() => setSelectedSpecimenData(null)}
        />
      )}

      {/* LAB ORDER DETAIL WORKSPACE MODAL */}
      {activeDetailOrder && (
        <LabOrderDetailModal
          order={activeDetailOrder}
          onClose={() => setActiveDetailOrder(null)}
          onStatusChange={handleStatusChange}
          onSaveResult={handleDirectSaveResult}
          onPrintLabel={(data) => setSelectedSpecimenData(data)}
          canCollect={can("lab.collect")}
          canResult={can("lab.result")}
          busy={busy}
        />
      )}
    </div>
  );
}
