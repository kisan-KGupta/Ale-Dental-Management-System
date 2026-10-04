"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import "./live-patients.css";

type Role = { code: string; name: string; scope: "CENTRAL" | "BRANCH" };
type Branch = { id: string; name: string };

export function LiveStaff({ roles, branches }: { roles: Role[]; branches: Branch[] }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [roleCode, setRoleCode] = useState(roles[0]?.code ?? "");
  const [branchId, setBranchId] = useState(branches[0]?.id ?? "");
  const [setupPath, setSetupPath] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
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
        body: JSON.stringify({ name, email, roleCode, ...(selectedRole?.scope === "BRANCH" ? { branchId } : {}) }),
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
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not create staff account.");
    } finally {
      setBusy(false);
    }
  }

  async function reissue() {
    setBusy(true);
    setError("");
    setNotice("");
    setSetupPath("");
    try {
      const response = await fetch("/api/staff/setup-link", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      if (response.status === 401) {
        router.replace("/login");
        return;
      }
      const body = (await response.json()) as { setupPath?: string; error?: string };
      if (!response.ok) throw new Error(body.error || "Could not renew setup link.");
      setSetupPath(body.setupPath ?? "");
      setNotice("New link issued. The previous link no longer works.");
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
    <header className="live-patients-bar">
      <Link href="/" className="live-patients-brand">Ale Dental</Link>
      <Link href="/app/live-patients">Saved patients</Link>
    </header>
    <div className="live-patients-content live-staff-content">
      <div className="live-patients-heading"><div>
        <p className="live-patients-kicker">PERSISTENT WORKSPACE · STAFF ACCESS</p>
        <h1>Set up a staff account</h1>
        <p>Only authorised administrators can issue a one-time password setup link.</p>
      </div></div>
      <section className="live-patients-card live-patients-register">
        <form onSubmit={submit}>
          <label>Full name<input value={name} onChange={(event) => setName(event.target.value)} required minLength={2} maxLength={80} /></label>
          <label>Staff email<input type="email" value={email} onChange={(event) => setEmail(event.target.value)} required /></label>
          <label>Role<select value={roleCode} onChange={(event) => setRoleCode(event.target.value)} required>
            {roles.map((role) => <option key={role.code} value={role.code}>{role.name}</option>)}
          </select></label>
          {selectedRole?.scope === "BRANCH" && <label>Assigned branch<select value={branchId} onChange={(event) => setBranchId(event.target.value)} required>
            {branches.map((branch) => <option key={branch.id} value={branch.id}>{branch.name}</option>)}
          </select></label>}
          <button type="submit" disabled={busy || !roles.length}>Create account</button>
          <button type="button" className="live-staff-secondary" onClick={reissue} disabled={busy || !email}>Renew setup link for this email</button>
        </form>
        {error && <p role="alert" className="live-patients-error">{error}</p>}
        {notice && <p role="status" className="live-patients-notice">{notice}</p>}
        {setupUrl && <div className="live-staff-link">
          <label>One-time setup link<input readOnly value={setupUrl} onFocus={(event) => event.target.select()} /></label>
          <p>Expires in 30 minutes. Share privately with the named staff member. The link is shown only now.</p>
        </div>}
      </section>
    </div>
  </main>;
}
