import "dotenv/config";
import { randomUUID } from "node:crypto";
import { hashPassword } from "better-auth/crypto";
import { expect, test, type Page } from "@playwright/test";
import { Client } from "pg";
import { submitStaffSignIn } from "./support/staff-sign-in";

const db = new Client({ connectionString: process.env.DATABASE_URL });
const password = "SyntheticLabJourney!123456789";
const ids = { admin: randomUUID(), receptionist: randomUUID(), technician: randomUUID(), verifier: randomUUID(), dentist: randomUUID(), foreign: randomUUID() };
const patientId = randomUUID(), doctorProfileId = randomUUID(), visitId = randomUUID(), serviceId = randomUUID();
const patientName = `Synthetic lab journey ${randomUUID().slice(0, 8)}`;
const testName = `Synthetic lab browser ${randomUUID().slice(0, 8)}`;
let branchId = "", foreignBranchId = "", orderId = "";

async function signIn(page: Page, userId: string) {
  await page.context().clearCookies();
  await page.goto("/login");
  await page.getByLabel("Staff email").fill(`${userId}@example.invalid`);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await submitStaffSignIn(page);
  await page.goto("/app/live-lab");
  await expect(page.getByRole("heading", { name: "Lab", exact: true })).toBeVisible({ timeout: 20000 });
}

test.beforeAll(async () => {
  await db.connect();
  branchId = (await db.query('SELECT id FROM "Branch" WHERE code=$1', ["ALE-BTL-01"])).rows[0].id;
  foreignBranchId = (await db.query('SELECT id FROM "Branch" WHERE code=$1', ["ALE-BTL-02"])).rows[0].id;
  const roles = { admin: "SUPER_ADMIN", receptionist: "RECEPTIONIST", technician: "LAB_TECH", verifier: "LAB_VERIFIER", dentist: "DENTIST", foreign: "RECEPTIONIST" } as const;
  for (const key of Object.keys(ids) as (keyof typeof ids)[]) {
    const roleId = (await db.query('SELECT id FROM "Role" WHERE code=$1', [roles[key]])).rows[0].id;
    const assignedBranch = key === "admin" ? null : key === "foreign" ? foreignBranchId : branchId;
    await db.query('INSERT INTO "User" (id,name,email,"roleId","branchId","updatedAt") VALUES ($1,$2,$3,$4,$5,NOW())', [ids[key], `Synthetic ${key}`, `${ids[key]}@example.invalid`, roleId, assignedBranch]);
    await db.query('INSERT INTO "Account" (id,"providerId","accountId","userId",password,"updatedAt") VALUES ($1,$2,$3,$4,$5,NOW())', [randomUUID(), "credential", ids[key], ids[key], await hashPassword(password)]);
  }
  await db.query('INSERT INTO "StaffProfile" (id,"userId","branchId",designation) VALUES ($1,$2,$3,$4)', [doctorProfileId, ids.dentist, branchId, "Dentist"]);
  await db.query('INSERT INTO "Patient" (id,"patientNumber",name,"updatedAt") VALUES ($1,$2,$3,NOW())', [patientId, `SYN-LAB-BR-${patientId.slice(0, 8)}`, patientName]);
  await db.query('INSERT INTO "BranchPatient" ("branchId","patientId") VALUES ($1,$2)', [branchId, patientId]);
  await db.query('INSERT INTO "Visit" (id,"branchId","patientId","doctorId","visitDate") VALUES ($1,$2,$3,$4,$5)', [visitId, branchId, patientId, doctorProfileId, "2036-12-14"]);
  await db.query('INSERT INTO "Service" (id,code,name) VALUES ($1,$2,$3)', [serviceId, `SYN-LAB-${serviceId.slice(0, 8)}`, "Synthetic dental service"]);
  await db.query('INSERT INTO "BranchPrice" ("branchId","serviceId","amountPaisa","updatedAt") VALUES ($1,$2,$3,NOW())', [branchId, serviceId, 75000]);
});

