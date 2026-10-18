"use client";
import { useState, type FormEvent } from "react";

export type Panel = { id: string; name: string; code: string | null; testIds: string[]; testNames: string[]; active: boolean; updatedAt: string };
export function LabPanels({ branchId, tests, initialPanels, canWrite }: { branchId: string; tests: { id: string; name: string; active: boolean }[]; initialPanels: Panel[]; canWrite: boolean }) {
  const [panels, setPanels] = useState(initialPanels), [editing, setEditing] = useState<Panel | null>(null);
  const [name, setName] = useState(""), [code, setCode] = useState(""), [testIds, setTestIds] = useState<string[]>([]), [active, setActive] = useState(true);
  const [busy, setBusy] = useState(false), [error, setError] = useState(""), [notice, setNotice] = useState("");
  function edit(panel: Panel) { setEditing(panel); setName(panel.name); setCode(panel.code ?? ""); setTestIds(panel.testIds); setActive(panel.active); setNotice(""); }
  function clear() { setEditing(null); setName(""); setCode(""); setTestIds([]); setActive(true); }
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError(""); setNotice("");
    try {
      const response = await fetch("/api/lab/panels", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ branchId, name, code, testIds, active, ...(editing ? { id: editing.id, expectedUpdatedAt: editing.updatedAt } : {}) }) });
      const body = await response.json(); if (!response.ok) throw new Error(body.error || "Could not save panel.");
      const list = await fetch(`/api/lab/panels?branchId=${encodeURIComponent(branchId)}`, { cache: "no-store" });
      const result = await list.json(); if (!list.ok) throw new Error(result.error || "Could not refresh panels.");
      setPanels(result.panels); clear(); setNotice(`Lab panel ${body.id ? "saved" : "updated"}.`);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not save panel."); }
    finally { setBusy(false); }
  }
  return <section className="live-patients-card"><h2>Test panels</h2><p>Group configured branch tests. Panels use each test&apos;s configured branch price when invoiced.</p>
    {error && <p role="alert" className="live-patients-error">{error}</p>}{notice && <p role="status" className="live-patients-notice">{notice}</p>}
    {panels.length ? <ul>{panels.map(panel => <li key={panel.id}>{panel.name} · {panel.testNames.join(", ")} · {panel.active ? "Active" : "Inactive"} {canWrite && <button type="button" onClick={() => edit(panel)}>Edit</button>}</li>)}</ul> : <p>No panels configured for this branch.</p>}
    {canWrite && <form className="lab-orders-form" onSubmit={event => void save(event)}><h3>{editing ? "Edit panel" : "Add panel"}</h3><label>Panel name<input required minLength={2} maxLength={120} value={name} onChange={event => setName(event.target.value)} /></label><label>Code, optional<input maxLength={40} value={code} onChange={event => setCode(event.target.value)} /></label><fieldset><legend>Included tests</legend>{tests.filter(test => test.active).map(test => <label className="lab-orders-check" key={test.id}><input type="checkbox" checked={testIds.includes(test.id)} onChange={() => setTestIds(current => current.includes(test.id) ? current.filter(id => id !== test.id) : [...current, test.id])} />{test.name}</label>)}</fieldset><label className="lab-orders-check"><input type="checkbox" checked={active} onChange={event => setActive(event.target.checked)} />Active</label><div><button disabled={busy || !name.trim() || !testIds.length}>Save panel</button>{editing && <button type="button" onClick={clear}>Cancel edit</button>}</div></form>}
  </section>;
}
