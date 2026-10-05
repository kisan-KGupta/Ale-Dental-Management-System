import "dotenv/config";
import { randomUUID } from "node:crypto";
import { hashPassword } from "better-auth/crypto";
import { expect, test } from "@playwright/test";
import { Client } from "pg";

const receptionistId = randomUUID();
const dentistId = randomUUID();
const receptionistEmail = `${receptionistId}@example.invalid`;
const dentistEmail = `${dentistId}@example.invalid`;
const password = "SyntheticVisitBrowser!123456789";
const date = "2036-07-10";
const connectionString = process.env.DATABASE_URL;
if (!connectionString) throw new Error("DATABASE_URL is required for visit browser acceptance.");
const db = new Client({ connectionString });

test.beforeAll(async () => {
  await db.connect();
  const branch = await db.query<{ id: string }>('SELECT "id" FROM "Branch" WHERE "code" = $1', ["B1"]);
  const roles = await db.query<{ id: string; code: string }>('SELECT "id", "code" FROM "Role" WHERE "code" = ANY($1::text[])', [["RECEPTIONIST", "DENTIST"]]);
  const branchId = branch.rows[0]?.id;
  const receptionistRole = roles.rows.find((role) => role.code === "RECEPTIONIST")?.id;
  const dentistRole = roles.rows.find((role) => role.code === "DENTIST")?.id;
  if (!branchId || !receptionistRole || !dentistRole) throw new Error("Synthetic branch and roles are required.");
  for (const [id, name, email, roleId] of [
    [receptionistId, "Synthetic visit receptionist", receptionistEmail, receptionistRole],
    [dentistId, "Synthetic visit dentist", dentistEmail, dentistRole],
  ]) {
    await db.query('INSERT INTO "User" ("id", "name", "email", "roleId", "branchId", "updatedAt") VALUES ($1, $2, $3, $4, $5, NOW())',
      [id, name, email, roleId, branchId]);
    await db.query('INSERT INTO "Account" ("id", "providerId", "accountId", "userId", "password", "updatedAt") VALUES ($1, $2, $3, $4, $5, NOW())',
      [randomUUID(), "credential", id, id, await hashPassword(password)]);
  }
  await db.query('INSERT INTO "StaffProfile" ("id", "userId", "branchId", "designation") VALUES ($1, $2, $3, $4)',
    [randomUUID(), dentistId, branchId, "Dentist"]);
});

test.afterAll(async () => {
  const users = [receptionistId, dentistId];
  const appointmentIds = (await db.query<{ id: string }>('SELECT "subjectId" AS "id" FROM "AuditEvent" WHERE "actorId" = $1 AND "action" = $2', [receptionistId, "appointment.created"])).rows.map((row) => row.id);
  const visitIds = (await db.query<{ id: string }>('SELECT "id" FROM "Visit" WHERE "appointmentId" = ANY($1::text[])', [appointmentIds])).rows.map((row) => row.id);
  const noteIds = (await db.query<{ id: string }>('SELECT "id" FROM "ClinicalNote" WHERE "visitId" = ANY($1::text[])', [visitIds])).rows.map((row) => row.id);
  const prescriptionIds = (await db.query<{ id: string }>('SELECT "id" FROM "Prescription" WHERE "visitId" = ANY($1::text[])', [visitIds])).rows.map((row) => row.id);
  const followUpIds = (await db.query<{ id: string }>('SELECT "id" FROM "FollowUp" WHERE "visitId" = ANY($1::text[])', [visitIds])).rows.map((row) => row.id);
  const testIds = (await db.query<{ id: string }>('SELECT "id" FROM "TestRequest" WHERE "visitId" = ANY($1::text[])', [visitIds])).rows.map((row) => row.id);
  const resultIds = (await db.query<{ id: string }>('SELECT "id" FROM "TestResult" WHERE "testRequestId" = ANY($1::text[])', [testIds])).rows.map((row) => row.id);
  const documentIds = (await db.query<{ id: string }>('SELECT "id" FROM "Document" WHERE "visitId" = ANY($1::text[])', [visitIds])).rows.map((row) => row.id);
  await db.query('DELETE FROM "AuditEvent" WHERE "subjectId" = ANY($1::text[]) OR "subjectId" = ANY($2::text[]) OR "subjectId" = ANY($3::text[])', [testIds, resultIds, documentIds]);
  await db.query('DELETE FROM "TestResult" WHERE "id" = ANY($1::text[])', [resultIds]);
  await db.query('DELETE FROM "TestRequest" WHERE "id" = ANY($1::text[])', [testIds]);
  await db.query('DELETE FROM "Document" WHERE "id" = ANY($1::text[])', [documentIds]);
  await db.query('DELETE FROM "AuditEvent" WHERE "subjectId" = ANY($1::text[]) OR "subjectId" = ANY($2::text[])', [prescriptionIds, followUpIds]);
  await db.query('DELETE FROM "PrescriptionItem" WHERE "prescriptionId" = ANY($1::text[])', [prescriptionIds]);
  await db.query('DELETE FROM "Prescription" WHERE "id" = ANY($1::text[])', [prescriptionIds]);
  await db.query('DELETE FROM "FollowUp" WHERE "id" = ANY($1::text[])', [followUpIds]);
  const planIds = (await db.query<{ id: string }>('SELECT "id" FROM "TreatmentPlan" WHERE "visitId" = ANY($1::text[])', [visitIds])).rows.map((row) => row.id);
  const itemIds = (await db.query<{ id: string }>('SELECT "id" FROM "TreatmentItem" WHERE "planId" = ANY($1::text[])', [planIds])).rows.map((row) => row.id);
  await db.query('DELETE FROM "AuditEvent" WHERE "subjectId" = ANY($1::text[]) OR "subjectId" = ANY($2::text[])', [planIds, itemIds]);
  await db.query('DELETE FROM "TreatmentItem" WHERE "id" = ANY($1::text[])', [itemIds]);
  await db.query('DELETE FROM "TreatmentPlan" WHERE "id" = ANY($1::text[])', [planIds]);
  await db.query('DELETE FROM "AuditEvent" WHERE "subjectId" = ANY($1::text[])', [noteIds]);
  await db.query('DELETE FROM "ClinicalNote" WHERE "id" = ANY($1::text[])', [noteIds]);
  await db.query('DELETE FROM "AuditEvent" WHERE "subjectId" = ANY($1::text[]) OR "subjectId" = ANY($2::text[]) OR "actorId" = ANY($3::text[])', [appointmentIds, visitIds, users]);
  await db.query('DELETE FROM "Visit" WHERE "id" = ANY($1::text[])', [visitIds]);
  await db.query('DELETE FROM "Appointment" WHERE "id" = ANY($1::text[])', [appointmentIds]);
  await db.query('DELETE FROM "StaffProfile" WHERE "userId" = $1', [dentistId]);
  await db.query('DELETE FROM "Session" WHERE "userId" = ANY($1::text[])', [users]);
  await db.query('DELETE FROM "Account" WHERE "userId" = ANY($1::text[])', [users]);
  await db.query('DELETE FROM "User" WHERE "id" = ANY($1::text[])', [users]);
  await db.end();
});

