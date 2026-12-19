"use client";
import {BsDate} from "@/components/bs-date";


import { useState } from "react";
import { Plus, Printer, Search } from "lucide-react";
import type {
  BillingResult,
  BranchPriceRecord,
  CreateInvoiceInput,
  PatientRecord,
  ServiceCategoryRecord,
} from "@/data/contracts/workspace";
import {
  clinicBranches,
  demoDay,
  type DemoInvoice,
} from "@/data/fixtures/workspace";
import { due, invoiceStatus, npr, totalPaid } from "@/lib/workspace";
import { parseNpr, paymentMethods } from "@/lib/money";
import { branchName, DetailDialog } from "./components";
import "./billing.css";

type Catalogue = {
  serviceCategories: ServiceCategoryRecord[];
  branchPrices: BranchPriceRecord[];
};
type BillingProps = Catalogue & {
  invoices: DemoInvoice[];
  patients: PatientRecord[];
  branch: string;
  onCreateBill: (input: CreateInvoiceInput) => BillingResult;
  onRecordPayment: (
    id: string,
    amount: number,
    method: string,
    date: string,
    requestId: string,
  ) => BillingResult;
};

function BranchOptions() {
  return clinicBranches.map((b) => (
    <option key={b.id} value={b.id}>
      {b.name}
    </option>
  ));
}
function Methods() {
  return paymentMethods.map((m) => <option key={m}>{m}</option>);
}
const decimal = (amount: number) => (amount / 100).toFixed(2);

