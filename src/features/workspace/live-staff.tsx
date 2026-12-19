"use client";
import {formatNepalStamp} from "@/lib/dates";


import { ProfilePdf } from "./profile-pdf";
import { SavedWorkspaceHeader } from "./saved-workspace-header";
import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import "./live-patients.css";

type Role = { code: string; name: string; scope: "CENTRAL" | "BRANCH"; permissions: string[] };
type Branch = { id: string; name: string };
type Staff = { id: string; name: string; email: string; phone: string | null; isTraining: boolean; active: boolean; branchId: string | null; branchName: string; role: { code: string; name: string; scope: "CENTRAL" | "BRANCH" }; profile: { designation: string; specialty: string | null; licenseNumber: string | null } | null; updatedAt: string; setupStatus: string };
type Detail = { staff: Staff; audit: { id: string; action: string; createdAt: string; actorName: string }[]; passwordRecoveryAvailable: boolean };

export function LiveStaff({ roles, branches, initialStaff, currentUserId, navigationPermissions, scopeBranchId }: { scopeBranchId?: string | null; roles: Role[]; branches: Branch[]; initialStaff: Staff[]; currentUserId: string; navigationPermissions: string[] }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [isTraining, setIsTraining] = useState(false);
  const branchRoles = roles.filter(role => role.scope === "BRANCH");
  const [roleCode, setRoleCode] = useState(branchRoles[0]?.code ?? "");
  const [branchId, setBranchId] = useState(scopeBranchId ?? branches[0]?.id ?? "");
  const [setupPath, setSetupPath] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [staff, setStaff] = useState(initialStaff);
  const visibleStaff = scopeBranchId ? staff.filter(person => person.branchId === scopeBranchId) : staff;
  const [detail, setDetail] = useState<Detail | null>(null);
  const [editName, setEditName] = useState("");
  const [editPhone, setEditPhone] = useState("");
  const [editRole, setEditRole] = useState("");
  const [editBranch, setEditBranch] = useState("");
  const [designation, setDesignation] = useState("");
  const [specialty, setSpecialty] = useState("");
  const [licenseNumber, setLicenseNumber] = useState("");
  const selectedRole = roles.find((role) => role.code === roleCode);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setNotice("");
    setSetupPath("");
    try {
      const response = await fetch("/api/staff", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, phone, isTraining, roleCode, ...(selectedRole?.scope === "BRANCH" ? { branchId } : {}) }),
      });
      if (response.status === 401) {
        router.replace("/login");
        return;
      }
      const body = (await response.json()) as { setupPath?: string; error?: string };
      if (!response.ok) throw new Error(body.error || "Could not create staff account.");
      setSetupPath(body.setupPath ?? "");
      setNotice("Account created. Copy the one-time link before leaving this page.");
      setName("");
      setEmail("");
      setPhone(""); setIsTraining(false);
      await refreshStaff();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not create staff account.");
    } finally {
      setBusy(false);
    }
  }

  async function refreshStaff() {
    const response = await fetch("/api/staff", { cache: "no-store" });
    if (response.ok) setStaff(((await response.json()) as { staff: Staff[] }).staff);
  }

  async function openStaff(id: string) {
    setSetupPath("");
    setBusy(true); setError(""); setNotice("");
    try {
      const response = await fetch(`/api/staff/${encodeURIComponent(id)}`, { cache: "no-store" });
      if (response.status === 401) { router.replace("/login"); return; }
      const body = (await response.json()) as Detail & { error?: string };
      if (!response.ok) throw new Error(body.error || "Could not load staff details.");
      setDetail(body); setEditName(body.staff.name); setEditPhone(body.staff.phone ?? ""); setEditRole(body.staff.role.code);
      setEditBranch(body.staff.branchId ?? ""); setDesignation(body.staff.profile?.designation ?? body.staff.role.name);
      setSpecialty(body.staff.profile?.specialty ?? ""); setLicenseNumber(body.staff.profile?.licenseNumber ?? "");
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not load staff details."); }
    finally { setBusy(false); }
  }

  async function saveStaff(active = detail?.staff.active) {
    if (!detail || active === undefined) return;
    setBusy(true); setError(""); setNotice("");
    try {
      const role = roles.find((item) => item.code === editRole);
      const response = await fetch(`/api/staff/${encodeURIComponent(detail.staff.id)}`, {
        method: "PATCH", credentials: "same-origin", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: editName, phone: editPhone, roleCode: editRole, branchId: role?.scope === "BRANCH" ? editBranch : null,
          active, expectedUpdatedAt: detail.staff.updatedAt,
          ...(role?.scope === "BRANCH" ? { profile: { designation: designation || role.name, specialty, licenseNumber } } : {}) }),
      });
      if (response.status === 401) { router.replace("/login"); return; }
      const body = (await response.json()) as Detail & { error?: string };
      if (!response.ok) throw new Error(body.error || "Could not update staff account.");
      setDetail(body); setNotice(active === detail.staff.active ? "Staff details saved." : active ? "Staff account reactivated." : "Staff account deactivated; active sessions were revoked.");
      await refreshStaff();
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not update staff account."); }
    finally { setBusy(false); }
  }

  async function reissue(resetEmail?:string) {
    setBusy(true);
    setError("");
    setNotice("");
    setSetupPath("");
    try {
      const response = await fetch("/api/staff/setup-link", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email:resetEmail??email,reset:!!resetEmail }),
      });
      if (response.status === 401) {
        router.replace("/login");
        return;
      }
      const body = (await response.json()) as { setupPath?: string; error?: string };
      if (!response.ok) throw new Error(body.error || "Could not renew setup link.");
      setSetupPath(body.setupPath ?? "");
      setNotice("New one-time link issued for "+(resetEmail??email)+". Copy it below. It expires in 30 minutes.");
      requestAnimationFrame(()=>document.querySelector<HTMLInputElement>(".live-staff-link input")?.focus());
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not renew setup link.");
    } finally {
      setBusy(false);
    }
  }

  const setupUrl = setupPath && typeof window !== "undefined"
    ? new URL(setupPath, window.location.origin).toString()
    : "";

  return <main className="live-patients-page">
    <div className="live-patients-content live-staff-content">
      <div className="live-patients-heading"><div>
        <p className="live-patients-kicker">PERSISTENT WORKSPACE · STAFF ACCESS</p>
        <h1>Set up a staff account</h1>
        <p>Only authorised administrators can issue a one-time password setup link.</p>
      </div></div>
      <section className="live-patients-card live-patients-register">
        <form onSubmit={submit}>
          <label>Full name<input value={name} onChange={(event) => setName(event.target.value)} required minLength={2} maxLength={80} /></label>
          <label>Staff email<input id="staff-invite-email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} required /></label>
          <label>Phone (optional)<input value={phone} onChange={(event) => setPhone(event.target.value)} maxLength={30} /></label>
          <label><input type="checkbox" checked={isTraining} onChange={(event) => setIsTraining(event.target.checked)} /> Training account for local demonstration</label>
          <label>Role<select value={roleCode} onChange={(event) => setRoleCode(event.target.value)} required>
            {branchRoles.map((role) => <option key={role.code} value={role.code}>{role.name}</option>)}
          </select></label>
          {selectedRole?.scope === "BRANCH" && <label>Assigned branch<select value={branchId} onChange={(event) => setBranchId(event.target.value)} required>
            {branches.map((branch) => <option key={branch.id} value={branch.id}>{branch.name}</option>)}
          </select></label>}
          <button type="submit" disabled={busy || !roles.length}>Create account</button>
          <button type="button" className="live-staff-secondary" onClick={()=>reissue()} disabled={busy || !email}>Renew setup link for this email</button>
        </form>
        {error && <p role="alert" className="live-patients-error">{error}</p>}
        {notice && <p role="status" className="live-patients-notice">{notice}</p>}
        {setupUrl && <div className="live-staff-link">
          <label>One-time setup link<input readOnly value={setupUrl} onFocus={(event) => event.target.select()} /></label>
          <p>Expires in 30 minutes. Share privately with the named staff member. The link is shown only now.</p>
        </div>}
      </section>
      <section className="live-patients-card live-staff-directory">
        <h2>Staff directory</h2>
        <p>Named accounts and their current access. Roles use the system permissions shown below.</p>
        {visibleStaff.length === 0 ? <p>No staff accounts are available.</p> : <div className="live-staff-list">
          {visibleStaff.map((person) => <button type="button" key={person.id} onClick={() => openStaff(person.id)} disabled={busy} aria-label={`View ${person.name} ${person.email}`}>
            <strong>{person.name}{person.isTraining ? " · Training" : ""}</strong><span>{person.role.name} · {person.branchName}</span><span>{person.active ? "Active" : "Inactive"} · {person.setupStatus.replaceAll("_", " ").toLowerCase()}</span>
          </button>)}
        </div>}
      </section>
      {detail && <section className="live-patients-card live-staff-detail">
        {detail.staff.role.code === "DENTIST" && detail.staff.active && detail.staff.email.endsWith("@aledental.invalid") && branchRoles.some(role => role.code === "DENTIST") &&
          <button type="button" className="live-staff-secondary" onClick={() => {
            setName(detail.staff.name); setRoleCode("DENTIST"); setBranchId(detail.staff.branchId ?? "");
            setEmail(""); setPhone(detail.staff.phone ?? ""); setIsTraining(false); setSetupPath("");
            setError(""); setNotice("Enter the doctor's personal email to create a setup link.");
            document.getElementById("staff-invite-email")?.focus();
          }}>Invite doctor to sign in</button>}
        <ProfilePdf title={detail.staff.name} fields={[["Role",detail.staff.role.name],["Branch",detail.staff.branchName],["Email",detail.staff.email],["Phone",detail.staff.phone],["Designation",detail.staff.profile?.designation],["Specialty",detail.staff.profile?.specialty],["License",detail.staff.profile?.licenseNumber],["Status",detail.staff.active ? "Active" : "Inactive"]]} />
        <h2>{detail.staff.name}</h2><p>{detail.staff.email} · {detail.staff.active ? "Active" : "Inactive"} · {detail.staff.setupStatus.replaceAll("_", " ").toLowerCase()}</p>
        <form onSubmit={(event) => { event.preventDefault(); void saveStaff(); }}>
          <label>Full name<input value={editName} onChange={(event) => setEditName(event.target.value)} required minLength={2} maxLength={80} /></label>
          <label>Phone (optional)<input value={editPhone} onChange={(event) => setEditPhone(event.target.value)} maxLength={30} /></label>
          <label>Role<select value={editRole} onChange={(event) => setEditRole(event.target.value)} disabled={detail.staff.id === currentUserId}>
            {roles.filter(role => role.scope === "BRANCH" || role.code === detail.staff.role.code).map((role) => <option key={role.code} value={role.code}>{role.name}</option>)}
          </select></label>
          {roles.find((role) => role.code === editRole)?.scope === "BRANCH" && <>
            <label>Assigned branch<select value={editBranch} onChange={(event) => setEditBranch(event.target.value)} disabled={detail.staff.id === currentUserId}>
              {branches.map((branch) => <option key={branch.id} value={branch.id}>{branch.name}</option>)}
            </select></label>
            <label>Designation<input value={designation} onChange={(event) => setDesignation(event.target.value)} required maxLength={100} /></label>
            <label>Specialty<input value={specialty} onChange={(event) => setSpecialty(event.target.value)} maxLength={150} /></label>
            <label>License number<input value={licenseNumber} onChange={(event) => setLicenseNumber(event.target.value)} maxLength={100} /></label>
          </>}
          <button disabled={busy}>Save staff details</button>
          {detail.staff.id !== currentUserId && <button type="button" className="live-staff-secondary" disabled={busy} onClick={() => saveStaff(!detail.staff.active)}>{detail.staff.active ? "Deactivate account" : "Reactivate account"}</button>}
        </form>
        <p>Permissions: {roles.find((role) => role.code === editRole)?.permissions.join(", ") || "No permissions"}</p>
        {detail.passwordRecoveryAvailable && <button type="button" className="live-staff-secondary" disabled={busy} onClick={()=>{if(confirm("Create a single-use reset link for "+detail.staff.email+"? Previous links will expire.")) void reissue(detail.staff.email)}}>Reset password</button>}
        <h3>Recent staff changes</h3>
        {detail.audit.length ? <ul>{detail.audit.map((event) => <li key={event.id}>{event.action.replaceAll("_", " ")} · {event.actorName} · {formatNepalStamp(event.createdAt)}</li>)}</ul> : <p>No recorded staff changes.</p>}
      </section>}
    </div>
  </main>;
}
