import { expect, test } from "@playwright/test";

// Test 7: open /jobs, see DB rows, change an application status, reload, confirm it persisted.
test("jobs page shows real rows and an application status change persists", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Password").fill("e2e-only-password");
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL("http://localhost:3100/");

  await page.goto("/jobs");
  const rows = page.locator("tbody tr");
  await expect(rows.first()).toBeVisible();
  expect(await rows.count()).toBeGreaterThanOrEqual(1);

  await page.goto("/applications");
  const row = page.locator("tbody tr").first();
  await expect(row).toBeVisible();
  await row.getByLabel("Change status").selectOption({ label: "Interview" });
  await expect(row.getByText("Interview", { exact: true })).toBeVisible();

  await page.reload();
  await expect(page.locator("tbody tr").first().getByText("Interview", { exact: true })).toBeVisible();
});
