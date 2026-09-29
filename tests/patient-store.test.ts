import test from "node:test";
import assert from "node:assert/strict";
import { workspaceStore } from "../src/data/adapters/mock/workspace-store";
import { publicBooking } from "../src/data/adapters/mock/public-booking";
import { nepalToday } from "../src/lib/dates";


test("patient store validates name, phone, and age", () => {
  workspaceStore.reset();

  // Missing / short name
  const invalidName = workspaceStore.createPatient({
    name: "A",
    phone: "9841234567",
    age: 25,
    branch: "B1",
  });
  assert.equal(invalidName.ok, false);
  assert.ok(invalidName.errors?.name);

  // Invalid Nepal phone (not 10 digits starting with 98 or 97)
  const invalidPhone = workspaceStore.createPatient({
    name: "Sunil Thapa",
    phone: "12345",
    age: 30,
    branch: "B1",
  });
  assert.equal(invalidPhone.ok, false);
  assert.ok(invalidPhone.errors?.phone);

  // Invalid age
  const invalidAge = workspaceStore.createPatient({
    name: "Sunil Thapa",
    phone: "9841234567",
    age: -5,
    branch: "B1",
  });
  assert.equal(invalidAge.ok, false);
  assert.ok(invalidAge.errors?.age);

  // Valid patient creation
  const valid = workspaceStore.createPatient({
    name: "Sunil Thapa",
    phone: "9841234567",
    age: 32,
    gender: "male",
    branch: "B1",
    address: "Milan Chowk, Butwal",
    medicalAlerts: "Hypertension",
  });
  assert.equal(valid.ok, true);
  assert.ok(valid.patient);
  assert.ok(valid.patient.id.startsWith("ALE-"));
  assert.equal(valid.patient.name, "Sunil Thapa");
  assert.equal(valid.patient.medicalAlerts, "Hypertension");
});

test("duplicate patient detection warns when phone or name matches existing record", () => {
  workspaceStore.reset();

  // Anisha Karki is ALE-00101 with phone 98••••0101
  const dupCheck = workspaceStore.checkDuplicatePatient("Anisha Karki", "9800000101");
  assert.equal(dupCheck.found, true);
  assert.equal(dupCheck.patient?.id, "ALE-00101");

  // Attempting to create duplicate patient triggers warning
  const dupCreate = workspaceStore.createPatient({
    name: "Anisha Karki",
    phone: "9800000101",
    age: 28,
    branch: "B2",
  });
  assert.equal(dupCreate.ok, false);
  assert.ok(dupCreate.duplicateWarning);
  assert.equal(dupCreate.duplicateWarning.found, true);

  // Allow explicit override if confirmed as distinct person
  const overrideCreate = workspaceStore.createPatient(
    {
      name: "Anisha Karki",
      phone: "9800000101",
      age: 28,
      branch: "B2",
    },
    true,
  );
  assert.equal(overrideCreate.ok, true);
  assert.ok(overrideCreate.patient);
  assert.notEqual(overrideCreate.patient.id, "ALE-00101");
});

test("one patient ID works across branches via attachPatientToBranch", () => {
  workspaceStore.reset();

  const patient = workspaceStore.getPatientById("ALE-00102")!; // Bikash Thapa at B1
  assert.ok(!patient.branches.includes("B2"));

  const res = workspaceStore.attachPatientToBranch("ALE-00102", "B2");
  assert.equal(res.ok, true);

  const updated = workspaceStore.getPatientById("ALE-00102")!;
  assert.ok(updated.branches.includes("B1"));
  assert.ok(updated.branches.includes("B2"));
});

test("public booking automatically adds to staff review queue", async () => {
  workspaceStore.reset();

  const beforeCount = workspaceStore.getRequests("B1").length;


  const result = await publicBooking.requestAppointment(
    {
      branch: "butwal",
      service: "cleaning",
      date: nepalToday(),
      time: "morning",
      name: "Sabina Pokharel",
      phone: "9857099887",
      note: "Teeth cleaning and sensitivity consultation",
      acknowledged: true,
    },
    `test-idem-${Date.now()}`,
  );

  assert.equal(result.ok, true);
  const afterRequests = workspaceStore.getRequests("B1");
  assert.equal(afterRequests.length, beforeCount + 1);

  const addedReq = afterRequests[0];
  assert.equal(addedReq.patientName, "Sabina Pokharel");
  assert.equal(addedReq.branch, "B1");
  assert.equal(addedReq.status, "pending");

  // Staff reviews and confirms the request
  const reviewRes = workspaceStore.reviewAppointmentRequest(addedReq.id, "confirm", {
    doctorId: "D1",
    time: "10:30",
  });
  assert.equal(reviewRes.ok, true);
  assert.ok(reviewRes.appointment);
  assert.equal(reviewRes.appointment.service, "cleaning");
  assert.equal(reviewRes.appointment.status, "Confirmed");
});

