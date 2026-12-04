import assert from "node:assert/strict";
import test from "node:test";
import { cbcMembers, cbcReportRows } from "../src/lib/cbc-report";

test("a historical CBC prints every component while preserving the unassigned original result", () => {
  const original = { id: "old", testName: "CBC", department: "Haematology", panelHeading: null,
    subheading: null, unit: null, method: null, referenceRange: null,
    latestResult: { value: "14.2", unit: null, method: null, referenceRange: null, flag: null } };
  const measured = { ...original, id: "rbc", testName: "Total RBC Count", latestResult: { ...original.latestResult, value: "4.81" } };
  const unrelated = { ...original, id: "other", testName: "ESR" };
  const rows = cbcReportRows([original, measured, unrelated]);
  assert.deepEqual(rows.slice(0, 13).map(row => row.testName), cbcMembers.map(member => member.name));
  assert.equal(rows[7].latestResult?.value, "4.81");
  assert.equal(rows[9].subheading, "RBC Indices");
  assert.equal(rows.filter(row => row.latestResult === null).length, 12);
  assert.equal(rows[13].latestResult?.value, "14.2");
  assert.match(rows[13].testName, /component unspecified/);
  assert.equal(rows[14], unrelated);
  assert.deepEqual(cbcReportRows([measured]), [measured]);
});
