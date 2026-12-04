"use client";
import { useEffect, useRef, useState } from "react";
import { TOOTH_REGIONS, validToothNumber, type ToothNumbering } from "@/lib/tooth-scope";
import "./tooth-scope-picker.css";

const rows = [
  { label: "Upper · patient right", teeth: [18,17,16,15,14,13,12,11] },
  { label: "Upper · patient left", teeth: [21,22,23,24,25,26,27,28] },
  { label: "Lower · patient right", teeth: [48,47,46,45,44,43,42,41] },
  { label: "Lower · patient left", teeth: [31,32,33,34,35,36,37,38] },
];

export function ToothScopePicker({ value, onChange, error }: { value: string; onChange: (value: string, error: string | null) => void; error: string | null }) {
  const [open, setOpen] = useState(false);
  const [system, setSystem] = useState<ToothNumbering>("FDI");
  const [number, setNumber] = useState("");
  const root = useRef<HTMLDivElement>(null);
  const summary = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent) => { if (!root.current?.contains(event.target as Node)) setOpen(false); };
    const escape = (event: KeyboardEvent) => { if (event.key === "Escape") { setOpen(false); summary.current?.focus(); } };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => { document.removeEventListener("pointerdown", outside); document.removeEventListener("keydown", escape); };
  }, [open]);
  const choose = (scope: string) => { onChange(scope, null); setOpen(false); };
  const manual = (raw: string, mode = system) => {
    setNumber(raw);
    if (!raw.trim()) { onChange("", null); return; }
    const normalized = raw.trim().toUpperCase();
    onChange(`${mode} ${normalized}`, validToothNumber(mode, normalized) ? null : `Enter a valid ${mode} tooth number.`);
  };
  return <div className="tooth-scope-picker" ref={root}>
    <label htmlFor="billing-tooth-manual">Tooth / area (optional)</label>
    <button className="tooth-scope-summary" ref={summary} type="button" aria-expanded={open} aria-controls="billing-tooth-panel" onClick={() => setOpen((current) => !current)}>{value || "Choose tooth or mouth area"} <span aria-hidden="true">▾</span></button>
    {open && <div className="tooth-scope-panel" id="billing-tooth-panel">
      <div className="tooth-region-buttons" aria-label="Mouth area">{TOOTH_REGIONS.map((region) => <button type="button" key={region} aria-pressed={value === region} onClick={() => choose(region)}>{region}</button>)}</div>
      <div className="tooth-chart" aria-label="Permanent teeth FDI chart"><p>Permanent teeth · FDI chart</p>{rows.map((row) => <div className="tooth-chart-row" key={row.label}><span>{row.label}</span><div>{row.teeth.map((tooth) => <button type="button" key={tooth} aria-label={`${row.label}, tooth ${tooth}`} aria-pressed={value === `FDI ${tooth}`} onClick={() => choose(`FDI ${tooth}`)}>{tooth}</button>)}</div></div>)}</div>
      <div className="tooth-manual"><label htmlFor="billing-tooth-system">Numbering system<select id="billing-tooth-system" value={system} onChange={(event) => { const next = event.target.value as ToothNumbering; setSystem(next); if (number) manual(number, next); }}><option value="FDI">FDI / ISO</option><option value="Universal">Universal</option></select></label><label htmlFor="billing-tooth-manual">Enter tooth number<input id="billing-tooth-manual" value={number} maxLength={2} inputMode={system === "FDI" ? "numeric" : "text"} placeholder={system === "FDI" ? "e.g. 16 or 55" : "1–32 or A–T"} onChange={(event) => manual(event.target.value)} /></label></div>
      <p className="tooth-help">Chart uses FDI numbers. Select Universal for a manually entered Universal tooth number.</p>
      <button className="tooth-clear" type="button" onClick={() => { setNumber(""); choose(""); }}>Clear area</button>
    </div>}
    {error && <p className="field-inline-error" role="alert">{error}</p>}
  </div>;
}
