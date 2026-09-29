import test from "node:test";
import assert from "node:assert/strict";
import {
  financeSummary,
  workspaceScope,
  due,
  invoiceStatus,
} from "../src/lib/workspace";
import { demoInvoices, demoRoles } from "../src/data/fixtures/workspace";

test("branch accounts cannot expand mock scope through the selector value", () => {
  for (const requested of ["all", "B2", "B3"]) {
    const data = workspaceScope("branch", requested);
    assert.equal(data.branch, "B1");
    assert.ok(data.appointments.every((row) => row.branch === "B1"));
    assert.ok(data.invoices.every((row) => row.branch === "B1"));
    assert.ok(data.patients.every((row) => row.branches.includes("B1")));
  }
});
test("central assistant has the same views as super admin", () => {
  assert.deepEqual(demoRoles.assistant.sections, demoRoles.super.sections);
  assert.deepEqual(
    workspaceScope("assistant", "all"),
    workspaceScope("super", "all"),
  );
});
test("dentist sees their own schedule and no finance fixtures", () => {
  const data = workspaceScope("doctor", "all");
  assert.ok(data.appointments.every((row) => row.doctor === "D1"));
  assert.equal(data.invoices.length, 0);
});
test("collections use payment dates, including older invoices", () => {
  const figures = financeSummary(demoInvoices, "2026-09-26", "2026-09-26");
  assert.equal(figures.invoiced, 1530000);
  assert.equal(figures.collected, 1230000);
  assert.equal(figures.outstanding, 2100000);
  const week = financeSummary(demoInvoices, "2026-09-20", "2026-09-26");
  assert.equal(week.invoiced, 3630000);
  assert.equal(week.collected, 1530000);
});
test("as-of balances exclude future payments", () => {
  const older = demoInvoices.find((row) => row.id === "INV-004")!;
  assert.equal(
    financeSummary([older], "2026-09-22", "2026-09-23").outstanding,
    1000000,
  );
  assert.equal(due(older), 700000);
  assert.equal(invoiceStatus(older), "Partial");
});
