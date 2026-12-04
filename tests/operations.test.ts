import assert from "node:assert/strict";
import { test } from "node:test";
import { availableStock, branchStock, supplierLedger } from "../src/lib/operations";

test("supplier ledger keeps balances separate across parties and applies payments", () => {
  const rows = supplierLedger([
    { id: "2", partyId: "b", date: "2026-01-02", purchase: 200, payment: 0 },
    { id: "1", partyId: "a", date: "2026-01-01", purchase: 100, payment: 0 },
    { id: "3", partyId: "a", date: "2026-01-03", purchase: 0, payment: 40 },
  ], { a: 10, b: 0 });
  assert.deepEqual(rows.map((row) => [row.id, row.balance]), [["1", 110], ["2", 200], ["3", 70]]);
});

test("branch stock follows transfers without changing network total", () => {
  const purchases = [{ branchId: "a", itemDescription: "Dental chair", quantity: 4 }];
  const transfers = [{ fromBranchId: "a", toBranchId: "b", itemDescription: "Dental chair", quantity: 2 }];
  assert.equal(availableStock(purchases, transfers, "a", "dental chair"), 2);
  assert.equal(availableStock(purchases, transfers, "b", "dental chair"), 2);
  assert.equal(branchStock(purchases, transfers).reduce((sum, item) => sum + item.quantity, 0), 4);
});
