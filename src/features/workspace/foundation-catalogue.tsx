"use client";
import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

export type BranchRow = { id: string; code: string; name: string; district: string | null; address: string | null; phone: string | null; isHead: boolean; publicListed: boolean; active: boolean; updatedAt: string };
export type LabRow = { id: string; branchId: string; name: string; code: string | null; department: string; sampleType: string | null; unit: string | null; referenceRange: string | null; method: string | null; pricePaisa: string | null; active: boolean; updatedAt: string };
const departments = ["Haematology", "Biochemistry", "Radiology/Imaging", "Dental Lab Work", "Other"];
const price = (value: string | null) => value === null ? "" : `${BigInt(value)/BigInt(100)}.${(BigInt(value)%BigInt(100)).toString().padStart(2,"0")}`;

import "./foundation.css";

export function FoundationCatalogue({ kind, branches, tests = [], branchId = "", canWrite = true }: { kind: "branches" | "lab"; branches: BranchRow[]; tests?: LabRow[]; branchId?: string; canWrite?: boolean }) {
  const router = useRouter();
  const [editing, setEditing] = useState<BranchRow | LabRow | null>(null);
  const [message, setMessage] = useState(""); const [error, setError] = useState(""); const [busy, setBusy] = useState(false);
  const [formKey, setFormKey] = useState(0);
  const branch = kind === "branches" ? editing as BranchRow | null : null;
  const lab = kind === "lab" ? editing as LabRow | null : null;
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(""); setMessage(""); setBusy(true);
    const form = new FormData(event.currentTarget);
    const payload = Object.fromEntries(form.entries());
    try {
      const response = await fetch(kind === "branches" ? "/api/branches" : "/api/lab-tests", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...payload, ...(editing ? { id: editing.id, expectedUpdatedAt: editing.updatedAt } : {}), ...(kind === "lab" ? { branchId } : { publicListed: form.has("publicListed") }), active: form.has("active") }) });
      const result = await response.json(); if (!response.ok) throw new Error(result.error || "Could not save.");
      setMessage(kind === "branches" ? "Branch saved." : "Lab test saved."); setEditing(null); setFormKey(value => value + 1); router.refresh();
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not save."); } finally { setBusy(false); }
  }
  return <>
    {error && <p role="alert" className="foundation-message">{error}</p>}{message && <p role="status" className="foundation-message">{message}</p>}
    {canWrite && <section className="foundation-card live-patients-card"><h2>{editing ? "Edit" : "Add"} {kind === "branches" ? "branch" : "lab test"}</h2>
      <form className="foundation-form" key={`${editing?.id ?? "new"}-${formKey}`} onSubmit={save}>
        {kind === "branches" && <label>Branch code<input name="code" defaultValue={branch?.code} readOnly={Boolean(branch)} placeholder="ALE-BTL-04" required pattern="[A-Z0-9-]{2,30}" /></label>}
        <label>{kind === "branches" ? "Branch name" : "Test name"}<input name="name" defaultValue={editing?.name} list={kind === "lab" ? "lab-analyte-names" : undefined} required minLength={2} maxLength={kind === "branches" ? 100 : 120} /></label>
        {kind === "lab" && <datalist id="lab-analyte-names">
          {[...new Set([...tests.map(t => t.name), "Total Leukocytes Count", "Neutrophils", "Lymphocytes", "Monocytes", "Eosinophils", "Basophils", "Haemoglobin", "Total RBC Count", "Mean Cell Volume", "Platelets Count"])].map(name => <option value={name} key={name} />)}
        </datalist>}
        {kind === "branches" ? <><label>District<input name="district" defaultValue={branch?.district ?? ""} maxLength={100} /></label><label>Address<input name="address" defaultValue={branch?.address ?? ""} placeholder="Awaiting clinic confirmation" maxLength={300} /></label><label>Phone<input name="phone" defaultValue={branch?.phone ?? ""} maxLength={30} /></label><label className="foundation-check"><input type="checkbox" name="publicListed" defaultChecked={branch?.publicListed ?? true} />Show on public website</label></> : <>
          <label>Department<select name="department" defaultValue={lab?.department ?? departments[0]}>{departments.map(item => <option key={item}>{item}</option>)}</select></label>
          <label>Test code (optional)<input name="code" defaultValue={lab?.code ?? ""} maxLength={40} /></label><label>Sample type (optional)<input name="sampleType" defaultValue={lab?.sampleType ?? ""} maxLength={100} /></label>
          <label>Unit<input name="unit" defaultValue={lab?.unit ?? ""} maxLength={60} /></label><label>Reference range<input name="referenceRange" defaultValue={lab?.referenceRange ?? ""} maxLength={160} /></label><label>Method<input name="method" defaultValue={lab?.method ?? ""} maxLength={120} /></label>
          <label>Price (NPR, optional)<input name="price" defaultValue={price(lab?.pricePaisa ?? null)} inputMode="decimal" placeholder="Not set" pattern="[0-9]{1,8}(\.[0-9]{1,2})?" /></label>
        </>}
        <label className="foundation-check"><input type="checkbox" name="active" defaultChecked={editing?.active ?? true} />Active</label>
        <div className="foundation-actions"><button disabled={busy || (kind === "lab" && !branchId)}>{busy ? "Saving…" : kind === "branches" ? "Save branch" : "Save lab test"}</button>{editing && <button type="button" onClick={() => setEditing(null)}>Cancel edit</button>}</div>
      </form>{kind === "lab" && <p style={{ marginTop: 12, fontSize: "12.5px", color: "#64748b" }}>Leave unknown prices and reference ranges blank. Qualified clinic staff must approve them before use.</p>}
    </section>}
    <section className="foundation-card live-patients-card"><h2>{kind === "branches" ? "Branches" : "Lab test catalogue"}</h2><div className="foundation-table-wrap"><table className="foundation-table"><thead><tr><th>Name</th><th>{kind === "branches" ? "Code / location" : "Department / unit"}</th><th>{kind === "branches" ? "Public listing" : "Price (NPR)"}</th><th>Status</th>{canWrite && <th>Action</th>}</tr></thead><tbody>
      {kind === "branches" ? branches.map(item => <tr key={item.id}><td data-label="Name"><strong>{item.name}</strong>{item.isHead && <small style={{ display: "block", color: "#64748b" }}>Head branch · central administration</small>}</td><td data-label="Code">{item.code}<small style={{ display: "block", color: "#64748b" }}>{item.address || "Address awaiting confirmation"}</small></td><td data-label="Public">{item.publicListed ? "Listed" : "Internal only"}</td><td data-label="Status">{item.active ? "Active" : "Inactive"}</td><td data-label="Action"><button onClick={() => {setEditing(item); setMessage("");}}>Edit {item.name}</button></td></tr>) : tests.map(item => <tr key={item.id}><td data-label="Test"><strong>{item.name}</strong></td><td data-label="Department"><span style={{ fontWeight: 600 }}>{item.department}</span><small style={{ display: "block", color: "#64748b" }}>{item.unit || "Unit not set"}</small></td><td data-label="NPR"><strong>{price(item.pricePaisa) ? `NPR ${price(item.pricePaisa)}` : "Not set"}</strong></td><td data-label="Status"><span style={{ display: "inline-block", padding: "2px 8px", borderRadius: "12px", fontSize: "11px", fontWeight: 700, background: item.active ? "#ecfdf5" : "#f1f5f9", color: item.active ? "#065f46" : "#64748b" }}>{item.active ? "Active" : "Inactive"}</span></td>{canWrite && <td data-label="Action"><button type="button" onClick={() => {setEditing(item); setMessage("");}}>Edit</button></td>}</tr>)}
    </tbody></table></div>{kind === "lab" && !tests.length && <p style={{ padding: "16px", color: "#64748b" }}>No tests configured for this branch.</p>}</section>
  </>;
}
