import assert from "node:assert/strict";
import { test } from "node:test";
import { invoiceProcedureDescription, scopeFromInvoiceDescription, validateToothScope, validToothNumber } from "../src/lib/tooth-scope";

test("FDI and Universal numbering distinguish teeth and reject impossible values", () => {
  assert.equal(validToothNumber("FDI", "16"), true);
  assert.equal(validToothNumber("FDI", "55"), true);
  assert.equal(validToothNumber("FDI", "19"), false);
  assert.equal(validToothNumber("Universal", "16"), true);
  assert.equal(validToothNumber("Universal", "A"), true);
  assert.equal(validToothNumber("Universal", "33"), false);
  assert.equal(validateToothScope("Lower Arch"), null);
  assert.equal(validateToothScope("Full Mouth"), null);
  assert.notEqual(validateToothScope("FDI 19"), null);
});

test("invoice descriptions retain the selected tooth or arch", () => {
  const description = invoiceProcedureDescription("Root canal", "FDI 16");
  assert.equal(scopeFromInvoiceDescription(description), "FDI 16");
  assert.equal(scopeFromInvoiceDescription(invoiceProcedureDescription("Scaling", "Full Mouth")), "Full Mouth");
  assert.equal(scopeFromInvoiceDescription(invoiceProcedureDescription("Consultation")), null);
});
