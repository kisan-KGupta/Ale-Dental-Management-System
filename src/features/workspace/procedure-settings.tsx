"use client";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import "./procedure-settings.css";

type Service = { id: string; code: string; name: string; categoryId: string | null; active: boolean; prices: { branchId: string; amountPaisa: string }[] };
type Catalogue = { services: Service[]; categories: { id: string; name: string }[]; branches: { id: string; name: string }[] };
const empty: Catalogue = { services: [], categories: [], branches: [] };
const npr = (paisa: string) => (Number(paisa) / 100).toFixed(2);

export function ProcedureSettings({ canManage }: { canManage: boolean }) {
  const [catalogue, setCatalogue] = useState<Catalogue>(empty);
  const [branchId, setBranchId] = useState("");
  const [selectedId, setSelectedId] = useState("");
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [active, setActive] = useState(true);
  const [price, setPrice] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [search, setSearch] = useState("");
  const selected = catalogue.services.find((service) => service.id === selectedId);

  const load = useCallback(async () => {
    const response = await fetch("/api/procedures", { cache: "no-store" });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Could not load procedures.");
    setCatalogue(data);
    setBranchId((current) => current || data.branches[0]?.id || "");
    return data as Catalogue;
  }, []);
  useEffect(() => {
    if (!canManage) return;
    let mounted = true;
    fetch("/api/procedures", { cache: "no-store" })
      .then(async (response) => { const data = await response.json(); if (!response.ok) throw new Error(data.error || "Could not load procedures."); return data as Catalogue; })
      .then((data) => { if (mounted) { setCatalogue(data); setBranchId(data.branches[0]?.id || ""); } })
      .catch((error) => { if (mounted) setFeedback(error instanceof Error ? error.message : "Could not load procedures."); })
      .finally(() => { if (mounted) setLoading(false); });
    return () => { mounted = false; };
  }, [canManage]);

  function edit(service: Service) {
    setSelectedId(service.id); setCode(service.code); setName(service.name); setCategoryId(service.categoryId || ""); setActive(service.active);
    setPrice(service.prices.find((item) => item.branchId === branchId)?.amountPaisa ? npr(service.prices.find((item) => item.branchId === branchId)!.amountPaisa) : "");
    setFeedback("");
  }
  function newService() { setSelectedId(""); setCode(""); setName(""); setCategoryId(""); setActive(true); setPrice(""); setFeedback(""); }
  async function post(payload: object) {
    const response = await fetch("/api/procedures", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Could not save procedure.");
    return data;
  }
  async function saveService(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setFeedback("");
    try {
      const result = await post({ action: "service", ...(selectedId ? { id: selectedId } : {}), code, name, categoryId: categoryId || null, active });
      const updated = await load();
      const service = updated.services.find((item) => item.id === result.service.id);
      if (service) edit(service);
      setFeedback("Procedure saved. Set a price for each branch where it should appear in billing.");
    } catch (error) { setFeedback(error instanceof Error ? error.message : "Could not save procedure."); }
    finally { setBusy(false); }
  }
  async function savePrice(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setFeedback("");
    try {
      await post({ action: "price", branchId, serviceId: selectedId, amountNpr: price });
      await load(); setFeedback("Branch procedure price saved. Billing will use it on its next refresh.");
    } catch (error) { setFeedback(error instanceof Error ? error.message : "Could not save branch price."); }
    finally { setBusy(false); }
  }
  if (!canManage) return <p>Central settings access is required to manage the procedure catalogue.</p>;
  return <section className="procedure-settings">
    <div className="procedure-settings-heading"><div><h3>Billing POS procedures</h3><p>Add or edit procedures here, then set a branch price so they appear in the billing POS. Existing invoices keep their saved prices.</p></div><button type="button" onClick={newService}>New procedure</button></div>
    {loading ? <p>Loading procedures…</p> : <>
      <div className="procedure-settings-grid">
        <div className="procedure-settings-list"><label>Branch prices<select value={branchId} onChange={(event) => { const next = event.target.value; setBranchId(next); setPrice(selected?.prices.find((item) => item.branchId === next)?.amountPaisa ? npr(selected.prices.find((item) => item.branchId === next)!.amountPaisa) : ""); }}>{catalogue.branches.map((branch) => <option key={branch.id} value={branch.id}>{branch.name}</option>)}</select></label><label>Find procedure<input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Name or code" /></label>
          <div className="procedure-settings-scroll" role="list">{catalogue.services.filter((service) => `${service.name} ${service.code}`.toLowerCase().includes(search.toLowerCase())).map((service) => <button type="button" key={service.id} className={selectedId === service.id ? "selected" : ""} onClick={() => edit(service)}><span><strong>{service.name}</strong><small>{service.code} · {service.active ? "Active" : "Inactive"}</small></span><b>{service.prices.find((item) => item.branchId === branchId)?.amountPaisa ? `NPR ${npr(service.prices.find((item) => item.branchId === branchId)!.amountPaisa)}` : "No price"}</b></button>)}</div>
        </div>
        <div className="procedure-settings-edit"><form onSubmit={(event) => void saveService(event)}><h4>{selectedId ? "Edit procedure" : "Add procedure"}</h4><div className="procedure-settings-fields"><label>Code<input required value={code} maxLength={30} pattern="[A-Za-z0-9-]+" onChange={(event) => setCode(event.target.value.toUpperCase())} placeholder="e.g. RCT-01" /></label><label>Procedure name<input required value={name} maxLength={120} onChange={(event) => setName(event.target.value)} placeholder="e.g. Root Canal Treatment" /></label><label>Category<select value={categoryId} onChange={(event) => setCategoryId(event.target.value)}><option value="">General dental care</option>{catalogue.categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}</select></label><label className="procedure-settings-check"><input type="checkbox" checked={active} onChange={(event) => setActive(event.target.checked)} /> Active</label></div><button type="submit" disabled={busy}>{busy ? "Saving…" : "Save procedure"}</button></form>
          {selectedId && <form onSubmit={(event) => void savePrice(event)}><h4>Price for {catalogue.branches.find((branch) => branch.id === branchId)?.name}</h4><label>Standard price (NPR)<input required inputMode="decimal" pattern="[0-9]{1,8}(\.[0-9]{1,2})?" value={price} onChange={(event) => setPrice(event.target.value)} placeholder="0.00" /></label><button type="submit" disabled={busy || !active || !branchId}>Save branch price</button></form>}
        </div>
      </div>
    </>}
    {feedback && <p role="status" className="procedure-settings-feedback">{feedback}</p>}
  </section>;
}
