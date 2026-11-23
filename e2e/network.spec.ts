import { expect, test } from "@playwright/test";

// V2 Stage 1: private supplier network, from both sides.
test("contractor sees only network suppliers, and pending invites under Waiting", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Contractor", exact: true }).click();
  await page.getByRole("button", { name: "My Suppliers" }).click();
  const linked = page.getByTestId("supplier-link");
  await expect(linked.filter({ hasText: "Borneo Building Supplies" })).toBeVisible();
  await expect(linked.filter({ hasText: "Premier Timber Supply" })).toBeVisible();
  await expect(page.getByTestId("pending-link").filter({ hasText: "Sabah Cement Trading" })).toContainText("Waiting for them to accept");

  await linked.filter({ hasText: "Borneo Building Supplies" }).getByRole("button", { name: /Materials/ }).click();
  await expect(page).toHaveURL(/catalog\?supplier=/);
  const suppliers = await page.getByTestId("material-card").locator("button").allTextContents();
  expect(suppliers.some(s => s.includes("Premier Timber"))).toBe(false);
});

test("inviting an email without an account shows it as not on SupplyKita yet", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Contractor", exact: true }).click();
  await page.getByRole("button", { name: "My Suppliers" }).click();
  const email = `new-supplier-${Date.now()}@example.com`;
  await page.getByLabel("Supplier email").fill(email);
  await page.getByRole("button", { name: "Send invite" }).click();
  const row = page.getByTestId("pending-link").filter({ hasText: email });
  await expect(row).toContainText("Not on SupplyKita yet");
  page.once("dialog", d => d.accept());
  await row.getByRole("button", { name: "Cancel invite" }).click();
  await expect(row).toHaveCount(0);
});

test("supplier accepts a connection request", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Supplier", exact: true }).click();
  await page.getByRole("button", { name: /My Contractors/ }).click();
  const request = page.getByTestId("link-request").filter({ hasText: "Sinar Jaya Builders" });
  await request.getByRole("button", { name: "Accept" }).click();
  await expect(request).toHaveCount(0);
  await expect(page.getByText("Sinar Jaya Builders")).toBeVisible();
});

// V2 Stage 2: a price-on-request material opens a quote request instead of the cart.
test("price on request: the catalog offers a quote instead of the cart", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Contractor", exact: true }).click();
  await page.getByRole("button", { name: "Browse Catalog" }).click();
  const card = page.getByTestId("material-card").filter({ hasText: "Red Clay Bricks" });
  await expect(card.getByText("Price on request")).toBeVisible();
  await expect(card.getByRole("button", { name: /Add to Cart/ })).toHaveCount(0);
  await card.getByRole("button", { name: "Request quote" }).click();
  await expect(page.getByRole("dialog", { name: "Request a quote" })).toBeVisible();
  await expect(page).toHaveURL(/material=3/);
});
