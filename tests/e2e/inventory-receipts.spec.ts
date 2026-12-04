import "dotenv/config";
import { randomUUID } from "node:crypto";
import { hashPassword } from "better-auth/crypto";
import { expect, test } from "@playwright/test";
import { Client } from "pg";

test("head office receives stock, enters the later supplier bill and records payment", async ({
  page,
}) => {
  test.setTimeout(180000);
  const sql = new Client({ connectionString: process.env.DATABASE_URL });
  await sql.connect();
  const tag = randomUUID().slice(0, 8),
    staff = randomUUID(),
    email = staff + "@example.invalid",
    password = "SyntheticInventory!" + tag;
  try {
    await sql.query(
      'INSERT INTO "User" (id,name,email,"roleId","isTraining","updatedAt") SELECT $1,$2,$3,id,true,now() FROM "Role" WHERE code=$4',
      [staff, "Synthetic inventory admin", email, "SUPER_ADMIN"],
    );
    await sql.query(
      'INSERT INTO "Account" (id,"providerId","accountId","userId",password,"updatedAt") VALUES ($1,$2,$3,$3,$4,now())',
      [randomUUID(), "credential", staff, await hashPassword(password)],
    );
    const login = await page.request.post("/api/auth/sign-in/email", {
      data: { email, password },
    });
    expect(login.ok()).toBeTruthy();
    const initial = await page.request.get("/api/operations/inventory", {
      timeout: 90000,
    });
    expect(initial.ok(), await initial.text()).toBeTruthy();
    await page.goto("/app/live-inventory");
    const workspace = page.locator(".operations-stack");
    const click = (label: string) =>
      workspace.getByRole("button", { name: label, exact: true }).click();
    const label = (name: string) => workspace.getByLabel(name, { exact: true });
    const supplier = "Synthetic supplier " + tag,
      gloves = "Gloves " + tag;
    await click("Suppliers");
    await label("Supplier name").fill(supplier);
    await click("Add supplier");
    await expect(workspace.getByRole("cell", { name: supplier })).toBeVisible();
    await click("Items");
    await label("Item name").fill(gloves);
    await label("Category").fill("Consumables");
    await label("Unit").fill("Box");
    await label("Minimum stock per branch").fill("9");
    await click("Save item");
    await expect(workspace.getByRole("cell", { name: gloves })).toBeVisible();
    await click("Receive Stock");
    await workspace
      .locator('[name="supplierId"]')
      .selectOption({ label: supplier });
    await workspace
      .locator("fieldset select")
      .first()
      .selectOption({ label: gloves });
    await workspace.getByLabel(/Quantity/).fill("10");
    await label("Batch (optional)").fill(tag);
    await click("Confirm receipt");
    const row = workspace.getByRole("row").filter({ hasText: supplier });
    await expect(row).toContainText("Bill pending");
    await row.getByRole("button", { name: "Enter bill" }).click();
    await label("Bill number").fill(tag);
    await label("Subtotal (NPR)").fill("5000");
    await click("Save bill");
    await row.getByRole("button", { name: "Details" }).click();
    await click("Record payment");
    await label("Amount (NPR)").fill("5000");
    await click("Save payment");
    await expect(row).toContainText("Paid");
    await click("Stock");
    const stock = workspace.getByRole("row").filter({ hasText: gloves });
    await expect(stock).toContainText("10 Box");
    await stock.getByRole("button", { name: "Use", exact: true }).click();
    await label("Quantity").fill("2");
    await click("Confirm usage");
    await expect(stock).toContainText("8 Box");
    await click("Low Stock");
    await expect(
      workspace.getByRole("row").filter({ hasText: gloves }),
    ).toContainText("8");
    await click("Stock History");
    await expect(
      workspace.getByRole("row").filter({ hasText: gloves }),
    ).toHaveCount(2);
    await click("Overview");
    await page.screenshot({
      path: test.info().outputPath("inventory-desktop.png"),
    });
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(
      workspace.getByRole("heading", { name: "Overview", exact: true }),
    ).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    ).toBe(true);
    await page.screenshot({
      path: test.info().outputPath("inventory-mobile.png"),
      fullPage: true,
    });
  } finally {
    await sql.end();
  }
});