async function login(page: import("@playwright/test").Page, email: string) {
  await page.goto("/login");
  await page.getByLabel("Staff email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Sign in to saved records" }).click();
  await expect(page).toHaveURL(/\/app\/live-patients$/, { timeout: 15000 });
}

test("check-in creates a saved visit that a dentist can open, complete, and reload", async ({ page }) => {
  test.setTimeout(120_000);
  await login(page, receptionistEmail);
  await page.getByRole("link", { name: "Appointments" }).click();
  const booking = page.getByRole("region", { name: "Book appointment" });
  await booking.getByLabel("Registered patient").selectOption({ label: "SYN-0001 · Synthetic Patient One" });
  await booking.getByLabel("Dentist").selectOption({ label: "Synthetic visit dentist" });
  await booking.getByLabel("Appointment date").fill(date);
  await booking.getByLabel("Start time").fill("13:00");
  await booking.getByLabel("End time").fill("13:30");
  await booking.getByRole("button", { name: "Book appointment" }).click();
  await expect(page.getByRole("status")).toContainText("Appointment booked");
  const row = page.getByRole("row", { name: /SYN-0001/ });
  await row.getByRole("button", { name: "Check in" }).click();
  await expect(row).toContainText("CHECKED IN");
  await page.goto("/app/live-visits");
  await expect(page.getByRole("heading", { name: "Access unavailable" })).toBeVisible();
  await page.goto("/app/live-appointments");
  await page.getByRole("button", { name: "Sign out" }).click();
  await login(page, dentistEmail);
  await page.getByRole("link", { name: "Appointments" }).click();
  await page.getByLabel("Date in Nepal").fill(date);
  await page.getByRole("button", { name: "Show appointments" }).click();
  await page.getByRole("row", { name: /SYN-0001/ }).getByRole("link", { name: "Open visit" }).click();
  await expect(page.getByRole("heading", { name: "Patient visits" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Visit details" })).toContainText("Synthetic Patient One");
  await page.getByRole("button", { name: "Start visit" }).click();
  await expect(page.getByRole("region", { name: "Visit details" })).toContainText("IN PROGRESS");
  const clinical = page.getByRole("region", { name: "Clinical documentation" });
  await clinical.getByLabel("Chief complaint").fill("Synthetic tooth pain");
  await clinical.getByLabel("Clinical findings").fill("Synthetic tenderness on examination");
  await clinical.getByLabel("Diagnosis").fill("Synthetic dental diagnosis");
  await clinical.getByLabel("Dentist clinical note").fill("Synthetic assessment recorded by dentist");
  await clinical.getByRole("button", { name: "Save clinical note" }).click();
  await expect(clinical.getByRole("status")).toContainText("Clinical note saved");
  const treatment = page.getByRole("region", { name: "Treatment plans" });
  await treatment.getByRole("button", { name: "Create treatment plan" }).click();
  await expect(treatment.getByRole("status")).toContainText("Treatment plan created");
  await treatment.getByRole("combobox", { name: /Procedure/ }).selectOption({ index: 1 });
  await treatment.getByLabel("Tooth or area (optional)").fill("16");
  await treatment.getByRole("button", { name: "Add procedure" }).click();
  await expect(treatment.getByRole("status")).toContainText("Procedure added");
  await treatment.getByRole("button", { name: "Accept plan" }).click();
  await treatment.getByRole("button", { name: "Accept procedure" }).click();
  await treatment.getByRole("button", { name: "Mark procedure completed" }).click();
  await treatment.getByRole("button", { name: "Complete plan" }).click();
  await expect(treatment).toContainText("Plan COMPLETED");
  const prescriptions = page.getByRole("region", { name: "Prescriptions" });
  await prescriptions.getByRole("group", { name: "Medicine 1" }).getByLabel("Medicine name").fill("Synthetic medicine A");
  await prescriptions.getByRole("group", { name: "Medicine 1" }).getByLabel("Dosage").fill("Synthetic dose A");
  await prescriptions.getByRole("group", { name: "Medicine 1" }).getByLabel("Frequency").fill("Synthetic frequency A");
  await prescriptions.getByRole("group", { name: "Medicine 1" }).getByLabel("Duration").fill("Synthetic duration A");
  await prescriptions.getByRole("button", { name: "Add another medicine" }).click();
  await prescriptions.getByRole("group", { name: "Medicine 2" }).getByLabel("Medicine name").fill("Synthetic medicine B");
  await prescriptions.getByRole("group", { name: "Medicine 2" }).getByLabel("Dosage").fill("Synthetic dose B");
  await prescriptions.getByRole("group", { name: "Medicine 2" }).getByLabel("Frequency").fill("Synthetic frequency B");
  await prescriptions.getByRole("group", { name: "Medicine 2" }).getByLabel("Duration").fill("Synthetic duration B");
  await prescriptions.getByRole("button", { name: "Save prescription" }).click();
  await expect(prescriptions.getByRole("status")).toContainText("Prescription saved");
  const followUps = page.getByRole("region", { name: "Follow-ups" });
  await followUps.getByLabel("Follow-up date").fill("2036-11-14");
  await followUps.getByLabel("Reason").fill("Synthetic review visit");
  await followUps.getByLabel("Instructions (optional)").fill("Synthetic home instructions");
  await followUps.getByRole("button", { name: "Save follow-up" }).click();
  await expect(followUps.getByRole("status")).toContainText("Follow-up saved");
  const diagnostics = page.getByRole("region", { name: "Test requests and results" });
  await diagnostics.getByLabel("Test name").fill("Synthetic imaging request");
  await diagnostics.getByLabel("Instructions (optional)").fill("Synthetic imaging instructions");
  await diagnostics.getByRole("button", { name: "Save test request" }).click();
  await expect(diagnostics).toContainText("Synthetic imaging request");
  await diagnostics.getByLabel("Result for Synthetic imaging request").fill("Synthetic normal result");
  await diagnostics.getByRole("button", { name: "Record result" }).click();
  await expect(diagnostics).toContainText("Synthetic normal result");
  const documents = page.getByRole("region", { name: "Clinical documents" });
  await documents.getByLabel("Document name").fill("Synthetic imaging record");
  await documents.getByLabel("Document type").fill("Imaging");
  await documents.getByRole("button", { name: "Register document metadata" }).click();
  await expect(documents).toContainText("Synthetic imaging record");
  const history = page.getByRole("region", { name: "Clinical history" });
  await expect(history).toContainText("Synthetic imaging request");
  await expect(history).toContainText("Synthetic imaging record");
  await expect(history).toContainText("Synthetic dental diagnosis");
  await expect(history).toContainText("Synthetic medicine A");
  await expect(history).toContainText("Synthetic review visit");
  await page.getByRole("button", { name: "Complete visit" }).click();
  await expect(page.getByRole("region", { name: "Visit details" })).toContainText("COMPLETED");
  await page.reload();
  await expect(page.getByRole("region", { name: "Visit details" })).toContainText("COMPLETED");
  await expect(page.getByRole("region", { name: "Clinical documentation" })).toContainText("Synthetic assessment recorded by dentist");
  await expect(page.getByRole("region", { name: "Treatment plans" })).toContainText("Plan COMPLETED");
  await expect(page.getByRole("region", { name: "Treatment plans" })).toContainText("Tooth/area 16");
  await expect(page.getByRole("region", { name: "Prescriptions" })).toContainText("Synthetic medicine B");
  await expect(page.getByRole("region", { name: "Follow-ups" })).toContainText("Synthetic review visit");
  await expect(page.getByRole("region", { name: "Test requests and results" })).toContainText("Synthetic normal result");
  await expect(page.getByRole("region", { name: "Clinical documents" })).toContainText("Synthetic imaging record");
  await expect(page.getByRole("region", { name: "Clinical history" })).toContainText("Synthetic imaging request");
});
