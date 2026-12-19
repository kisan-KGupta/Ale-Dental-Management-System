"use client";
import {formatDate as displayBs} from "@/lib/dates";
import {BsDate} from "@/components/bs-date";


import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { nepalToday } from "@/lib/dates";

type FollowUp = {
  id: string; date: string; reason: string; instructions: string | null;
  status: "SCHEDULED" | "COMPLETED" | "CANCELLED"; doctorName: string; authorName: string;
};

export function LiveFollowUps({ visitId, canWrite }: { visitId: string; canWrite: boolean }) {
  const router = useRouter();
  const [followUps, setFollowUps] = useState<FollowUp[]>([]);
  const [history, setHistory] = useState<FollowUp[]>([]);
  const [date, setDate] = useState(nepalToday());
  const [reason, setReason] = useState("");
  const [instructions, setInstructions] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let active = true;
    fetch(`/api/follow-ups?visitId=${encodeURIComponent(visitId)}`, { cache: "no-store" })
      .then(async (response) => {
        if (response.status === 401) { router.replace("/login"); return null; }
        const body = await response.json() as { followUps?: FollowUp[]; history?: FollowUp[]; error?: string };
        if (!response.ok) throw new Error(body.error ?? "Follow-ups could not be loaded.");
        return body;
      })
      .then((body) => { if (active && body) { setFollowUps(body.followUps ?? []); setHistory(body.history ?? []); } })
      .catch((cause) => { if (active) setError(cause instanceof Error ? cause.message : "Follow-ups could not be loaded."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [visitId, router]);

  async function send(path: string, method: "POST" | "PATCH", payload: object, success: string, created = false) {
    setSaving(true); setError(""); setNotice("");
    try {
      const response = await fetch(path, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      if (response.status === 401) { router.replace("/login"); return; }
      const body = await response.json() as { followUp?: FollowUp; error?: string };
      if (!response.ok || !body.followUp) throw new Error(body.error ?? "Follow-up could not be saved.");
      setFollowUps((current) => created ? [body.followUp!, ...current] : current.map((item) => item.id === body.followUp!.id ? body.followUp! : item));
      if (created) { setReason(""); setInstructions(""); }
      setNotice(success);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Follow-up could not be saved."); }
    finally { setSaving(false); }
  }

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void send("/api/follow-ups", "POST", { visitId, date, reason, instructions }, "Follow-up saved.", true);
  }

  const render = (followUp: FollowUp, historical = false) => <article className="live-clinical-note" key={followUp.id}>
    <p><strong>{displayBs(followUp.date)} · {followUp.status}</strong> · Dentist {followUp.doctorName} · Recorded by {followUp.authorName}</p>
    <p>{followUp.reason}</p>
    {followUp.instructions && <p>{followUp.instructions}</p>}
    {!historical && canWrite && followUp.status === "SCHEDULED" && <>
      <button type="button" disabled={saving} onClick={() => void send(`/api/follow-ups/${followUp.id}`, "PATCH", { status: "COMPLETED" }, "Follow-up completed.")}>Complete follow-up</button>
      <button type="button" disabled={saving} onClick={() => void send(`/api/follow-ups/${followUp.id}`, "PATCH", { status: "CANCELLED" }, "Follow-up cancelled.")}>Cancel follow-up</button>
    </>}
  </article>;

  return <section className="live-clinical-workspace" aria-label="Follow-ups">
    <h3>Follow-ups</h3>
    {error && <p className="live-patients-error" role="alert">{error}</p>}
    {notice && <p className="live-patients-notice" role="status">{notice}</p>}
    {canWrite && <form onSubmit={save}>
      <label>Follow-up date<BsDate required type="date" value={date} onChange={(event) => setDate(event.target.value)} /></label>
      <label>Reason<input required maxLength={500} value={reason} onChange={(event) => setReason(event.target.value)} /></label>
      <label>Instructions (optional)<textarea maxLength={4000} value={instructions} onChange={(event) => setInstructions(event.target.value)} /></label>
      <button type="submit" disabled={saving}>{saving ? "Saving…" : "Save follow-up"}</button>
    </form>}
    <h4>This visit</h4>
    {loading ? <p>Loading follow-ups…</p> : followUps.length ? followUps.map((item) => render(item)) : <p>No follow-up saved for this visit.</p>}
    <h4>Previous follow-ups at this branch</h4>
    {!loading && (history.length ? history.map((item) => render(item, true)) : <p>No previous follow-ups available.</p>)}
  </section>;
}
