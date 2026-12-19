"use client";
import {formatDate} from "@/lib/dates";

import { useRouter } from "next/navigation";
import Link from "next/link";
import { Bell, RefreshCw, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { playNotificationSound } from "./notification-sound";
import "./appointment-requests.css";

export type WebsiteRequest = { doctorId: string | null; doctorName: string | null; id: string; reference: string; branchId: string; branchName: string; serviceId: string | null; serviceName: string; date: string; timePreference: string; name: string; phone: string; age?:number|null;address?:string|null;note: string | null; createdAt: string };

export function requestsChanged() { window.dispatchEvent(new Event("appointment-requests-changed")); }

function useRequests(branchId?: string) {
  const [data, setData] = useState<{ total: number; requests: WebsiteRequest[] }>({ total: 0, requests: [] });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [announcement, setAnnouncement] = useState("");
  const [revision, setRevision] = useState(0);
  const seen = useRef<Set<string> | null>(null);
  useEffect(() => {
    let active = true;
    let fetching = false;
    const controller = new AbortController();
    async function refresh() {
      if (fetching || document.visibilityState === "hidden") return;
      fetching = true;
      try {
        const response = await fetch(`/api/appointment-requests${branchId ? `?branchId=${encodeURIComponent(branchId)}` : ""}`, { cache: "no-store", signal: controller.signal });
        const body = await response.json();
        if (!response.ok) throw new Error(body.error || "Could not load website requests.");
        if (active) {
          if (seen.current) {
            const arrivals = body.requests.filter((item: WebsiteRequest) => !seen.current!.has(item.id));
            if (arrivals.length) {
              setAnnouncement("A new website appointment request has arrived. Review the pending queue.");
              for (const item of arrivals) playNotificationSound("appointment-" + item.id);
            }
          }
          seen.current = new Set(body.requests.map((item: WebsiteRequest) => item.id));
          setData(body); setError(""); setLoading(false);
        }
      } catch (cause) {
        if (active) { setError(cause instanceof Error ? cause.message : "Could not load requests."); setLoading(false); }
    } finally { fetching = false; }
    }
    void refresh();
    const timer = window.setInterval(() => void refresh(), 15000);
    const listener = () => void refresh();
    window.addEventListener("appointment-requests-changed", listener);
    document.addEventListener("visibilitychange", listener);
    return () => { active = false; controller.abort(); window.clearInterval(timer); window.removeEventListener("appointment-requests-changed", listener); document.removeEventListener("visibilitychange", listener); };
  }, [branchId, revision]);
  return { ...data, error, loading, announcement, dismiss: () => setAnnouncement(""), refresh: () => setRevision((value) => value + 1) };
}

export function AppointmentNotificationBell({ branchId }: { branchId?: string }) {
  const queue = useRequests(branchId);
  const [open, setOpen] = useState(false);
  const container = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    function close(event: PointerEvent) { if (!container.current?.contains(event.target as Node)) setOpen(false); }
    function escape(event: KeyboardEvent) { if (event.key === "Escape") { setOpen(false); button.current?.focus(); } }
    document.addEventListener("pointerdown", close); document.addEventListener("keydown", escape);
    return () => { document.removeEventListener("pointerdown", close); document.removeEventListener("keydown", escape); };
  }, [open]);
  return <div className="request-notifications" ref={container}>
    <button ref={button} type="button" className="request-bell" aria-label={`Appointment notifications${queue.loading ? ", loading" : `, ${queue.total} pending requests`}`} aria-expanded={open} onClick={() => setOpen(!open)}><Bell size={20} />{queue.total > 0 && <span>{queue.total > 99 ? "99+" : queue.total}</span>}</button>
    {!open && queue.announcement && <div className="request-toast" role="status"><span>{queue.announcement}</span><button type="button" aria-label="Dismiss appointment alert" onClick={queue.dismiss}><X size={16} /></button></div>}
    {open && <section className="request-popover" aria-label="Appointment notifications">
      <div className="request-popover-heading"><h2>Website requests</h2><button type="button" aria-label="Refresh appointment notifications" onClick={queue.refresh}><RefreshCw size={16} /></button></div>
      {queue.error ? <p role="alert">{queue.error}</p> : queue.loading ? <p>Loading requests…</p> : <>
        <p>{queue.total} pending staff review</p>
        {queue.requests.slice(0, 5).map((item) => <Link key={item.id} href={`/app/live-patients?branchId=${encodeURIComponent(item.branchId)}#website-requests`} onClick={() => setOpen(false)}><strong>{item.name}</strong><span>{item.branchName} · {formatDate(item.date)} · {item.timePreference}</span></Link>)}
        {!queue.total && <p>No requests waiting for review.</p>}
        <Link className="request-view-all" href="/app/live-patients#website-requests">Open request queue</Link>
      </>}
    </section>}
  </div>;
}

