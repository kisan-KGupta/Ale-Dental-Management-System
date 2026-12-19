"use client";
import Image from "next/image";
import { useState } from "react";
import { useFormStatus } from "react-dom";
type Test = {
  id: string;
  name: string;
  department: string;
  unit: string | null;
};
type Report = {
  id: string;
  date: string;
  name: string;
  age: number;
  address: string;
  signature: string;
  rows: (Omit<Test, "id"> & {
    panel?: string;
    value: string;
    referenceRange: string | null;
  })[];
};
function Save() {
  const { pending } = useFormStatus();
  return (
    <button className="button" disabled={pending}>
      {pending ? "Saving…" : "Save & open report"}
    </button>
  );
}
export function DirectLab({
  branch,
  report,
  submit,
  tests,
  panels,
}: {
  panels: { id: string; name: string; tests: { labTestId: string }[] }[];
  branch: string;
  report: Report | null;
  submit: (form: FormData) => Promise<string>;
  tests: Test[];
}) {
  const [selected, setSelected] = useState<Test[]>([]);
  const [panelIds, setPanelIds] = useState<string[]>([]);
  const [error, setError] = useState("");
  if (report)
    return (
      <>
        <button className="button no-print" onClick={() => window.print()}>
          Print report
        </button>
        {[
          ...new Set(
            report.rows.map((r) =>
              r.panel ? r.department + " · " + r.panel : r.department,
            ),
          ),
        ].map((dept) => (
          <article key={dept}>
            <Image
              unoptimized
              src="/brand/lab-letterhead.png"
              alt="Ale Dental"
              width={726}
              height={152}
              style={{ maxWidth: "100%", height: "auto" }}
            />
            <h2>Investigation report · {dept}</h2>
            <p>
              {branch} · {report.date} · Ref. {report.id}
            </p>
            <p>
              <strong>{report.name}</strong> · Age {report.age} ·{" "}
              {report.address}
            </p>
            <table>
              <thead>
                <tr>
                  <th>Test</th>
                  <th>Result</th>
                  <th>Unit</th>
                  <th>Reference range</th>
                </tr>
              </thead>
              <tbody>
                {report.rows
                  .filter(
                    (r) =>
                      (r.panel
                        ? r.department + " · " + r.panel
                        : r.department) === dept,
                  )
                  .map((r) => (
                    <tr key={r.name}>
                      <td>{r.name}</td>
                      <td>{r.value}</td>
                      <td>{r.unit}</td>
                      <td>{r.referenceRange}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
            <footer>
              {report.signature && (
                <Image
                  unoptimized
                  src={report.signature}
                  width={140}
                  height={55}
                  style={{ objectFit: "contain" }}
                  alt="Signature"
                />
              )}
              <p>Authorized signature</p>
            </footer>
          </article>
        ))}
      </>
    );
  return (
    <form
      action={async (form) => {
        setError(await submit(form));
      }}
    >
      <h1>Direct lab entry</h1>
      <p>
        For staff and community testing. This creates a lab report only. No
        patient registration or invoice.
      </p>
      <label>
        Entry type
        <select name="kind">
          <option>Staff</option>
          <option>Community</option>
        </select>
      </label>
      <label>
        Full name
        <input required name="name" minLength={2} maxLength={100} />
      </label>
      <label>
        Age
        <input required type="number" min={0} max={130} name="age" />
      </label>
      <label>
        Address
        <input name="address" maxLength={200} />
      </label>
      {panels.length > 0 && (
        <label>
          Add panel
          <select
            value=""
            onChange={(e) => {
              const panel = panels.find((p) => p.id === e.target.value);
              if (!panel) return;
              const members = panel.tests
                .map((m) => tests.find((t) => t.id === m.labTestId)!)
                .filter((t) => t && !selected.includes(t));
              setSelected([...selected, ...members]);
              setPanelIds([...new Set([...panelIds, panel.id])]);
            }}
          >
            <option value="">Choose a panel</option>
            {panels.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </label>
      )}
      {panelIds.map((id) => (
        <input key={id} type="hidden" name="panel" value={id} />
      ))}
      <label>
        Add test
        <select
          value=""
          onChange={(e) => {
            const test = tests.find((t) => t.id === e.target.value);
            if (test) setSelected([...selected, test]);
          }}
        >
          <option value="">
            {tests.length ? "Choose a test" : "No active tests in this branch"}
          </option>
          {tests.map((t) => (
            <option key={t.id} value={t.id} disabled={selected.includes(t)}>
              {t.department} · {t.name}
            </option>
          ))}
        </select>
      </label>
      {selected.map((t) => (
        <div key={t.id}>
          <input type="hidden" name="test" value={t.id} />
          <label>
            {t.name} {t.unit}
            <input
              name={"value-" + t.id}
              maxLength={200}
              required
              placeholder="Result"
            />
          </label>
          <button
            type="button"
            onClick={() => setSelected(selected.filter((s) => s !== t))}
          >
            Remove
          </button>
        </div>
      ))}
      {error && <p role="alert">{error}</p>}
      {selected.length > 0 && <Save />}
    </form>
  );
}
