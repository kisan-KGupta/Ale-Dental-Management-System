import { submitStaffSignIn } from "./support/staff-sign-in";
import "dotenv/config";
import { randomUUID } from "node:crypto";
import { hashPassword } from "better-auth/crypto";
import { expect, test } from "@playwright/test";
import { Client } from "pg";
import { nepalToday } from "../../src/lib/dates";

const userId = randomUUID();
const email = `${userId}@example.invalid`;
const branchUserId = randomUUID();
const branchEmail = `${branchUserId}@example.invalid`;
const password = "SyntheticDashboardBrowser!123456789";
const patientIds = [randomUUID(), randomUUID()];
const patientNames = [`Synthetic dashboard browser B1 ${randomUUID().slice(0, 6)}`, `Synthetic dashboard browser B2 ${randomUUID().slice(0, 6)}`];
const appointmentIds = [randomUUID(), randomUUID()];
const connectionString = process.env.DATABASE_URL;
if (!connectionString) throw new Error("DATABASE_URL is required for browser acceptance.");
const db = new Client({ connectionString });
let branchOneId = "";
let branchTwoId = "";

test.beforeAll(async () => {
  await db.connect();
  const role = await db.query<{ id: string }>('SELECT "id" FROM "Role" WHERE "code" = $1', ["SUPER_ADMIN"]);
  const branchRole = await db.query<{ id: string }>('SELECT "id" FROM "Role" WHERE "code" = $1', ["RECEPTIONIST"]);
  const branches = await db.query<{ id: string; code: string }>('SELECT "id", "code" FROM "Branch" WHERE "code" IN ($1, $2)', ["B1", "B2"]);
  const doctors = await db.query<{ id: string; branchId: string }>('SELECT sp."id", sp."branchId" FROM "StaffProfile" sp JOIN "User" u ON u."id" = sp."userId" JOIN "Role" r ON r."id" = u."roleId" WHERE r."code" = $1 AND sp."branchId" = ANY($2::text[])', ["DENTIST", branches.rows.map((branch) => branch.id)]);
  if (!role.rows[0] || !branchRole.rows[0] || branches.rows.length !== 2 || doctors.rows.length < 2) throw new Error("Synthetic roles, branches and dentists are required.");
  branchOneId = branches.rows.find((branch) => branch.code === "B1")?.id ?? "";
  branchTwoId = branches.rows.find((branch) => branch.code === "B2")?.id ?? "";
  await db.query('INSERT INTO "User" ("id", "name", "email", "roleId", "updatedAt") VALUES ($1, $2, $3, $4, NOW())', [userId, "Synthetic dashboard browser admin", email, role.rows[0].id]);
  await db.query('INSERT INTO "Account" ("id", "providerId", "accountId", "userId", "password", "updatedAt") VALUES ($1, $2, $3, $4, $5, NOW())', [randomUUID(), "credential", userId, userId, await hashPassword(password)]);
  await db.query('INSERT INTO "User" ("id", "name", "email", "roleId", "branchId", "updatedAt") VALUES ($1, $2, $3, $4, $5, NOW())', [branchUserId, "Synthetic branch receptionist", branchEmail, branchRole.rows[0].id, branchOneId]);
  await db.query('INSERT INTO "Account" ("id", "providerId", "accountId", "userId", "password", "updatedAt") VALUES ($1, $2, $3, $4, $5, NOW())', [randomUUID(), "credential", branchUserId, branchUserId, await hashPassword(password)]);
  for (const [index, branchId] of [branchOneId, branchTwoId].entries()) {
    const doctor = doctors.rows.find((item) => item.branchId === branchId);
    if (!doctor) throw new Error("Each synthetic branch needs a dentist.");
    await db.query('INSERT INTO "Patient" ("id", "patientNumber", "name", "updatedAt") VALUES ($1, $2, $3, NOW())', [patientIds[index], `SYN-DB-${randomUUID().slice(0, 8)}`, patientNames[index]]);
    await db.query('INSERT INTO "BranchPatient" ("branchId", "patientId") VALUES ($1, $2)', [branchId, patientIds[index]]);
    await db.query('INSERT INTO "Appointment" ("id", "branchId", "patientId", "doctorId", "date", "startTime", "endTime", "status", "updatedAt") VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NOW())', [appointmentIds[index], branchId, patientIds[index], doctor.id, nepalToday(), "10:00", "10:30", "CONFIRMED"]);
  }
});