test.afterAll(async () => {
  const userIds = Object.values(ids);
  const invoices = (await db.query('SELECT id FROM "Invoice" WHERE "patientId"=$1', [patientId])).rows.map(row => row.id);
  const payments = (await db.query('SELECT id FROM "Payment" WHERE "patientId"=$1', [patientId])).rows.map(row => row.id);
  await db.query('DELETE FROM "AuditEvent" WHERE "actorId"=ANY($1::text[])', [userIds]);
  await db.query('DELETE FROM "PaymentAllocation" WHERE "paymentId"=ANY($1::text[])', [payments]);
  await db.query('DELETE FROM "Payment" WHERE id=ANY($1::text[])', [payments]);
  await db.query('DELETE FROM "InvoiceLine" WHERE "invoiceId"=ANY($1::text[])', [invoices]);
  await db.query('DELETE FROM "Invoice" WHERE id=ANY($1::text[])', [invoices]);
  await db.query('DELETE FROM "LabResultEntry" WHERE "itemId" IN (SELECT id FROM "LabOrderItem" WHERE "orderId" IN (SELECT id FROM "LabOrder" WHERE "patientId"=$1))', [patientId]);
  await db.query('DELETE FROM "LabOrderEvent" WHERE "orderId" IN (SELECT id FROM "LabOrder" WHERE "patientId"=$1)', [patientId]);
  await db.query('DELETE FROM "LabOrderItem" WHERE "orderId" IN (SELECT id FROM "LabOrder" WHERE "patientId"=$1)', [patientId]);
  await db.query('DELETE FROM "LabOrder" WHERE "patientId"=$1', [patientId]);
  await db.query('DELETE FROM "Visit" WHERE id=$1', [visitId]);
  await db.query('DELETE FROM "BranchPrice" WHERE "branchId"=$1 AND "serviceId"=$2', [branchId, serviceId]);
  await db.query('DELETE FROM "Service" WHERE id=$1', [serviceId]);
  await db.query('DELETE FROM "LabTest" WHERE name=$1', [testName]);
  await db.query('DELETE FROM "BranchPatient" WHERE "patientId"=$1', [patientId]);
  await db.query('DELETE FROM "Patient" WHERE id=$1', [patientId]);
  await db.query('DELETE FROM "StaffProfile" WHERE id=$1', [doctorProfileId]);
  await db.query('DELETE FROM "Session" WHERE "userId"=ANY($1::text[])', [userIds]);
  await db.query('DELETE FROM "Account" WHERE "userId"=ANY($1::text[])', [userIds]);
  await db.query('DELETE FROM "User" WHERE id=ANY($1::text[])', [userIds]);
  await db.end();
});

