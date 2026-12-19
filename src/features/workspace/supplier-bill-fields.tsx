
import {BsDate} from "@/components/bs-date";
import { useState } from "react";
import { parseNpr, paymentMethods } from "@/lib/money";

export function billInput(data: FormData) {
  const field = (key: string) => String(data.get(key) ?? "");
  return {
    number: field("number"),
    date: field("billDate"),
    due: field("due"),
    subtotal: field("subtotal"),
    tax: field("tax"),
    discount: field("discount"),
    notes: field("billNotes"),
    paid: field("paid") || "0",
    method: field("method") || "Cash",
  };
}
export function SupplierBillFields({ today }: { today: string }) {
  const [amounts, setAmounts] = useState({
    subtotal: "",
    tax: "0",
    discount: "0",
  });
  const total =
    (parseNpr(amounts.subtotal) ?? 0) +
    (parseNpr(amounts.tax) ?? 0) -
    (parseNpr(amounts.discount) ?? 0);
  const [status, setStatus] = useState("Unpaid");
  return (
    <fieldset>
      <legend>Supplier bill</legend>
      <div className="operations-grid">
        <label>
          Bill number
          <input name="number" required maxLength={120} />
        </label>
        <label>
          Bill date
          <BsDate type="date" name="billDate" required defaultValue={today} />
        </label>
        <label>
          Due date (optional)
          <BsDate type="date" name="due" />
        </label>
        {(["subtotal", "tax", "discount"] as const).map((key) => (
          <label key={key}>
            {key[0].toUpperCase() + key.slice(1)} (NPR)
            <input
              type="number"
              name={key}
              min="0"
              step=".01"
              required
              value={amounts[key]}
              onChange={(e) =>
                setAmounts({ ...amounts, [key]: e.target.value })
              }
            />
          </label>
        ))}
        <p>
          <strong>Total · NPR {(total / 100).toFixed(2)}</strong>
        </p>
        <label>
          Payment status
          <select value={status} onChange={(e) => setStatus(e.target.value)}>
            {["Unpaid", "Partially paid", "Paid"].map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
        {status === "Partially paid" && (
          <label>
            Amount paid (NPR)
            <input
              name="paid"
              type="number"
              step=".01"
              min=".01"
              max={(total - 1) / 100}
              required
            />
          </label>
        )}
        {status === "Paid" && (
          <input type="hidden" name="paid" value={(total / 100).toFixed(2)} />
        )}
        {status !== "Unpaid" && (
          <label>
            Payment method
            <select name="method">
              {paymentMethods.map((m) => (
                <option key={m}>{m}</option>
              ))}
            </select>
          </label>
        )}
        <label>
          Bill notes
          <input name="billNotes" maxLength={300} />
        </label>
      </div>
    </fieldset>
  );
}
