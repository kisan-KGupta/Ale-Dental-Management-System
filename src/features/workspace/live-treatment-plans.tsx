"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";

type Status = "PROPOSED" | "ACCEPTED" | "COMPLETED" | "DEFERRED";
type Item = {
  id: string; serviceId: string; procedure: string; toothNumber: string | null;
  notes: string | null; estimatedCostPaisa: string; status: Status;
  authorName: string; dateCompleted: string | null;
};
type Plan = { id: string; visitId: string; authorName: string; doctorName: string; status: Status; items: Item[] };
type Service = { id: string; code: string; name: string; estimatedCostPaisa: string };

export function LiveTreatmentPlans({ visitId, canWrite }: { visitId: string; canWrite: boolean }) {
  const router = useRouter();
  const [plans, setPlans] = useState<Plan[]>([]);
  const [history, setHistory] = useState<Plan[]>([]);
  const [services, setServices] = useState<Service[]>([]);
  const [serviceId, setServiceId] = useState("");
  const [toothNumber, setToothNumber] = useState("");
  const [notes, setNotes] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let active = true;
    fetch(`/api/treatment-plans?visitId=${encodeURIComponent(visitId)}`, { cache: "no-store" })
      .then(async (response) => {
        if (response.status === 401) { router.replace("/login"); return null; }
        const body = await response.json() as { plans?: Plan[]; history?: Plan[]; services?: Service[]; error?: string };
        if (!response.ok) throw new Error(body.error ?? "Treatment plans could not be loaded.");
        return body;
      })
      .then((body) => { if (active && body) { setPlans(body.plans ?? []); setHistory(body.history ?? []); setServices(body.services ?? []); } })
      .catch((cause) => { if (active) setError(cause instanceof Error ? cause.message : "Treatment plans could not be loaded."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [visitId, router]);

  async function send(path: string, method: "POST" | "PATCH", payload: object, success: string, created = false) {
    setSaving(true); setError(""); setNotice("");
    try {
      const response = await fetch(path, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      if (response.status === 401) { router.replace("/login"); return; }
      const body = await response.json() as { plan?: Plan; error?: string };
      if (!response.ok || !body.plan) throw new Error(body.error ?? "Treatment could not be saved.");
      setPlans((current) => created ? [body.plan!, ...current] : current.map((plan) => plan.id === body.plan!.id ? body.plan! : plan));
      setNotice(success);
      if (success === "Procedure added.") { setServiceId(""); setToothNumber(""); setNotes(""); }
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Treatment could not be saved."); }
    finally { setSaving(false); }
  }

  function addItem(event: FormEvent<HTMLFormElement>, planId: string) {
    event.preventDefault();
    void send(`/api/treatment-plans/${planId}/items`, "POST", { serviceId, toothNumber, notes }, "Procedure added.");
  }

  const renderPlan = (plan: Plan, historical = false) => <article className="live-clinical-note" key={plan.id}>
    <p><strong>Plan {plan.status.replace("_", " ")}</strong> · Dentist {plan.doctorName} · Created by {plan.authorName}</p>
    {plan.items.length ? <ul className="live-treatment-items">{plan.items.map((item) => <li key={item.id}>
      <strong>{item.procedure}</strong>{item.toothNumber && <> · Tooth/area {item.toothNumber}</>}
      <span> · {item.status} · Estimated NPR {(Number(item.estimatedCostPaisa) / 100).toFixed(2)}</span>
      {item.notes && <p>{item.notes}</p>}
      {item.dateCompleted && <p>Completed: {item.dateCompleted}</p>}
      {!historical && canWrite && plan.status === "ACCEPTED" && item.status === "ACCEPTED" &&
        <button type="button" disabled={saving} onClick={() => void send(`/api/treatment-items/${item.id}`, "PATCH", { status: "COMPLETED" }, "Procedure completed.")}>Mark procedure completed</button>}
      {!historical && canWrite && ["PROPOSED", "ACCEPTED"].includes(plan.status) && item.status === "PROPOSED" &&
        <button type="button" disabled={saving} onClick={() => void send(`/api/treatment-items/${item.id}`, "PATCH", { status: "ACCEPTED" }, "Procedure accepted.")}>Accept procedure</button>}
      {!historical && canWrite && ["PROPOSED", "ACCEPTED"].includes(plan.status) && ["PROPOSED", "ACCEPTED"].includes(item.status) &&
        <button type="button" disabled={saving} onClick={() => void send(`/api/treatment-items/${item.id}`, "PATCH", { status: "DEFERRED" }, "Procedure deferred.")}>Defer procedure</button>}
    </li>)}</ul> : <p>No procedures added yet.</p>}
    {!historical && canWrite && ["PROPOSED", "ACCEPTED"].includes(plan.status) && services.length > 0 && <form onSubmit={(event) => addItem(event, plan.id)}>
      <label>Procedure<select required value={serviceId} onChange={(event) => setServiceId(event.target.value)}>
        <option value="">Select a branch service</option>{services.map((service) => <option key={service.id} value={service.id}>{service.name} · NPR {(Number(service.estimatedCostPaisa) / 100).toFixed(2)}</option>)}
      </select></label>
      <label>Tooth or area (optional)<input maxLength={50} value={toothNumber} onChange={(event) => setToothNumber(event.target.value)} /></label>
      <label>Procedure notes (optional)<textarea maxLength={2000} value={notes} onChange={(event) => setNotes(event.target.value)} /></label>
      <button type="submit" disabled={saving}>{saving ? "Saving…" : "Add procedure"}</button>
    </form>}
    {!historical && canWrite && plan.status === "PROPOSED" && <button type="button" disabled={saving} onClick={() => void send(`/api/treatment-plans/${plan.id}`, "PATCH", { status: "ACCEPTED" }, "Plan accepted.")}>Accept plan</button>}
    {!historical && canWrite && plan.status === "ACCEPTED" && <button type="button" disabled={saving} onClick={() => void send(`/api/treatment-plans/${plan.id}`, "PATCH", { status: "COMPLETED" }, "Plan completed.")}>Complete plan</button>}
    {!historical && canWrite && ["PROPOSED", "ACCEPTED"].includes(plan.status) && <button type="button" disabled={saving} onClick={() => void send(`/api/treatment-plans/${plan.id}`, "PATCH", { status: "DEFERRED" }, "Plan deferred.")}>Defer plan</button>}
  </article>;

  return <section className="live-clinical-workspace" aria-label="Treatment plans">
    <h3>Treatment plans and procedures</h3>
    {error && <p className="live-patients-error" role="alert">{error}</p>}
    {notice && <p className="live-patients-notice" role="status">{notice}</p>}
    {canWrite && <button type="button" disabled={saving} onClick={() => void send("/api/treatment-plans", "POST", { visitId }, "Treatment plan created.", true)}>Create treatment plan</button>}
    {loading ? <p>Loading treatment plans…</p> : plans.length ? plans.map((plan) => renderPlan(plan)) : <p>No treatment plan saved for this visit.</p>}
    <h4>Previous plans at this branch</h4>
    {!loading && (history.length ? history.map((plan) => renderPlan(plan, true)) : <p>No previous treatment plans available.</p>)}
  </section>;
}