export function PatientsServicesBillingView(props: BillingProps) {
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("all");
  const [creating, setCreating] = useState(false);
  const [paying, setPaying] = useState<string | null>(null);
  const [viewing, setViewing] = useState<string | null>(null);
  const invoice = props.invoices.find((i) => i.id === viewing);
  const paymentInvoice = props.invoices.find((i) => i.id === paying);
  const rows = props.invoices.filter(
    (i) =>
      (status === "all" || invoiceStatus(i) === status) &&
      `${i.id} ${i.patient} ${props.patients.find((p) => p.id === i.patient)?.name} ${i.service}`
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  );
  return (
    <section className="ws-panel">
      <div className="ws-panel-header-actions">
        <div>
          <h3>Service invoices</h3>
          <p className="ws-panel-subtitle">
            Sample ledger · prices are saved with each invoice
          </p>
        </div>
        <button
          className="button button-small"
          onClick={() => setCreating(true)}
        >
          <Plus size={16} /> New invoice
        </button>
      </div>
      <div className="ws-table-toolbar billing-toolbar">
        <label className="ws-search-input-wrap">
          <Search size={16} />
          <input
            aria-label="Search service invoices"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Invoice, patient ID or name"
          />
        </label>
        <label>
          Status
          <select value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="all">All statuses</option>
            {["Unpaid", "Partial", "Paid"].map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
      </div>
      <div className="ws-table-wrap">
        <table className="ws-table">
          <thead>
            <tr>
              <th>Patient / invoice</th>
              <th>Branch / date</th>
              <th>Subtotal</th>
              <th>Discount</th>
              <th>Total</th>
              <th>Paid</th>
              <th>Due / status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((i) => (
              <tr key={i.id}>
                <td>
                  <strong>
                    {props.patients.find((p) => p.id === i.patient)?.name ??
                      i.patient}
                  </strong>
                  <span className="ws-person-sub">
                    {i.patient} · {i.id}
                  </span>
                </td>
                <td>
                  {branchName(i.branch)}
                  <span className="ws-person-sub">{i.date}</span>
                </td>
                <td>{npr(i.subtotal ?? i.total)}</td>
                <td>{npr(i.discount ?? 0)}</td>
                <td>{npr(i.total)}</td>
                <td>{npr(totalPaid(i))}</td>
                <td>
                  {npr(due(i))}
                  <span className="ws-person-sub">{invoiceStatus(i)}</span>
                </td>
                <td>
                  <div className="billing-row-actions">
                    <button
                      className="button button-small button-outline"
                      aria-label={`View bill ${i.id}`}
                      onClick={() => setViewing(i.id)}
                    >
                      View / print
                    </button>
                    {due(i) > 0 && (
                      <button
                        className="button button-small"
                        aria-label={`Collect payment ${i.id}`}
                        onClick={() => setPaying(i.id)}
                      >
                        Collect
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
            {!rows.length && (
              <tr>
                <td colSpan={8} className="ws-table-empty">
                  No invoices match these filters.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      {creating && (
        <InvoiceEditor
          {...props}
          onClose={() => setCreating(false)}
          onSaved={(id) => {
            setCreating(false);
            setViewing(id);
          }}
        />
      )}
      {paymentInvoice && (
        <PaymentEditor
          invoice={paymentInvoice}
          onRecord={props.onRecordPayment}
          onClose={() => setPaying(null)}
          onSaved={() => {
            setPaying(null);
            setViewing(paymentInvoice.id);
          }}
        />
      )}
      {invoice && (
        <DetailDialog
          title={`Invoice ${invoice.id}`}
          onClose={() => setViewing(null)}
        >
          <InvoiceReceipt
            invoice={invoice}
            patient={props.patients.find((p) => p.id === invoice.patient)}
          />
          <button
            className="button button-small billing-print-action"
            onClick={() => window.print()}
          >
            <Printer size={16} /> Print sample invoice and receipts
          </button>
        </DetailDialog>
      )}
    </section>
  );
}

function InvoiceEditor({
  patients,
  serviceCategories,
  branchPrices,
  branch,
  onCreateBill,
  onClose,
  onSaved,
}: BillingProps & { onClose: () => void; onSaved: (id: string) => void }) {
  const [invoiceBranch, setBranch] = useState(branch === "all" ? "" : branch);
  const [patientId, setPatient] = useState("");
  const [date, setDate] = useState(demoDay);
  const [lines, setLines] = useState([
    { key: 0, serviceId: "", quantity: "1" },
  ]);
  const [discountText, setDiscount] = useState("0");
  const [reason, setReason] = useState("");
  const [paidText, setPaid] = useState("0");
  const [method, setMethod] = useState<string>("Cash");
  const [error, setError] = useState("");
  const [requestId] = useState(() => crypto.randomUUID());
  const pricedServices = serviceCategories.filter((s) =>
    branchPrices.some(
      (p) => p.branch === invoiceBranch && p.serviceId === s.id,
    ),
  );
  const priceFor = (id: string) =>
    branchPrices.find((p) => p.branch === invoiceBranch && p.serviceId === id)
      ?.amount ?? 0;
  const subtotal = lines.reduce(
    (sum, l) => sum + priceFor(l.serviceId) * (Number(l.quantity) || 0),
    0,
  );
  const discount = parseNpr(discountText);
  const paid = parseNpr(paidText);
  const net = subtotal - (discount ?? 0);
  const patchLine = (key: number, update: Partial<(typeof lines)[number]>) =>
    setLines(lines.map((l) => (l.key === key ? { ...l, ...update } : l)));
  return (
    <DetailDialog title="New sample invoice" onClose={onClose}>
      <form
        className="billing-form"
        onSubmit={(e) => {
          e.preventDefault();
          setError("");
          if (discount === null || paid === null) {
            setError(
              "Enter non-negative amounts with at most two decimal places.",
            );
            return;
          }
          const result = onCreateBill({
            requestId,
            patientId,
            branch: invoiceBranch,
            date,
            lines: lines.map((l) => ({
              serviceId: l.serviceId,
              quantity: Number(l.quantity),
              expectedUnitPrice: priceFor(l.serviceId),
            })),
            discount,
            discountReason: reason,
            paidAmount: paid,
            paymentMethod: method,
          });
          if (result.ok && result.invoice) onSaved(result.invoice.id);
          else
            setError(
              result.error ??
                "Could not save this invoice. Your entries have been kept.",
            );
        }}
      >
        <p className="billing-notice">
          Demo only. This is not a tax invoice. Changes reset on refresh. Sample
          day: {demoDay}.
        </p>
        <div className="billing-grid">
          <label>
            Invoice branch
            <select
              required
              disabled={branch !== "all"}
              value={invoiceBranch}
              onChange={(e) => {
                setBranch(e.target.value);
                setPatient("");
                setLines([{ key: 0, serviceId: "", quantity: "1" }]);
              }}
            >
              <option value="">Select a branch</option>
              <BranchOptions />
            </select>
          </label>
          <label>
            Invoice patient
            <select
              required
              value={patientId}
              onChange={(e) => setPatient(e.target.value)}
            >
              <option value="">Select a registered patient</option>
              {patients
                .filter((p) => p.branches.includes(invoiceBranch))
                .map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} · {p.id}
                  </option>
                ))}
            </select>
          </label>
          <label>
            Invoice date (BS)
            <BsDate
              type="date"
              required
              max={demoDay}
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </label>
        </div>
        {invoiceBranch && !pricedServices.length && (
          <p role="status">
            No services have prices in this branch. Add a branch price in Dental
            Services first.
          </p>
        )}
        {lines.map((line, index) => (
          <fieldset className="billing-line" key={line.key}>
            <legend>Service line {index + 1}</legend>
            <label>
              Service {index + 1}
              <select
                required
                value={line.serviceId}
                onChange={(e) =>
                  patchLine(line.key, { serviceId: e.target.value })
                }
              >
                <option value="">Select a priced service</option>
                {pricedServices.map((s) => (
                  <option value={s.id} key={s.id}>
                    {s.name} · {s.code}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Quantity {index + 1}
              <input
                type="number"
                min="1"
                max="100"
                step="1"
                required
                value={line.quantity}
                onChange={(e) =>
                  patchLine(line.key, { quantity: e.target.value })
                }
              />
            </label>
            <p>
              Unit price<strong>{npr(priceFor(line.serviceId))}</strong>
            </p>
            <p>
              Line total
              <strong>
                {npr(priceFor(line.serviceId) * (Number(line.quantity) || 0))}
              </strong>
            </p>
            <button
              type="button"
              className="button button-small button-outline"
              disabled={lines.length === 1}
              aria-label={`Remove service line ${index + 1}`}
              onClick={() => setLines(lines.filter((l) => l.key !== line.key))}
            >
              Remove
            </button>
          </fieldset>
        ))}
        <button
          type="button"
          className="button button-outline button-small"
          disabled={lines.length >= 50}
          onClick={() =>
            setLines([
              ...lines,
              {
                key: Math.max(...lines.map((l) => l.key)) + 1,
                serviceId: "",
                quantity: "1",
              },
            ])
          }
        >
          Add service line
        </button>
        <div className="billing-grid">
          <label>
            Discount (NPR)
            <input
              inputMode="decimal"
              value={discountText}
              required
              onChange={(e) => setDiscount(e.target.value)}
            />
          </label>
          <label>
            Discount reason
            <input
              required={(discount ?? 0) > 0}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              maxLength={300}
            />
          </label>
          <label>
            Initial payment (NPR)
            <input
              inputMode="decimal"
              required
              value={paidText}
              onChange={(e) => setPaid(e.target.value)}
            />
          </label>
          <label>
            Initial payment method
            <select value={method} onChange={(e) => setMethod(e.target.value)}>
              <Methods />
            </select>
          </label>
        </div>
        <dl className="billing-totals">
          <div>
            <dt>Subtotal</dt>
            <dd>{npr(subtotal)}</dd>
          </div>
          <div>
            <dt>Invoice total</dt>
            <dd>{npr(net)}</dd>
          </div>
          <div>
            <dt>Remaining balance</dt>
            <dd>{npr(net - (paid ?? 0))}</dd>
          </div>
        </dl>
        {error && (
          <p role="alert" className="billing-error">
            {error}
          </p>
        )}
        <div className="billing-row-actions">
          <button className="button" type="submit">
            Save sample invoice
          </button>
          <button
            className="button button-outline"
            type="button"
            onClick={onClose}
          >
            Cancel
          </button>
        </div>
      </form>
    </DetailDialog>
  );
}

function PaymentEditor({
  invoice,
  onRecord,
  onClose,
  onSaved,
}: {
  invoice: DemoInvoice;
  onRecord: BillingProps["onRecordPayment"];
  onClose: () => void;
  onSaved: () => void;
}) {
  const [amountText, setAmount] = useState(decimal(due(invoice)));
  const [date, setDate] = useState(demoDay);
  const [method, setMethod] = useState<string>("Cash");
  const [error, setError] = useState("");
  const [requestId] = useState(() => crypto.randomUUID());
  return (
    <DetailDialog title={`Collect payment · ${invoice.id}`} onClose={onClose}>
      <form
        className="billing-form"
        onSubmit={(e) => {
          e.preventDefault();
          const amount = parseNpr(amountText);
          if (amount === null) {
            setError("Enter a valid amount with at most two decimal places.");
            return;
          }
          const result = onRecord(invoice.id, amount, method, date, requestId);
          if (result.ok) onSaved();
          else
            setError(
              result.error ??
                "Could not record payment. Your entries have been kept.",
            );
        }}
      >
        <p>
          Remaining balance: <strong>{npr(due(invoice))}</strong>
        </p>
        <label>
          Payment amount (NPR)
          <input
            required
            inputMode="decimal"
            value={amountText}
            onChange={(e) => setAmount(e.target.value)}
          />
        </label>
        <label>
          Payment date (BS)
          <BsDate
            required
            type="date"
            min={invoice.date}
            max={demoDay}
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
        </label>
        <label>
          Payment method
          <select value={method} onChange={(e) => setMethod(e.target.value)}>
            <Methods />
          </select>
        </label>
        {error && (
          <p role="alert" className="billing-error">
            {error}
          </p>
        )}
        <button className="button" type="submit">
          Record sample payment
        </button>
      </form>
    </DetailDialog>
  );
}

function InvoiceReceipt({
  invoice: i,
  patient,
}: {
  invoice: DemoInvoice;
  patient?: PatientRecord;
}) {
  return (
    <article className="billing-print-sheet">
      <h2>Ale Dental</h2>
      <p className="billing-notice">
        SAMPLE — NOT A TAX INVOICE OR PROOF OF PAYMENT
      </p>
      <p>
        {i.id} · {i.date} · {branchName(i.branch)}
      </p>
      <p>
        {patient?.name ?? i.patient} · {i.patient}
      </p>
      <table className="billing-receipt-lines">
        <thead>
          <tr>
            <th>Service / code</th>
            <th>Qty</th>
            <th>Unit price</th>
            <th>Amount</th>
          </tr>
        </thead>
        <tbody>
          {(
            i.lines ?? [
              {
                serviceId: "legacy",
                code: "SAMPLE",
                description: i.service,
                quantity: 1,
                unitPrice: i.total,
                total: i.total,
              },
            ]
          ).map((l, index) => (
            <tr key={index}>
              <td>
                {l.description}
                <small>{l.code}</small>
              </td>
              <td>{l.quantity}</td>
              <td>{npr(l.unitPrice)}</td>
              <td>{npr(l.total)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <dl className="billing-totals">
        <div>
          <dt>Subtotal</dt>
          <dd>{npr(i.subtotal ?? i.total)}</dd>
        </div>
        <div>
          <dt>Discount {i.discountReason && `(${i.discountReason})`}</dt>
          <dd>{npr(i.discount ?? 0)}</dd>
        </div>
        <div>
          <dt>Total</dt>
          <dd>{npr(i.total)}</dd>
        </div>
        <div>
          <dt>Paid</dt>
          <dd>{npr(totalPaid(i))}</dd>
        </div>
        <div>
          <dt>Balance</dt>
          <dd>
            {npr(due(i))} · {invoiceStatus(i)}
          </dd>
        </div>
      </dl>
      <h3>Sample payment receipts</h3>
      {i.payments.length ? (
        <ul>
          {i.payments.map((p, index) => (
            <li key={p.id ?? index}>
              {p.id ?? `Payment ${index + 1}`} · {p.date} · {p.method} ·{" "}
              {npr(p.amount)}
            </li>
          ))}
        </ul>
      ) : (
        <p>No payment recorded.</p>
      )}
    </article>
  );
}

export function ServicesMgmtView({
  serviceCategories,
  branchPrices,
  branch,
  canCreateService,
  onCreateServiceCategory,
  onSetPrice,
}: Catalogue & {
  branch: string;
  canCreateService: boolean;
  onCreateServiceCategory: (input: Omit<ServiceCategoryRecord, "id">) => {
    ok: boolean;
    error?: string;
  };
  onSetPrice: (
    branch: string,
    id: string,
    amount: number,
  ) => { ok: boolean; error?: string };
}) {
  const [selectedBranch, setBranch] = useState(
    branch === "all" ? "B1" : branch,
  );
  const [query, setQuery] = useState("");
  const [editing, setEditing] = useState<ServiceCategoryRecord | null>(null);
  const [amount, setAmount] = useState("");
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const rows = serviceCategories.filter((s) =>
    `${s.name} ${s.code}`.toLowerCase().includes(query.trim().toLowerCase()),
  );
  return (
    <section className="ws-panel">
      <div className="ws-panel-header-actions">
        <div>
          <h3>Branch service prices</h3>
          <p className="ws-panel-subtitle">
            Changes apply to new invoices. Saved invoice prices stay unchanged.
          </p>
        </div>
        {canCreateService && (
          <button
            className="button button-small"
            onClick={() => {
              setAdding(true);
              setError("");
            }}
          >
            Add service
          </button>
        )}
      </div>
      <div className="ws-table-toolbar billing-toolbar">
        <label>
          Price branch
          <select
            disabled={branch !== "all"}
            value={selectedBranch}
            onChange={(e) => setBranch(e.target.value)}
          >
            <BranchOptions />
          </select>
        </label>
        <label>
          Search services
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Name or tariff code"
          />
        </label>
      </div>
      <div className="ws-table-wrap">
        <table className="ws-table">
          <thead>
            <tr>
              <th>Service</th>
              <th>Code</th>
              <th>Standard price · {branchName(selectedBranch)}</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((s) => {
              const price = branchPrices.find(
                (p) => p.branch === selectedBranch && p.serviceId === s.id,
              );
              return (
                <tr key={s.id}>
                  <td>{s.name}</td>
                  <td>{s.code}</td>
                  <td>
                    {price ? npr(price.amount) : "Not priced in this branch"}
                  </td>
                  <td>
                    <button
                      className="button button-small button-outline"
                      aria-label={`Set price for ${s.name}`}
                      onClick={() => {
                        setEditing(s);
                        setAmount(price ? decimal(price.amount) : "");
                        setError("");
                      }}
                    >
                      Set price
                    </button>
                  </td>
                </tr>
              );
            })}
            {!rows.length && (
              <tr>
                <td colSpan={4} className="ws-table-empty">
                  No services match your search.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      {editing && (
        <DetailDialog
          title={`Price · ${editing.name}`}
          onClose={() => setEditing(null)}
        >
          <form
            className="billing-form"
            onSubmit={(e) => {
              e.preventDefault();
              const price = parseNpr(amount);
              if (price === null) {
                setError(
                  "Enter a non-negative price with at most two decimals.",
                );
                return;
              }
              const result = onSetPrice(selectedBranch, editing.id, price);
              if (result.ok) setEditing(null);
              else setError(result.error ?? "Price was not saved.");
            }}
          >
            <p>
              {branchName(selectedBranch)} · {editing.code}
            </p>
            <label>
              Standard price (NPR)
              <input
                inputMode="decimal"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
              />
            </label>
            {error && (
              <p role="alert" className="billing-error">
                {error}
              </p>
            )}
            <button type="submit" className="button">
              Save branch price
            </button>
          </form>
        </DetailDialog>
      )}
      {adding && (
        <DetailDialog
          title="Add service definition"
          onClose={() => setAdding(false)}
        >
          <form
            className="billing-form"
            onSubmit={(e) => {
              e.preventDefault();
              const result = onCreateServiceCategory({ name, code, amount: 0 });
              if (result.ok) {
                setAdding(false);
                setName("");
                setCode("");
              } else setError(result.error ?? "Service was not saved.");
            }}
          >
            <p>
              After adding the service, set its standard price separately in
              each branch.
            </p>
            <label>
              Service name
              <input
                required
                maxLength={120}
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </label>
            <label>
              Service code
              <input
                required
                maxLength={30}
                value={code}
                onChange={(e) => setCode(e.target.value)}
              />
            </label>
            {error && (
              <p role="alert" className="billing-error">
                {error}
              </p>
            )}
            <button className="button" type="submit">
              Add service definition
            </button>
          </form>
        </DetailDialog>
      )}
    </section>
  );
}
