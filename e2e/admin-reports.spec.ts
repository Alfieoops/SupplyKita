import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { asUser } from "./db";

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Admin", exact: true }).click();
  await expect(page).toHaveURL("/admin");
});

test("dashboard total orders comes from the database", async ({ page }) => {
  const admin = await asUser("admin@supplykita.com");
  const { data } = await admin.rpc("report_admin", {});
  const total = (data as unknown as { total_orders: number }).total_orders;
  const tile = page.getByTestId("kpi-total-orders");
  await expect(tile).toContainText(String(total));
  await expect(page.getByText("142")).toHaveCount(0);
});

test("reports page has delivery performance, CSV and print", async ({ page }) => {
  await page.getByRole("button", { name: "Reports" }).click();
  await expect(page.getByText("Delivery performance")).toBeVisible();
  await page.getByLabel("Date range").selectOption("All time");
  await expect(page.getByRole("button", { name: /Print \/ Save as PDF/ })).toBeVisible();

  await page.getByRole("button", { name: "Download CSV" }).click();
  const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("menuitem", { name: "Orders by status" }).click()]);
  expect(download.suggestedFilename()).toBe("supplykita-orders-by-status-all-to-all.csv");
  const text = readFileSync((await download.path())!, "utf8");
  expect(text).toContain("Status,Orders");
  expect(text).toContain("Delivered");
});
