import { setTimeout as delay } from "node:timers/promises";
import { test, type Page } from "@playwright/test";

// Production acceptance tests share one host/IP. Respect the real auth limit.
export async function submitStaffSignIn(page: Page) {
  const submit = async () => {
    const response = page.waitForResponse(response =>
      response.url().includes("/api/auth/sign-in/email") && response.request().method() === "POST");
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    return response;
  };
  const response = await submit();
  if (response.status() !== 429) return;
  const seconds = Number(response.headers()["retry-after"]);
  const waitMs = (Number.isFinite(seconds) && seconds > 0 ? Math.min(seconds, 60) : 60) * 1000 + 1000;
  test.setTimeout(test.info().timeout + waitMs);
  await delay(waitMs);
  const retried = await submit();
  if (retried.status() === 429) throw new Error("Staff sign-in remained rate limited after the retry window.");
}
