import { expect, test, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";

const browserErrors = new WeakMap<Page, string[]>();
test.beforeEach(async ({ page }) => {
  const errors: string[] = [];
  browserErrors.set(page, errors);
  page.on("pageerror", (error) => errors.push(error.message));
});
test.afterEach(async ({ page }) => {
  expect(browserErrors.get(page), "No uncaught browser errors").toEqual([]);
});

async function signIn(page: Page, role = "Super Admin") {
  await page.goto("/login?demo=1");
  await page.getByRole("radio", { name: new RegExp(`^${role}`) }).check();
  await page.getByRole("button", { name: "Enter demo workspace" }).click();
  await expect(
    page.getByRole("heading", { name: /Welcome back/ }),
  ).toBeVisible();
}

async function noPageOverflow(page: Page) {
  const layout = await page.evaluate(() => ({
    viewport: window.innerWidth,
    width: document.documentElement.scrollWidth,
    overflow: [...document.querySelectorAll("body *")]
      .filter(
        (element) =>
          element.getBoundingClientRect().right > window.innerWidth + 1,
      )
      .map((element) => element.className)
      .slice(0, 15),
  }));
  expect(layout.width, JSON.stringify(layout)).toBeLessThanOrEqual(
    layout.viewport,
  );
}

test("public pages and logo load, and unknown routes return not-found", async ({
  page,
}) => {
  for (const route of [
    "/",
    "/services",
    "/branches",
    "/about",
    "/contact",
    "/privacy",
    "/login",
  ]) {
    const response = await page.goto(route);
    expect(response?.status()).toBe(200);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await noPageOverflow(page);
    await page.setViewportSize({ width: 390, height: 844 });
    await noPageOverflow(page);
    await page.setViewportSize({ width: 1440, height: 1000 });
  }
  const logo = page.locator("header .brand img");
  await expect(logo).toBeVisible();
  expect(
    await logo.evaluate(
      (element) => (element as HTMLImageElement).naturalWidth,
    ),
  ).toBeGreaterThan(0);
  await page.screenshot({
    path: "test-results/login-desktop.png",
    fullPage: true,
  });
  for (const route of [
    "/does-not-exist",
    "/app/unknown",
    "/app/patients/unknown",
  ]) {
    const response = await page.goto(route);
    expect(response?.status()).toBe(404);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  }
});

test("public booking validates, preserves edits, and produces an explicit demo receipt", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("dental");
  await page.screenshot({ path: "test-results/home-desktop.png" });
  await page.goto("/book?demo=1&branch=tansen&service=general");
  await expect(page.getByRole("radio", { name: /Tansen/ })).toBeChecked();
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await expect(
    page.getByRole("alert").filter({ hasText: "Please check" }),
  ).toContainText("Choose a valid date.");
  await page.getByRole("button",{name:"Choose Nepali date"}).click();
  await page.getByRole("button",{name:"आज · Today"}).click();
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "A little about you." }),
  ).toBeVisible();
  await page.getByLabel("Full name").fill("Sample Patient");
  await page.locator("#age").fill("28");
  await page.locator("#address").fill("Test town");
  await page.locator("#note").fill("Checkup");
  await page.getByLabel("Nepal mobile number").fill("123");
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await expect(
    page.getByRole("alert").filter({ hasText: "Please check" }),
  ).toBeVisible();
  await page.getByLabel("Nepal mobile number").fill("9800000000");
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Everything look right?" }),
  ).toBeVisible();
  await expect(page.getByText("Test town",{exact:true})).toBeVisible();
  await expect(page.getByText("Checkup",{exact:true})).toBeVisible();
  await page.getByRole("button", { name: "Edit details" }).click();
  await expect(page.getByLabel("Full name")).toHaveValue("Sample Patient");
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await page.getByRole("button", { name: "Create demo request" }).click();
  await expect(
    page.getByText("No appointment was sent or booked."),
  ).toBeVisible();
});

