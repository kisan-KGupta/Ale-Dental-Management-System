"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import QRCode from "qrcode";

export function PatientPhoneLink({ id, number }: { id: string; number: string }) {
  const [busy, setBusy] = useState(false);
  const [qr, setQr] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (!qr) return;
    const timeout = window.setTimeout(() => setQr(""), 5 * 60_000);
    return () => window.clearTimeout(timeout);
  }, [qr]);

  async function manage(action: "issue" | "revoke") {
    const issue = action === "issue";
    if (!window.confirm(issue
      ? "Have you verified the identity of patient " + number + "? Show the code only to that patient. Linking a new phone replaces their previous phone."
      : "Disconnect Card ID access and cancel any pending setup for patient " + number + "?")) return;
    setBusy(true);
    setMessage("");
    setQr("");
    try {
      const response = await fetch("/api/patients/" + encodeURIComponent(id) + "/card-access", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Unable to update phone access.");
      if (issue) setQr(await QRCode.toDataURL("ALE-LINK:" + data.ticket, { width: 240, margin: 3 }));
      else setMessage("Card ID access disconnected. Mobile number sign-in is unchanged.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to update phone access.");
    } finally { setBusy(false); }
  }
  return <section className="prof-card qr-card-center no-print" style={{ gap: 14 }}>
    <h3>Link patient phone</h3>
    <p>Verify the patient in person. On their phone, enter {number} in Card ID, then tap Link this phone.</p>
    {qr && <>
      <Image unoptimized src={qr} width={220} height={220} alt="Private phone setup QR" />
      <p>Scan once within 5 minutes. Keep this QR private.</p>
    </>}
    <button type="button" className="cal-primary-btn" disabled={busy} onClick={() => qr ? setQr("") : void manage("issue")}>
      {qr ? "Hide QR" : "Show setup QR"}
    </button>
    <button type="button" className="cal-btn-secondary" disabled={busy} onClick={() => void manage("revoke")}>Disconnect phone</button>
    {message && <p role="status">{message}</p>}
  </section>;
}
