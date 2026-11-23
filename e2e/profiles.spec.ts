import { expect, test, type Page } from "@playwright/test";
import { connectToSupplier, signUpTestUser } from "./db";

async function signInWith(page: Page, email: string, password: string) {
  await page.goto("/login");
  await page.getByPlaceholder("your@email.com").fill(email);
  await page.locator('input[type="password"]').fill(password);
  await page.getByRole("button", { name: "Sign In" }).click();
}

test("a contractor's office address becomes the delivery address at checkout", async ({ page }) => {
  const { email, password } = await signUpTestUser("contractor");
  await connectToSupplier(email, password);
  await signInWith(page, email, password);
  await expect(page).toHaveURL("/contractor");
  await page.locator("aside nav button", { hasText: "Profile" }).click();
  await page.getByLabel("Office address").fill("Lot 9, Jalan Lintas, Kota Kinabalu");
  await page.getByLabel("District").selectOption("Kota Kinabalu");
  await page.getByRole("button", { name: "Save details" }).click();
  await expect(page.getByText("Details saved")).toBeVisible();
  await page.reload();
  await expect(page.getByLabel("Office address")).toHaveValue("Lot 9, Jalan Lintas, Kota Kinabalu");

  await page.getByRole("button", { name: "Browse Catalog" }).click();
  await page.locator("main button", { hasText: /add to cart/i }).first().click();
  await page.locator("aside nav button", { hasText: "Cart" }).click();
  await expect(page.getByLabel("Delivery address")).toHaveValue("Lot 9, Jalan Lintas, Kota Kinabalu");
});

test("a supplier changes their password and signs in with the new one", async ({ page }) => {
  const { email, password } = await signUpTestUser("supplier");
  await signInWith(page, email, password);
  await expect(page).toHaveURL("/supplier");
  await page.locator("aside nav button", { hasText: "Profile" }).click();
  await page.getByLabel("Current password").fill(password);
  await page.getByLabel("New password", { exact: true }).fill("E2E-new-pass-1");
  await page.getByLabel("Confirm new password").fill("E2E-new-pass-1");
  await page.getByRole("button", { name: "Change password" }).click();
  await expect(page.getByLabel("Current password")).toHaveValue("");
  await page.getByRole("button", { name: /Sign Out/i }).click();
  await signInWith(page, email, "E2E-new-pass-1");
  await expect(page).toHaveURL("/supplier");
});