test.afterAll(async () => {
  await db.query('DELETE FROM "Appointment" WHERE "id" = ANY($1::text[])', [appointmentIds]);
  await db.query('DELETE FROM "BranchPatient" WHERE "patientId" = ANY($1::text[])', [patientIds]);
  await db.query('DELETE FROM "Patient" WHERE "id" = ANY($1::text[])', [patientIds]);
  await db.query('DELETE FROM "Session" WHERE "userId" = ANY($1::text[])', [[userId, branchUserId]]);
  await db.query('DELETE FROM "Account" WHERE "userId" = ANY($1::text[])', [[userId, branchUserId]]);
  await db.query('DELETE FROM "User" WHERE "id" = ANY($1::text[])', [[userId, branchUserId]]);
  await db.end();
});

test("branch dashboard stays scoped and core navigation remains usable at laptop, tablet, and mobile widths", async ({ page }) => {
  test.setTimeout(90_000);
  await page.goto("/login");
  await page.getByLabel("Staff email").fill(branchEmail);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await submitStaffSignIn(page);
  await expect(page).toHaveURL(/\/app\/live-dashboard$/, { timeout: 20_000 });
  await expect(page.getByText(patientNames[0])).toBeVisible();
  await expect(page.getByText(patientNames[1])).toHaveCount(0);
  await expect(page.getByLabel("Dashboard branch scope")).toHaveCount(0);
  await expect(page.getByText("Dental collections")).toBeVisible();
  const nav = page.getByRole("navigation", { name: "Persistent workspace navigation" });
  await expect(nav.getByRole("link", { name: "Manage staff" })).toHaveCount(0);
  await expect(nav.getByRole("link", { name: "Billing" })).toBeVisible();

  for (const width of [1366, 820, 390]) {
    await page.setViewportSize({ width, height: 900 });
    await expect(page.getByRole("heading", { name: /Welcome back/ })).toBeVisible();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow, `dashboard overflows at ${width}px`).toBeLessThanOrEqual(2);
  }
  await page.getByRole("button", { name: "Open workspace navigation" }).click();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: "Open workspace navigation" })).toBeFocused();
  await expect(page.getByRole("button", { name: "Open workspace navigation" })).toHaveAttribute("aria-expanded", "false");
  await page.getByRole("button", { name: "Open workspace navigation" }).click();
  await nav.getByRole("link", { name: "Patients" }).click();
  await expect(page).toHaveURL(/\/app\/live-patients(?:\?branchId=[^&]+)?$/, { timeout: 20_000 });
  await expect(page.getByRole("heading", { name: "Patient directory" })).toBeVisible({ timeout: 20_000 });
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow, "patients page overflows at mobile width").toBeLessThanOrEqual(2);
  await page.getByRole("button", { name: "Open workspace navigation" }).click();
  await expect(page.getByRole("navigation", { name: "Persistent workspace navigation" }).getByRole("link", { name: "Billing" })).toBeVisible();
});

