"use client";

import Image from "next/image";
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Check, Copy, X } from "lucide-react";
import type { Portfolio } from "@/server/operations/store";

type Profile = { id: string; name: string; canEdit: boolean; portfolio: Portfolio };
export type Clinic = Profile & {
  label: string; address: string | null; phone: string | null; code: string; publicListed: boolean;
};
export type Doctor = Profile & {
  specialty: string | null; qualifications: string | null; postGraduation: string | null;
  licenseNumber: string | null; contact: string | null; active: boolean;
  consultationAvailable: boolean; appointmentEligible: boolean; branchIds: string[];
  updatedAt: string; staffProfileId: string | null; email: string; accountBranch: string | null;
  status: string | null;
};
export type Login = { id: string; name: string; branchId: string; email: string };
export type Invite = Pick<Doctor, "id" | "name" | "email" | "branchIds" | "accountBranch">;

export function Dialog({ title, close, children }: { title: string; close: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current!;
    el.showModal();
    return () => el.close();
  }, []);
  return <dialog className="pf-modal" aria-labelledby="pf-title" ref={ref}
    onCancel={e => { e.preventDefault(); close(); }}>
    <header><h2 id="pf-title">{title}</h2><button type="button" onClick={close} aria-label="Close"><X size={20} /></button></header>
    {children}
  </dialog>;
}

async function post(path: string, payload: object) {
  const response = await fetch(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || "Could not save changes. Please try again.");
  return data;
}

function useSave() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  function submit(save: (values: FormData) => Promise<void>) {
    return async (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      if (busy) return;
      setBusy(true);
      setError("");
      try { await save(new FormData(event.currentTarget)); }
      catch (cause) { setError(cause instanceof Error ? cause.message : "Could not save changes."); }
      finally { setBusy(false); }
    };
  }
  return { busy, error, setError, submit };
}

export function LoginForm({ doctor, branches, onCreated, close }: {
  doctor: Invite; branches: Clinic[]; onCreated: () => void; close: () => void;
}) {
  const { busy, error, setError, submit } = useSave();
  const [url, setUrl] = useState("");
  const [copied, setCopied] = useState(false);
  const renew = Boolean(doctor.email);
  const choices = branches.filter(b => doctor.accountBranch ? b.id === doctor.accountBranch : !doctor.branchIds.length || doctor.branchIds.includes(b.id));
  const [branch, setBranch] = useState(choices.length === 1 ? choices[0].id : "");
  const [email, setEmail] = useState(doctor.email);
  const clinic = choices.find(b => b.id === branch);
  const save = submit(async () => {
    const data = renew ? await post("/api/staff/setup-link", { email }) :
      await post("/api/staff", { roleCode: "DENTIST", doctorId: doctor.id, name: doctor.name, branchId: branch, email: email.trim() });
    if (!data.setupPath) throw new Error("Refresh and issue a new setup link.");
    setUrl(new URL(data.setupPath, window.location.origin).href);
    onCreated();
  });
  async function copy() {
    try { await navigator.clipboard.writeText(url); setCopied(true); setError(""); }
    catch { setError("Select the link and copy it manually."); }
  }
  return <Dialog title={url ? "Password setup link" : renew ? "Renew setup link" : "Create doctor account"} close={() => !busy && close()}>
    <form onSubmit={save}>
      <div className="pf-body">
        <strong>{doctor.name}</strong>
        {url ? <>
          <p>{email} · {clinic?.label}</p>
          <p>Share this one-time link privately with the doctor within 30 minutes. No email was sent. The doctor sets their own password.</p>
          <label>One-time setup link<input readOnly value={url} onFocus={e => e.target.select()} /></label>
        </> : <>
          <label>Assigned branch<select required value={branch} disabled={choices.length === 1} onChange={e => setBranch(e.target.value)}>
            <option value="">Choose a clinic</option>
            {choices.map(b => <option key={b.id} value={b.id}>{b.label}</option>)}
          </select></label>
          <label>Doctor email<input type="email" value={email} onChange={e => setEmail(e.target.value)} readOnly={renew} required maxLength={254} autoComplete="off" /></label>
          <p>{renew ? "The previous setup link will expire immediately." : "This login gives dentist access only at the selected clinic."} You’ll get a private link to share with the doctor.</p>
        </>}
        {error && <p role="alert">{error}</p>}
      </div>
      <footer>{url ? <>
        <button type="button" onClick={close}>Done</button>
        <button type="button" className="pf-primary" onClick={copy}>{copied ? <Check size={16} /> : <Copy size={16} />}{copied ? "Copied" : "Copy setup link"}</button>
      </> : <button className="pf-primary" disabled={busy || !clinic}>{busy ? "Saving…" : renew ? "Generate new link" : "Create account"}</button>}</footer>
    </form>
  </Dialog>;
}

