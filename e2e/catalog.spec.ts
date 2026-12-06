import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Contractor", exact: true }).click();
  await page.getByRole("button", { name: "Browse Catalog" }).click();
  await page.getByLabel("Distance from").selectOption({ label: "KK City Hospital Renovation" });
});

test("cards show distance from the chosen project", async ({ page }) => {
  const card = page.getByTestId("material-card").filter({ hasText: "Portland Cement 50kg" });
  await expect(card.getByText(/\d+(\.\d)? km|\d+ m/)).toBeVisible();
});

test("nearest sort puts Kota Kinabalu stock before Labuan", async ({ page }) => {
  await page.getByLabel("Sort by").selectOption("Nearest");
  const names = await page.getByTestId("material-card").locator("h4").allTextContents();
  expect(names.indexOf("Gypsum Board 9mm")).toBeLessThan(names.indexOf("Marine Plywood 18mm"));
});

test("supplier info shows legitimacy, rating and contact (FR-C3)", async ({ page }) => {
  await page.getByTestId("material-card").filter({ hasText: "Portland Cement 50kg" })
    .getByRole("button", { name: "Borneo Building Supplies" }).click();
  const info = page.getByRole("dialog", { name: "Borneo Building Supplies" });
  await expect(info.getByText("SSM Verified")).toBeVisible();
  await expect(info.getByRole("link", { name: /\+6088/ })).toBeVisible();
  await expect(info.getByText(/Open|Closed/)).toBeVisible();
});

test("verified-only filter hides suppliers without SSM verification", async ({ page }) => {
  const cards = page.getByTestId("material-card");
  await expect(cards.filter({ hasText: "Weather Shield Paint 20L" })).toBeVisible();
  await expect(cards.filter({ hasText: "Portland Cement 50kg" }).getByText("Verified", { exact: true })).toBeVisible();
  await page.getByLabel("SSM-verified suppliers only").check();
  await expect(cards.filter({ hasText: "Weather Shield Paint 20L" })).toHaveCount(0);
  await expect(cards.filter({ hasText: "Portland Cement 50kg" })).toBeVisible();
});