test("lab order to released report and branch-safe dental/lab billing", async ({ page, context }) => {
  test.setTimeout(180000);
  await signIn(page, ids.admin);
  await page.getByLabel("Test name").fill(testName);
  await page.getByRole("combobox", { name: /^Department/ }).selectOption("Other");
  await page.getByLabel("Price (NPR, optional)").fill("250.00");
  await page.getByRole("button", { name: "Save lab test" }).click();
  await expect(page.getByRole("status")).toHaveText("Lab test saved.");
  const orderForm = page.getByRole("heading", { name: "New lab order" }).locator("..").locator("form");
  await expect(orderForm.getByRole("checkbox", { name: new RegExp(testName) })).toBeVisible({ timeout: 10000 });
  await orderForm.getByLabel("Registered patient").selectOption(patientId);
  await orderForm.getByLabel("Referring dentist").selectOption(doctorProfileId);
  await orderForm.getByRole("checkbox", { name: new RegExp(testName) }).check();
  await orderForm.getByRole("button", { name: "Save lab order" }).click();
  await expect(page.getByText(/Lab order LAB-.* saved\./)).toBeVisible();
  orderId = (await db.query('SELECT id FROM "LabOrder" WHERE "patientId"=$1', [patientId])).rows[0].id;
  const itemId = (await db.query('SELECT id FROM "LabOrderItem" WHERE "orderId"=$1', [orderId])).rows[0].id;
  const openOrder = async () => page.getByRole("row").filter({ hasText: patientName }).getByRole("button", { name: "Open" }).click();

  await signIn(page, ids.receptionist); await openOrder();
  await page.getByRole("button", { name: "Record sample collection" }).click();
  await expect(page.getByRole("heading", { name: /SAMPLE COLLECTED/ })).toBeVisible();

  await signIn(page, ids.technician); await openOrder();
  await page.getByRole("button", { name: "Start processing" }).click();
  await page.getByLabel("Result value").fill("Synthetic textual result");
  await page.getByRole("button", { name: "Save result revision" }).click();
  await expect(page.getByRole("status")).toContainText("Result revision saved");
  await page.getByRole("button", { name: "Submit results for verification" }).click();
  await expect(page.getByRole("heading", { name: /RESULTS ENTERED/ })).toBeVisible();
  const illegalVerify = await context.request.patch(`/api/lab/orders/${orderId}`, { data: { status: "VERIFIED" } });
  expect(illegalVerify.status()).toBe(403);

  await signIn(page, ids.verifier); await openOrder();
  await page.getByRole("button", { name: "Verify results" }).click();
  await page.getByRole("button", { name: "Release report" }).click();
  await page.getByRole("link", { name: "Open and print released report" }).click();
  await expect(page.getByText("LABORATORY REPORT")).toBeVisible();
  await expect(page.getByText("Synthetic textual result")).toBeVisible();
  await page.emulateMedia({ media: "print" });
  await expect(page.locator(".lab-report-sheet")).toBeVisible();
  await expect(page.getByRole("button", { name: "Print released report" })).toBeHidden();
  await page.emulateMedia({ media: "screen" });
  const token = (await db.query('SELECT "qrToken" FROM "LabOrder" WHERE id=$1', [orderId])).rows[0].qrToken as string;
  expect(token).toMatch(/^[a-f0-9]{64}$/);
  await context.clearCookies();
  await page.goto(`/lab/reports/scan/${token}`);
  await expect(page).toHaveURL(/\/login\?next=/);
  await page.getByLabel("Staff email").fill(`${ids.dentist}@example.invalid`);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await submitStaffSignIn(page);
  await expect(page).toHaveURL(new RegExp(`/app/live-lab/reports/${orderId}`), { timeout: 20000 });
  await expect(page.getByText("Synthetic textual result")).toBeVisible();
  await context.clearCookies();
  await page.goto("/login");
  await page.getByLabel("Staff email").fill(`${ids.foreign}@example.invalid`);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await submitStaffSignIn(page);
  const foreignResponse = await page.goto(`/lab/reports/scan/${token}`);
  expect(foreignResponse?.status()).toBe(403);

  await signIn(page, ids.receptionist);
  await page.goto("/app/live-billing");
  const invoiceForm = page.getByRole("region", { name: "Create invoice" });
  await invoiceForm.getByLabel("Invoice type").selectOption("LAB");
  await invoiceForm.getByLabel("Registered patient").selectOption(patientId);
  await invoiceForm.getByRole("checkbox", { name: new RegExp(testName) }).check();
  await invoiceForm.getByRole("button", { name: "Create invoice" }).click();
  await expect(page.getByRole("status")).toContainText("Invoice INV-");
  await expect(page.getByRole("region", { name: "Invoice details" })).toContainText("NPR 250.00");
  await page.getByRole("button", { name: "Preview invoice print" }).click();
  await expect(page.getByRole("region", { name: "Invoice print view" })).toContainText("LAB");
  await page.getByRole("button", { name: "Close preview" }).click();
  await page.getByLabel("Amount received (NPR)").fill("100.00");
  await page.getByRole("button", { name: "Record payment" }).click();
  await expect(page.getByRole("region", { name: "Payment receipt" })).toContainText("NPR 100.00");
  await invoiceForm.getByLabel("Invoice type").selectOption("DENTAL");
  await invoiceForm.getByLabel("Registered patient").selectOption(patientId);
  await invoiceForm.getByLabel("Patient visit").selectOption(visitId);
  await invoiceForm.getByLabel("Service").selectOption(serviceId);
  await invoiceForm.getByRole("button", { name: "Add service line" }).click();
  await invoiceForm.getByRole("button", { name: "Create invoice" }).click();
  await expect(page.getByRole("status")).toContainText("Invoice INV-");
  await page.getByRole("button", { name: "Preview combined statement" }).click();
  await expect(page.getByRole("region", { name: "Dental and lab statement print view" })).toContainText("NPR 1,000.00");
  const finances = await db.query('SELECT COUNT(DISTINCT i.id)::int AS invoices, SUM(i."totalPaisa")::text AS total, COALESCE((SELECT SUM("amountPaisa") FROM "Payment" WHERE "patientId"=$1),0)::text AS paid FROM "Invoice" i WHERE i."patientId"=$1', [patientId]);
  expect(finances.rows[0]).toMatchObject({ invoices: 2, total: "100000", paid: "10000" });
  expect((await db.query('SELECT COUNT(*)::int AS count FROM "InvoiceLine" WHERE "labOrderItemId"=$1', [itemId])).rows[0].count).toBe(1);
  expect((await db.query('SELECT COUNT(*)::int AS count FROM "PaymentAllocation" WHERE "invoiceId" IN (SELECT id FROM "Invoice" WHERE "patientId"=$1)', [patientId])).rows[0].count).toBe(1);
  expect((await context.request.post("/api/invoices", { data: { category: "LAB", branchId, patientId, labOrderItemIds: [itemId], idempotencyKey: randomUUID() } })).status()).toBe(409);
});