export function DirectoryForm({ doctor, branches, accounts, initialBranch, saved, close }: {
  doctor?: Doctor; branches: Clinic[]; accounts: Login[]; initialBranch: string;
  saved: (doctor: Invite, invite: boolean) => void; close: () => void;
}) {
  const { busy, error, submit } = useSave();
  const locked = Boolean(doctor?.staffProfileId);
  const [branch, setBranch] = useState(doctor?.accountBranch ?? (doctor?.branchIds.length === 1 ? doctor.branchIds[0] : initialBranch));
  const [profile, setProfile] = useState(doctor?.staffProfileId ?? "");
  const [book, setBook] = useState(Boolean(doctor?.appointmentEligible));
  const choices = accounts.filter(a => a.branchId === branch);
  const save = submit(async values => {
    const name = String(values.get("fullName")).trim();
    const branchIds = [branch];
    const { id } = await post("/api/doctor-directory", {
      ...(doctor && { id: doctor.id, expectedUpdatedAt: doctor.updatedAt }),
      fullName: name, specialty: values.get("specialty"), qualifications: values.get("qualifications"),
      postGraduation: values.get("postGraduation"), licenseNumber: values.get("licenseNumber"), contact: values.get("contact"),
      active: values.has("active"), consultationAvailable: values.has("available") || book, appointmentEligible: book,
      branchIds, staffProfileId: profile || null,
    });
    saved({ id, name, branchIds, email: "", accountBranch: null }, !profile && values.has("invite") && values.has("active"));
  });
  return <Dialog title={doctor ? "Credentials & booking" : "Add doctor"} close={() => !busy && close()}>
    <form onSubmit={save}>
      <div className="pf-body">
        <label>Full name<input name="fullName" required minLength={2} maxLength={120} defaultValue={doctor?.name} placeholder="Dr. Full Name" /></label>
        <label>Assigned branch<select required value={branch} disabled={locked}
          onChange={e => { setBranch(e.target.value); setProfile(""); setBook(false); }}>
          <option value="">Choose a clinic</option>
          {branches.map(b => <option key={b.id} value={b.id}>{b.label}</option>)}
        </select></label>
        {locked && <p>To transfer this login, use Manage staff. Existing clinical history can restrict transfers.</p>}
        {doctor && doctor.branchIds.length > 1 && <p role="alert">Saving keeps only the selected clinic on this profile.</p>}
        <div className="pf-pair">
          <label>Designation<input name="specialty" maxLength={150} defaultValue={doctor?.specialty ?? ""} /></label>
          <label>NMC No.<input name="licenseNumber" maxLength={100} defaultValue={doctor?.licenseNumber ?? ""} /></label>
          <label>Graduation<input name="qualifications" maxLength={300} defaultValue={doctor?.qualifications ?? ""} /></label>
          <label>Post Graduation<input name="postGraduation" maxLength={300} defaultValue={doctor?.postGraduation ?? ""} /></label>
        </div>
        <label>Contact phone<input name="contact" type="tel" maxLength={120} defaultValue={doctor?.contact ?? ""} /></label>
        {!locked && choices.length > 0 && <label>Link an existing dentist login<select value={profile} onChange={e => { setProfile(e.target.value); setBook(false); }}>
          <option value="">No linked login</option>
          {choices.map(a => <option key={a.id} value={a.id}>{a.name} · {a.email}</option>)}
        </select></label>}
        <label className="pf-check"><input name="active" type="checkbox" defaultChecked={doctor?.active ?? true} />Active directory profile</label>
        <label className="pf-check"><input name="available" type="checkbox" defaultChecked={doctor?.consultationAvailable} />Available for consultations</label>
        {profile ? <label className="pf-check"><input type="checkbox" checked={book} onChange={e => setBook(e.target.checked)} />Allow appointments and consultations</label>
          : <label className="pf-check"><input type="checkbox" name="invite" defaultChecked={!doctor} />Create a login after saving</label>}
        <p>{doctor ? "Directory changes do not disable a staff login." : "Active profiles at publicly listed clinics appear on the website. Booking requires a linked dentist."}</p>
        {error && <p role="alert">{error}</p>}
      </div>
      <footer><button className="pf-primary" disabled={busy}>{busy ? "Saving…" : "Save doctor"}</button></footer>
    </form>
  </Dialog>;
}

