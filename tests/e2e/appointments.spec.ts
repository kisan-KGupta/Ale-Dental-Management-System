import { submitStaffSignIn } from "./support/staff-sign-in";
import "dotenv/config";
import { randomUUID } from "node:crypto";
import { hashPassword } from "better-auth/crypto";
import { expect, test } from "@playwright/test";
import { Client } from "pg";

const userId = randomUUID();
const email = `${userId}@example.invalid`;
const password = "SyntheticSchedule!123456789";
const date = "2036-05-09";
const connectionString = process.env.DATABASE_URL;
if (!connectionString) throw new Error("DATABASE_URL is required for browser acceptance.");
const db = new Client({ connectionString });

test.beforeAll(async () => {
  await db.connect();
  const role = await db.query<{ id: string }>('SELECT "id" FROM "Role" WHERE "code" = $1', ["RECEPTIONIST"]);
  const branch = await db.query<{ id: string }>('SELECT "id" FROM "Branch" WHERE "code" = $1', ["B1"]);
  if (!role.rows[0] || !branch.rows[0]) throw new Error("Synthetic role and branch seed is required.");
  await db.query('INSERT INTO "User" ("id", "name", "email", "roleId", "branchId", "updatedAt") VALUES ($1, $2, $3, $4, $5, NOW())',
    [userId, "Synthetic scheduling receptionist", email, role.rows[0].id, branch.rows[0].id]);
  await db.query('INSERT INTO "Account" ("id", "providerId", "accountId", "userId", "password", "updatedAt") VALUES ($1, $2, $3, $4, $5, NOW())',
    [randomUUID(), "credential", userId, userId, await hashPassword(password)]);
});

test.afterAll(async () => {
  const appointments = await db.query<{ id: string }>('SELECT "subjectId" AS "id" FROM "AuditEvent" WHERE "actorId" = $1 AND "subject" = $2', [userId, "appointment"]);
  const ids = appointments.rows.map((row) => row.id);
  await db.query('DELETE FROM "AuditEvent" WHERE "actorId" = $1 OR "subjectId" = ANY($2::text[])', [userId, ids]);
  await db.query('DELETE FROM "Appointment" WHERE "id" = ANY($1::text[])', [ids]);
  await db.query('DELETE FROM "Session" WHERE "userId" = $1', [userId]);
  await db.query('DELETE FROM "Account" WHERE "userId" = $1', [userId]);
  await db.query('DELETE FROM "User" WHERE "id" = $1', [userId]);
  await db.end();
});

test("staff books, reloads, reschedules and cancels a saved appointment", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Staff email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await submitStaffSignIn(page);
  await expect(page).toHaveURL(/\/app\/live-dashboard$/, { timeout: 15000 });
  await page.getByRole("navigation", { name: "Persistent workspace navigation" }).getByRole("link", { name: "Appointments" }).click();
  await expect(page.getByRole("heading", { name: "Appointments" })).toBeVisible();
  await page.getByRole("region", { name: "Book appointment" }).getByLabel("Registered patient").selectOption({ label: "SYN-0001 · Synthetic Patient One" });
  await page.getByRole("region", { name: "Book appointment" }).getByLabel("Dentist").selectOption({ label: "Synthetic Dentist One" });
  await page.getByLabel("Appointment date").fill(date);
  await page.getByLabel("Start time").fill("14:00");
  await page.getByLabel("End time").fill("14:30");
  await page.getByRole("region", { name: "Book appointment" }).getByRole("button", { name: "Book appointment" }).click();
  await expect(page.getByRole("status")).toContainText("Appointment booked");
  await expect(page.getByRole("row", { name: /SYN-0001/ })).toContainText("14:00–14:30");
  await page.goto(`/app/live-calendar?date=${date}`);
  await expect(page.locator(".calendar-day").first()).toContainText("Synthetic Patient One");
  await expect(page.locator(".calendar-day").first()).toContainText("14:00–14:30");
  await page.reload();
  await expect(page.locator(".calendar-day").first()).toContainText("Synthetic Patient One");
  await page.locator(".calendar-day").first().getByRole("link", { name: "Open day schedule" }).click();
  await expect(page.getByRole("heading", { name: "Appointments" })).toBeVisible();
  await page.getByLabel("Date in Nepal").fill(date);
  await page.getByRole("button", { name: "Show appointments" }).click();
  await expect(page.getByRole("row", { name: /SYN-0001/ })).toBeVisible();
  await page.getByRole("row", { name: /SYN-0001/ }).getByRole("button", { name: "Reschedule" }).click();
  await page.getByLabel("Start time").fill("15:00");
  await page.getByLabel("End time").fill("15:30");
  await page.getByRole("button", { name: "Save new time" }).click();
  await expect(page.getByRole("status")).toContainText("Appointment rescheduled");
  await expect(page.getByRole("row", { name: /SYN-0001/ })).toContainText("15:00–15:30");
  await page.getByRole("row", { name: /SYN-0001/ }).getByRole("button", { name: "Cancel" }).click();
  await expect(page.getByRole("status")).toContainText("Appointment cancelled");
  await expect(page.getByRole("row", { name: /SYN-0001/ })).toContainText("CANCELLED");
});
