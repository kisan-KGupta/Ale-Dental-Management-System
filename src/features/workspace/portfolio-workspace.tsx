"use client";

import Image from "next/image";
import Link from "next/link";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft, Building2, CalendarDays, ChevronRight, ExternalLink, KeyRound, MapPin,
  Pencil, Search, Stethoscope, UserPlus, Users,
} from "lucide-react";
import { ProfilePdf } from "./profile-pdf";
import { DirectoryForm, LoginForm, PortfolioForm, type Clinic, type Doctor, type Invite, type Login } from "./portfolio-forms";
import "./portfolio-workspace.css";

type Item = Doctor | Clinic;
type Props = { branches: Clinic[]; doctors: Doctor[]; availableAccounts: Login[]; manage: boolean; scope: string | null };
type Modal = { kind: "login"; doctor: Invite } | { kind: "directory"; doctor?: Doctor } | { kind: "portfolio"; item: Item };

function Avatar({ item, large = false }: { item: Item; large?: boolean }) {
  const size = large ? 96 : 44;
  return <span aria-hidden="true" className={"pf-avatar" + (large ? " pf-large" : "")}>
    {item.portfolio.photo ? <Image unoptimized alt="" src={item.portfolio.photo} width={size} height={size} /> :
      "code" in item ? <Building2 size={large ? 40 : 20} /> :
      item.name.replace(/^Dr\.?\s+/i, "").split(/\s+/).slice(0, 2).map(word => word[0]).join("").toUpperCase()}
  </span>;
}

function details(item: Item): [string, string][] {
  const p = item.portfolio;
  const fields: [string, string | null | undefined][] = "code" in item ? [
    ["Branch code", item.code], ["Phone", item.phone], ["Opening days", p.availableDays],
    ["Opening hours", p.consultationHours], ["Languages", p.languages],
  ] : [
    ["Graduation", item.qualifications], ["Post Graduation", item.postGraduation],
    ["NMC No.", item.licenseNumber], ["Experience", p.experience],
    ["Available days", p.availableDays], ["Consultation hours", p.consultationHours],
    ["Languages", p.languages], ["Contact", item.contact],
  ];
  return fields.filter((field): field is [string, string] => Boolean(field[1]));
}

