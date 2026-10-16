"use client";
import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

type Doctor = { id: string; fullName: string; specialty: string | null; qualifications: string | null; licenseNumber: string | null; contact: string | null; active: boolean; consultationAvailable: boolean; appointmentEligible: boolean; staffProfileId: string | null; linkedStaffName: string | null; branchIds: string[]; branchNames: string[]; updatedAt: string };
type Branch = { id: string; name: string };
type Staff = { id: string; name: string; branchId: string };

export function DoctorDirectoryView({ doctors, branches, staff, canManage }: { doctors: Doctor[]; branches: Branch[]; staff: Staff[]; canManage: boolean }) {
  const router = useRouter();
  const [editing, setEditing] = useState<Doctor | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!editing) return;
    setBusy(true); setError(""); setMessage("");
    const form = new FormData(event.currentTarget);
    const input = {
      id: editing.id, expectedUpdatedAt: editing.updatedAt,
      fullName: String(form.get("fullName") ?? ""), specialty: String(form.get("specialty") ?? ""),
      qualifications: String(form.get("qualifications") ?? ""), licenseNumber: String(form.get("licenseNumber") ?? ""),
      contact: String(form.get("contact") ?? ""), staffProfileId: String(form.get("staffProfileId") ?? "") || null,
      branchIds: form.getAll("branchIds").map(String), active: form.has("active"),
      consultationAvailable: form.has("consultationAvailable"), appointmentEligible: form.has("appointmentEligible"),
    };
    try {
      const response = await fetch("/api/doctor-directory", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(input) });
      const data = await response.json(); if (!response.ok) throw new Error(data.error || "Could not save doctor profile.");
      setEditing(null); setMessage("Doctor directory profile saved."); router.refresh();
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not save doctor profile."); }
    finally { setBusy(false); }
  }
  return <>
    {message && <p role="status">{message}</p>}{error && <p role="alert">{error}</p>}
    {canManage && editing && <section className="live-patients-card"><h2>Edit {editing.fullName}</h2><form key={editing.id} className="foundation-form" onSubmit={save}>
      <label>Full name<input name="fullName" required maxLength={120} defaultValue={editing.fullName} /></label>
      <label>Specialty<input name="specialty" maxLength={150} defaultValue={editing.specialty ?? ""} /></label>
      <label>Qualifications<input name="qualifications" maxLength={300} defaultValue={editing.qualifications ?? ""} /></label>
      <label>License/NMC number<input name="licenseNumber" maxLength={100} defaultValue={editing.licenseNumber ?? ""} /></label>
      <label>Contact<input name="contact" maxLength={120} defaultValue={editing.contact ?? ""} /></label>
      <label>Linked dentist account<select name="staffProfileId" defaultValue={editing.staffProfileId ?? ""}><option value="">No login account linked</option>{staff.map(item => <option key={item.id} value={item.id}>{item.name} · {branches.find(branch => branch.id === item.branchId)?.name}</option>)}</select></label>
      <fieldset><legend>Confirmed branch affiliations</legend>{branches.map(item => <label key={item.id} className="foundation-check"><input type="checkbox" name="branchIds" value={item.id} defaultChecked={editing.branchIds.includes(item.id)} />{item.name}</label>)}</fieldset>
      <label className="foundation-check"><input type="checkbox" name="active" defaultChecked={editing.active} />Active directory entry</label>
      <label className="foundation-check"><input type="checkbox" name="consultationAvailable" defaultChecked={editing.consultationAvailable} />Available for consultation</label>
      <label className="foundation-check"><input type="checkbox" name="appointmentEligible" defaultChecked={editing.appointmentEligible} />Eligible for appointment booking</label>
      <p>Booking eligibility requires a linked, active dentist login and confirmed branch. Directory entries alone do not create staff accounts.</p>
      <div className="foundation-actions"><button disabled={busy}>{busy ? "Saving…" : "Save doctor"}</button><button type="button" onClick={() => setEditing(null)}>Cancel</button></div>
    </form></section>}
    <section className="live-patients-card"><h2>Clinic doctors</h2><div className="foundation-table-wrap"><table className="foundation-table"><thead><tr><th>Doctor</th><th>Branches</th><th>Professional details</th><th>Account</th><th>Booking</th>{canManage && <th>Action</th>}</tr></thead><tbody>{doctors.map(item => <tr key={item.id}>
      <td data-label="Doctor">{item.fullName}</td><td data-label="Branches">{item.branchNames.join(", ") || "Awaiting confirmation"}</td>
      <td data-label="Details">{[item.specialty, item.qualifications, item.licenseNumber].filter(Boolean).join(" · ") || "Awaiting confirmation"}</td>
      <td data-label="Account">{item.linkedStaffName ?? "Not linked"}</td><td data-label="Booking">{item.appointmentEligible ? "Eligible" : "Not available"}</td>
      {canManage && <td data-label="Action"><button onClick={() => { setEditing(item); setError(""); setMessage(""); }}>Edit {item.fullName}</button></td>}
    </tr>)}</tbody></table>{!doctors.length && <p>No doctors are assigned to this branch yet.</p>}</div></section>
  </>;
}
