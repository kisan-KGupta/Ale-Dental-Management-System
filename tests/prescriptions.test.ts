import test from "node:test";
import assert from "node:assert/strict";
import { workspaceStore } from "../src/data/adapters/mock/workspace-store";
import { workspaceScope } from "../src/lib/workspace";
import { demoDay, demoDoctors } from "../src/data/fixtures/workspace";
import type { CreatePrescriptionInput } from "../src/data/contracts/workspace";

function sample(
  overrides: Partial<CreatePrescriptionInput> = {},
): CreatePrescriptionInput {
  return {
    patientId: "ALE-00101",
    branch: "B1",
    doctor: demoDoctors[0].name,
    date: demoDay,
    medicines: [
      {
        name: "Demo medicine A",
        dosage: "Sample dose",
        frequency: "Sample frequency",
        duration: "Sample duration",
        instructions: "Fictional test data",
      },
    ],
    ...overrides,
  };
}
test("prescriptions preserve patient identity, clone medicine rows, and generate unique IDs", () => {
  workspaceStore.reset();
  const input = sample();
  const first = workspaceStore.createPrescription(input);
  const second = workspaceStore.createPrescription(input);
  assert.equal(first.ok, true);
  assert.notEqual(first.prescription?.id, second.prescription?.id);
  assert.equal(
    first.prescription?.patientName,
    workspaceStore.getPatientById(input.patientId)?.name,
  );
  assert.equal(first.prescription?.regNumber, input.patientId);
  input.medicines[0].name = "Changed form value";
  assert.equal(first.prescription?.medicines[0].name, "Demo medicine A");
});
test("prescriptions reject invalid patient/branch/doctor pairs", () => {
  workspaceStore.reset();
  for (const input of [
    sample({ patientId: "missing" }),
    sample({ patientId: "ALE-00102", branch: "B2" }),
    sample({ doctor: "Aarav · Demo" }),
    sample({ branch: "B2" }),
    sample({ branch: "all" }),
  ]) {
    assert.equal(workspaceStore.createPrescription(input).ok, false);
  }
  const result = workspaceStore.createPrescription(
    sample({
      branch: "B2",
      doctor: demoDoctors.find((d) => d.branch === "B2")!.name,
    }),
  );
  assert.equal(result.ok, true);
});
test("prescriptions reject empty or incomplete medicines and invalid dates without a write", () => {
  workspaceStore.reset();
  const count = workspaceStore.getState().prescriptions.length;
  for (const input of [
    sample({ medicines: [] }),
    sample({ medicines: [{ ...sample().medicines[0], dosage: " " }] }),
    sample({ date: "2026-02-30" }),
    sample({ date: "invalid" }),
  ]) {
    assert.equal(workspaceStore.createPrescription(input).ok, false);
  }
  assert.equal(workspaceStore.getState().prescriptions.length, count);
});
test("prescription history respects branch and role scope, including the central assistant", () => {
  workspaceStore.reset();
  const rx = workspaceStore.createPrescription(
    sample({
      branch: "B2",
      doctor: demoDoctors.find((d) => d.branch === "B2")!.name,
    }),
  ).prescription!;
  const state = workspaceStore.getState();
  assert.ok(
    workspaceScope("super", "all", state).prescriptions.some(
      (r) => r.id === rx.id,
    ),
  );
  assert.ok(
    workspaceScope("assistant", "all", state).prescriptions.some(
      (r) => r.id === rx.id,
    ),
  );
  assert.ok(
    !workspaceScope("branch", "B2", state).prescriptions.some(
      (r) => r.id === rx.id,
    ),
  );
  assert.equal(workspaceScope("cashier", "all", state).prescriptions.length, 0);
  assert.equal(
    workspaceScope("reception", "all", state).prescriptions.length,
    0,
  );
  assert.ok(
    workspaceScope("doctor", "all", state).prescriptions.every(
      (r) => r.branch === "B1" && r.doctor === demoDoctors[0].name,
    ),
  );
});
