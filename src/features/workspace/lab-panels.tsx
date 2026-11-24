"use client";

import { useState, useMemo, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Layers, Plus, Edit2, CheckCircle2, AlertCircle } from "lucide-react";
import "./live-lab-orders.css";

export type Panel = {
  id: string;
  name: string;
  code: string | null;
  testIds: string[];
  testNames: string[];
  subheadings?: Record<string, string>;
  active: boolean;
  updatedAt: string;
};

export function LabPanels({
  branchId,
  tests,
  initialPanels,
  canWrite,
}: {
  branchId: string;
  tests: { id: string; name: string; active: boolean }[];
  initialPanels: Panel[];
  canWrite: boolean;
}) {
  const router = useRouter();
  const [panels, setPanels] = useState(initialPanels);
  const [editing, setEditing] = useState<Panel | null>(null);
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [testIds, setTestIds] = useState<string[]>([]);
  const [subheadings, setSubheadings] = useState<Record<string, string>>({});
  const [active, setActive] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [panelSearch, setPanelSearch] = useState("");

  function edit(panel: Panel) {
    setEditing(panel);
    setSubheadings(panel.subheadings ?? {});
    setPanelSearch("");
    setName(panel.name);
    setCode(panel.code ?? "");
    setTestIds(panel.testIds);
    setActive(panel.active);
    setNotice("");
  }

  function clear() {
    setEditing(null);
    setSubheadings({});
    setPanelSearch("");
    setName("");
    setCode("");
    setTestIds([]);
    setActive(true);
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/lab/panels", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          branchId,
          name,
          code,
          testIds,
          subheadings: Object.fromEntries(testIds.map(id => [id, subheadings[id] ?? ""])),
          active,
          ...(editing ? { id: editing.id, expectedUpdatedAt: editing.updatedAt } : {}),
        }),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || "Could not save panel.");
      const list = await fetch(
        `/api/lab/panels?branchId=${encodeURIComponent(branchId)}`,
        { cache: "no-store" }
      );
      const result = await list.json();
      if (!list.ok) throw new Error(result.error || "Could not refresh panels.");
      setPanels(result.panels);
      router.refresh();
      clear();
      setNotice(`Lab panel ${body.id ? "saved" : "updated"}.`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save panel.");
    } finally {
      setBusy(false);
    }
  }

  const activeTests = useMemo(() => {
    return tests.filter((test) => {
      if (!test.active) return false;
      if (panelSearch.trim()) {
        return test.name.toLowerCase().includes(panelSearch.toLowerCase());
      }
      return true;
    });
  }, [tests, panelSearch]);

  return (
    <section className="lims-card" style={{ marginTop: "20px" }}>
      <h2>
        <span style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          <Layers size={18} color="#24358b" />
          Test panels
        </span>
        <span className="lims-badge-count">{panels.length} configured</span>
      </h2>
      <p style={{ color: "#64748b", fontSize: "13px", marginTop: "2px", marginBottom: "16px" }}>
        Group configured branch tests into standard diagnostic panels. Panels use each test&apos;s configured branch price when invoiced.
      </p>

      {error && (
        <p role="alert" className="live-patients-error">
          <AlertCircle size={15} style={{ display: "inline", verticalAlign: "sub", marginRight: "6px" }} />
          {error}
        </p>
      )}
      {notice && (
        <p role="status" className="live-patients-notice">
          <CheckCircle2 size={15} style={{ display: "inline", verticalAlign: "sub", marginRight: "6px" }} />
          {notice}
        </p>
      )}

      {/* Panels List */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))", gap: "12px", marginBottom: "20px" }}>
        {panels.length ? (
          panels.map((panel) => (
            <div
              key={panel.id}
              style={{
                border: "1px solid #e2e8f0",
                borderRadius: "10px",
                padding: "14px",
                background: "#fcfdfe",
                display: "flex",
                flexDirection: "column",
                gap: "8px",
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <strong style={{ color: "#172451", fontSize: "14px" }}>{panel.name}</strong>
                <span
                  className={`lims-status-pill ${
                    panel.active ? "status-verified" : "status-cancelled"
                  }`}
                >
                  {panel.active ? "Active" : "Inactive"}
                </span>
              </div>
              {panel.code && (
                <small style={{ color: "#64748b", fontFamily: "monospace" }}>Code: {panel.code}</small>
              )}
              <div style={{ display: "flex", flexWrap: "wrap", gap: "4px", marginTop: "2px" }}>
                {panel.testNames.map((tName, idx) => (
                  <span
                    key={idx}
                    style={{
                      fontSize: "11px",
                      padding: "2px 7px",
                      background: "#eef2ff",
                      color: "#24358b",
                      borderRadius: "4px",
                      fontWeight: 600,
                    }}
                  >
                    {tName}
                  </span>
                ))}
              </div>
              {canWrite && (
                <div style={{ marginTop: "auto", paddingTop: "8px", borderTop: "1px solid #edf2f7", textAlign: "right" }}>
                  <button
                    type="button"
                    className="lims-btn-inspect"
                    style={{ display: "inline-flex", alignItems: "center", gap: "5px" }}
                    onClick={() => edit(panel)}
                  >
                    <Edit2 size={12} />
                    <span>Edit</span>
                  </button>
                </div>
              )}
            </div>
          ))
        ) : (
          <p style={{ gridColumn: "1 / -1", color: "#64748b", fontSize: "13px" }}>
            No panels configured for this branch.
          </p>
        )}
      </div>

      {/* Panel Form */}
      {canWrite && (
        <form
          className="lab-orders-form"
          style={{ background: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: "10px", padding: "18px" }}
          onSubmit={(event) => void save(event)}
        >
          <h3 style={{ margin: "0 0 12px", fontSize: "15px", color: "#172451", display: "flex", alignItems: "center", gap: "6px" }}>
            {editing ? <Edit2 size={16} /> : <Plus size={16} />}
            <span>{editing ? "Edit panel" : "Add panel"}</span>
          </h3>

          <div className="lims-form-row">
            <label>
              Panel name / report heading
              <input
                required
                minLength={2}
                maxLength={120}
                value={name}
                placeholder="e.g. Complete Blood Count (CBC) Panel"
                onChange={(event) => setName(event.target.value)}
              />
            </label>

            <label>
              Code, optional
              <input
                maxLength={40}
                value={code}
                placeholder="e.g. PNL-CBC"
                onChange={(event) => setCode(event.target.value)}
              />
            </label>
          </div>

          <fieldset className="lims-tests-section">
            <legend className="lims-tests-legend">
              <span>Included tests</span>
              <span style={{ fontSize: "11.5px", color: "#64748b" }}>
                {testIds.length} tests selected
              </span>
            </legend>

            <input
              aria-label="Filter tests to include"
              type="text"
              className="lims-test-search"
              placeholder="Search tests to include..."
              value={panelSearch}
              onChange={(e) => setPanelSearch(e.target.value)}
            />

            <div className="lims-tests-grid">
              {activeTests.map((test) => {
                const isChecked = testIds.includes(test.id);
                return (
                  <label
                    className={`lims-test-card lab-orders-check ${isChecked ? "selected" : ""}`}
                    key={test.id}
                  >
                    <input
                      type="checkbox"
                      checked={isChecked}
                      onChange={() =>
                        setTestIds((current) =>
                          current.includes(test.id)
                            ? current.filter((id) => id !== test.id)
                            : [...current, test.id]
                        )
                      }
                    />
                    <span className="lims-test-name">{test.name}</span>
                  </label>
                );
              })}
              {!activeTests.length && (
                <p style={{ gridColumn: "1 / -1", color: "#64748b", fontSize: "12px" }}>
                  No matching active tests available.
                </p>
              )}
            </div>
          </fieldset>

          {testIds.length > 0 && <fieldset className="lims-tests-section">
            <legend>Report order and subheadings</legend>
            <datalist id="lab-panel-subheadings">
              {[...new Set(["Differential Leukocytes Count", "RBC Indices", ...Object.values(subheadings)])].filter(Boolean).map(text => <option key={text} value={text} />)}
            </datalist>
            {testIds.map((id, index) => {
              const testName = tests.find(test => test.id === id)?.name ?? editing?.testNames[editing.testIds.indexOf(id)] ?? id;
              return <div className="lab-panel-member" key={id}>
                <label>{index + 1}. {testName}
                  <input list="lab-panel-subheadings" maxLength={100} placeholder="Subheading (optional)"
                    value={subheadings[id] ?? ""} onChange={event => setSubheadings({ ...subheadings, [id]: event.target.value })} />
                </label>
                <button type="button" disabled={index === 0} aria-label={`Move ${testName} up`} onClick={() => {
                  const next = [...testIds];
                  [next[index - 1], next[index]] = [next[index], next[index - 1]];
                  setTestIds(next);
                }}>Move up</button>
              </div>;
            })}
          </fieldset>}
          <label className="lab-orders-check" style={{ flexDirection: "row", alignItems: "center", gap: "8px", margin: "4px 0" }}>
            <input
              type="checkbox"
              checked={active}
              onChange={(event) => setActive(event.target.checked)}
            />
            <span style={{ fontSize: "13px", fontWeight: 600 }}>Active (Available for ordering)</span>
          </label>

          <div style={{ display: "flex", gap: "10px", marginTop: "8px" }}>
            <button
              className="lims-btn-primary"
              disabled={busy || !name.trim() || !testIds.length}
            >
              {busy ? "Saving Panel…" : "Save panel"}
            </button>
            {editing && (
              <button
                type="button"
                className="lims-btn-cancel"
                onClick={clear}
              >
                Cancel edit
              </button>
            )}
          </div>
        </form>
      )}
    </section>
  );
}
