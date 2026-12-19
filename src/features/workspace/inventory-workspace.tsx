"use client";
import {BsDate} from "@/components/bs-date";

import { useRef, useState, type FormEvent, type ReactNode } from "react";
import type { InventoryReport } from "@/server/operations/inventory-report";
import { expiringStock } from "@/lib/inventory-expiry";
import { paymentMethods } from "@/lib/money";
import { SupplierBillFields, billInput } from "./supplier-bill-fields";
import "./operations.css";

const inventoryTabs = [
  "Overview",
  "Items",
  "Stock",
  "Receive Stock",
  "Usage",
  "Adjustments",
  "Low Stock",
  "Expiring Soon",
  "Stock History",
] as const;
const purchaseTabs = [
  "Pending Bills",
  "Supplier Bills",
  "Suppliers",
  "Payments",
] as const;
type Tab = (typeof inventoryTabs)[number] | (typeof purchaseTabs)[number];
type Branch = { id: string; name: string };
type Report = InventoryReport;
const npr = (paisa: number) =>
  "NPR " +
  (paisa / 100).toLocaleString("en-NP", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
const statusName = (s: string) =>
  ({
    PAID: "Paid",
    PARTIALLY_PAID: "Partially paid",
    ENTERED: "Unpaid",
    CANCELLED: "Cancelled",
  })[s] ?? s;
function Table({
  head,
  rows,
  empty = "No records for this selection.",
}: {
  head: string[];
  rows: { id: string; cells: ReactNode[] }[];
  empty?: string;
}) {
  if (!rows.length) return <p>{empty}</p>;
  return (
    <div className="operations-table-wrap">
      <table>
        <thead>
          <tr>
            {head.map((h) => (
              <th key={h}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id}>
              {row.cells.map((c, i) => (
                <td key={head[i]}>{c}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
function Field({
  label,
  name,
  initial = "",
  required = false,
  type = "text",
  min,
}: {
  label: string;
  name: string;
  initial?: string | number;
  required?: boolean;
  type?: string;
  min?: number;
}) {
  if(type==="date")return <label>{label}<BsDate name={name} defaultValue={initial} required={required}/></label>;
  return (
    <label>
      {label}
      <input
        name={name}
        type={type}
        defaultValue={initial}
        required={required}
        min={min}
        maxLength={300}
        step={type === "number" ? "any" : undefined}
      />
    </label>
  );
}
const freshLine = (itemId = "") => ({
  key: crypto.randomUUID(),
  itemId,
  quantity: "1",
  batch: "",
  expiry: "",
});
type Line = ReturnType<typeof freshLine>;

export function InventoryWorkspace({
  initial,
  branches,
  scopedBranch,
}: {
  initial: Report;
  branches: Branch[];
  scopedBranch?: string;
}) {
  const [data, setData] = useState(initial);
  const [tab, setTab] = useState<Tab>("Overview");
  const [branch, setBranch] = useState(scopedBranch ?? branches[0]?.id ?? "");
  const [search, setSearch] = useState("");
  const [chosen, setChosen] = useState("");
  const [mode, setMode] = useState("");
  const [lotIndex, setLotIndex] = useState("");
  const [physical, setPhysical] = useState("");
  const [lines, setLines] = useState<Line[]>([
    { key: "first", itemId: "", quantity: "1", batch: "", expiry: "" },
  ]);
  const [withBill, setWithBill] = useState(false);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [revision, setRevision] = useState(0);
  const attempt = useRef({ key: "", id: "" });
  const today = data.today;
  const branchName = (id: string) =>
    branches.find((b) => b.id === id)?.name ?? id;
  const item = (id: string) => data.items.find((i) => i.id === id);
  const matches = (id: string) =>
    (item(id)?.name ?? "").toLowerCase().includes(search.trim().toLowerCase());
  const receipts = data.receipts.filter((r) => r.branchId === branch);
  const bills = data.bills.filter((b) => b.branchId === branch);
  const pending = receipts.filter(
    (r) => !bills.some((b) => b.receiptId === r.id && b.status !== "CANCELLED"),
  );
  const receipt = receipts.find((r) => r.id === chosen);
  const bill = bills.find((b) => b.id === chosen);
  const editedItem = item(chosen);
  const lots = data.balances.filter((b) => b.branchId === branch);
  const lot = lots[Number(lotIndex)];
  const selectedLot = lotIndex !== "" ? lot : undefined;
  const low = data.items.filter(
    (i) =>
      i.active &&
      lots
        .filter((l) => l.itemId === i.id)
        .reduce((n, l) => n + l.quantity, 0) < i.minimum,
  );
  const expiring = expiringStock(lots, today);
  function go(next: Tab, id = "", detail = "") {
    setTab(next);
    setChosen(id);
    setMode(detail);
    setLotIndex("");
    setPhysical("");
    setSearch("");
    setFeedback("");
    setWithBill(false);
    setLines([freshLine(next === "Receive Stock" ? id : "")]);
    setRevision((r) => r + 1);
  }
  function editLot(next: Tab, index: number, detail = "") {
    go(next, "", detail);
    setLotIndex(String(index));
  }
  const action = (label: string, fn: () => void) => (
    <button
      type="button"
      className="attendance-action"
      disabled={busy}
      onClick={fn}
    >
      {label}
    </button>
  );
  const primary = (label: string) => (
    <button className="operations-primary" disabled={busy || !branch}>
      {busy ? "Saving…" : label}
    </button>
  );
  const notes = <Field name="notes" label="Notes (optional)" />;
  const dateField = (
    <Field name="date" label="Date" type="date" initial={today} required />
  );
  const itemOptions = data.items
    .filter((i) => i.active)
    .map((i) => (
      <option key={i.id} value={i.id}>
        {i.name}
      </option>
    ));
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const f = (key: string) => String(form.get(key) ?? "");
    let fields: Record<string, unknown>;
    if (tab === "Items")
      fields = {
        action: "item",
        itemId: chosen || undefined,
        name: f("name"),
        category: f("category"),
        unit: f("unit"),
        brand: f("brand"),
        minimum: Number(f("minimum")),
        active: form.has("active"),
      };
    else if (tab === "Suppliers")
      fields = { action: "supplier", name: f("name"), contact: f("contact") };
    else if (tab === "Receive Stock")
      fields = {
        action: "receive",
        supplierId: f("supplierId"),
        reference: f("reference"),
        lines: lines.map((l) => ({
          itemId: l.itemId,
          batch: l.batch,
          expiry: l.expiry,
          quantity: Number(l.quantity),
        })),
        bill: withBill ? billInput(form) : undefined,
      };
    else if (tab === "Pending Bills")
      fields = { action: "bill", receiptId: chosen, bill: billInput(form) };
    else if (mode === "cancel") fields = { action: "cancel", billId: chosen };
    else if (tab === "Payments")
      fields = {
        action: "payment",
        billId: chosen,
        amount: f("amount"),
        method: f("method"),
      };
    else {
      const target = selectedLot ?? {
        itemId: f("itemId"),
        batch: f("batch"),
        expiry: f("expiry"),
        quantity: 0,
      };
      fields = {
        itemId: target.itemId,
        batch: target.batch,
        expiry: target.expiry,
      };
      if (tab === "Adjustments")
        Object.assign(fields, {
          action: "adjust",
          actual: Number(physical),
          expected: target.quantity,
          reason: f("reason"),
        });
      else if (mode === "transfer")
        Object.assign(fields, {
          action: "transfer",
          quantity: Number(f("quantity")),
          toBranchId: f("toBranchId"),
        });
      else
        Object.assign(fields, {
          action: "use",
          quantity: Number(f("quantity")),
          reason: f("reason"),
          patientNumber: f("patientNumber"),
          treatment: f("treatment"),
        });
    }
    const payload = {
      ...fields,
      branchId: branch,
      date: f("date") || today,
      notes: f("notes"),
    };
    const key = JSON.stringify(payload);
    if (attempt.current.key !== key)
      attempt.current = { key, id: crypto.randomUUID() };
    setBusy(true);
    setFeedback("");
    try {
      const res = await fetch("/api/operations/inventory", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...payload, requestId: attempt.current.id }),
      });
      const result = await res.json();
      if (!res.ok) throw new Error(result.error ?? "Could not save.");
      const refresh = await fetch("/api/operations/inventory", {
        cache: "no-store",
      });
      if (!refresh.ok)
        throw new Error("Saved. Refresh the page to see the updated record.");
      setData(await refresh.json());
      attempt.current = { key: "", id: "" };
      go(
        tab === "Receive Stock"
          ? withBill
            ? "Supplier Bills"
            : "Pending Bills"
          : tab === "Pending Bills" || tab === "Payments"
            ? "Supplier Bills"
            : tab === "Adjustments" || tab === "Usage"
              ? "Stock"
              : tab,
      );
      setFeedback(
        fields.action === "receive"
          ? withBill
            ? "Stock received and supplier bill entered."
            : "Stock received. Supplier bill pending."
          : fields.action === "bill"
            ? "Supplier bill entered. Stock was recorded on receipt."
            : fields.action === "payment"
              ? "Supplier payment recorded."
              : "Saved.",
      );
    } catch (e) {
      setFeedback(e instanceof Error ? e.message : "Could not save.");
    } finally {
      setBusy(false);
    }
  }
  function receiptLines(id: string) {
    return (
      <Table
        head={["Item", "Quantity", "Unit", "Batch", "Expiry"]}
        rows={data.history
          .filter((h) => h.source === id && h.kind === "receive")
          .map((h) => ({
            id: h.id,
            cells: [
              item(h.itemId)?.name,
              h.quantity,
              item(h.itemId)?.unit,
              h.batch || "—",
              h.expiry || "—",
            ],
          }))}
      />
    );
  }
  function billRows(list: typeof bills) {
    return list.map((b) => ({
      id: b.id,
      cells: [
        b.number,
        receipts.find((r) => r.id === b.receiptId)?.supplier,
        b.date,
        npr(b.total),
        npr(b.paid),
        npr(b.total - b.paid),
        statusName(b.status),
        action("Details", () => go("Supplier Bills", b.id, "detail")),
      ],
    }));
  }
  const filteredLots = lots.filter((l) => l.quantity > 0 && matches(l.itemId));
  const nav = (list: readonly Tab[]) => (
    <div className="inventory-actions">
      {list.map((t) => (
        <button
          type="button"
          key={t}
          disabled={busy}
          className={tab === t ? "operations-primary" : "attendance-action"}
          aria-pressed={tab === t}
          onClick={() => go(t)}
        >
          {t}
        </button>
      ))}
    </div>
  );
  return (
    <div className="operations-stack">
      <section className="operations-card">
        <div className="operations-title">
          <h2>Inventory</h2>
          <label>
            Working branch
            <select
              value={branch}
              disabled={busy}
              onChange={(e) => {
                setBranch(e.target.value);
                go(tab);
              }}
            >
              {branches
                .filter((b) => !scopedBranch || b.id === scopedBranch)
                .map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
            </select>
          </label>
        </div>
        {nav(inventoryTabs)}
        <h3>Purchases / Supplier Bills</h3>
        {nav(purchaseTabs)}
      </section>
      {feedback && (
        <p role="status" className="operations-card">
          {feedback}
        </p>
      )}
      <section className="operations-card" key={tab + branch + revision}>
        <h2>{tab}</h2>
        {tab === "Overview" && (
          <div className="operations-grid">
            {(
              [
                ["Pending bills", pending.length, "Pending Bills"],
                [
                  "Unpaid bills",
                  bills.filter((b) => b.status === "ENTERED").length,
                  "Supplier Bills",
                ],
                [
                  "Partially paid",
                  bills.filter((b) => b.status === "PARTIALLY_PAID").length,
                  "Supplier Bills",
                ],
                [
                  "Overdue",
                  bills.filter(
                    (b) =>
                      b.status !== "CANCELLED" &&
                      b.paid < b.total &&
                      b.due &&
                      b.due < today,
                  ).length,
                  "Supplier Bills",
                ],
                ["Low stock", low.length, "Low Stock"],
                [
                  "Expiring within 90 days or expired",
                  expiring.length,
                  "Expiring Soon",
                ],
              ] as const
            ).map(([label, count, target]) => (
              <button
                type="button"
                className="inventory-stat"
                key={label}
                onClick={() => go(target, "", label)}
              >
                {label}
                <strong>{count}</strong>
              </button>
            ))}
          </div>
        )}
        {tab === "Overview" && !scopedBranch && (
          <details>
            <summary>Stock across all branches</summary>
            <Table
              head={["Branch", "Item", "Batch", "Expiry", "On hand"]}
              rows={data.balances
                .filter((l) => l.quantity > 0)
                .map((l, i) => ({
                  id: String(i),
                  cells: [
                    branchName(l.branchId),
                    item(l.itemId)?.name,
                    l.batch || "—",
                    l.expiry || "—",
                    l.quantity + " " + item(l.itemId)?.unit,
                  ],
                }))}
            />
          </details>
        )}
        {tab === "Items" && (
          <>
            <form onSubmit={save}>
              <h3>{chosen ? "Edit item" : "New item"}</h3>
              <div className="operations-grid">
                <Field
                  label="Item name"
                  name="name"
                  initial={editedItem?.name}
                  required
                />
                <Field
                  label="Category"
                  name="category"
                  initial={editedItem?.category}
                  required
                />
                <Field
                  label="Unit"
                  name="unit"
                  initial={editedItem?.unit}
                  required
                />
                <Field
                  label="Brand (optional)"
                  name="brand"
                  initial={editedItem?.brand}
                />
                <Field
                  label="Minimum stock per branch"
                  name="minimum"
                  type="number"
                  min={0}
                  initial={editedItem?.minimum ?? 0}
                  required
                />
                <label>
                  Active
                  <input
                    type="checkbox"
                    name="active"
                    defaultChecked={editedItem?.active ?? true}
                  />
                </label>
              </div>
              {primary("Save item")}{" "}
              {chosen && action("Cancel edit", () => go("Items"))}
            </form>
            <Table
              head={["Item", "Category", "Unit", "Minimum", "Status", "Action"]}
              rows={data.items.map((i) => ({
                id: i.id,
                cells: [
                  i.name,
                  i.category,
                  i.unit,
                  i.minimum,
                  i.active ? "Active" : "Inactive",
                  action("Edit", () => go("Items", i.id)),
                ],
              }))}
            />
          </>
        )}
        {tab === "Suppliers" && (
          <>
            <form onSubmit={save}>
              <div className="operations-grid">
                <Field label="Supplier name" name="name" required />
                <Field label="Contact (optional)" name="contact" />
              </div>
              {primary("Add supplier")}
            </form>
            <Table
              head={["Supplier", "Contact"]}
              rows={data.suppliers.map((s) => ({
                id: s.id,
                cells: [s.name, s.contact || "—"],
              }))}
            />
          </>
        )}
        {tab === "Receive Stock" && (
          <form onSubmit={save}>
            {!data.suppliers.length &&
              action("Add supplier", () => go("Suppliers"))}{" "}
            {!itemOptions.length && action("Create item", () => go("Items"))}
            <div className="operations-grid">
              <label>
                Supplier
                <select name="supplierId" required defaultValue="">
                  <option value="">Choose supplier</option>
                  {data.suppliers.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </label>
              <Field
                label="Received date"
                type="date"
                name="date"
                initial={today}
                required
              />
              <Field label="Delivery note (optional)" name="reference" />
            </div>
            {lines.map((line, index) => {
              function update(values: Partial<Line>) {
                setLines((rows) =>
                  rows.map((r) =>
                    r.key === line.key ? { ...r, ...values } : r,
                  ),
                );
              }
              return (
                <fieldset key={line.key}>
                  <legend>Item {index + 1}</legend>
                  <div className="operations-grid">
                    <label>
                      Item
                      <select
                        required
                        value={line.itemId}
                        onChange={(e) => update({ itemId: e.target.value })}
                      >
                        <option value="">Choose item</option>
                        {itemOptions}
                      </select>
                    </label>
                    <label>
                      Quantity{" "}
                      {item(line.itemId)?.unit &&
                        "(" + item(line.itemId)?.unit + ")"}
                      <input
                        type="number"
                        min="1"
                        step="1"
                        required
                        value={line.quantity}
                        onChange={(e) => update({ quantity: e.target.value })}
                      />
                    </label>
                    <label>
                      Batch (optional)
                      <input
                        value={line.batch}
                        maxLength={300}
                        onChange={(e) => update({ batch: e.target.value })}
                      />
                    </label>
                    <label>
                      Expiry (optional)
                      <BsDate
                        type="date"
                        value={line.expiry}
                        onChange={(e) => update({ expiry: e.target.value })}
                      />
                    </label>
                  </div>
                  {lines.length > 1 &&
                    action("Remove line", () =>
                      setLines((rows) =>
                        rows.filter((r) => r.key !== line.key),
                      ),
                    )}
                </fieldset>
              );
            })}
            {action("Add another item", () =>
              setLines([...lines, freshLine()]),
            )}
            <div className="operations-grid">
              <label>
                Supplier bill
                <select
                  value={withBill ? "received" : "pending"}
                  onChange={(e) => setWithBill(e.target.value === "received")}
                >
                  <option value="pending">Bill pending</option>
                  <option value="received">Bill received</option>
                </select>
              </label>
              {notes}
            </div>
            {withBill && <SupplierBillFields today={today} />}{" "}
            {primary("Confirm receipt")}
          </form>
        )}
        {tab === "Pending Bills" &&
          (receipt ? (
            <form onSubmit={save}>
              <h3>
                {receipt.supplier} · {receipt.reference}
              </h3>
              <p>Stock received {receipt.date} · Bill pending</p>
              {receiptLines(receipt.id)}
              <SupplierBillFields today={today} />
              {primary("Save bill")}
            </form>
          ) : (
            <Table
              head={[
                "Receipt",
                "Supplier",
                "Received",
                "Stock",
                "Supplier bill",
                "Amount",
                "Action",
              ]}
              rows={pending.map((r) => ({
                id: r.id,
                cells: [
                  r.reference,
                  r.supplier,
                  r.date,
                  "Received",
                  "Bill pending",
                  "Not entered",
                  action("Enter bill", () => go("Pending Bills", r.id)),
                ],
              }))}
            />
          ))}
        {tab === "Supplier Bills" &&
          (bill ? (
            <>
              <h3>
                {bill.number} · {statusName(bill.status)}
              </h3>
              <p>
                {receipts.find((r) => r.id === bill.receiptId)?.supplier} ·{" "}
                {receipts.find((r) => r.id === bill.receiptId)?.reference} ·
                Stock received
              </p>
              {receiptLines(bill.receiptId)}
              <p>
                Subtotal {npr(bill.subtotal)} · Tax {npr(bill.tax)} · Discount{" "}
                {npr(bill.discount)} · Total {npr(bill.total)}
              </p>
              <p>
                Paid {npr(bill.paid)} · Balance {npr(bill.total - bill.paid)} ·
                Due {bill.due || "—"}
              </p>
              {bill.notes && <p>{bill.notes}</p>}
              {bill.status !== "CANCELLED" &&
                bill.paid < bill.total &&
                action("Record payment", () => go("Payments", bill.id))}
              {bill.status === "ENTERED" &&
                (mode === "cancel" ? (
                  <form onSubmit={save}>
                    <Field label="Cancellation reason" name="notes" required />
                    {primary("Confirm cancellation")}
                  </form>
                ) : (
                  action("Cancel bill", () => setMode("cancel"))
                ))}
            </>
          ) : (
            <Table
              head={[
                "Bill",
                "Supplier",
                "Bill date",
                "Total",
                "Paid",
                "Balance",
                "Status",
                "Action",
              ]}
              rows={billRows(
                bills.filter((b) =>
                  mode === "Unpaid bills"
                    ? b.status === "ENTERED"
                    : mode === "Partially paid"
                      ? b.status === "PARTIALLY_PAID"
                      : mode === "Overdue"
                        ? b.status !== "CANCELLED" &&
                          b.paid < b.total &&
                          !!b.due &&
                          b.due < today
                        : true,
                ),
              )}
            />
          ))}
        {tab === "Payments" && (
          <>
            <form onSubmit={save}>
              <div className="operations-grid">
                <label>
                  Supplier bill
                  <select
                    value={chosen}
                    required
                    onChange={(e) => setChosen(e.target.value)}
                  >
                    <option value="">Choose unpaid bill</option>
                    {bills
                      .filter(
                        (b) => b.paid < b.total && b.status !== "CANCELLED",
                      )
                      .map((b) => (
                        <option key={b.id} value={b.id}>
                          {receipts.find((r) => r.id === b.receiptId)?.supplier}{" "}
                          · {b.number} · {npr(b.total - b.paid)}
                        </option>
                      ))}
                  </select>
                </label>
                {dateField}
                <Field
                  label="Amount (NPR)"
                  type="number"
                  min={0.01}
                  name="amount"
                  required
                />
                <label>
                  Payment method
                  <select name="method">
                    {paymentMethods.map((m) => (
                      <option key={m}>{m}</option>
                    ))}
                  </select>
                </label>
                {notes}
              </div>
              {primary("Save payment")}
            </form>
            <Table
              head={["Date", "Bill", "Method", "Amount", "Notes"]}
              rows={data.payments
                .filter((p) => p.branchId === branch)
                .map((p) => ({
                  id: p.id,
                  cells: [p.date, p.number, p.method, npr(p.amount), p.notes],
                }))}
            />
          </>
        )}
        {tab === "Stock" && mode !== "transfer" && (
          <>
            <label>
              Find item
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </label>
            <Table
              head={["Item", "Batch", "Expiry", "On hand", "Actions"]}
              rows={filteredLots.map((l) => ({
                id: String(lots.indexOf(l)),
                cells: [
                  item(l.itemId)?.name,
                  l.batch || "—",
                  l.expiry || "—",
                  l.quantity + " " + item(l.itemId)?.unit,
                  <div key="actions" className="inventory-actions">
                    {action("Use", () => editLot("Usage", lots.indexOf(l)))}
                    {action("Transfer", () =>
                      editLot("Stock", lots.indexOf(l), "transfer"),
                    )}
                  </div>,
                ],
              }))}
            />
          </>
        )}
        {(tab === "Usage" || tab === "Adjustments" || mode === "transfer") && (
          <form onSubmit={save}>
            <div className="operations-grid">
              <label>
                Item and batch
                <select
                  value={lotIndex}
                  required={tab !== "Adjustments"}
                  onChange={(e) => {
                    setLotIndex(e.target.value);
                    setPhysical("");
                  }}
                >
                  <option value="">
                    {tab === "Adjustments"
                      ? "Unrecorded batch"
                      : "Choose stock"}
                  </option>
                  {lots.map(
                    (l, i) =>
                      (l.quantity > 0 || tab === "Adjustments") && (
                        <option key={i} value={i}>
                          {item(l.itemId)?.name} · {l.batch || "No batch"} ·{" "}
                          {l.expiry || "No expiry"} · {l.quantity}{" "}
                          {item(l.itemId)?.unit}
                        </option>
                      ),
                  )}
                </select>
              </label>
              {tab === "Adjustments" && !selectedLot && (
                <>
                  <label>
                    Item
                    <select name="itemId" required>
                      {itemOptions}
                    </select>
                  </label>
                  <Field name="batch" label="Batch (optional)" />
                  <Field type="date" label="Expiry (optional)" name="expiry" />
                </>
              )}
              {dateField}
              {tab === "Adjustments" ? (
                <>
                  <label>
                    Physical count
                    <input
                      type="number"
                      min="0"
                      step="1"
                      required
                      value={physical}
                      onChange={(e) => setPhysical(e.target.value)}
                    />
                  </label>
                  <p>
                    System count {selectedLot?.quantity ?? 0} · Difference{" "}
                    {physical === ""
                      ? "—"
                      : Number(physical) - (selectedLot?.quantity ?? 0)}
                  </p>
                </>
              ) : (
                <label>
                  Quantity
                  <input
                    type="number"
                    name="quantity"
                    required
                    min="1"
                    max={selectedLot?.quantity}
                    step="1"
                    defaultValue="1"
                  />
                </label>
              )}
              {mode === "transfer" ? (
                <label>
                  Destination branch
                  <select name="toBranchId" required defaultValue="">
                    <option value="">Choose branch</option>
                    {branches
                      .filter((b) => b.id !== branch)
                      .map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.name}
                        </option>
                      ))}
                  </select>
                </label>
              ) : (
                <label>
                  Reason
                  <select name="reason">
                    {(tab === "Usage"
                      ? [
                          "Patient treatment",
                          "Internal use",
                          "Damaged",
                          "Expired",
                          "Other",
                        ]
                      : ["Counting correction", "Missing", "Damaged"]
                    ).map((r) => (
                      <option key={r}>{r}</option>
                    ))}
                  </select>
                </label>
              )}
              {tab === "Usage" && (
                <>
                  <Field
                    label="Patient number (optional)"
                    name="patientNumber"
                  />
                  <Field label="Treatment (optional)" name="treatment" />
                </>
              )}
              {notes}
            </div>
            {primary(
              mode === "transfer"
                ? "Confirm transfer"
                : tab === "Usage"
                  ? "Confirm usage"
                  : "Confirm adjustment",
            )}
          </form>
        )}
        {tab === "Low Stock" && (
          <Table
            head={["Item", "On hand", "Minimum", "Unit", "Actions"]}
            rows={low.map((i) => ({
              id: i.id,
              cells: [
                i.name,
                lots
                  .filter((l) => l.itemId === i.id)
                  .reduce((n, l) => n + l.quantity, 0),
                i.minimum,
                i.unit,
                <div key="actions" className="inventory-actions">
                  {action("Receive stock", () => go("Receive Stock", i.id))}
                  {action("History", () => go("Stock History", i.id))}
                </div>,
              ],
            }))}
          />
        )}
        {tab === "Expiring Soon" && (
          <>
            <p>
              Stock remaining in expired batches and batches due within 90 days.
            </p>
            <Table
              head={["Item", "Batch", "Quantity", "Expiry", "Status"]}
              rows={[...expiring]
                .sort((a, b) => a.expiry.localeCompare(b.expiry))
                .map((l, i) => ({
                  id: String(i),
                  cells: [
                    item(l.itemId)?.name,
                    l.batch || "—",
                    l.quantity,
                    l.expiry,
                    l.expiry < today ? "Expired" : "Expiring soon",
                  ],
                }))}
            />
          </>
        )}
        {tab === "Stock History" && (
          <>
            <label>
              Filter item
              <select
                value={chosen}
                onChange={(e) => setChosen(e.target.value)}
              >
                <option value="">All items</option>
                {data.items.map((i) => (
                  <option key={i.id} value={i.id}>
                    {i.name}
                  </option>
                ))}
              </select>
            </label>
            <Table
              head={["Date", "Item", "Change", "Reason", "Source / details"]}
              rows={data.history
                .filter(
                  (h) =>
                    h.branchId === branch && (!chosen || chosen === h.itemId),
                )
                .map((h) => {
                  const r = receipts.find((r) => r.id === h.source);
                  return {
                    id: h.id,
                    cells: [
                      h.date,
                      item(h.itemId)?.name,
                      (h.quantity > 0 ? "+" : "") + h.quantity,
                      h.reason,
                      <details key={h.id}>
                        <summary>
                          {r?.reference ??
                            h.kind + " · " + h.source.slice(0, 8)}
                        </summary>
                        <p>
                          {branchName(h.branchId)} · {h.actor} ·{" "}
                          {new Date(h.time).toLocaleString("en-GB", {
                            timeZone: "Asia/Kathmandu",
                          })}{" "}
                          NPT
                        </p>
                        {r && (
                          <p>
                            {r.supplier} · Delivery note {r.delivery || "—"} ·{" "}
                            {pending.some((p) => p.id === r.id)
                              ? "Bill pending"
                              : "Bill entered"}
                          </p>
                        )}
                        <p>
                          Batch {h.batch || "—"} · Expiry {h.expiry || "—"}
                        </p>
                        <p>
                          {[h.patient, h.treatment, h.notes]
                            .filter(Boolean)
                            .join(" · ")}
                        </p>
                      </details>,
                    ],
                  };
                })}
            />
          </>
        )}
      </section>
    </div>
  );
}
