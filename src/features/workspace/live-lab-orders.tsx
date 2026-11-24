"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useMemo, type FormEvent } from "react";
import {
  CheckCircle2,
  FlaskConical,
  Microscope,
  Printer,
  RefreshCw,
  ShieldCheck,
  TestTube,
} from "lucide-react";
import "./live-lab-orders.css";

type Options = {
  patients: { id: string; name: string; patientNumber: string }[];
  doctors: { id: string; name: string }[];
  tests: { id: string; name: string; department: string; pricePaisa: string | null }[];
  panels: { id: string; name: string; code?: string | null; testIds: string[] }[];
};

type Order = {
  id: string;
  reference: string;
  patientName: string;
  patientId: string;
  referringDoctorName: string;
  status: string;
  requestedAt: string;
  items: {
    id: string;
    testName: string;
    department: string;
    billed: boolean;
    latestResult: { value: string; flag: string | null; revision: number } | null;
  }[];
};

type Branch = { id: string; name: string };

const npr = (value: string | null) =>
  value === null ? "Price not set" : `NPR ${(Number(value) / 100).toFixed(2)}`;

const DEPARTMENTS = [
  "All",
  "Haematology",
  "Biochemistry",
  "Radiology/Imaging",
  "Dental Lab Work",
  "Other",
];

