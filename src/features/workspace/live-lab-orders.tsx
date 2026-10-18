"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

type Options = { patients: { id: string; name: string; patientNumber: string }[]; doctors: { id: string; name: string }[];
  tests: { id: string; name: string; department: string; pricePaisa: string | null }[]; panels: { id: string; name: string; testIds: string[] }[] };
type Order = { id: string; reference: string; patientName: string; patientId: string; referringDoctorName: string; status: string; requestedAt: string;
  items: { id: string; testName: string; department: string; billed: boolean; latestResult: { value: string; flag: string | null; revision: number } | null }[] };
type Branch = { id: string; name: string };
const npr = (value: string | null) => value === null ? "Price not set" : `NPR ${(Number(value) / 100).toFixed(2)}`;

export function LiveLabOrders({ branches, initialBranchId, initialOptions, initialOrders, permissions }: { branches: Branch[]; initialBranchId: string; initialOptions: Options; initialOrders: Order[]; permissions: string[] }) {
  const router = useRouter();
  const [branchId, setBranchId] = useState(initialBranchId), [options, setOptions] = useState(initialOptions), [orders, setOrders] = useState(initialOrders);
  const [selectedId, setSelectedId] = useState(""), [patientId, setPatientId] = useState(""), [doctorId, setDoctorId] = useState(""), [testIds, setTestIds] = useState<string[]>([]), [panelIds, setPanelIds] = useState<string[]>([]);
  const [sampleType, setSampleType] = useState(""), [collectionDate, setCollectionDate] = useState(""), [notes, setNotes] = useState("");
  const [resultItemId, setResultItemId] = useState(""), [resultValue, setResultValue] = useState(""), [resultFlag, setResultFlag] = useState("");
  const [busy, setBusy] = useState(false), [message, setMessage] = useState(""), [error, setError] = useState("");
  const selected = orders.find(order => order.id === selectedId);
  const can = (permission: string) => permissions.includes(permission);

  async function api(path: string, init?: RequestInit) {
    const response = await fetch(path, { cache: "no-store", ...init });
    if (response.status === 401) { router.replace("/login"); throw new Error("Sign in is required."); }
    const body = await response.json();
    if (!response.ok) throw new Error(body.error || "Lab request failed.");
    return body;
  }
  async function load(nextBranch = branchId) {
    setBusy(true); setError("");
    try {
      const query = `?branchId=${encodeURIComponent(nextBranch)}`;
      const [nextOptions, nextOrders] = await Promise.all([api(`/api/lab/orders/options${query}`), api(`/api/lab/orders${query}`)]);
      setOptions(nextOptions); setOrders(nextOrders.orders); setSelectedId("");
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not load lab orders."); }
    finally { setBusy(false); }
  }
  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError(""); setMessage("");
    try {
      const body = await api("/api/lab/orders", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ branchId, patientId, referringDoctorId: doctorId, testIds, panelIds, sampleType, ...(collectionDate ? { plannedCollectionDate: collectionDate } : {}), notes, idempotencyKey: crypto.randomUUID() }) });
      setMessage(`Lab order ${body.order.reference} saved.`); setPatientId(""); setDoctorId(""); setTestIds([]); setPanelIds([]); setSampleType(""); setCollectionDate(""); setNotes("");
      await load(); setSelectedId(body.order.id);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not save lab order."); }
    finally { setBusy(false); }
  }
  async function changeStatus(status: string) {
    if (!selected) return;
    setBusy(true); setError(""); setMessage("");
    try {
      const body = await api(`/api/lab/orders/${selected.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status, ...(status === "SAMPLE_COLLECTED" ? { sampleType } : {}) }) });
      setOrders(current => current.map(order => order.id === body.order.id ? body.order : order)); setMessage(`${body.order.reference}: ${status.replaceAll("_", " ").toLowerCase()}.`);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not update lab order."); }
    finally { setBusy(false); }
  }
  async function saveResult(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!selected) return;
    setBusy(true); setError(""); setMessage("");
    try {
      const body = await api(`/api/lab/orders/${selected.id}/results`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ itemId: resultItemId, value: resultValue, flag: resultFlag || null }) });
      setOrders(current => current.map(order => order.id === body.order.id ? body.order : order)); setResultValue(""); setResultFlag(""); setMessage("Result revision saved. Verification is a separate authorized step.");
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not save result."); }
    finally { setBusy(false); }
  }
  const toggle = (id: string, values: string[], setter: (values: string[]) => void) => setter(values.includes(id) ? values.filter(item => item !== id) : [...values, id]);
  return <div className="lab-orders-workspace">
    <section className="live-patients-card"><h2>Lab workflow</h2><div className="lab-orders-toolbar"><label>Branch<select value={branchId} onChange={event => { const next = event.target.value; setBranchId(next); void load(next); }}>{branches.map(branch => <option key={branch.id} value={branch.id}>{branch.name}</option>)}</select></label><button type="button" disabled={busy} onClick={() => void load()}>{busy ? "Loading…" : "Refresh orders"}</button></div><p>Requests → collection → results → authorized verification → released report. A released report cannot be silently changed.</p></section>
    {error && <p className="live-patients-error" role="alert">{error}</p>}{message && <p className="live-patients-notice" role="status">{message}</p>}
    <div className="lab-orders-grid"><section className="live-patients-card"><h2>Saved lab orders</h2>{orders.length ? <div className="live-patients-table-wrap"><table><thead><tr><th>Order</th><th>Patient</th><th>Tests</th><th>Status</th><th></th></tr></thead><tbody>{orders.map(order => <tr key={order.id}><td>{order.reference}<small>{new Date(order.requestedAt).toLocaleDateString("en-NP")}</small></td><td>{order.patientName}</td><td>{order.items.length}</td><td><span className="lab-status">{order.status.replaceAll("_", " ")}</span></td><td><button type="button" onClick={() => { setSelectedId(order.id); setResultItemId(order.items[0]?.id ?? ""); }}>Open</button></td></tr>)}</tbody></table></div> : <p>No saved lab orders at this branch.</p>}</section>
      {can("lab.order") && <section className="live-patients-card"><h2>New lab order</h2><form className="lab-orders-form" onSubmit={event => void create(event)}><label>Registered patient<select required value={patientId} onChange={event => setPatientId(event.target.value)}><option value="">Select patient</option>{options.patients.map(patient => <option key={patient.id} value={patient.id}>{patient.patientNumber} · {patient.name}</option>)}</select></label><label>Referring dentist<select required value={doctorId} onChange={event => setDoctorId(event.target.value)}><option value="">Select dentist</option>{options.doctors.map(doctor => <option key={doctor.id} value={doctor.id}>{doctor.name}</option>)}</select></label><fieldset><legend>Individual tests</legend>{options.tests.map(item => <label key={item.id} className="lab-orders-check"><input type="checkbox" checked={testIds.includes(item.id)} onChange={() => toggle(item.id, testIds, setTestIds)} /><span>{item.name} · {item.department} · {npr(item.pricePaisa)}</span></label>)}{!options.tests.length && <p>No active tests configured.</p>}</fieldset>{options.panels.length > 0 && <fieldset><legend>Configured panels</legend>{options.panels.map(item => <label key={item.id} className="lab-orders-check"><input type="checkbox" checked={panelIds.includes(item.id)} onChange={() => toggle(item.id, panelIds, setPanelIds)} /><span>{item.name} ({item.testIds.length} tests)</span></label>)}</fieldset>}<label>Sample type, if applicable<input value={sampleType} onChange={event => setSampleType(event.target.value)} maxLength={100} /></label><label>Planned collection date<input type="date" value={collectionDate} onChange={event => setCollectionDate(event.target.value)} /></label><label>Request notes<textarea value={notes} onChange={event => setNotes(event.target.value)} maxLength={2000} /></label><button disabled={busy || !patientId || !doctorId || !testIds.length && !panelIds.length}>Save lab order</button></form></section>}
    </div>
    {selected && <section className="live-patients-card"><h2>{selected.reference} · {selected.status.replaceAll("_", " ")}</h2><p>{selected.patientName} · Referred by {selected.referringDoctorName}</p><div className="lab-orders-actions">{selected.status === "REQUESTED" && can("lab.collect") && <button disabled={busy} onClick={() => void changeStatus("SAMPLE_COLLECTED")}>Record sample collection</button>}{selected.status === "SAMPLE_COLLECTED" && can("lab.result") && <button disabled={busy} onClick={() => void changeStatus("IN_PROGRESS")}>Start processing</button>}{selected.status === "IN_PROGRESS" && can("lab.result") && <button disabled={busy} onClick={() => void changeStatus("RESULTS_ENTERED")}>Submit results for verification</button>}{selected.status === "RESULTS_ENTERED" && can("lab.verify") && <button disabled={busy} onClick={() => void changeStatus("VERIFIED")}>Verify results</button>}{selected.status === "VERIFIED" && can("lab.verify") && <button disabled={busy} onClick={() => void changeStatus("RELEASED")}>Release report</button>}{["REQUESTED", "SAMPLE_COLLECTED", "IN_PROGRESS"].includes(selected.status) && can("lab.order") && <button disabled={busy} onClick={() => void changeStatus("CANCELLED")}>Cancel order</button>}{selected.status === "RELEASED" && <Link href={`/app/live-lab/reports/${selected.id}`}>Open and print released report</Link>}</div><table className="lab-orders-results"><thead><tr><th>Test</th><th>Department</th><th>Latest result</th><th>Billing</th></tr></thead><tbody>{selected.items.map(item => <tr key={item.id}><td>{item.testName}</td><td>{item.department}</td><td>{item.latestResult ? `${item.latestResult.value} · revision ${item.latestResult.revision}` : "Awaiting result"}</td><td>{item.billed ? "Invoiced" : "Unbilled"}</td></tr>)}</tbody></table>{["IN_PROGRESS", "RESULTS_ENTERED"].includes(selected.status) && can("lab.result") && <form className="lab-orders-form" onSubmit={event => void saveResult(event)}><h3>Enter or correct draft result</h3><label>Test<select value={resultItemId} onChange={event => setResultItemId(event.target.value)}>{selected.items.map(item => <option key={item.id} value={item.id}>{item.testName}</option>)}</select></label><label>Result value<input required value={resultValue} onChange={event => setResultValue(event.target.value)} maxLength={500} /></label><label>Flag<select value={resultFlag} onChange={event => setResultFlag(event.target.value)}><option value="">No flag</option>{["NORMAL", "HIGH", "LOW", "ABNORMAL", "CRITICAL"].map(flag => <option key={flag}>{flag}</option>)}</select></label><button disabled={busy || !resultItemId || !resultValue.trim()}>Save result revision</button></form>}</section>}
  </div>;
}
