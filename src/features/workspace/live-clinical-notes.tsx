"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";

type Note = {
  id: string; visitId: string; authorName: string; createdAt: string;
  chiefComplaint: string | null; clinicalFindings: string | null;
  diagnosis: string | null; noteText: string;
};

export function LiveClinicalNotes({ visitId, canWrite }: { visitId: string; canWrite: boolean }) {
  const router = useRouter();
  const [notes, setNotes] = useState<Note[]>([]);
  const [history, setHistory] = useState<Note[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [chiefComplaint, setChiefComplaint] = useState("");
  const [clinicalFindings, setClinicalFindings] = useState("");
  const [diagnosis, setDiagnosis] = useState("");
  const [noteText, setNoteText] = useState("");

  useEffect(() => {
    let active = true;
    fetch(`/api/clinical-notes?visitId=${encodeURIComponent(visitId)}`, { cache: "no-store" })
      .then(async (response) => {
        if (response.status === 401) { router.replace("/login"); return null; }
        const body = await response.json() as { notes?: Note[]; history?: Note[]; error?: string };
        if (!response.ok) throw new Error(body.error ?? "Clinical records could not be loaded.");
        return body;
      })
      .then((body) => { if (active && body) { setNotes(body.notes ?? []); setHistory(body.history ?? []); } })
      .catch((cause) => { if (active) setError(cause instanceof Error ? cause.message : "Clinical records could not be loaded."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [visitId, router]);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setSaving(true); setError(""); setNotice("");
    try {
      const response = await fetch("/api/clinical-notes", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ visitId, chiefComplaint, clinicalFindings, diagnosis, noteText }),
      });
      if (response.status === 401) { router.replace("/login"); return; }
      const body = await response.json() as { note?: Note; error?: string };
      if (!response.ok || !body.note) throw new Error(body.error ?? "Clinical note could not be saved.");
      setNotes((current) => [body.note!, ...current]);
      setChiefComplaint(""); setClinicalFindings(""); setDiagnosis(""); setNoteText("");
      setNotice("Clinical note saved.");
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Clinical note could not be saved."); }
    finally { setSaving(false); }
  }

  const renderNote = (note: Note) => <article className="live-clinical-note" key={note.id}>
    <p><strong>{note.authorName}</strong> · {new Date(note.createdAt).toLocaleString("en-NP", { timeZone: "Asia/Kathmandu" })}</p>
    <dl><dt>Chief complaint</dt><dd>{note.chiefComplaint}</dd><dt>Findings</dt><dd>{note.clinicalFindings}</dd>
      <dt>Diagnosis</dt><dd>{note.diagnosis}</dd><dt>Clinical note</dt><dd>{note.noteText}</dd></dl>
  </article>;

  return <section className="live-clinical-workspace" aria-label="Clinical documentation">
    <h3>Clinical documentation</h3>
    {error && <p className="live-patients-error" role="alert">{error}</p>}
    {notice && <p className="live-patients-notice" role="status">{notice}</p>}
    {canWrite && <form onSubmit={(event) => void save(event)}>
      <label>Chief complaint<textarea required maxLength={4000} value={chiefComplaint} onChange={(event) => setChiefComplaint(event.target.value)} /></label>
      <label>Clinical findings<textarea required maxLength={4000} value={clinicalFindings} onChange={(event) => setClinicalFindings(event.target.value)} /></label>
      <label>Diagnosis<textarea required maxLength={4000} value={diagnosis} onChange={(event) => setDiagnosis(event.target.value)} /></label>
      <label>Dentist clinical note<textarea required maxLength={4000} value={noteText} onChange={(event) => setNoteText(event.target.value)} /></label>
      <button type="submit" disabled={saving}>{saving ? "Saving…" : "Save clinical note"}</button>
    </form>}
    <h4>This visit</h4>
    {loading ? <p>Loading clinical records…</p> : notes.length ? notes.map(renderNote) : <p>No clinical notes saved for this visit.</p>}
    <h4>Previous records at this branch</h4>
    {!loading && (history.length ? history.map(renderNote) : <p>No previous clinical records available.</p>)}
  </section>;
}
