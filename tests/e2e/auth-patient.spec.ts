import { submitStaffSignIn } from "./support/staff-sign-in";
import "dotenv/config";
import { randomUUID } from "node:crypto";
import { hashPassword } from "better-auth/crypto";
import { expect, test } from "@playwright/test";
import { Client } from "pg";

const userId = randomUUID();
const email = `${userId}@example.invalid`;
const password = "SyntheticBrowser!123456789";
const patientName = `Synthetic Browser Patient ${userId.slice(0, 8)}`;
const adminId = randomUUID();
const adminEmail = `${adminId}@example.invalid`;
const newStaffEmail = `${randomUUID()}@example.invalid`;
const newStaffPassword = "SyntheticNewStaff!123456789";
const connectionString = process.env.DATABASE_URL;
if (!connectionString) throw new Error("DATABASE_URL is required for browser acceptance.");
const db = new Client({ connectionString });

test.beforeAll(async () => {
  await db.connect();
  const role = await db.query<{ id: string }>('SELECT "id" FROM "Role" WHERE "code" = $1', ["RECEPTIONIST"]);
  const branch = await db.query<{ id: string }>('SELECT "id" FROM "Branch" WHERE "code" = $1', ["B1"]);
  if (!role.rows[0] || !branch.rows[0]) throw new Error("Synthetic branch and role seed is required.");
  await db.query(
    'INSERT INTO "User" ("id", "name", "email", "roleId", "branchId", "updatedAt") VALUES ($1, $2, $3, $4, $5, NOW())',
    [userId, "Synthetic browser receptionist", email, role.rows[0].id, branch.rows[0].id],
  );
  await db.query(
    'INSERT INTO "Account" ("id", "providerId", "accountId", "userId", "password", "updatedAt") VALUES ($1, $2, $3, $4, $5, NOW())',
    [randomUUID(), "credential", userId, userId, await hashPassword(password)],
  );
  const adminRole = await db.query<{ id: string }>('SELECT "id" FROM "Role" WHERE "code" = $1', ["SUPER_ADMIN"]);
  if (!adminRole.rows[0]) throw new Error("Synthetic super admin role seed is required.");
  await db.query(
    'INSERT INTO "User" ("id", "name", "email", "roleId", "updatedAt") VALUES ($1, $2, $3, $4, NOW())',
    [adminId, "Synthetic browser administrator", adminEmail, adminRole.rows[0].id],
  );
  await db.query(
    'INSERT INTO "Account" ("id", "providerId", "accountId", "userId", "password", "updatedAt") VALUES ($1, $2, $3, $4, $5, NOW())',
    [randomUUID(), "credential", adminId, adminId, await hashPassword(password)],
  );
});

test.afterAll(async () => {
  const patients = await db.query<{ id: string }>('SELECT "id" FROM "Patient" WHERE "name" = $1', [patientName]);
  const patientIds = patients.rows.map((patient) => patient.id);
  await db.query('DELETE FROM "AuditEvent" WHERE "subjectId" = ANY($1::text[])', [patientIds]);
  await db.query('DELETE FROM "BranchPatient" WHERE "patientId" = ANY($1::text[])', [patientIds]);
  await db.query('DELETE FROM "Patient" WHERE "id" = ANY($1::text[])', [patientIds]);
  const newStaff = await db.query<{ id: string }>('SELECT "id" FROM "User" WHERE "email" = $1', [newStaffEmail]);
  const userIds = [userId, adminId, ...newStaff.rows.map((user) => user.id)];
  await db.query('DELETE FROM "AuditEvent" WHERE "actorId" = ANY($1::text[]) OR "subjectId" = ANY($1::text[])', [userIds]);
  await db.query('DELETE FROM "Session" WHERE "userId" = ANY($1::text[])', [userIds]);
  await db.query('DELETE FROM "StaffSetupToken" WHERE "userId" = ANY($1::text[])', [userIds]);
  await db.query('DELETE FROM "Account" WHERE "userId" = ANY($1::text[])', [userIds]);
  await db.query('DELETE FROM "StaffProfile" WHERE "userId" = ANY($1::text[])', [userIds]);
  await db.query('DELETE FROM "User" WHERE "id" = ANY($1::text[])', [userIds]);
  await db.end();
});

