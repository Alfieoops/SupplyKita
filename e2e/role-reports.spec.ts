import { expect, test } from "@playwright/test";

test("contractor sees spend per project against budget", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Contractor", exact: true }).click();
  await page.locator("aside nav button", { hasText: "Reports" }).click();
  await expect(page).toHaveURL("/contractor/reports");
  const row = page.getByTestId("project-spend").filter({ hasText: "KK City Hospital Renovation" });
  await expect(row).toContainText("RM 1,260.00");
  await expect(row).toContainText("RM 1,200,000.00");
});

test("a new supplier's report is empty but sensible", async ({ page }) => {
  const stamp = Date.now();
  await page.goto("/signup");
  await page.getByRole("button", { name: "supplier", exact: true }).click();
  await page.getByLabel("Full Name").fill("Report Tester");
  await page.getByLabel("Company Name").fill(`Report Test Co ${stamp}`);
  await page.getByLabel("Email").fill(`reports-${stamp}@test.supplykita.dev`);
  await page.getByLabel("Password").fill("report-test-123");
  await page.getByRole("button", { name: "Create Account" }).click();
  await expect(page).toHaveURL("/supplier");
  await page.locator("aside nav button", { hasText: "Reports" }).click();
  await expect(page).toHaveURL("/supplier/reports");
  await expect(page.getByText("No orders in this period").first()).toBeVisible();
  await expect(page.locator("main")).not.toContainText("NaN");
});
