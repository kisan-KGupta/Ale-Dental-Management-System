"use client";

import type { ReactNode } from "react";
import "./live-print.css";

export function LivePrintSheet({ title, branch, children, onClose }: {
  title: string;
  branch: string;
  children: ReactNode;
  onClose: () => void;
}) {
  return <section className="live-print-sheet" aria-label={`${title} print view`}>
    <div className="live-print-controls">
      <strong>{title} preview</strong>
      <div><button type="button" onClick={() => window.print()}>Print {title.toLowerCase()}</button><button type="button" onClick={onClose}>Close preview</button></div>
    </div>
    <div className="live-print-heading"><div><strong>Ale Dental</strong><span>Care for your smile</span></div><p>{branch}</p></div>
    <h2>{title}</h2>
    {children}
    <p className="live-print-policy">Clinic policy and final sign-off remain subject to Ale Dental approval. This print view is generated from saved staff records.</p>
  </section>;
}
