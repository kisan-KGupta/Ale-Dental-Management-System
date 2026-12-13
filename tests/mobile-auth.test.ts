import test from "node:test";
import assert from "node:assert/strict";
import {
  maskPhone,
  normalizePhone,
  signToken,
  verifySignedToken,
} from "../src/server/mobile/patient-auth-utils";

test("mobile phone normalization strips +977 country prefix", () => {
  assert.equal(normalizePhone("+977 98470-55210"), "9847055210");
  assert.equal(normalizePhone("9847055210"), "9847055210");
});

test("mobile phone masking hides middle digits", () => {
  assert.equal(maskPhone("9847055210"), "984****210");
  assert.equal(maskPhone("123"), "******");
});

test("mobile HMAC token round-trips and rejects tampering", () => {
  const token = signToken({ patientId: "pat-1", exp: Date.now() + 60_000 });
  const decoded = verifySignedToken<{ patientId: string }>(token);
  assert.equal(decoded.patientId, "pat-1");

  assert.throws(() => verifySignedToken(`${token}tampered`));
});