export function AppointmentRequestInbox({ branchId, reviewEnabled }: { branchId?: string; reviewEnabled?: boolean }) {
  const queue = useRequests(branchId);
  const [busy, setBusy] = useState("");
  const [actionError, setActionError] = useState("");
  const [notice, setNotice] = useState("");
  const [declining, setDeclining] = useState("");
  const router = useRouter();
  async function review(item: WebsiteRequest) {
    setBusy(item.id); setActionError("");
    try {
      const response = await fetch(`/api/appointment-requests/${item.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "review" }) });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || "Could not review request.");
      const params = new URLSearchParams({ branchId: item.branchId, requestId: item.id, patientId: body.patientId, date: item.date });
      router.push(`/app/live-appointments?${params}#appointment-booking-form`);
    } catch (error) { setActionError(error instanceof Error ? error.message : "Could not review request."); }
    finally { setBusy(""); }
  }
  async function decline(item: WebsiteRequest) {
    setBusy(item.id); setActionError("");
    try {
      const response = await fetch(`/api/appointment-requests/${item.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "decline" }) });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || "Could not decline request.");
      setNotice("Request declined. Contact the requester separately; no automatic message was sent."); setDeclining(""); requestsChanged(); queue.refresh();
    } catch (cause) { setActionError(cause instanceof Error ? cause.message : "Could not decline request."); }
    finally { setBusy(""); }
  }
  return <section className="request-inbox" id="website-requests" aria-label="Website appointment requests">
    <div className="request-inbox-heading"><div><span className="request-eyebrow">NEEDS STAFF REVIEW</span><h2>Website appointment requests <span>{queue.total}</span></h2><p>Confirm the patient and agree an available slot before booking. Contact the requester yourself; no SMS or email is sent.</p></div><button type="button" onClick={queue.refresh}><RefreshCw size={16} /> Refresh requests</button></div>
    {(queue.error || actionError) && <p className="request-error" role="alert">{actionError || queue.error}</p>}
    {notice && <p role="status">{notice}</p>}
    {queue.loading ? <p>Loading website requests…</p> : !queue.total ? <div className="request-empty"><Bell size={22} /><strong>All caught up</strong><p>New website requests will appear here. The notification count updates while this workspace is open.</p></div> : <div className="request-cards">{queue.requests.slice(0, reviewEnabled ? 100 : 4).map((item) => <article key={item.id}>
      <div className="request-card-title"><strong>{item.name}</strong><span>Pending</span></div>
      <p>{item.branchName} · {item.serviceName}{item.doctorName && " · " + item.doctorName}</p>
      <dl><dt>Preferred visit</dt><dd>{formatDate(item.date)} · {item.timePreference}</dd><dt>Contact</dt><dd>{item.phone}</dd><dt>Age</dt><dd>{item.age??"—"}</dd><dt>Address</dt><dd>{item.address||"—"}</dd>{item.note && <><dt>Problem</dt><dd>{item.note}</dd></>}</dl>
      <small>{item.reference}</small>
      <div className="request-card-actions">{reviewEnabled ? <button type="button" onClick={() => void review(item)} disabled={Boolean(busy)}>Review and book</button> : <Link href={`/app/live-patients?branchId=${encodeURIComponent(item.branchId)}#website-requests`}>Review request</Link>}
        {reviewEnabled && (declining === item.id ? <><button type="button" disabled={Boolean(busy)} onClick={() => void decline(item)}>Confirm decline</button><button type="button" onClick={() => setDeclining("")}>Keep request</button></> : <button type="button" className="request-decline" onClick={() => setDeclining(item.id)}>Decline</button>)}
      </div>
    </article>)}</div>}
    {queue.total > queue.requests.length && <p>Showing the newest 100 requests. Review these to reveal the remaining queue.</p>}
    {!reviewEnabled && queue.total > 4 && <Link href="/app/live-patients#website-requests">Review all {queue.total} requests</Link>}
  </section>;
}
