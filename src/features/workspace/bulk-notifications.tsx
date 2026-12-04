"use client";
import { useState } from "react";
import "./operations.css";

type Patient = { id: string; name: string; patientNumber: string; phone: string | null };
const templates = {
  GENERAL: "Namaste {patient}, message from Ale Dental: ",
  APPOINTMENT_REMINDER: "Namaste {patient}, this is a reminder about your upcoming appointment at Ale Dental. Please contact your branch if you need to reschedule.",
  LAB_READY: "Namaste {patient}, your laboratory report is ready at Ale Dental. Please discuss the findings with your doctor.",
  BILL_RECEIPT: "Namaste {patient}, your Ale Dental invoice or receipt is available at reception.",
  PRESCRIPTION_READY: "Namaste {patient}, your prescription update is available from Ale Dental. Please follow your doctor's instructions.",
  FOLLOW_UP: "Namaste {patient}, this is a reminder about your scheduled follow-up at Ale Dental. Please contact your branch if you need to change the date.",
};
type Template = keyof typeof templates;

export function BulkNotifications({ patients, branchId, followUpPatient }: { followUpPatient?: string; patients: Patient[]; branchId: string }) {
  const [selected, setSelected] = useState<string[]>(followUpPatient ? [followUpPatient] : []);
  const [channel, setChannel] = useState<"SMS" | "WHATSAPP" | "EMAIL">("SMS");
  const [template, setTemplate] = useState<Template>(followUpPatient ? "FOLLOW_UP" : "GENERAL");
  const [message, setMessage] = useState(templates[template]);
  const [subject, setSubject] = useState("Message from Ale Dental");
  const [emails, setEmails] = useState<Record<string, string>>({});
  const [search, setSearch] = useState("");
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState("");
  const visible = patients.filter((patient) => `${patient.name} ${patient.patientNumber} ${patient.phone ?? ""}`.toLowerCase().includes(search.toLowerCase()));
  const toggle = (id: string) => setSelected((current) => current.includes(id) ? current.filter((item) => item !== id) : [...current, id]);
  async function send() {
    setBusy(true); setFeedback("");
    try {
      const response = await fetch("/api/patient-notifications/bulk", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ branchId, patientIds: selected, channel, templateType: template, subject, message, emailRecipients: emails }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Messages could not be recorded.");
      setFeedback(`${data.sent} ${channel} messages recorded${data.failed ? `, ${data.failed} failed` : ""}. Check the notification log for details.`);
      setSelected([]);
    } catch (error) { setFeedback(error instanceof Error ? error.message : "Messages could not be recorded."); }
    finally { setBusy(false); }
  }
  return <div className="operations-stack">
    <section className="operations-card"><h2>Bulk patient messages</h2><p>Choose registered patients, review a template, and record a separate message for each recipient. Delivery is simulated until a live gateway is connected and verified.</p>
      <div className="operations-grid">
        <label>Channel<select value={channel} onChange={(event) => setChannel(event.target.value as typeof channel)}><option>SMS</option><option>WHATSAPP</option><option>EMAIL</option></select></label>
        <label>Template<select aria-label="Template" value={template} onChange={(event) => { const next = event.target.value as Template; setTemplate(next); setMessage(templates[next]); }}><option value="GENERAL">General</option><option value="APPOINTMENT_REMINDER">Appointment reminder</option><option value="LAB_READY">Lab report ready</option><option value="BILL_RECEIPT">Bill or receipt</option><option value="PRESCRIPTION_READY">Prescription ready</option><option value="FOLLOW_UP">Follow-up</option></select></label>
      </div>
      {channel === "EMAIL" && <label>Email subject<input value={subject} maxLength={200} onChange={(event) => setSubject(event.target.value)} /></label>}
      <label>Message<textarea required value={message} maxLength={2000} rows={4} onChange={(event) => setMessage(event.target.value)} /></label>
      <small>Use {"{patient}"} to insert each patient&apos;s name. {message.length}/2000 characters.</small>
    </section>
    <section className="operations-card"><div className="operations-title"><h2>Recipients ({selected.length} selected)</h2><label>Search patients<input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Name, ID or phone" /></label></div>
      <div className="operations-table-wrap"><table><thead><tr><th>Select</th><th>Patient</th><th>Contact</th></tr></thead><tbody>{visible.map((patient) => <tr key={patient.id}><td><input type="checkbox" aria-label={`Select ${patient.name}`} checked={selected.includes(patient.id)} onChange={() => toggle(patient.id)} /></td><td>{patient.name}<small>{patient.patientNumber}</small></td><td>{channel === "EMAIL" ? <input type="email" aria-label={`Email for ${patient.name}`} placeholder="Email address" value={emails[patient.id] || ""} onChange={(event) => setEmails((current) => ({ ...current, [patient.id]: event.target.value }))} /> : patient.phone || "No phone recorded"}</td></tr>)}</tbody></table></div>
      {feedback && <p role="status">{feedback}</p>}
      <button className="operations-primary" type="button" disabled={busy || !branchId || !selected.length || !message.trim()} onClick={() => void send()}>{busy ? "Recording…" : `Send to ${selected.length} selected`}</button>
    </section>
  </div>;
}
