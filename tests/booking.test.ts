import test from "node:test";
import assert from "node:assert/strict";
import { validateBooking, normalizePhone } from "../src/lib/booking-validation";
import { nepalToday } from "../src/lib/dates";
import { MockPublicBookingAdapter } from "../src/data/adapters/mock/public-booking";
import type { AppointmentInput } from "../src/data/contracts/public";

const valid = (): AppointmentInput => ({
  branch: "butwal",
  service: "general",
  date: nepalToday(),
  time: "flexible",
  name: "Sam Example",
  phone: "9800000000",
  note: "",
  acknowledged: true,
});

test("Nepal calendar day changes independently of UTC", () => {
  assert.equal(nepalToday(new Date("2026-09-25T18:14:59Z")), "2026-09-25");
  assert.equal(nepalToday(new Date("2026-09-25T18:15:00Z")), "2026-09-26");
});
test("valid fictional request accepts local and international mobile formatting", () => {
  for (const phone of ["9800000000", "+977 980-000-0000", "00977 9800000000"]) {
    assert.equal(normalizePhone(phone), "9800000000");
    assert.deepEqual(validateBooking({ ...valid(), phone }), {});
  }
});
test("invalid dates, past dates, and dates over a year away cannot proceed", () => {
  for (const date of [
    "",
    "2026-02-30",
    "2026-09-24",
    "2027-09-26",
    "garbage",
  ]) {
    assert.ok(validateBooking({ ...valid(), date }, "2026-09-25").date, date);
  }
  assert.equal(
    validateBooking({ ...valid(), date: "2026-09-25" }, "2026-09-25").date,
    undefined,
  );
});
test("unknown branch/service/time and missing acknowledgement are rejected", () => {
  const errors = validateBooking({
    ...valid(),
    branch: "invented",
    service: "invented",
    time: "25:99",
    acknowledged: false,
  });
  assert.ok(
    errors.branch && errors.service && errors.time && errors.acknowledged,
  );
});
test("saved booking validation uses the supplied active catalogue instead of demo IDs", () => {
  const catalogue = { branches: [{ id: "synthetic-db-branch" }], services: [{ id: "synthetic-db-service" }] };
  assert.deepEqual(validateBooking({ ...valid(), branch: catalogue.branches[0].id, service: catalogue.services[0].id }, nepalToday(), catalogue), {});
  assert.ok(validateBooking(valid(), nepalToday(), catalogue).branch);
});
test("bad mobile numbers, whitespace name and long notes are rejected", () => {
  for (const phone of ["123", "98000000000", "8800000000", "+1 9800000000"])
    assert.ok(validateBooking({ ...valid(), phone }).phone);
  assert.ok(
    validateBooking({ ...valid(), name: "   ", note: "x".repeat(301) }).name,
  );
  assert.ok(validateBooking({ ...valid(), note: "x".repeat(301) }).note);
});
test("mock adapter validates even if UI validation is bypassed", async () => {
  const result = await new MockPublicBookingAdapter(0).requestAppointment(
    { ...valid(), branch: "unknown" },
    "invalid",
  );
  assert.equal(result.ok, false);
});
test("concurrent retries create one receipt and returned objects do not mutate storage", async () => {
  const adapter = new MockPublicBookingAdapter(0);
  const [first, retry] = await Promise.all([
    adapter.requestAppointment(valid(), "same-key"),
    adapter.requestAppointment(valid(), "same-key"),
  ]);
  assert.ok(first.ok && retry.ok);
  assert.equal(first.receipt.reference, retry.receipt.reference);
  first.receipt.request.name = "Changed outside adapter";
  const again = await adapter.requestAppointment(valid(), "same-key");
  assert.ok(again.ok);
  assert.equal(again.receipt.request.name, "Sam Example");
  const next = await adapter.requestAppointment(valid(), "new-key");
  assert.ok(next.ok);
  assert.notEqual(next.receipt.reference, retry.receipt.reference);
  assert.equal(next.receipt.status, "demo-only");
});
