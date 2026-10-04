"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import "./live-patients.css";

export function SetPasswordForm({ token }: { token: string }) {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (password !== confirm) {
      setError("Passwords do not match.");
      return;
    }
    setError("");
    setBusy(true);
    try {
      const response = await fetch("/api/staff/set-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, password }),
      });
      const body = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(body.error || "Password setup failed.");
      router.replace("/login?password=ready");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Password setup failed.");
    } finally {
      setBusy(false);
    }
  }

  return <section className="container staff-password-setup">
    <h1>Set your staff password</h1>
    <p>This one-time link expires after 30 minutes. Use a password with at least 12 characters.</p>
    {!token ? <p role="alert" className="live-patients-error">This setup link is missing its token.</p> :
      <form onSubmit={submit}>
        <label>New password<input type="password" autoComplete="new-password" minLength={12} maxLength={128} value={password} onChange={(event) => setPassword(event.target.value)} required /></label>
        <label>Confirm password<input type="password" autoComplete="new-password" value={confirm} onChange={(event) => setConfirm(event.target.value)} required /></label>
        {error && <p role="alert" className="live-patients-error">{error}</p>}
        <button type="submit" disabled={busy}>{busy ? "Saving…" : "Save password"}</button>
      </form>}
    <Link href="/login">Back to staff sign-in</Link>
  </section>;
}
