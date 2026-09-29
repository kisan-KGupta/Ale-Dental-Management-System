"use client";
import { useEffect, useRef, useId, type ReactNode } from "react";
import { ArrowUpRight, Search, X } from "lucide-react";
import {
  clinicBranches,
  demoDoctors,
  demoPatients,
  type DemoAppointment,
  type DemoInvoice,
  type DemoPatient,
} from "@/data/fixtures/workspace";
import {
  due,
  financeSummary,
  initials,
  invoiceStatus,
  npr,
  totalPaid,
} from "@/lib/workspace";

import { workspaceStore } from "@/data/adapters/mock/workspace-store";

export const branchName = (id: string) =>
  clinicBranches.find((branch) => branch.id === id)?.name ?? "All branches";
export const findPatient = (id: string): DemoPatient => {
  const p = workspaceStore.getPatientById(id);
  if (p) return p;
  const fixture = demoPatients.find((patient) => patient.id === id);
  if (fixture) return fixture;
  return {
    id,
    name: "Unknown patient",
    age: 0,
    phone: "—",
    branches: [],
    lastVisit: "—",
  };
};
export const doctorName = (id: string) =>
  demoDoctors.find((doctor) => doctor.id === id)?.name ?? "Unassigned";


export function PageHead({
  eyebrow,
  title,
  description,
  children,
}: {
  eyebrow: string;
  title: string;
  description: string;
  children?: ReactNode;
}) {
  return (
    <div className="ws-page-head">
      <div>
        <span className="eyebrow">{eyebrow}</span>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      {children}
    </div>
  );
}
export function Metric({
  label,
  value,
  note,
  icon,
  accent = false,
}: {
  label: string;
  value: string;
  note: string;
  icon: ReactNode;
  accent?: boolean;
}) {
  return (
    <article className={`ws-metric ${accent ? "ws-metric-accent" : ""}`}>
      <div>
        <span>{label}</span>
        <i>{icon}</i>
      </div>
      <strong>{value}</strong>
      <p>{note}</p>
    </article>
  );
}
export function PanelHead({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle: string;
  action?: ReactNode;
}) {
  return (
    <div className="ws-panel-head">
      <div>
        <h2>{title}</h2>
        <p>{subtitle}</p>
      </div>
      {action}
    </div>
  );
}
export function Person({ patient }: { patient: DemoPatient }) {
  return (
    <div className="ws-person">
      <span className="ws-avatar">{initials(patient.name)}</span>
      <div>
        <strong>{patient.name}</strong>
        <small>{patient.id}</small>
      </div>
    </div>
  );
}
export function Status({ value }: { value: string }) {
  return (
    <span
      className={`ws-status ${value === "Completed" || value === "Paid" ? "green" : value === "Partial" || value === "Requested" || value === "Unpaid" ? "orange" : "blue"}`}
    >
      <i />
      {value}
    </span>
  );
}
export function Empty({ text }: { text: string }) {
  return (
    <div className="ws-empty">
      <Search size={27} />
      <strong>{text}</strong>
      <p>Try another search, date, or filter.</p>
    </div>
  );
}
export function SearchToolbar({
  search,
  setSearch,
  placeholder,
  children,
}: {
  search: string;
  setSearch: (value: string) => void;
  placeholder: string;
  children?: ReactNode;
}) {
  return (
    <div className="ws-toolbar">
      <label className="ws-search">
        <Search size={17} />
        <input
          aria-label={placeholder}
          placeholder={placeholder}
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
        {search && (
          <button onClick={() => setSearch("")} aria-label="Clear search">
            <X size={15} />
          </button>
        )}
      </label>
      {children}
    </div>
  );
}
export function AppointmentTable({
  rows,
  onOpen,
}: {
  rows: DemoAppointment[];
  onOpen: (row: DemoAppointment) => void;
}) {
  return (
    <div className="ws-table-wrap">
      <table className="ws-table">
        <thead>
          <tr>
            <th>Patient</th>
            <th>Time / treatment</th>
            <th>Dentist</th>
            <th>Branch</th>
            <th>Status</th>
            <th>
              <span className="sr-only">Actions</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id}>
              <td>
                <Person patient={findPatient(row.patient)} />
              </td>
              <td>
                <strong>{row.time}</strong>
                <small>{row.service}</small>
              </td>
              <td>{doctorName(row.doctor)}</td>
              <td>{branchName(row.branch)}</td>
              <td>
                <Status value={row.status} />
              </td>
              <td>
                <button
                  className="ws-row-action"
                  aria-label={`View appointment ${row.id}`}
                  onClick={() => onOpen(row)}
                >
                  <ArrowUpRight size={17} />
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {!rows.length && <Empty text="No appointments in this view." />}
    </div>
  );
}
export function InvoiceTable({
  rows,
  onOpen,
}: {
  rows: DemoInvoice[];
  onOpen: (row: DemoInvoice) => void;
}) {
  return (
    <div className="ws-table-wrap">
      <table className="ws-table">
        <thead>
          <tr>
            <th>Invoice / patient</th>
            <th>Branch</th>
            <th>Invoiced</th>
            <th>Collected</th>
            <th>Balance</th>
            <th>Status</th>
            <th>
              <span className="sr-only">Actions</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id}>
              <td>
                <strong>{row.id}</strong>
                <small>{findPatient(row.patient).name}</small>
              </td>
              <td>{branchName(row.branch)}</td>
              <td>{npr(row.total)}</td>
              <td>{npr(totalPaid(row))}</td>
              <td>{npr(due(row))}</td>
              <td>
                <Status value={invoiceStatus(row)} />
              </td>
              <td>
                <button
                  className="ws-row-action"
                  aria-label={`View invoice ${row.id}`}
                  onClick={() => onOpen(row)}
                >
                  <ArrowUpRight size={17} />
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {!rows.length && <Empty text="No invoices match your filters." />}
    </div>
  );
}
export function CollectionsChart({ invoices }: { invoices: DemoInvoice[] }) {
  const days = Array.from({ length: 7 }, (_, index) => `2026-09-${20 + index}`);
  const values = days.map((day) => financeSummary(invoices, day, day));
  const maximum = Math.max(
    ...values.flatMap((value) => [value.invoiced, value.collected]),
    10000,
  );
  return (
    <section className="ws-panel">
      <PanelHead
        title="A week in view"
        subtitle="20–26 September · Sample records"
        action={<span className="ws-chart-unit">NPR</span>}
      />
      <div className="ws-chart-legend">
        <span>
          <i />
          Invoiced
        </span>
        <span>
          <i />
          Collected
        </span>
      </div>
      <div
        className="ws-chart"
        role="img"
        aria-label={days
          .map(
            (day, index) =>
              `${day}: invoiced ${npr(values[index].invoiced)}, collected ${npr(values[index].collected)}`,
          )
          .join("; ")}
      >
        <div className="ws-chart-y">
          <span>{(maximum / 100).toLocaleString("en-IN")}</span>
          <span>{Math.round(maximum / 200).toLocaleString("en-IN")}</span>
          <span>0</span>
        </div>
        <div className="ws-chart-plot">
          {values.map((value, index) => (
            <div className="ws-bar-group" key={days[index]}>
              <div
                className="ws-bar blue"
                style={{ height: `${(value.invoiced / maximum) * 100}%` }}
              />
              <div
                className="ws-bar orange"
                style={{ height: `${(value.collected / maximum) * 100}%` }}
              />
              <span>
                {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][index]}
              </span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
export function DetailDialog({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => {
      dialog?.close();
    };
  }, []);
  return (
    <dialog
      ref={ref}
      className="ws-dialog"
      aria-labelledby={titleId}
      onClose={(event) => {
        // A Strict Mode cleanup can queue this event before the dialog reopens.
        if (!event.currentTarget.open) onClose();
      }}
    >
      <div className="ws-dialog-head">
        <h2 id={titleId}>{title}</h2>
        <button
          className="ws-icon-button"
          aria-label="Close details"
          onClick={onClose}
        >
          <X size={20} />
        </button>
      </div>
      <div className="ws-dialog-body">{children}</div>
      <div className="ws-dialog-foot">
        <span>Illustrative records only</span>
        <button className="button button-small" onClick={onClose}>
          Done
        </button>
      </div>
    </dialog>
  );
}