export function PortfolioForm({ item, manage, saved, close }: {
  item: Doctor | Clinic; manage: boolean; saved: () => void; close: () => void;
}) {
  const doctor = "branchIds" in item;
  const p = item.portfolio;
  const [photo, setPhoto] = useState(p.photo);
  const [reading, setReading] = useState(false);
  const { busy, error, setError, submit } = useSave();
  function choosePhoto(file?: File) {
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 700000) {
      setError("Choose a JPEG, PNG or WebP photo up to 700 KB."); return;
    }
    setReading(true);
    const reader = new FileReader();
    reader.onload = () => { setPhoto(String(reader.result)); setError(""); };
    reader.onerror = () => setError("Unable to read this photo.");
    reader.onloadend = () => setReading(false);
    reader.readAsDataURL(file);
  }
  const save = submit(async values => {
    await post("/api/operations/portfolio", {
      kind: doctor ? "doctor" : "branch", id: item.id, photo, ...Object.fromEntries(values),
      ...(doctor && manage && { showOnWebsite: values.has("showOnWebsite"), featureOnHomepage: values.has("featureOnHomepage") }),
    });
    saved();
  });
  return <Dialog title={"Edit portfolio · " + item.name} close={() => !busy && close()}>
    <form onSubmit={save}>
      <div className="pf-body">
        <div className="pf-photo">
          {photo && <Image unoptimized width={64} height={64} alt="Selected photo" src={photo} />}
          <label>Photo · JPEG, PNG or WebP up to 700 KB<input type="file" accept="image/jpeg,image/png,image/webp" disabled={reading}
            onChange={e => { choosePhoto(e.target.files?.[0]); e.target.value = ""; }} /></label>
          {photo && <button type="button" disabled={reading} onClick={() => setPhoto("")}>Remove</button>}
        </div>
        <label>About<textarea name="description" defaultValue={p.description} maxLength={2000} rows={3} /></label>
        <label>{doctor ? "Specialization & services" : "Services & facilities"}<textarea name="services" defaultValue={p.services} maxLength={1000} rows={2} /></label>
        <div className="pf-pair">
          {doctor && <label>Experience<input name="experience" defaultValue={p.experience} maxLength={80} /></label>}
          <label>Languages<input name="languages" defaultValue={p.languages} maxLength={200} /></label>
          <label>{doctor ? "Available days" : "Opening days"}<input name="availableDays" defaultValue={p.availableDays} maxLength={120} /></label>
          <label>{doctor ? "Consultation hours" : "Opening hours"}<input name="consultationHours" defaultValue={p.consultationHours} maxLength={120} /></label>
        </div>
        {doctor && manage && <>
          <label>NMC verification<select name="verificationStatus" defaultValue={p.verificationStatus ?? "PENDING"}>
            <option value="PENDING">Pending review</option><option value="VERIFIED" disabled={!item.licenseNumber}>Verified</option><option value="UNVERIFIED">Unverified</option>
          </select></label>
          <label className="pf-check"><input type="checkbox" name="showOnWebsite" defaultChecked={p.showOnWebsite ?? true} />Show on website</label>
          <label className="pf-check"><input type="checkbox" name="featureOnHomepage" defaultChecked={p.featureOnHomepage} />Feature on homepage</label>
        </>}
        {error && <p role="alert">{error}</p>}
      </div>
      <footer><button className="pf-primary" disabled={busy || reading}>{busy ? "Saving…" : "Save portfolio"}</button></footer>
    </form>
  </Dialog>;
}
