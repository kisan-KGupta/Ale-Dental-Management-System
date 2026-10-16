import Link from "next/link";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { AccessError, requireAccess } from "@/server/access/access";
import { Logo } from "@/components/brand/logo";
import "@/features/workspace/foundation.css";
export default async function LabPrintTemplate() {
  try { await requireAccess(await headers(), "lab.read"); }
  catch (error) { if (error instanceof AccessError && error.status === 401) redirect("/login"); if (error instanceof AccessError) return <main><h1>Access unavailable</h1></main>; throw error; }
  return <main className="foundation-content lab-template"><Link className="no-print" href="/app/live-lab">Back to lab</Link><Logo /><h1>Laboratory report layout</h1><p className="lab-template-mark">LAYOUT SAMPLE — NOT A PATIENT REPORT. Structured results, verification authority and final clinic branding require approval.</p>
    <p>Report number: __________ · Patient number: __________</p><p>Patient name: __________ · Age / gender: __________</p><p>Address: __________ · Referred by: __________</p><p>Collected date: __________ · Reported date: __________</p><h2>Department: __________</h2>
    <table><thead><tr>{["Test","Result","Flag","Unit","Ref. range","Method"].map(item => <th key={item}>{item}</th>)}</tr></thead><tbody><tr>{Array.from({length:6},(_,index)=><td key={index}>________</td>)}</tr></tbody></table>
    <p>Notes: __________________________________________________</p><p>Secure report QR area reserved. No public verification link is active.</p><div className="lab-template-footer"><p>Lab technician / verifier: __________</p><p>Printed on: __________ · Page 1</p></div>
  </main>;
}
