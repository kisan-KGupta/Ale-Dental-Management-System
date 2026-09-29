import test from "node:test";
import assert from "node:assert/strict";
import { workspaceStore as store } from "../src/data/adapters/mock/workspace-store";
import { due, financeSummary, workspaceScope } from "../src/lib/workspace";
import { parseNpr } from "../src/lib/money";
import type { CreateInvoiceInput } from "../src/data/contracts/workspace";

const input = (overrides: Partial<CreateInvoiceInput> = {}): CreateInvoiceInput => ({
  requestId: "invoice-test", patientId: "ALE-00101", branch: "B1", date: "2026-09-26",
  lines: [{ serviceId: "SC-3", quantity: 2, expectedUnitPrice: 250000 }],
  discount: 10000, discountReason: "Sample concession", paidAmount: 200000, paymentMethod: "Cash", ...overrides,
});

test("NPR decimal parsing preserves paisa and rejects rounded or unsafe amounts", () => {
  assert.equal(parseNpr("125.29"), 12529);
  assert.equal(parseNpr("0.01"), 1);
  assert.equal(parseNpr("12.1"), 1210);
  for (const value of ["", "-1", "1.001", "NaN", "Infinity", "1e4", "999999999999999999"]) assert.equal(parseNpr(value), null);
});

test("invoice snapshots branch prices and discounts without changing when the catalogue changes", () => {
  store.reset();
  store.setBranchPrice("B2", "SC-3", 300000);
  const b1 = store.createInvoiceBill(input()).invoice!;
  const b2 = store.createInvoiceBill(input({ requestId: "b2", branch: "B2", lines: [{ serviceId: "SC-3", quantity: 1, expectedUnitPrice: 300000 }] })).invoice!;
  assert.equal(b1.total, 490000);
  assert.equal(b1.subtotal, 500000);
  assert.equal(b1.discount, 10000);
  assert.equal(due(b1), 290000);
  assert.equal(b2.total, 290000);
  assert.notEqual(b1.id, b2.id);
  store.setBranchPrice("B1", "SC-3", 999999);
  assert.equal(b1.lines![0].unitPrice, 250000);
  assert.equal(b1.total, 490000);
  assert.ok(!workspaceScope("branch", "B2", store.getState()).invoices.some(i => i.id === b2.id));
});

test("invalid billing inputs do not mutate the ledger", () => {
  store.reset();
  const count = store.getState().invoices.length;
  const invalid: Partial<CreateInvoiceInput>[] = [
    { patientId: "missing" }, { branch: "all" }, { branch: "B2", patientId: "ALE-00102" },
    { discount: 600000 }, { discount: -1 }, { discount: NaN }, { discount: 1.5 }, { discountReason: " " },
    { paidAmount: 490001 }, { paidAmount: Infinity }, { paidAmount: -1 }, { paidAmount: .1 },
    { lines: [] }, { lines: [{ serviceId: "SC-3", quantity: 0, expectedUnitPrice: 250000 }] },
    { lines: [{ serviceId: "SC-3", quantity: 1.5, expectedUnitPrice: 250000 }] },
    { lines: [{ serviceId: "SC-3", quantity: 1, expectedUnitPrice: 1 }] },
    { lines: [{ serviceId: "missing", quantity: 1, expectedUnitPrice: 0 }] },
    { date: "2026-02-30" }, { date: "2026-10-01" }, { paymentMethod: "Unknown" }, { requestId: " " },
  ];
  for (const patch of invalid) assert.equal(store.createInvoiceBill(input(patch)).ok, false, JSON.stringify(patch));
  assert.equal(store.getState().invoices.length, count);
});

test("same invoice and payment requests are idempotent; different retry payloads are rejected", () => {
  store.reset();
  const first = store.createInvoiceBill(input()).invoice!;
  const count = store.getState().invoices.length;
  assert.equal(store.createInvoiceBill(input()).invoice?.id, first.id);
  assert.equal(store.createInvoiceBill(input({ discount: 1 })).ok, false);
  assert.equal(store.getState().invoices.length, count);
  const pay = () => store.recordPayment(first.id, 100000, "Fonepay", "2026-09-26", "receipt-test");
  assert.equal(pay().ok, true);
  assert.equal(pay().ok, true);
  assert.equal(first.payments.length, 2);
  assert.equal(new Set(first.payments.map(p => p.id)).size, 2);
  assert.equal(store.recordPayment(first.id, 100001, "Fonepay", "2026-09-26", "receipt-test").ok, false);
});

test("partial and final payments reconcile by payment date and reject invalid entries", () => {
  store.reset();
  const invoice = store.createInvoiceBill(input({ date: "2026-09-24" })).invoice!;
  for (const amount of [0, -1, .5, NaN, Infinity, 290001]) assert.equal(store.recordPayment(invoice.id, amount, "Cash").ok, false);
  assert.equal(store.recordPayment(invoice.id, 100, "Cash", "2026-09-23").ok, false);
  assert.equal(store.recordPayment(invoice.id, 100, "Cash", "2026-09-27").ok, false);
  assert.equal(store.recordPayment(invoice.id, 100, "Unknown").ok, false);
  assert.equal(store.recordPayment(invoice.id, 100000, "Cash", "2026-09-25").ok, true);
  assert.equal(due(invoice), 190000);
  assert.equal(store.recordPayment(invoice.id, 190000, "Bank transfer").ok, true);
  assert.equal(due(invoice), 0);
  const report = financeSummary([invoice], "2026-09-26", "2026-09-26");
  assert.equal(report.invoiced, 0);
  assert.equal(report.collected, 190000);
  assert.equal(report.outstanding, 0);
});

test("new services require branch prices and reject duplicate codes or invalid prices", () => {
  store.reset();
  assert.equal(store.createServiceCategory({ name: "Duplicate", code: "scl-03", amount: 0 }).ok, false);
  const service = store.createServiceCategory({ name: "Sample service", code: "NEW", amount: 0 }).category!;
  assert.equal(store.createInvoiceBill(input({ lines: [{ serviceId: service.id, quantity: 1, expectedUnitPrice: 0 }] })).ok, false);
  assert.equal(store.setBranchPrice("all", service.id, 1).ok, false);
  assert.equal(store.setBranchPrice("B1", service.id, NaN).ok, false);
  assert.equal(store.setBranchPrice("B1", service.id, 12529).ok, true);
  assert.equal(store.createInvoiceBill(input({ lines: [{ serviceId: service.id, quantity: 1, expectedUnitPrice: 12529 }], discount: 0, paidAmount: 0 })).ok, true);
});

test("mutations publish a new snapshot so mounted forms and reports rerender", () => {
  store.reset();
  const before = store.getState();
  let observed = before;
  const unsubscribe = store.subscribe(() => { observed = store.getState(); });
  store.createInvoiceBill(input());
  unsubscribe();
  assert.notEqual(observed, before);
  assert.equal(observed, store.getState());
});
