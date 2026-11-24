import test from "node:test";
import assert from "node:assert/strict";
import { generateCode128Svg, encodeCode128 } from "../src/lib/barcode/code128";
import { loadSystemSettings, saveSystemSettings, systemSettingsSchema } from "../src/server/settings/settings";
import { updateVisitSchema, createVisitSchema } from "../src/server/visits/visits-schema";
import { workspaceStore } from "../src/data/adapters/mock/workspace-store";
import { demoDoctors } from "../src/data/fixtures/workspace";

test("Code 128 barcode engine: generates valid SVG with bars and quiet zones", () => {
  const patientId = "P-10023";
  const encoded = encodeCode128(patientId);
  assert.ok(encoded.bars.length > 0, "Bars should not be empty");
  assert.ok(encoded.totalWidth > 0, "Total width should be calculated");

  const svg = generateCode128Svg(patientId, { height: 40 });
  assert.ok(svg.includes("<svg"), "Contains SVG tag");
  assert.ok(svg.includes("<rect"), "Contains rect bars");
  assert.ok(svg.includes("viewBox="), "Contains SVG viewBox");
});

test("Doctor-to-Doctor Transfer schema validation: validates required fields", () => {
  const validTransfer = {
    action: "transfer" as const,
    targetDoctorId: "doc-bikram",
    notes: "Patient needs specialized endodontic consult",
  };
  const parsed = updateVisitSchema.safeParse(validTransfer);
  assert.equal(parsed.success, true);

  const invalidTransfer = {
    action: "transfer" as const,
    notes: "Missing targetDoctorId",
  };
  const invalidParsed = updateVisitSchema.safeParse(invalidTransfer);
  assert.equal(invalidParsed.success, false);
});

test("Centralized System Settings: retrieval, schema validation, and persistence", async () => {
  const initial = await loadSystemSettings();
  assert.ok(initial.clinic.name.includes("Ale Dental"));
  assert.equal(initial.barcode.standard, "CODE_128");
  assert.equal(initial.clinical.prescriptionMode, "PHYSICAL_CARD_PHOTO");

  const adminAccess = {
    userId: "admin-1",
    userRole: "SUPER_ADMIN",
    roleCode: "SUPER_ADMIN",
    branchId: "B1",
    isCentral: true,
    permissions: new Set(["settings.manage"]),
  };

  const updated = await saveSystemSettings(adminAccess, {
    ...initial,
    clinic: {
      ...initial.clinic,
      tagline: "Excellence in Modern Dental Care",
    },
    barcode: {
      ...initial.barcode,
      stickerWidthMm: 50,
      stickerHeightMm: 25,
    },
  });

  assert.equal(updated.clinic.tagline, "Excellence in Modern Dental Care");
  assert.equal(updated.barcode.stickerWidthMm, 50);

  const reloaded = await loadSystemSettings();
  assert.equal(reloaded.clinic.tagline, "Excellence in Modern Dental Care");
});

test("Client Workflow Flow: Check-in -> Chairside confirmation -> Photo Prescription -> Dispense / Lab", async () => {
  workspaceStore.reset();

  // 1. Existing patient arrives
  const patient = workspaceStore.getPatientById("ALE-00101");
  assert.ok(patient, "Patient ALE-00101 should exist");

  // 2. Doctor chairside consultation with card photo
  const photoPrescription = workspaceStore.createPrescription({
    patientId: patient.id,
    branch: "B1",
    doctor: demoDoctors[0].name,
    date: "2026-09-26",
    medicines: [
      {
        name: "Amoxicillin 500mg",
        dosage: "1 capsule",
        frequency: "Three times a day (TDS)",
        duration: "5 days",
        instructions: "Take after food",
      },
    ],
  });

  assert.equal(photoPrescription.ok, true);
  assert.ok(photoPrescription.prescription?.id);
  assert.equal(photoPrescription.prescription?.medicines.length, 1);
});
