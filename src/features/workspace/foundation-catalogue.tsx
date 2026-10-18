"use client";
import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

export type BranchRow = { id: string; code: string; name: string; district: string | null; address: string | null; phone: string | null; isHead: boolean; publicListed: boolean; active: boolean; updatedAt: string };
export type LabRow = { id: string; branchId: string; name: string; code: string | null; department: string; sampleType: string | null; unit: string | null; referenceRange: string | null; method: string | null; pricePaisa: string | null; active: boolean; updatedAt: string };
const departments = ["Haematology", "Biochemistry", "Radiology/Imaging", "Dental Lab Work", "Other"];
const price = (value: string | null) => value === null ? "" : `${BigInt(value)/BigInt(100)}.${(BigInt(value)%BigInt(100)).toString().padStart(2,"0")}`;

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
    {canWrite && <section className="live-patients-card"><h2>{editing ? "Edit" : "Add"} {kind === "branches" ? "branch" : "lab test"}</h2>
      <form className="foundation-form" key={`${editing?.id ?? "new"}-${formKey}`} onSubmit={save}>
        {kind === "branches" && <label>Branch code<input name="code" defaultValue={branch?.code} readOnly={Boolean(branch)} placeholder="ALE-BTL-04" required pattern="[A-Z0-9-]{2,30}" /></label>}
        <label>{kind === "branches" ? "Branch name" : "Test name"}<input name="name" defaultValue={editing?.name} required minLength={2} maxLength={kind === "branches" ? 100 : 120} /></label>
        {kind === "branches" ? <><label>District<input name="district" defaultValue={branch?.district ?? ""} maxLength={100} /></label><label>Address<input name="address" defaultValue={branch?.address ?? ""} placeholder="Awaiting clinic confirmation" maxLength={300} /></label><label>Phone<input name="phone" defaultValue={branch?.phone ?? ""} maxLength={30} /></label><label className="foundation-check"><input type="checkbox" name="publicListed" defaultChecked={branch?.publicListed ?? true} />Show on public website</label></> : <>
          <label>Department<select name="department" defaultValue={lab?.department ?? departments[0]}>{departments.map(item => <option key={item}>{item}</option>)}</select></label>
          <label>Test code (optional)<input name="code" defaultValue={lab?.code ?? ""} maxLength={40} /></label><label>Sample type (optional)<input name="sampleType" defaultValue={lab?.sampleType ?? ""} maxLength={100} /></label>
          <label>Unit<input name="unit" defaultValue={lab?.unit ?? ""} maxLength={60} /></label><label>Reference range<input name="referenceRange" defaultValue={lab?.referenceRange ?? ""} maxLength={160} /></label><label>Method<input name="method" defaultValue={lab?.method ?? ""} maxLength={120} /></label>
          <label>Price (NPR, optional)<input name="price" defaultValue={price(lab?.pricePaisa ?? null)} inputMode="decimal" placeholder="Not set" pattern="[0-9]{1,8}(\.[0-9]{1,2})?" /></label>
        </>}
        <label className="foundation-check"><input type="checkbox" name="active" defaultChecked={editing?.active ?? true} />Active</label>
        <div className="foundation-actions"><button disabled={busy || (kind === "lab" && !branchId)}>{busy ? "Saving…" : kind === "branches" ? "Save branch" : "Save lab test"}</button>{editing && <button type="button" onClick={() => setEditing(null)}>Cancel edit</button>}</div>
      </form>{kind === "lab" && <p>Leave unknown prices and reference ranges blank. Qualified clinic staff must approve them before use.</p>}
    </section>}
    <section className="live-patients-card"><h2>{kind === "branches" ? "Branches" : "Lab test catalogue"}</h2><table className="foundation-table"><thead><tr><th>Name</th><th>{kind === "branches" ? "Code / location" : "Department / unit"}</th><th>{kind === "branches" ? "Public listing" : "Price (NPR)"}</th><th>Status</th>{canWrite && <th>Action</th>}</tr></thead><tbody>
      {kind === "branches" ? branches.map(item => <tr key={item.id}><td data-label="Name">{item.name}{item.isHead && <small>Head branch · central administration</small>}</td><td data-label="Code">{item.code}<small>{item.address || "Address awaiting confirmation"}</small></td><td data-label="Public">{item.publicListed ? "Listed" : "Internal only"}</td><td data-label="Status">{item.active ? "Active" : "Inactive"}</td><td data-label="Action"><button onClick={() => {setEditing(item); setMessage("");}}>Edit {item.name}</button></td></tr>) : tests.map(item => <tr key={item.id}><td data-label="Test">{item.name}</td><td data-label="Department">{item.department}<small>{item.unit || "Unit not set"}</small></td><td data-label="NPR">{price(item.pricePaisa) || "Not set"}</td><td data-label="Status">{item.active ? "Active" : "Inactive"}</td>{canWrite && <td data-label="Action"><button onClick={() => {setEditing(item); setMessage("");}}>Edit {item.name}</button></td>}</tr>)}
    </tbody></table>{kind === "lab" && !tests.length && <p>No tests configured for this branch.</p>}</section>
  </>;
}