export function PortfolioWorkspace({ branches, doctors, manage, availableAccounts, scope }: Props) {
  const router = useRouter();
  const [refreshing, startTransition] = useTransition();
  const [tab, setTab] = useState<"doctors" | "branches">(!doctors.length ? "branches" : "doctors");
  const [selection, setSelection] = useState("");
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("");
  const [modal, setModal] = useState<Modal | null>(null);
  const [notice, setNotice] = useState("");
  const clinics = branches.filter(b => !scope || b.id === scope);
  const assigned = (d: Doctor) => branches.filter(b => d.branchIds.includes(b.id));
  const location = (d: Doctor) => assigned(d).map(b => b.label).join(" / ") || "Unassigned";
  const visible = (d: Doctor) => d.active && d.portfolio.showOnWebsite !== false && assigned(d).some(b => b.publicListed);
  const bookable = (d: Doctor) => visible(d) && d.appointmentEligible && d.consultationAvailable && Boolean(d.staffProfileId)
    && d.status !== "Inactive" && (!d.accountBranch || assigned(d).some(b => b.id === d.accountBranch && b.publicListed));
  const isDoctors = tab === "doctors";
  const items: Item[] = isDoctors ? doctors : clinics;
  const matches = items.filter(item => {
    const term = query.trim().toLowerCase();
    if ("code" in item) return [item.label, item.code, item.address, item.portfolio.services].join(" ").toLowerCase().includes(term);
    if (filter === "booking" && !bookable(item)) return false;
    if (filter === "unassigned" && item.branchIds.length) return false;
    if (filter === "pending" && item.status !== "Setup pending" && item.status !== "Link needed") return false;
    if (filter === "missing" && item.status !== "No login") return false;
    return [item.name, item.specialty, item.licenseNumber, item.email, item.portfolio.services, location(item)].join(" ").toLowerCase().includes(term);
  });
  const item = matches.find(i => i.id === selection) ?? matches[0];
  const doctor = item && "branchIds" in item ? item : null;
  const team = item && !doctor ? doctors.filter(d => d.branchIds.includes(item.id) && d.active) : [];
  const facts = item ? details(item) : [];
  const address = item && ("code" in item ? item.address || item.label : location(item));
  const close = () => setModal(null);
  function browse(next: typeof tab, id = "") {
    setTab(next); setSelection(id); setQuery(""); setFilter(""); setNotice("");
  }
  function refresh(message: string) {
    setNotice(message);
    startTransition(() => router.refresh());
  }
  function open(item: Item) {
    setNotice(""); setSelection(item.id);
  }
  return <div className={"pf-workspace" + (selection && item ? " pf-selected" : "")}>
    <div className="pf-bar">
      <div className="pf-tabs" role="group" aria-label="Portfolio type">
        <button aria-pressed={isDoctors} onClick={() => browse("doctors")}><Stethoscope size={17} />Doctors <span>{doctors.length}</span></button>
        <button aria-pressed={!isDoctors} onClick={() => browse("branches")}><Building2 size={17} />Branches <span>{clinics.length}</span></button>
      </div>
      {manage && <button className="pf-primary" onClick={() => setModal({ kind: "directory" })}><UserPlus size={16} />Add doctor</button>}
    </div>
    {notice && <p className="pf-notice" role="status">{notice}</p>}
    <div className="pf-layout" aria-busy={refreshing}>
      <section className="pf-list" aria-label={isDoctors ? "Doctor list" : "Branch list"}>
        <div className="pf-search">
          <div><Search size={17} /><input aria-label="Search portfolios" type="search" placeholder={isDoctors ? "Name, clinic, service or NMC no." : "Search branches"}
            value={query} onChange={e => { setQuery(e.target.value); setSelection(""); setNotice(""); }} /></div>
          {isDoctors && <select aria-label="Filter doctors" value={filter} onChange={e => { setFilter(e.target.value); setSelection(""); setNotice(""); }}>
            <option value="">All doctors</option>
            <option value="booking">Online booking open</option>
            {manage && <>
              <option value="missing">Needs a login</option><option value="pending">Password setup incomplete</option>
              <option value="unassigned">No clinic assigned</option>
            </>}
          </select>}
        </div>
        <div className="pf-results">
          {matches.map(row => <button key={row.id} className="pf-row" aria-current={row.id === item.id} onClick={() => open(row)}>
            <Avatar item={row} />
            <span><strong>{row.name}</strong><small>{"code" in row ? row.address || row.code : row.specialty || location(row)}</small></span>
            <ChevronRight size={16} />
          </button>)}
          {!matches.length && <div className="pf-empty"><p>No matching {tab}.</p>
            {(filter || query) && <button onClick={() => browse(tab)}>Clear filters</button>}</div>}
        </div>
      </section>
      {item && <article className="pf-detail">
        <button className="pf-back" onClick={() => setSelection("")}><ArrowLeft size={16} />All {tab}</button>
        <div className="pf-hero">
          <Avatar item={item} large />
          <div className="pf-identity">
            <h2>{item.name}</h2>
            {doctor && <strong>{doctor.specialty || "Dental practitioner"}</strong>}
            <p><MapPin size={15} />{address}</p>
          </div>
          {item.canEdit && <button disabled={refreshing} onClick={() => setModal({ kind: "portfolio", item })}><Pencil size={15} />Edit portfolio</button>}
        </div>
        <div className="pf-content">
          {doctor && <div className="pf-status">
            <span data-on={visible(doctor)}>{visible(doctor) ? "On website" : "Off website"}</span>
            <span data-on={bookable(doctor)}>{bookable(doctor) ? "Booking open" : "Booking closed"}</span>
            {doctor.portfolio.verificationStatus === "VERIFIED" && doctor.licenseNumber && <span data-on="true">NMC verified</span>}
            {!doctor.active && <span>Inactive profile</span>}
          </div>}
          {doctor && manage && <section className="pf-access">
            <KeyRound size={20} />
            <div><strong>{doctor.status === "No login" ? "No doctor account yet" : "Doctor login · " + doctor.status}</strong>
              <p>{doctor.email || (doctor.active ? "Give this doctor access to one clinic." : "Review the directory profile before inviting.")}</p>
              {doctor.accountBranch && <small>{branches.find(b => b.id === doctor.accountBranch)?.label}</small>}
            </div>
            {doctor.status === "Active" || doctor.status === "Inactive" ?
              <Link href={"/app/live-staff" + (doctor.accountBranch ? "?branchId=" + encodeURIComponent(doctor.accountBranch) : "")}>Manage staff <ChevronRight size={14} /></Link> :
              <button className="pf-primary" disabled={refreshing || !doctor.active} onClick={() => setModal({ kind: "login", doctor })}>
                {doctor.email ? "Renew setup link" : "Create account"}
              </button>}
          </section>}
          <div className="pf-actions">
            {doctor && manage && <button disabled={refreshing} onClick={() => setModal({ kind: "directory", doctor })}><CalendarDays size={16} />Credentials &amp; booking</button>}
            {doctor && visible(doctor) && <Link target="_blank" rel="noopener" href={"/doctors/" + encodeURIComponent(doctor.id)}><ExternalLink size={15} />Public profile</Link>}
            <ProfilePdf title={item.name} fields={[[doctor ? "Clinic" : "Address", address], ["Designation", doctor?.specialty],
              ...facts, ["About", item.portfolio.description], ["Services", item.portfolio.services], ["Doctors", team.map(d => d.name).join(", ")]]} />
          </div>
          {!!facts.length && <dl>{facts.map(([name, value]) => <div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}</dl>}
          {item.portfolio.description && <section><h3>About</h3><p>{item.portfolio.description}</p></section>}
          {item.portfolio.services && <section><h3>{doctor ? "Specialization & services" : "Services & facilities"}</h3><p>{item.portfolio.services}</p></section>}
          {doctor && !facts.length && !item.portfolio.services && !item.portfolio.description &&
            <p>{item.canEdit ? "Edit the portfolio to add a photo, biography, services and consultation hours." : "No additional profile information yet."}</p>}
          {!doctor && <section><h3><Users size={17} />Clinic doctors ({team.length})</h3>
            <div className="pf-team">{team.map(d => <button key={d.id} onClick={() => browse("doctors", d.id)}><Avatar item={d} />{d.name}<ChevronRight size={14} /></button>)}</div>
            {!team.length && <p>No active doctors assigned.</p>}
          </section>}
        </div>
      </article>}
    </div>
    {modal?.kind === "portfolio" && <PortfolioForm item={modal.item} manage={manage} close={close} saved={() => { close(); browse(tab, modal.item.id); refresh("Portfolio saved."); }} />}
    {modal?.kind === "directory" && <DirectoryForm doctor={modal.doctor} branches={modal.doctor?.accountBranch ? branches : clinics} accounts={availableAccounts}
      initialBranch={scope || (!isDoctors ? item?.id : "") || ""} close={close} saved={(d, invite) => {
        browse("doctors", d.id);
        setModal(invite ? { kind: "login", doctor: d } : null);
        refresh("Doctor profile saved.");
      }} />}
    {modal?.kind === "login" && <LoginForm doctor={modal.doctor} branches={branches} close={close}
      onCreated={() => { browse("doctors", modal.doctor.id); refresh("Setup link created. The doctor can now set a password."); }} />}
  </div>;
}
