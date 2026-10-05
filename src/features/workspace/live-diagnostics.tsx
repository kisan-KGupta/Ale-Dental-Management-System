"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState, type FormEvent } from "react";

type TestRequest = { id: string; name: string; instructions: string | null; status: "REQUESTED" | "RESULT_PENDING" | "REVIEWED" | "CANCELLED"; requestedAt: string; author: { name: string }; result: { summary: string; recordedAt: string; author: { name: string } } | null };
type DocumentRecord = { id: string; name: string; type: string; notes: string | null; createdAt: string; author: { name: string }; storageKey: string | null };
type History = { visits: { id: string; visitDate: string }[]; notes: { id: string; title: string; diagnosis: string | null }[]; plans: { id: string; items: { id: string; procedure: string; status: string }[] }[]; prescriptions: { id: string; medicines: { name: string }[] }[]; followUps: { id: string; reason: string }[]; tests: TestRequest[]; documents: DocumentRecord[] };

export function LiveDiagnostics({ visitId, canWrite }: { visitId: string; canWrite: boolean }) {
  const router = useRouter();
  const [requests, setRequests] = useState<TestRequest[]>([]);
  const [documents, setDocuments] = useState<DocumentRecord[]>([]);
  const [history, setHistory] = useState<History | null>(null);
  const [testName, setTestName] = useState("");
  const [instructions, setInstructions] = useState("");
  const [documentName, setDocumentName] = useState("");
  const [documentType, setDocumentType] = useState("");
  const [documentNotes, setDocumentNotes] = useState("");
  const [results, setResults] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const refresh = useCallback(async () => {
    const query = `?visitId=${encodeURIComponent(visitId)}`;
    const responses = await Promise.all([fetch(`/api/test-requests${query}`, { cache: "no-store" }), fetch(`/api/clinical-documents${query}`, { cache: "no-store" }), fetch(`/api/clinical-history${query}`, { cache: "no-store" })]);
    if (responses.some((response) => response.status === 401)) { router.replace("/login"); return; }
    const bodies = await Promise.all(responses.map((response) => response.json())) as [{ requests?: TestRequest[]; error?: string }, { documents?: DocumentRecord[]; error?: string }, History & { error?: string }];
    const failed = responses.findIndex((response) => !response.ok);
    if (failed !== -1) throw new Error(bodies[failed].error ?? "Clinical records could not be loaded.");
    setRequests(bodies[0].requests ?? []); setDocuments(bodies[1].documents ?? []); setHistory(bodies[2]);
  }, [visitId, router]);

  useEffect(() => {
    let active = true;
    void Promise.resolve().then(() => refresh()).catch((cause) => { if (active) setError(cause instanceof Error ? cause.message : "Clinical records could not be loaded."); }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [refresh]);

  async function send(path: string, method: "POST" | "PATCH", payload: object, success: string) {
    setSaving(true); setError(""); setNotice("");
    try {
      const response = await fetch(path, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      if (response.status === 401) { router.replace("/login"); return false; }
      const body = await response.json() as { error?: string };
      if (!response.ok) throw new Error(body.error ?? "Clinical record could not be saved.");
      await refresh(); setNotice(success); return true;
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Clinical record could not be saved."); return false; }
    finally { setSaving(false); }
  }

  function saveTest(event: FormEvent<HTMLFormElement>) { event.preventDefault(); void send("/api/test-requests", "POST", { visitId, name: testName, instructions }, "Test request saved.").then((saved) => { if (saved) { setTestName(""); setInstructions(""); } }); }
  function saveDocument(event: FormEvent<HTMLFormElement>) { event.preventDefault(); void send("/api/clinical-documents", "POST", { visitId, name: documentName, type: documentType, notes: documentNotes }, "Document metadata saved.").then((saved) => { if (saved) { setDocumentName(""); setDocumentType(""); setDocumentNotes(""); } }); }

  return <>
    <section className="live-clinical-workspace" aria-label="Test requests and results">
      <h3>Test requests and results</h3>
      {error && <p className="live-patients-error" role="alert">{error}</p>}
      {notice && <p className="live-patients-notice" role="status">{notice}</p>}
      {canWrite && <form onSubmit={saveTest}><label>Test name<input required maxLength={500} value={testName} onChange={(event) => setTestName(event.target.value)} /></label><label>Instructions (optional)<textarea maxLength={4000} value={instructions} onChange={(event) => setInstructions(event.target.value)} /></label><button type="submit" disabled={saving}>Save test request</button></form>}
      {loading ? <p>Loading tests…</p> : requests.length ? requests.map((item) => <article className="live-clinical-note" key={item.id}><p><strong>{item.name}</strong> · {item.status.replace("_", " ")} · Requested by {item.author.name}</p>{item.instructions && <p>{item.instructions}</p>}{item.result && <p><strong>Result:</strong> {item.result.summary} · Recorded by {item.result.author.name}</p>}{canWrite && item.status === "REQUESTED" && <button type="button" disabled={saving} onClick={() => void send(`/api/test-requests/${item.id}`, "PATCH", { status: "RESULT_PENDING" }, "Test marked pending.")}>Mark result pending</button>}{canWrite && (item.status === "REQUESTED" || item.status === "RESULT_PENDING") && <><label>Result for {item.name}<textarea maxLength={10000} value={results[item.id] ?? ""} onChange={(event) => setResults((current) => ({ ...current, [item.id]: event.target.value }))} /></label><button type="button" disabled={saving || !(results[item.id] ?? "").trim()} onClick={() => void send(`/api/test-requests/${item.id}/result`, "POST", { summary: results[item.id] }, "Test result recorded.")}>Record result</button><button type="button" disabled={saving} onClick={() => void send(`/api/test-requests/${item.id}`, "PATCH", { status: "CANCELLED" }, "Test request cancelled.")}>Cancel request</button></>}</article>) : <p>No test requests for this visit.</p>}
    </section>
    <section className="live-clinical-workspace" aria-label="Clinical documents"><h3>Clinical documents</h3><p>Metadata only. Private file storage is not configured; no file is uploaded or available to download.</p>
      {canWrite && <form onSubmit={saveDocument}><label>Document name<input required maxLength={500} value={documentName} onChange={(event) => setDocumentName(event.target.value)} /></label><label>Document type<input required maxLength={100} value={documentType} onChange={(event) => setDocumentType(event.target.value)} /></label><label>Notes (optional)<textarea maxLength={4000} value={documentNotes} onChange={(event) => setDocumentNotes(event.target.value)} /></label><button type="submit" disabled={saving}>Register document metadata</button></form>}
      {loading ? <p>Loading documents…</p> : documents.length ? documents.map((item) => <article className="live-clinical-note" key={item.id}><p><strong>{item.name}</strong> · {item.type} · Registered by {item.author.name}</p>{item.notes && <p>{item.notes}</p>}<p>File: {item.storageKey ? "Private reference recorded" : "Not uploaded"}</p></article>) : <p>No document metadata for this visit.</p>}
    </section>
    <section className="live-clinical-workspace" aria-label="Clinical history"><h3>Clinical history at this branch</h3>{loading ? <p>Loading history…</p> : history ? <><p>{history.visits.length} visits · {history.notes.length} notes · {history.plans.length} plans · {history.prescriptions.length} prescriptions · {history.followUps.length} follow-ups · {history.tests.length} tests · {history.documents.length} documents</p><ul className="live-treatment-items">{history.visits.map((item) => <li key={`v-${item.id}`}>Visit · {item.visitDate.slice(0, 10)}</li>)}{history.notes.map((item) => <li key={`n-${item.id}`}>Note · {item.title}{item.diagnosis ? ` · Diagnosis: ${item.diagnosis}` : ""}</li>)}{history.plans.flatMap((plan) => plan.items.map((item) => <li key={`p-${item.id}`}>Procedure · {item.procedure} · {item.status}</li>))}{history.prescriptions.map((item) => <li key={`rx-${item.id}`}>Prescription · {item.medicines.map((medicine) => medicine.name).join(", ")}</li>)}{history.followUps.map((item) => <li key={`f-${item.id}`}>Follow-up · {item.reason}</li>)}{history.tests.map((item) => <li key={`t-${item.id}`}>Test · {item.name} · {item.status}{item.result ? ` · ${item.result.summary}` : ""}</li>)}{history.documents.map((item) => <li key={`d-${item.id}`}>Document metadata · {item.name}</li>)}</ul></> : <p>Clinical history unavailable.</p>}</section>
  </>;
}
