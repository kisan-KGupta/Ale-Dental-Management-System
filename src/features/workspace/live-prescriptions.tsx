"use client";
import {formatDate as displayBs} from "@/lib/dates";


import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { LivePrintSheet } from "./live-print";

type Medicine = { name: string; dosage: string; frequency: string; duration: string; instructions: string };
type Prescription = { id: string; doctorName: string; authorName: string; date: string; notes: string | null; medicines: Medicine[] };
const blank = (): Medicine => ({ name: "", dosage: "", frequency: "", duration: "", instructions: "" });

type VisitPrintContext = { branchName: string; patientName: string; patientNumber: string; date: string };

export function LivePrescriptions({ visitId, canPrescribe, visit }: { visitId: string; canPrescribe: boolean; visit: VisitPrintContext }) {
  const router = useRouter();
  const [prescriptions, setPrescriptions] = useState<Prescription[]>([]);
  const [history, setHistory] = useState<Prescription[]>([]);
  const [medicines, setMedicines] = useState<Medicine[]>([blank()]);
  const [notes, setNotes] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [printId, setPrintId] = useState("");

  useEffect(() => {
    let active = true;
    fetch(`/api/prescriptions?visitId=${encodeURIComponent(visitId)}`, { cache: "no-store" })
      .then(async (response) => {
        if (response.status === 401) { router.replace("/login"); return null; }
        const body = await response.json() as { prescriptions?: Prescription[]; history?: Prescription[]; error?: string };
        if (!response.ok) throw new Error(body.error ?? "Prescriptions could not be loaded.");
        return body;
      })
      .then((body) => { if (active && body) { setPrescriptions(body.prescriptions ?? []); setHistory(body.history ?? []); } })
      .catch((cause) => { if (active) setError(cause instanceof Error ? cause.message : "Prescriptions could not be loaded."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [visitId, router]);

  function changeMedicine(index: number, key: keyof Medicine, value: string) {
    setMedicines((current) => current.map((medicine, at) => at === index ? { ...medicine, [key]: value } : medicine));
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setSaving(true); setError(""); setNotice("");
    try {
      const response = await fetch("/api/prescriptions", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ visitId, notes, medicines }),
      });
      if (response.status === 401) { router.replace("/login"); return; }
      const body = await response.json() as { prescription?: Prescription; error?: string };
      if (!response.ok || !body.prescription) throw new Error(body.error ?? "Prescription could not be saved.");
      setPrescriptions((current) => [body.prescription!, ...current]);
      setMedicines([blank()]); setNotes(""); setNotice("Prescription saved.");
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Prescription could not be saved."); }
    finally { setSaving(false); }
  }

  const printable = prescriptions.find((item) => item.id === printId);
  const render = (prescription: Prescription, currentVisit: boolean) => <article className="live-clinical-note" key={prescription.id}>
    <p><strong>{displayBs(prescription.date)}</strong> · Dentist {prescription.doctorName} · Recorded by {prescription.authorName}</p>
    <ol className="live-treatment-items">{prescription.medicines.map((medicine, index) => <li key={`${prescription.id}-${index}`}>
      <strong>{medicine.name}</strong> · {medicine.dosage} · {medicine.frequency} · {medicine.duration}
      {medicine.instructions && <p>{medicine.instructions}</p>}
    </li>)}</ol>
    {prescription.notes && <p>{prescription.notes}</p>}
    {currentVisit && <button type="button" onClick={() => setPrintId(prescription.id)}>Preview prescription print</button>}
  </article>;

  return <section className="live-clinical-workspace" aria-label="Prescriptions">
    <h3>Prescriptions</h3>
    {error && <p className="live-patients-error" role="alert">{error}</p>}
    {notice && <p className="live-patients-notice" role="status">{notice}</p>}
    {canPrescribe && <form onSubmit={(event) => void save(event)}>
      {medicines.map((medicine, index) => <fieldset className="live-prescription-medicine" key={index}>
        <legend>Medicine {index + 1}</legend>
        <label>Medicine name<input required maxLength={500} value={medicine.name} onChange={(event) => changeMedicine(index, "name", event.target.value)} /></label>
        <label>Dosage<input required maxLength={500} value={medicine.dosage} onChange={(event) => changeMedicine(index, "dosage", event.target.value)} /></label>
        <label>Frequency<input required maxLength={500} value={medicine.frequency} onChange={(event) => changeMedicine(index, "frequency", event.target.value)} /></label>
        <label>Duration<input required maxLength={500} value={medicine.duration} onChange={(event) => changeMedicine(index, "duration", event.target.value)} /></label>
        <label>Medicine instructions (optional)<textarea maxLength={2000} value={medicine.instructions} onChange={(event) => changeMedicine(index, "instructions", event.target.value)} /></label>
        {medicines.length > 1 && <button type="button" onClick={() => setMedicines((current) => current.filter((_, at) => at !== index))}>Remove medicine {index + 1}</button>}
      </fieldset>)}
      <button type="button" disabled={medicines.length >= 20} onClick={() => setMedicines((current) => [...current, blank()])}>Add another medicine</button>
      <label>General instructions (optional)<textarea maxLength={4000} value={notes} onChange={(event) => setNotes(event.target.value)} /></label>
      <button type="submit" disabled={saving}>{saving ? "Saving…" : "Save prescription"}</button>
    </form>}
    <h4>This visit</h4>
    {loading ? <p>Loading prescriptions…</p> : prescriptions.length ? prescriptions.map((item) => render(item, true)) : <p>No prescription saved for this visit.</p>}
    <h4>Previous prescriptions at this branch</h4>
    {!loading && (history.length ? history.map((item) => render(item, false)) : <p>No previous prescriptions available.</p>)}
    {printable && <LivePrintSheet title="Prescription" branch={visit.branchName} onClose={() => setPrintId("")}>
      <dl className="live-print-details"><dt>Patient</dt><dd>{visit.patientNumber} · {visit.patientName}</dd><dt>Visit date</dt><dd>{displayBs(visit.date)}</dd><dt>Prescription date</dt><dd>{displayBs(printable.date)}</dd><dt>Visit reference</dt><dd>{visitId}</dd><dt>Prescriber / dentist</dt><dd>{printable.doctorName}</dd><dt>Recorded by</dt><dd>{printable.authorName}</dd></dl>
      <table><thead><tr><th>Medicine</th><th>Dosage</th><th>Frequency</th><th>Duration</th><th>Instructions</th></tr></thead><tbody>{printable.medicines.map((medicine, index) => <tr key={index}><td>{medicine.name}</td><td>{medicine.dosage}</td><td>{medicine.frequency}</td><td>{medicine.duration}</td><td>{medicine.instructions || "—"}</td></tr>)}</tbody></table>
      {printable.notes && <p><strong>Clinical instructions / note:</strong> {printable.notes}</p>}
      <p>Prescriber review and signing policy pending clinic approval.</p>
    </LivePrintSheet>}
  </section>;
}
