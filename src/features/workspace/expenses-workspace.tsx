"use client";
import {BsDate} from "@/components/bs-date";

import { useRef, useState, type FormEvent } from "react";
import { expenseCategories, type ExpenseRow } from "@/lib/expenses";
import "./operations.css";

export function ExpensesWorkspace({
  initial,
  branches,
}: {
  initial: ExpenseRow[];
  branches: { id: string; name: string }[];
}) {
  const [rows, setRows] = useState(initial);
  const [editing, setEditing] = useState<ExpenseRow | null>(null);
  const [branch, setBranch] = useState("");
  const [month, setMonth] = useState("");
  const createKey = useRef("");
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState("");
  const visible = rows.filter(
    (row) => (!branch || branch === row.branchId) && row.date.startsWith(month),
  );
  const total = visible.reduce(
    (sum, row) => sum + BigInt(row.amountPaisa),
    BigInt(0),
  );
  const money = (paisa: string | bigint) =>
    (Number(paisa) / 100).toLocaleString("en-IN", { minimumFractionDigits: 2 });
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    if (!createKey.current) createKey.current = crypto.randomUUID();
    setBusy(true);
    setFeedback("");
    try {
      const response = await fetch("/api/expenses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...Object.fromEntries(new FormData(form)),
          id: editing?.id,
          createKey: editing ? undefined : createKey.current,
        }),
      });
      const data = await response.json();
      if (!response.ok) throw Error(data.error || "Could not save expense.");
      setRows((current) =>
        [
          data.expense,
          ...current.filter((row) => row.id !== data.expense.id),
        ].sort((a, b) => b.date.localeCompare(a.date)),
      );
      createKey.current = "";
      form.reset();
      setEditing(null);
      setFeedback("Expense saved.");
    } catch (error) {
      setFeedback(
        error instanceof Error ? error.message : "Could not save expense.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="operations-stack">
      <section className="operations-card">
        <h2>{editing ? "Edit expense" : "Record expense"}</h2>
        <form key={editing?.id || "new"} onSubmit={save}>
          <div className="operations-grid">
            <label>
              Branch
              <select
                name="branchId"
                required
                defaultValue={editing?.branchId || branch}
              >
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Date
              <BsDate
                type="date"
                name="date"
                required
                defaultValue={
                  editing?.date ||
                  new Date().toLocaleDateString("en-CA", {
                    timeZone: "Asia/Kathmandu",
                  })
                }
              />
            </label>
            <label>
              Category
              <select name="category" defaultValue={editing?.category}>
                {expenseCategories.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </label>
            <label>
              Amount (NPR)
              <input
                name="amount"
                type="number"
                step="0.01"
                min="0.01"
                required
                defaultValue={editing ? Number(editing.amountPaisa) / 100 : ""}
              />
            </label>
            <label>
              Paid by
              <input
                name="paidBy"
                maxLength={120}
                defaultValue={editing?.paidBy || ""}
              />
            </label>
            <label>
              Description / receipt reference
              <input
                name="description"
                maxLength={500}
                required
                defaultValue={editing?.description}
              />
            </label>
          </div>
          <button
            className="operations-primary"
            disabled={busy || !branches.length}
          >
            Save expense
          </button>{" "}
          {editing && (
            <button
              type="button"
              disabled={busy}
              onClick={() => setEditing(null)}
            >
              Cancel edit
            </button>
          )}
        </form>
        <p role="status">{feedback}</p>
      </section>
      <section className="operations-card">
        <h2>Expense register</h2>
        <div className="operations-grid">
          <label>
            Branch
            <select value={branch} onChange={(e) => setBranch(e.target.value)}>
              <option value="">All branches</option>
              {branches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Month
            <input
              type="month"
              value={month}
              onChange={(e) => setMonth(e.target.value)}
            />
          </label>
        </div>
        <p>
          Total expenses <strong>NPR {money(total)}</strong>
        </p>
        <div className="operations-table-wrap">
          <table>
            <thead>
              <tr>
                {[
                  "Date",
                  "Branch",
                  "Category",
                  "Description",
                  "Paid by",
                  "NPR",
                  "",
                ].map((h) => (
                  <th key={h}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {visible.map((row) => (
                <tr key={row.id}>
                  <td>{row.date}</td>
                  <td>
                    {branches.find((b) => b.id === row.branchId)?.name ||
                      row.branchId}
                  </td>
                  <td>{row.category}</td>
                  <td>{row.description}</td>
                  <td>{row.paidBy}</td>
                  <td>{money(row.amountPaisa)}</td>
                  <td>
                    <button disabled={busy} onClick={() => setEditing(row)}>
                      Edit
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!visible.length && <p>No expenses for this period.</p>}
      </section>
    </div>
  );
}
