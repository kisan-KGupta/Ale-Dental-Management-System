"use client";
import { ProfilePdf } from "./profile-pdf";
import { useState, type ChangeEvent, type FormEvent } from "react";
import Image from "next/image";
import type { Portfolio } from "@/server/operations/store";
import "./operations.css";

type Entity = { id: string; name: string; subtitle: string; canEdit: boolean; portfolio: Portfolio };
function PortfolioCard({ kind, entity }: { kind: "branch" | "doctor"; entity: Entity }) {
  const [portfolio, setPortfolio] = useState(entity.portfolio);
  const [saved, setSaved] = useState(entity.portfolio);
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState("");
  async function choosePhoto(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 700000) { setFeedback("Choose a JPEG, PNG or WebP photo under 700 KB."); return; }
    const reader = new FileReader();
    reader.onload = () => setPortfolio((current) => ({ ...current, photo: String(reader.result || "") }));
    reader.readAsDataURL(file);
  }
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setFeedback("");
    try {
      const response = await fetch("/api/operations/portfolio", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ kind, id: entity.id, ...portfolio }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Portfolio could not be saved.");
      setPortfolio(data.portfolio); setSaved(data.portfolio); setEditing(false); setFeedback("Portfolio saved.");
    } catch (error) { setFeedback(error instanceof Error ? error.message : "Portfolio could not be saved."); }
    finally { setBusy(false); }
  }
  return <article className="operations-card portfolio-card">
    <header className="portfolio-identity">
      {saved.photo ? <Image unoptimized src={saved.photo} alt="" width={56} height={56} /> : <span className="portfolio-initials" aria-hidden="true">{entity.name.replace(/^Dr\.?\s+/i, "").split(/\s+/).slice(0, 2).map(word => word[0]).join("")}</span>}
      <div><h3>{entity.name}</h3><p>{entity.subtitle}</p></div>
    </header>
    {saved.description && <p>{saved.description}</p>}
    {saved.services && <p><strong>Services and interests</strong><br />{saved.services}</p>}
    <div className="portfolio-actions"><ProfilePdf title={entity.name} fields={[["Profile",kind],["Location / role",entity.subtitle],["About",saved.description],["Services",saved.services]]} />
      {entity.canEdit && <button type="button" aria-expanded={editing} onClick={() => { setPortfolio(saved); setEditing(!editing); }}>{editing ? "Close editor" : "Edit portfolio"}</button>}
    </div>
    {feedback && <p role="status">{feedback}</p>}
    {editing && <form className="portfolio-editor" onSubmit={(event) => void save(event)}>{kind === "doctor" && <p>The clinic website displays this profile.</p>}<label>About<textarea value={portfolio.description} maxLength={2000} rows={4} onChange={(event) => setPortfolio((current) => ({ ...current, description: event.target.value }))} /></label><label>Services / interests<textarea value={portfolio.services} maxLength={1000} rows={2} onChange={(event) => setPortfolio((current) => ({ ...current, services: event.target.value }))} /></label><label>Upload photo<input type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => void choosePhoto(event)} /></label>{portfolio.photo && <button type="button" onClick={() => setPortfolio((current) => ({ ...current, photo: "" }))}>Remove photo</button>}<button className="operations-primary" disabled={busy}>{busy ? "Saving…" : "Save portfolio"}</button></form>}
  </article>;
}
export function PortfolioWorkspace({ branches, doctors }: { branches: Entity[]; doctors: Entity[] }) {
  return <div className="operations-stack"><section><h2>Branch portfolios</h2><div className="portfolio-grid">{branches.map((branch) => <PortfolioCard key={branch.id} kind="branch" entity={branch} />)}</div></section><section><h2>Doctor portfolios</h2><div className="portfolio-grid">{doctors.map((doctor) => <PortfolioCard key={doctor.id} kind="doctor" entity={doctor} />)}</div></section></div>;
}
