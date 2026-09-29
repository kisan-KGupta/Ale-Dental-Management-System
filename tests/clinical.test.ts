import test from "node:test";
import assert from "node:assert/strict";
import { workspaceStore } from "../src/data/adapters/mock/workspace-store";
import { workspaceScope } from "../src/lib/workspace";
import { demoDay } from "../src/data/fixtures/workspace";

test("clinical notes: creation, validation, and retrieval", () => {
  workspaceStore.reset();

  // Fails with empty title
  const invalid = workspaceStore.createClinicalNote({
    patientId: "ALE-00101",
    branch: "B1",
    doctor: "D1",
    date: demoDay,
    title: "",
  });
  assert.equal(invalid.ok, false);
  assert.ok(invalid.error);

  // Successfully records note
  const valid = workspaceStore.createClinicalNote({
    patientId: "ALE-00101",
    branch: "B1",
    doctor: "D1",
    date: demoDay,
    title: "Class II Composite Restoration",
    chiefComplaint: "Food lodgement between lower molars",
    diagnosis: "Dental caries #36 Disto-occlusal",
    clinicalFindings: "Enamel breakdown, pulp vitality normal",
    procedurePerformed: "Excavation, sectional matrix, etching, bonding, composite cure",
    prescriptions: "Avoid hard chewing for 24 hours",
    nextVisitDate: "2026-10-15",
  });

  assert.equal(valid.ok, true);
  assert.ok(valid.note);
  assert.ok(valid.note.id.startsWith("NOTE-"));
  assert.equal(valid.note.diagnosis, "Dental caries #36 Disto-occlusal");

  // Retrieve patient notes
  const notes = workspaceStore.getClinicalNotes("ALE-00101", "B1");
  assert.ok(notes.some((n) => n.id === valid.note?.id));
});

test("treatment planning: propose, accept, and complete lifecycle", () => {
  workspaceStore.reset();

  // Propose treatment item
  const res = workspaceStore.createTreatmentPlanItem({
    patientId: "ALE-00101",
    branch: "B1",
    doctor: "D1",
    toothNumber: "15",
    procedure: "Root Canal Treatment + PFM Crown",
    estimatedCost: 18000,
    notes: "Symptomatic pulpitis",
  });

  assert.equal(res.ok, true);
  assert.ok(res.item);
  const itemId = res.item.id;
  assert.equal(res.item.status, "Proposed");
  assert.equal(res.item.toothNumber, "15");

  // Accept treatment plan
  const accepted = workspaceStore.updateTreatmentPlanStatus(itemId, "Accepted");
  assert.equal(accepted.ok, true);
  assert.equal(accepted.item?.status, "Accepted");

  // Complete treatment
  const completed = workspaceStore.updateTreatmentPlanStatus(itemId, "Completed");
  assert.equal(completed.ok, true);
  assert.equal(completed.item?.status, "Completed");
  assert.equal(completed.item?.dateCompleted, demoDay);
});

test("clinical documents: request, imaging logs, and review status", () => {
  workspaceStore.reset();

  const doc = workspaceStore.createClinicalDocument({
    patientId: "ALE-00101",
    branch: "B1",
    name: "Pre-operative OPG Panoramic",
    type: "Imaging",
    status: "Result pending",
    notes: "Assess mandibular canal proximity to lower third molar",
  });

  assert.equal(doc.ok, true);
  assert.ok(doc.document);
  assert.equal(doc.document.status, "Result pending");
  const docId = doc.document.id;

  // Review document
  const reviewed = workspaceStore.updateClinicalDocumentStatus(docId, "Reviewed");
  assert.equal(reviewed.ok, true);
  assert.equal(reviewed.document?.status, "Reviewed");
});

test("branch scoping restricts clinical records to their registered branch", () => {
  workspaceStore.reset();

  // Create note at Branch B1
  const b1Note = workspaceStore.createClinicalNote({
    patientId: "ALE-00101",
    branch: "B1",
    doctor: "D1",
    date: demoDay,
    title: "Butwal Visit",
  });
  assert.equal(b1Note.ok, true);

  // Scope to branch B2 (Tansen) via central user selecting B2
  const tansenScope = workspaceScope("super", "B2", workspaceStore.getState());
  assert.equal(
    tansenScope.notes.some((n) => n.id === b1Note.note?.id),
    false,
    "B1 clinical note must not be visible in B2 branch scope",
  );

  // Scope to central (Super Admin) all branches
  const centralScope = workspaceScope("super", "all", workspaceStore.getState());
  assert.equal(
    centralScope.notes.some((n) => n.id === b1Note.note?.id),
    true,
    "B1 clinical note must be visible in central super admin scope",
  );
});
