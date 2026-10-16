import { submitStaffSignIn } from "./support/staff-sign-in";
import "dotenv/config";
import { randomUUID } from "node:crypto";
import { hashPassword } from "better-auth/crypto";
import { expect, test } from "@playwright/test";
import { Client } from "pg";

const password = "SyntheticReportsBrowser!123456789";
const adminId = randomUUID();
const adminEmail = `${adminId}@example.invalid`;
const receptionistId = randomUUID();
const receptionistEmail = `${receptionistId}@example.invalid`;
const patientId = randomUUID();
const patientNumber = `SYN-RPT-${randomUUID().slice(0, 8)}`;
const patientName = `Synthetic report browser patient ${randomUUID().slice(0, 8)}`;
const auditId = randomUUID();
const auditAction = `report.browser_${randomUUID().slice(0, 8)}`;
const connectionString = process.env.DATABASE_URL;
if (!connectionString) throw new Error("DATABASE_URL is required for browser acceptance.");
const db = new Client({ connectionString });
let branchId = "";

test.beforeAll(async () => {
  await db.connect();
  const branch = await db.query<{ id: string }>('SELECT "id" FROM "Branch" WHERE "code" = $1', ["B1"]);
  const adminRole = await db.query<{ id: string }>('SELECT "id" FROM "Role" WHERE "code" = $1', ["SUPER_ADMIN"]);
  const receptionistRole = await db.query<{ id: string }>('SELECT "id" FROM "Role" WHERE "code" = $1', ["RECEPTIONIST"]);
  if (!branch.rows[0] || !adminRole.rows[0] || !receptionistRole.rows[0]) {
    throw new Error("Synthetic branch and role seed is required.");
  }
  branchId = branch.rows[0].id;
  const hashedPassword = await hashPassword(password);
  await db.query(
    'INSERT INTO "User" ("id", "name", "email", "roleId", "updatedAt") VALUES ($1, $2, $3, $4, NOW())',
    [adminId, "Synthetic report browser administrator", adminEmail, adminRole.rows[0].id],
  );
  await db.query(
    'INSERT INTO "User" ("id", "name", "email", "roleId", "branchId", "updatedAt") VALUES ($1, $2, $3, $4, $5, NOW())',
    [receptionistId, "Synthetic report browser receptionist", receptionistEmail, receptionistRole.rows[0].id, branchId],
  );
  for (const [id, hashed] of [[adminId, hashedPassword], [receptionistId, hashedPassword]]) {
    await db.query(
      'INSERT INTO "Account" ("id", "providerId", "accountId", "userId", "password", "updatedAt") VALUES ($1, $2, $3, $4, $5, NOW())',
      [randomUUID(), "credential", id, id, hashed],
    );
  }
  await db.query(
    'INSERT INTO "Patient" ("id", "patientNumber", "name", "updatedAt") VALUES ($1, $2, $3, NOW())',
    [patientId, patientNumber, patientName],
  );
  await db.query(
    'INSERT INTO "BranchPatient" ("branchId", "patientId", "registeredAt") VALUES ($1, $2, NOW())',
    [branchId, patientId],
  );
  await db.query(
    'INSERT INTO "AuditEvent" ("id", "actorId", "branchId", "action", "subject", "subjectId") VALUES ($1, $2, $3, $4, $5, $6)',
    [auditId, adminId, branchId, auditAction, "patient", patientId],
  );
});

test.afterAll(async () => {
  await db.query('DELETE FROM "AuditEvent" WHERE "id" = $1', [auditId]);
  await db.query('DELETE FROM "BranchPatient" WHERE "patientId" = $1', [patientId]);
  await db.query('DELETE FROM "Patient" WHERE "id" = $1', [patientId]);
  await db.query('DELETE FROM "Session" WHERE "userId" = ANY($1::text[])', [[adminId, receptionistId]]);
  await db.query('DELETE FROM "Account" WHERE "userId" = ANY($1::text[])', [[adminId, receptionistId]]);
  await db.query('DELETE FROM "User" WHERE "id" = ANY($1::text[])', [[adminId, receptionistId]]);
  await db.end();
});

async function signIn(page: import("@playwright/test").Page, email: string) {
  await page.goto("/login");
  await page.getByLabel("Staff email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await submitStaffSignIn(page);
  await expect(page).toHaveURL(/\/app\/live-dashboard$/, { timeout: 20_000 });
}

test("authorized reports and audit filters persist while unauthorized staff are rejected", async ({ page, browser }) => {
  test.setTimeout(60_000);
  await signIn(page, adminEmail);
  await page.getByRole("navigation", { name: "Persistent workspace navigation" }).getByRole("link", { name: "Reports", exact: true }).click();
  await expect(page).toHaveURL(/\/app\/live-reports/);
  await expect(page.getByRole("heading", { name: "Reports and audit" })).toBeVisible();
  await page.locator('input[name="from"]').fill("2026-10-01");
  await page.locator('input[name="to"]').fill("2026-10-31");
  await page.locator('select[name="branchId"]').selectOption(branchId);
  await page.getByLabel("Audit action").fill(auditAction);
  await page.getByRole("button", { name: "Apply filters" }).click();
  await expect(page).toHaveURL(new RegExp(`branchId=${branchId}`));
  await expect(page.getByRole("heading", { name: "Patient report" })).toBeVisible();
  await expect(page.getByRole("cell", { name: patientName })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Doctor activity" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Branch summary" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Patient outstanding balances" })).toBeVisible();
  await expect(page.getByRole("cell", { name: auditAction })).toBeVisible();
  await page.reload();
  await expect(page.locator('input[name="from"]')).toHaveValue("2026-10-01");
  await expect(page.locator('input[name="to"]')).toHaveValue("2026-10-31");
  await expect(page.locator('select[name="branchId"]')).toHaveValue(branchId);
  await expect(page.getByLabel("Audit action")).toHaveValue(auditAction);
  await expect(page.getByRole("cell", { name: patientName })).toBeVisible();

  const deniedContext = await browser.newContext();
  try {
    const deniedPage = await deniedContext.newPage();
    await signIn(deniedPage, receptionistEmail);
    await deniedPage.goto("/app/reports");
    await expect(deniedPage).toHaveURL(/\/app\/live-reports$/);
    await expect(deniedPage.getByRole("heading", { name: "Access unavailable" })).toBeVisible();
  } finally {
    await deniedContext.close();
  }
});