test("central branch scope follows navigation and patient/invoice dialogs close with Escape", async ({
  page,
}) => {
  await signIn(page);
  await expect(
    page.getByRole("article").filter({ hasText: "Registered patients" }),
  ).toContainText("8");
  await page.screenshot({ path: "test-results/workspace-desktop.png" });
  await page.getByLabel("Branch scope").selectOption("B2");
  await page.getByRole("link", { name: "Patients", exact: true }).click();
  await expect(page.locator("tbody tr")).toHaveCount(2);
  await page
    .getByRole("textbox", { name: "Search name, patient ID, or phone" })
    .fill("ALE-00101");
  await expect(page.locator("tbody tr")).toHaveCount(1);
  await page.locator("tbody button").click();
  await expect(page.getByRole("dialog")).toContainText("Anisha Karki");
  await expect(page.getByRole("dialog")).toContainText("Tansen");
  await expect(page.getByRole("dialog")).not.toContainText("Butwal");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page
    .getByRole("link", { name: "Billing & payments", exact: true })
    .click();
  await expect(page.locator("tbody tr")).toHaveCount(1);
  await page.getByRole("button", { name: "View invoice INV-003" }).click();
  await expect(page.getByRole("dialog")).toContainText("Payment history");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

for (const role of [
  "Admin Assistant",
  "Branch Admin",
  "Receptionist",
  "Dentist",
  "Cashier",
]) {
  test(`${role} has the appropriate preview navigation and branch scope`, async ({
    page,
  }) => {
    await signIn(page, role);
    const central = role === "Admin Assistant";
    await expect(page.getByLabel("Branch scope")).toHaveCount(central ? 1 : 0);
    const finance = !["Receptionist", "Dentist"].includes(role);
    await expect(
      page.getByRole("link", { name: "Billing & payments", exact: true }),
    ).toHaveCount(finance ? 1 : 0);
    if (role === "Dentist") {
      await page
        .getByRole("link", { name: /^Appointments/ })
        .first()
        .click();
      await expect(page.locator("tbody tr")).toHaveCount(3);
      await expect(page.locator("tbody")).not.toContainText("Dr. Roshan");
    }
    if (role === "Cashier") {
      await expect(
        page
          .getByRole("navigation", { name: "Workspace navigation" })
          .getByRole("link", { name: /^Appointments/ }),
      ).toHaveCount(0);
    }
    await page.getByRole("button", { name: "Sign out" }).click();
    await page.goto("/login?demo=1");
    await expect(
      page.getByRole("button", { name: "Enter demo workspace" }),
    ).toBeVisible();
  });
}

test("report period and CSV use the same collection figures", async ({
  page,
}) => {
  await signIn(page);
  await page.getByRole("link", { name: "Reports", exact: true }).click();
  await expect(
    page.getByRole("article").filter({ hasText: "Collections" }),
  ).toContainText("15,300");
  await page.getByLabel("Reporting period").selectOption("today");
  await expect(
    page.getByRole("article").filter({ hasText: "Collections" }),
  ).toContainText("12,300");
  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export CSV" }).click();
  const download = await downloadPromise;
  const csv = await readFile((await download.path())!, "utf8");
  expect(csv).toContain('"Collected NPR"');
  expect(csv).toContain(
    '"Butwal","2026-09-26","2026-09-26","12500","6500","6000"',
  );
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "Choose your workspace." }),
  ).toBeVisible();
});

test("mobile public and workspace pages fit narrow viewports and navigation works", async ({
  page,
}) => {
  for (const width of [320, 390, 768]) {
    await page.setViewportSize({ width, height: 900 });
    for (const route of ["/", "/book", "/login"]) {
      await page.goto(route);
      await noPageOverflow(page);
    }
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.screenshot({
    path: "test-results/home-mobile.png",
    fullPage: true,
  });
  await signIn(page);
  await noPageOverflow(page);
  await page.screenshot({
    path: "test-results/workspace-mobile.png",
    fullPage: true,
  });
  await page.getByRole("button", { name: "Open workspace navigation" }).click();
  await expect(
    page.getByRole("dialog", { name: "Workspace navigation" }),
  ).toBeVisible();
  await expect(page.locator(".ws-sidebar .brand")).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await expect(page.getByRole("button", { name: "Sign out" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(
    page.getByRole("button", { name: "Open workspace navigation" }),
  ).toBeFocused();
  await page.getByRole("button", { name: "Open workspace navigation" }).click();
  await page.getByRole("link", { name: "Patients", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Patient directory" }),
  ).toBeVisible();
  await noPageOverflow(page);
  await page.setViewportSize({ width: 320, height: 700 });
  await noPageOverflow(page);
});

test("all workspace views fit on mobile and searches and filters have useful empty states", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await signIn(page);
  const sections = [
    "Patients",
    "Appointments",
    "Billing & payments",
    "Reports",
    "Settings & access",
  ];
  for (const name of sections) {
    await page
      .getByRole("button", { name: "Open workspace navigation" })
      .click();
    await page
      .getByRole("navigation", { name: "Workspace navigation" })
      .getByRole("link", { name: new RegExp(`^${name}`) })
      .click();
    await noPageOverflow(page);
    await page.setViewportSize({ width: 320, height: 700 });
    await noPageOverflow(page);
    await page.setViewportSize({ width: 390, height: 844 });
    if (name === "Patients") {
      await page.getByRole("textbox").fill("missing patient");
      await expect(
        page.getByText("No patients match your search."),
      ).toBeVisible();
      await page.getByRole("button", { name: "Clear search" }).click();
      await expect(page.locator("tbody tr")).toHaveCount(8);
    }
    if (name === "Appointments") {
      await page.getByLabel("Appointment status").selectOption("Checked in");
      await expect(page.locator("tbody tr")).toHaveCount(1);
      await page.getByLabel("Appointment date").fill("2026-09-27");
      await expect(
        page.getByText("No appointments in this view."),
      ).toBeVisible();
    }
    if (name === "Billing & payments") {
      await page.getByLabel("Invoice status").selectOption("Unpaid");
      await expect(page.locator("tbody tr")).toHaveCount(1);
      await expect(page.locator("tbody")).toContainText("INV-006");
    }
  }
});