test("saved-record login opens the real dashboard with scoped data and persistent navigation", async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto("/login");
  await page.getByLabel("Staff email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await submitStaffSignIn(page);
  await expect(page).toHaveURL(/\/app\/live-dashboard$/, { timeout: 20_000 });
  await expect(page.getByRole("heading", { name: /Welcome back/ })).toBeVisible();
  await expect(page.getByText("Saved records")).toBeVisible();
  await expect(page.getByText(patientNames[0])).toBeVisible();
  await expect(page.getByText(patientNames[1])).toBeVisible();
  await expect(page.getByText("Total patients")).toBeVisible();
  await expect(page.getByText("Dental collections")).toBeVisible();
  await expect(page.getByText("Super Admin", { exact: true }).first()).toBeVisible();


  for (const width of [1366, 820, 390]) {
    await page.setViewportSize({ width, height: 900 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), `dashboard overflows at ${width}px`).toBeLessThanOrEqual(2);
    await expect(page.getByText(patientNames[0])).toBeVisible();
    await expect(page.getByText(patientNames[1])).toBeVisible();

  }
  await page.setViewportSize({ width: 1440, height: 1000 });

  await page.getByLabel("Dashboard branch scope").selectOption(branchOneId);
  await expect(page).toHaveURL(new RegExp(`branchId=${branchOneId}`));
  await expect(page.getByText(patientNames[0])).toBeVisible();
  await expect(page.getByText(patientNames[1])).toHaveCount(0);

  await page.getByRole("link", { name: "Patients", exact: true }).first().click();
  await expect(page).toHaveURL(new RegExp(`/app/live-patients\\?branchId=${branchOneId}`), { timeout: 20_000 });
  await expect(page.getByRole("heading", { name: "Patient directory" })).toBeVisible({ timeout: 20_000 });
  await page.setViewportSize({ width: 390, height: 900 });
  await page.getByRole("button", { name: "Open workspace navigation" }).click();
  const patientNav = page.getByRole("navigation", { name: "Persistent workspace navigation" });
  for (const label of ["Dashboard", "Patients", "Appointments", "Visits", "Billing", "Reports", "Manage staff"]) {
    await expect(patientNav.getByRole("link", { name: label, exact: true })).toBeVisible();
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), "patients page overflows at mobile width").toBeLessThanOrEqual(2);
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.getByRole("link", { name: "Dashboard", exact: true }).click();
  await page.getByRole("link", { name: "Appointments", exact: true }).first().click();
  await expect(page.getByRole("heading", { name: "Appointments" })).toBeVisible();
  await page.getByRole("link", { name: "Dashboard", exact: true }).click();
  await page.getByRole("link", { name: "Visits", exact: true }).first().click();
  await expect(page).toHaveURL(/\/app\/live-visits(?:\?branchId=[^&]+)?$/, { timeout: 20_000 });
  await expect(page.getByRole("heading", { name: "Patient visits" })).toBeVisible({ timeout: 20_000 });
  await page.getByRole("link", { name: "Dashboard", exact: true }).click();
  await page.getByRole("link", { name: "Billing", exact: true }).first().click();
  await expect(page).toHaveURL(/\/app\/live-billing(?:\?branchId=[^&]+)?$/, { timeout: 20_000 });
  await expect(page.getByRole("heading", { name: "Invoices and payments" })).toBeVisible({ timeout: 20_000 });
  await page.setViewportSize({ width: 820, height: 900 });
  await page.getByRole("button", { name: "Open workspace navigation" }).click();
  await expect(page.getByRole("navigation", { name: "Persistent workspace navigation" }).getByRole("link", { name: "Manage staff" })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), "billing page overflows at tablet width").toBeLessThanOrEqual(2);
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.getByRole("link", { name: "Dashboard", exact: true }).click();
  await page.getByRole("link", { name: "Reports", exact: true }).first().click();
  await expect(page.getByRole("heading", { name: "Reports and audit" })).toBeVisible();
  await page.getByRole("link", { name: "Dashboard", exact: true }).click();
  await page.getByRole("link", { name: "Manage staff", exact: true }).first().click();
  await expect(page.getByRole("heading", { name: "Set up a staff account" })).toBeVisible();
  await page.getByRole("link", { name: "Dashboard", exact: true }).click();

  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/login$/);
  await page.goto("/login?demo=1");
  await page.getByRole("button", { name: "Enter demo workspace" }).click();
  await expect(page).toHaveURL(/\/app$/, { timeout: 20_000 });
  await expect(page.getByText("Demo workspace")).toBeVisible({ timeout: 20_000 });
  await page.goto("/app/patients");
  await expect(page.getByText(patientNames[0])).toHaveCount(0);
  await expect(page.getByText(patientNames[1])).toHaveCount(0);
});
