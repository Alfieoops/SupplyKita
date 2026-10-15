import { expect, test } from "@playwright/test";

test("supplier's opening hours are saved", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Supplier", exact: true }).click();
  await page.getByRole("button", { name: "Profile" }).click();
  const saturday = page.getByRole("checkbox", { name: "Saturday open" });
  await expect(saturday).toBeChecked();

  await saturday.uncheck();
  await page.getByRole("button", { name: "Save hours" }).click();
  await expect(page.getByText("Hours saved")).toBeVisible();
  await page.reload();
  await expect(page.getByRole("checkbox", { name: "Saturday open" })).not.toBeChecked();

  // Restore the default week for other tests.
  await page.getByRole("checkbox", { name: "Saturday open" }).check();
  await page.getByRole("button", { name: "Save hours" }).click();
  await expect(page.getByText("Hours saved")).toBeVisible();
});

test("supplier sees a location map", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Supplier", exact: true }).click();
  await page.getByRole("button", { name: "Profile" }).click();
  await expect(page.locator(".leaflet-container")).toBeVisible();
  const pin = page.locator(".leaflet-marker-icon");
  await expect(pin).toBeVisible();
  await expect.poll(() => pin.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0)).toBe(true);
});
