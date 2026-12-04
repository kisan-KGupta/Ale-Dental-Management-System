import test from "node:test";
import assert from "node:assert/strict";
import { labFlag } from "../src/lib/lab-flag";

test("CBC flags respect numeric bounds, grouped counts and open limits", () => {
  assert.equal(labFlag("149999", "1,50,000 - 4,00,000"), "LOW");
  assert.equal(labFlag("400,000", "1,50,000 - 4,00,000"), "NORMAL");
  assert.equal(labFlag("400001", "1,50,000 - 4,00,000"), "HIGH");
  assert.equal(labFlag("40", "<40"), "HIGH");
  assert.equal(labFlag("40", "≤40"), "NORMAL");
  assert.equal(labFlag("-1.5", "-2 – -1"), "NORMAL");
  for (const [value, range] of [
    ["", "1-2"],
    ["12,34", "1-2"],
    ["5", "7-4"],
    ["10", "Adult: 2-5, child: 3-6"],
    ["Reactive", "Negative"],
  ])
    assert.equal(labFlag(value, range), null);
});