test("real login saves a branch patient across refresh, logout revokes access, and demo stays separate", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Staff email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill("WrongPassword!12345");
  await submitStaffSignIn(page);
  await expect(page.getByRole("alert").filter({ hasText: "Sign-in failed" })).toBeVisible();
  await page.getByLabel("Password", { exact: true }).fill(password);
  await submitStaffSignIn(page);
  await expect(page).toHaveURL(/\/app\/live-dashboard$/);
  await page.getByRole("navigation", { name: "Persistent workspace navigation" }).getByRole("link", { name: "Patients", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Patient directory" })).toBeVisible();
  await expect(page.getByRole("cell", { name: "SYN-0002" })).toBeVisible();
  await page.getByRole("region", { name: "Register a patient" }).getByLabel("Full name").fill(patientName);
  await page.getByRole("button", { name: "Save patient" }).click();
  await expect(page.getByRole("status")).toContainText("Saved patient ALE-");
  await page.reload();
  await expect(page.getByRole("cell", { name: patientName })).toBeVisible();
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/login$/);
  await page.goto("/app/live-patients");
  await expect(page).toHaveURL(/\/login$/);
  await page.goto("/login?demo=1");
  await page.getByRole("button", { name: "Enter demo workspace" }).click();
  await page.goto("/app/patients");
  await expect(page.getByText(patientName)).toHaveCount(0);
});

test("super admin provisions, disables and reactivates a branch staff account", async ({ page, browser }) => {
  await page.goto("/login");
  await page.getByLabel("Staff email").fill(adminEmail);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await submitStaffSignIn(page);
  await expect(page).toHaveURL(/\/app\/live-dashboard$/);
  await page.getByRole("navigation", { name: "Persistent workspace navigation" }).getByRole("link", { name: "Manage staff" }).click();
  await expect(page.getByRole("heading", { name: "Set up a staff account" })).toBeVisible();
  await page.getByLabel("Full name").fill("Synthetic new staff");
  await page.getByLabel("Staff email").fill(newStaffEmail);
  await page.getByLabel("Phone (optional)").fill("9800000001");
  await page.getByLabel("Training account for local demonstration").check();
  await page.getByLabel("Role").selectOption("RECEPTIONIST");
  await page.getByLabel("Assigned branch").selectOption({ label: "Synthetic Branch One" });
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByRole("status")).toContainText("Account created");
  await expect(page.getByRole("button", { name: `View Synthetic new staff ${newStaffEmail}` })).toContainText("Training");
  const setupUrl = await page.getByLabel("One-time setup link").inputValue();
  await page.goto(setupUrl);
  await expect(page.getByRole("heading", { name: "Set your staff password" })).toBeVisible();
  await page.getByLabel("New password").fill(newStaffPassword);
  await page.getByLabel("Confirm password").fill(newStaffPassword);
  await page.getByRole("button", { name: "Save password" }).click();
  await expect(page).toHaveURL(/\/login\?password=ready$/);
  await page.getByLabel("Staff email").fill(newStaffEmail);
  await page.getByLabel("Password", { exact: true }).fill(newStaffPassword);
  await submitStaffSignIn(page);
  await expect(page).toHaveURL(/\/app\/live-dashboard$/);
  await page.getByRole("navigation", { name: "Persistent workspace navigation" }).getByRole("link", { name: "Patients", exact: true }).click();
  await expect(page.getByRole("cell", { name: "SYN-0002" })).toBeVisible();
  await page.goto("/app/live-staff");
  await expect(page.getByRole("heading", { name: "Access unavailable" })).toBeVisible();
  const adminContext = await browser.newContext();
  try {
    const adminPage = await adminContext.newPage();
    await adminPage.goto("/login");
    await adminPage.getByLabel("Staff email").fill(adminEmail);
    await adminPage.getByLabel("Password", { exact: true }).fill(password);
    await submitStaffSignIn(adminPage);
    await adminPage.getByRole("navigation", { name: "Persistent workspace navigation" }).getByRole("link", { name: "Manage staff" }).click();
    await adminPage.getByRole("button", { name: `View Synthetic new staff ${newStaffEmail}` }).click();
    await expect(adminPage.getByRole("heading", { name: "Synthetic new staff" })).toBeVisible();
    await adminPage.getByRole("button", { name: "Deactivate account" }).click();
    await expect(adminPage.getByRole("button", { name: "Reactivate account" })).toBeVisible();
    await page.goto("/app/live-patients");
    await expect(page).toHaveURL(/\/login$/);
    await page.getByLabel("Staff email").fill(newStaffEmail);
    await page.getByLabel("Password", { exact: true }).fill(newStaffPassword);
    await submitStaffSignIn(page);
    await expect(page.getByRole("alert").filter({ hasText: "Sign-in failed" })).toBeVisible();
    await adminPage.getByRole("button", { name: "Reactivate account" }).click();
    await adminPage.reload();
    await adminPage.getByRole("button", { name: `View Synthetic new staff ${newStaffEmail}` }).click();
    await expect(adminPage.getByRole("button", { name: "Deactivate account" })).toBeVisible();
    await submitStaffSignIn(page);
    await expect(page).toHaveURL(/\/app\/live-dashboard$/);
  } finally {
    await adminContext.close();
  }
});
