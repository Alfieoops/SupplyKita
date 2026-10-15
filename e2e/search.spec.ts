import { expect, test } from "@playwright/test";

test("contractor's top-bar search filters the catalogue", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Contractor", exact: true }).click();
  await page.getByRole("searchbox", { name: "Search" }).fill("plywood");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL("/contractor/catalog?q=plywood");
  await expect(page.getByTestId("material-card")).toHaveCount(1);
  await expect(page.getByTestId("material-card")).toContainText("Marine Plywood 18mm");
});

test("supplier's top-bar search filters inventory", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Supplier", exact: true }).click();
  await page.getByRole("searchbox", { name: "Search" }).fill("cement");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL("/supplier/inventory?q=cement");
  await expect(page.locator("main tbody tr")).toHaveCount(1);
});