export function LiveLabOrders({
  branches,
  initialBranchId,
  initialOptions,
  initialOrders,
  permissions,
}: {
  branches: Branch[];
  initialBranchId: string;
  initialOptions: Options;
  initialOrders: Order[];
  permissions: string[];
}) {
  const router = useRouter();
  const [branchId, setBranchId] = useState(initialBranchId);
  const [options, setOptions] = useState(initialOptions);
  const [orders, setOrders] = useState(initialOrders);
  const [selectedId, setSelectedId] = useState("");
  const [patientId, setPatientId] = useState("");
  const [doctorId, setDoctorId] = useState("");
  const [testIds, setTestIds] = useState<string[]>([]);
  const [panelIds, setPanelIds] = useState<string[]>([]);
  const [sampleType, setSampleType] = useState("");
  const [collectionDate, setCollectionDate] = useState("");
  const [notes, setNotes] = useState("");
  const [resultItemId, setResultItemId] = useState("");
  const [resultValue, setResultValue] = useState("");
  const [resultFlag, setResultFlag] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  // Test Selection Search & Filter
  const [panelSearch, setPanelSearch] = useState("");
  const [testSearch, setTestSearch] = useState("");
  const [activeDept, setActiveDept] = useState("All");

  const selected = orders.find((order) => order.id === selectedId);
  const can = (permission: string) => permissions.includes(permission);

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

  async function load(nextBranch = branchId) {
    setBusy(true);
    setError("");
    try {
      const query = `?branchId=${encodeURIComponent(nextBranch)}`;
      const [nextOptions, nextOrders] = await Promise.all([
        api(`/api/lab/orders/options${query}`),
        api(`/api/lab/orders${query}`),
      ]);
      setOptions(nextOptions);
      setOrders(nextOrders.orders);
      setSelectedId("");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not load lab orders.");
    } finally {
      setBusy(false);
    }
  }

  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setMessage("");

    if (!patientId) {
      setError("Please select a registered patient.");
      return;
    }
    if (!doctorId) {
      setError("Please select a referring doctor.");
      return;
    }
    if (!testIds.length && !panelIds.length) {
      setError("Please select at least one test or panel.");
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
          sampleType: sampleType || undefined,
          ...(collectionDate ? { plannedCollectionDate: collectionDate } : {}),
          notes: notes || undefined,
          idempotencyKey: crypto.randomUUID(),
        }),
      });
      setMessage(`Lab order ${body.order.reference} saved.`);
      setPatientId("");
      setDoctorId("");
      setTestIds([]);
      setPanelIds([]);
      setSampleType("");
      setCollectionDate("");
      setNotes("");
      await load();
      setSelectedId(body.order.id);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save lab order.");
    } finally {
      setBusy(false);
    }
  }

  async function changeStatus(status: string) {
    if (!selected) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const body = await api(`/api/lab/orders/${selected.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status,
          ...(status === "SAMPLE_COLLECTED" && sampleType ? { sampleType } : {}),
        }),
      });
      setOrders((current) =>
        current.map((order) => (order.id === body.order.id ? body.order : order))
      );
      setMessage(`${body.order.reference}: ${status.replaceAll("_", " ").toLowerCase()}.`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not update lab order.");
    } finally {
      setBusy(false);
    }
  }

  async function saveResult(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const body = await api(`/api/lab/orders/${selected.id}/results`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          itemId: resultItemId,
          value: resultValue,
          flag: resultFlag || null,
        }),
      });
      setOrders((current) =>
        current.map((order) => (order.id === body.order.id ? body.order : order))
      );
      setResultValue("");
      setResultFlag("");
      setMessage("Result revision saved. Verification is a separate authorized step.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save result.");
    } finally {
      setBusy(false);
    }
  }

  const toggle = (id: string, values: string[], setter: (values: string[]) => void) =>
    setter(values.includes(id) ? values.filter((item) => item !== id) : [...values, id]);

  // Filtered available tests
  const filteredTests = useMemo(() => {
    return options.tests.filter((item) => {
      if (activeDept !== "All" && item.department !== activeDept) return false;
      if (testSearch.trim()) {
        const q = testSearch.toLowerCase();
        const matchesName = item.name.toLowerCase().includes(q);
        const matchesDept = item.department.toLowerCase().includes(q);
        if (!matchesName && !matchesDept) return false;
      }
      return true;
    });
  }, [options.tests, activeDept, testSearch]);

  // Selected tests total estimate
  const estimatedPaisa = useMemo(() => {
    return testIds.reduce((sum, id) => {
      const t = options.tests.find((item) => item.id === id);
      return sum + (t?.pricePaisa ? BigInt(t.pricePaisa) : BigInt(0));
    }, BigInt(0));
  }, [testIds, options.tests]);

  return (
    <div className="lab-orders-workspace">
      {/* Workflow Guidance & Branch Toolbar */}
      <section className="lims-workflow-card">
        <div className="lims-workflow-header">
          <h2>
            <Microscope size={20} color="#24358b" />
            <span>Lab workflow</span>
          </h2>
          <div className="lab-orders-toolbar">
            <label className="ws-module-branch-control">
              Branch
              <select
                value={branchId}
                onChange={(event) => {
                  const next = event.target.value;
                  setBranchId(next);
                  void load(next);
                }}
              >
                {branches.map((branch) => (
                  <option key={branch.id} value={branch.id}>
                    {branch.name}
                  </option>
                ))}
              </select>
            </label>
            <button
              type="button"
              className="lims-btn-refresh"
              disabled={busy}
              onClick={() => void load()}
            >
              <RefreshCw size={14} className={busy ? "animate-spin" : ""} />
              <span>{busy ? "Loading…" : "Refresh orders"}</span>
            </button>
          </div>
        </div>

        <div className="lims-workflow-pipeline">
          <span className="lims-stage-badge">1. Request</span> &rarr;
          <span className="lims-stage-badge">2. Collection</span> &rarr;
          <span className="lims-stage-badge">3. Bench Results</span> &rarr;
          <span className="lims-stage-badge">4. Verification</span> &rarr;
          <span className="lims-stage-badge">5. Released Report</span>
          <span style={{ marginLeft: "auto", color: "#64748b" }}>
            A released report cannot be silently changed.
          </span>
        </div>
      </section>

      {error && (
        <p className="live-patients-error" role="alert">
          {error}
        </p>
      )}
      {message && (
        <p className="live-patients-notice" role="status">
          {message}
        </p>
      )}

      {/* Main Split Grid: Saved Orders on Left, New Order Form on Right */}
      <div className="lab-orders-grid">
        {/* Left: Saved Lab Orders Table */}
        <section className="lims-card">
          <h2>
            <span>Saved lab orders</span>
            <span className="lims-badge-count">{orders.length} orders</span>
          </h2>

          {orders.length ? (
            <div className="lims-table-container">
              <table className="lims-table">
                <thead>
                  <tr>
                    <th>Order</th>
                    <th>Patient</th>
                    <th>Tests</th>
                    <th>Status</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {orders.map((order) => {
                    const statusClass = `status-${order.status.toLowerCase().replace(/_/g, "-")}`;
                    const isSelected = order.id === selectedId;
                    return (
                      <tr key={order.id} className={isSelected ? "selected" : ""}>
                        <td>
                          <span className="lims-order-ref">{order.reference}</span>
                          <span className="lims-order-date">
                            {new Date(order.requestedAt).toLocaleDateString("en-NP")}
                          </span>
                        </td>
                        <td>
                          <span className="lims-patient-name">{order.patientName}</span>
                        </td>
                        <td>
                          <span className="lims-badge-count">{order.items.length} items</span>
                        </td>
                        <td>
                          <span className={`lims-status-pill ${statusClass}`}>
                            {order.status.replaceAll("_", " ")}
                          </span>
                        </td>
                        <td>
                          <button
                            type="button"
                            className="lims-btn-inspect"
                            onClick={() => {
                              setSelectedId(order.id);
                              setResultItemId(order.items[0]?.id ?? "");
                            }}
                          >
                            Open
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="empty-notice">No saved lab orders at this branch.</p>
          )}
        </section>

        {/* Right: New Lab Order Form */}
        {can("lab.order") && (
          <section className="lims-card">
            <h2>
              <span>New lab order</span>
              <span className="lims-badge-count">LIMS Order Entry</span>
            </h2>

            <form className="lab-orders-form" onSubmit={(event) => void create(event)}>
              <div className="lims-form-row">
                <label>
                  Registered patient
                  <select
                    required
                    value={patientId}
                    onChange={(event) => setPatientId(event.target.value)}
                  >
                    <option value="">Select patient</option>
                    {options.patients.map((patient) => (
                      <option key={patient.id} value={patient.id}>
                        {patient.patientNumber} · {patient.name}
                      </option>
                    ))}
                  </select>
                </label>

                <label>
                  Referring dentist
                  <select
                    required
                    value={doctorId}
                    onChange={(event) => setDoctorId(event.target.value)}
                  >
                    <option value="">Select dentist</option>
                    {options.doctors.map((doctor) => (
                      <option key={doctor.id} value={doctor.id}>
                        {doctor.name}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              {/* Individual Tests Selection with Search and Category Pills */}
              <fieldset className="lims-tests-section">
                <legend className="lims-tests-legend">
                  <span>Individual tests</span>
                  <span style={{ fontSize: "11.5px", color: "#64748b" }}>
                    {testIds.length} selected
                  </span>
                </legend>

                {/* Search & Department Filters */}
                <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                  <input
                    type="text"
                    className="lims-test-search"
                    placeholder="Search tests by name or department..."
                    value={testSearch}
                    onChange={(e) => setTestSearch(e.target.value)}
                  />

                  <div className="lims-test-filters">
                    {DEPARTMENTS.map((dept) => (
                      <button
                        type="button"
                        key={dept}
                        className={`lims-dept-pill ${activeDept === dept ? "active" : ""}`}
                        onClick={() => setActiveDept(dept)}
                      >
                        {dept}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Test Cards Grid */}
                <div className="lims-tests-grid">
                  {filteredTests.map((item) => {
                    const isChecked = testIds.includes(item.id);
                    return (
                      <label
                        key={item.id}
                        className={`lims-test-card lab-orders-check ${isChecked ? "selected" : ""}`}
                      >
                        <input
                          type="checkbox"
                          checked={isChecked}
                          aria-label={`${item.name} · ${item.department} · ${npr(item.pricePaisa)}`}
                          onChange={() => toggle(item.id, testIds, setTestIds)}
                        />
                        <div className="lims-test-info">
                          <span className="lims-test-name">{item.name}</span>
                          <div className="lims-test-meta">
                            <span className="lims-dept-tag">{item.department}</span>
                            <span className="lims-price-tag">{npr(item.pricePaisa)}</span>
                          </div>
                        </div>
                      </label>
                    );
                  })}
                  {!filteredTests.length && (
                    <p style={{ gridColumn: "1 / -1", color: "#64748b", fontSize: "12.5px" }}>
                      No matching tests found.
                    </p>
                  )}
                </div>
              </fieldset>

              {/* Configured Panels */}
              {options.panels.length > 0 && (
                <fieldset className="lims-tests-section">
                  <legend className="lims-tests-legend">
                    <span>Configured panels</span>
                    <span style={{ fontSize: "11.5px", color: "#64748b" }}>
                      {panelIds.length} selected
                    </span>
                  </legend>
                  <input className="lims-test-search" aria-label="Filter panels" placeholder="Find a panel, e.g. CBC"
                    value={panelSearch} onChange={event => setPanelSearch(event.target.value)} />
                  <div className="lims-panels-grid">
                    {options.panels.filter(panel => panel.name.toLowerCase().includes(panelSearch.trim().toLowerCase()) || panel.code?.toLowerCase().includes(panelSearch.trim().toLowerCase())).map((item) => {
                      const isChecked = panelIds.includes(item.id);
                      return (
                        <label
                          key={item.id}
                          className={`lims-panel-card lab-orders-check ${isChecked ? "selected" : ""}`}
                        >
                          <input
                            type="checkbox"
                            checked={isChecked}
                            aria-label={`${item.name} (${item.testIds.length} tests)`}
                            onChange={() => toggle(item.id, panelIds, setPanelIds)}
                          />
                          <div className="lims-test-info">
                            <span className="lims-test-name">{item.name}</span>
                            <span className="lims-dept-tag">{item.testIds.length} tests bundled</span>
                          </div>
                        </label>
                      );
                    })}
                  </div>
                </fieldset>
              )}

              {/* Sample type & Date */}
              <div className="lims-form-row">
                <label>
                  Sample type, if applicable
                  <input
                    value={sampleType}
                    onChange={(event) => setSampleType(event.target.value)}
                    placeholder="e.g. EDTA Blood, Serum, Swab"
                    maxLength={100}
                  />
                </label>

                <label>
                  Planned collection date
                  <input
                    type="date"
                    value={collectionDate}
                    onChange={(event) => setCollectionDate(event.target.value)}
                  />
                </label>
              </div>

              <label>
                Request notes
                <textarea
                  value={notes}
                  onChange={(event) => setNotes(event.target.value)}
                  placeholder="Clinical indication, precautions or instructions"
                  maxLength={2000}
                />
              </label>

              {/* Estimated Total & Submit */}
              <div className="lims-order-summary">
                <span>
                  Selected: <strong>{testIds.length} tests</strong>
                  {panelIds.length > 0 && ` + ${panelIds.length} panels`}
                </span>
                <span>
                  Estimated Total: <strong>NPR {(Number(estimatedPaisa) / 100).toFixed(2)}</strong>
                </span>
              </div>

              <button
                className="lims-btn-primary"
                disabled={busy}
              >
                {busy ? "Saving Order…" : "Save lab order"}
              </button>
            </form>
          </section>
        )}
      </div>

      {/* Selected Order Lifecycle & Results Workbench */}
      {selected && (
        <section className="lims-card lims-selected-order-panel">
          <div className="lims-order-banner">
            <div>
              <h3>
                {selected.reference} ·{" "}
                <span className={`lims-status-pill status-${selected.status.toLowerCase().replace(/_/g, "-")}`}>
                  {selected.status.replaceAll("_", " ")}
                </span>
              </h3>
              <p>
                Patient: <strong>{selected.patientName}</strong> · Referring Doctor:{" "}
                <strong>{selected.referringDoctorName}</strong>
              </p>
            </div>

            {/* Lifecycle Transition Actions */}
            <div className="lab-orders-actions">
              {selected.status === "REQUESTED" && can("lab.collect") && (
                <button
                  type="button"
                  className="lims-btn-collect"
                  disabled={busy}
                  onClick={() => void changeStatus("SAMPLE_COLLECTED")}
                >
                  <TestTube size={15} />
                  <span>Record sample collection</span>
                </button>
              )}
              {selected.status === "SAMPLE_COLLECTED" && can("lab.result") && (
                <button
                  type="button"
                  className="lims-btn-process"
                  disabled={busy}
                  onClick={() => void changeStatus("IN_PROGRESS")}
                >
                  <FlaskConical size={15} />
                  <span>Start processing</span>
                </button>
              )}
              {selected.status === "IN_PROGRESS" && can("lab.result") && (
                <button
                  type="button"
                  className="lims-btn-submit-verify"
                  disabled={busy}
                  onClick={() => void changeStatus("RESULTS_ENTERED")}
                >
                  <ShieldCheck size={15} />
                  <span>Submit results for verification</span>
                </button>
              )}
              {selected.status === "RESULTS_ENTERED" && can("lab.verify") && (
                <button
                  type="button"
                  className="lims-btn-verify"
                  disabled={busy}
                  onClick={() => void changeStatus("VERIFIED")}
                >
                  <ShieldCheck size={15} />
                  <span>Verify results</span>
                </button>
              )}
              {selected.status === "VERIFIED" && can("lab.verify") && (
                <button
                  type="button"
                  className="lims-btn-release"
                  disabled={busy}
                  onClick={() => void changeStatus("RELEASED")}
                >
                  <CheckCircle2 size={15} />
                  <span>Release report</span>
                </button>
              )}
              {["REQUESTED", "SAMPLE_COLLECTED", "IN_PROGRESS"].includes(selected.status) &&
                can("lab.order") && (
                  <button
                    type="button"
                    className="lims-btn-cancel"
                    disabled={busy}
                    onClick={() => void changeStatus("CANCELLED")}
                  >
                    Cancel order
                  </button>
                )}
              {selected.status === "RELEASED" && (
                <Link
                  href={`/app/live-lab/reports/${selected.id}`}
                  className="lims-btn-print"
                >
                  <Printer size={15} />
                  <span>Open and print released report</span>
                </Link>
              )}
            </div>
          </div>

          {/* Test Items Table */}
          <table className="lab-orders-results">
            <thead>
              <tr>
                <th>Test</th>
                <th>Department</th>
                <th>Latest result</th>
                <th>Billing</th>
              </tr>
            </thead>
            <tbody>
              {selected.items.map((item) => (
                <tr key={item.id}>
                  <td>
                    <strong>{item.testName}</strong>
                  </td>
                  <td>
                    <span className="lims-dept-tag">{item.department}</span>
                  </td>
                  <td>
                    {item.latestResult ? (
                      <span style={{ fontWeight: 650, color: "#172451" }}>
                        {item.latestResult.value}
                        {item.latestResult.flag && ` (${item.latestResult.flag})`} · rev{" "}
                        {item.latestResult.revision}
                      </span>
                    ) : (
                      <em style={{ color: "#f59e0b" }}>Awaiting result</em>
                    )}
                  </td>
                  <td>
                    <span
                      className={`lims-status-pill ${
                        item.billed ? "status-verified" : "status-cancelled"
                      }`}
                    >
                      {item.billed ? "Invoiced" : "Unbilled"}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {/* Result Entry / Correction Form */}
          {["IN_PROGRESS", "RESULTS_ENTERED"].includes(selected.status) && can("lab.result") && (
            <div className="lims-result-editor">
              <form className="lab-orders-form" onSubmit={(event) => void saveResult(event)}>
                <h3>Enter or correct draft result</h3>
                <div className="lims-form-row">
                  <label>
                    Test
                    <select
                      value={resultItemId}
                      onChange={(event) => setResultItemId(event.target.value)}
                    >
                      {selected.items.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.testName}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label>
                    Result value
                    <input
                      required
                      value={resultValue}
                      onChange={(event) => setResultValue(event.target.value)}
                      placeholder="e.g. 14.5 gm/dL, Normal, 98 mg/dL"
                      maxLength={500}
                    />
                  </label>
                </div>

                <div className="lims-form-row">
                  <label>
                    Flag
                    <select
                      value={resultFlag}
                      onChange={(event) => setResultFlag(event.target.value)}
                    >
                      <option value="">No flag</option>
                      {["NORMAL", "HIGH", "LOW", "ABNORMAL", "CRITICAL"].map((flag) => (
                        <option key={flag}>{flag}</option>
                      ))}
                    </select>
                  </label>
                </div>

                <button
                  className="lims-btn-primary"
                  disabled={busy || !resultItemId || !resultValue.trim()}
                >
                  {busy ? "Saving…" : "Save result revision"}
                </button>
              </form>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
