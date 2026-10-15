import { execSync } from "node:child_process";
import { expect, test } from "@playwright/test";

// Uses seeded order ORD-1039 (Shipped, Hill Top Renovation) and restores the seed afterwards.
test.afterAll(() => { execSync("npm run db:seed", { stdio: "ignore" }); });

test("contractor sees the driver, confirms delivery and rates", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Email address").fill("contractor3@supplykita.com");
  await page.getByLabel("Password").fill("demo123");
  await page.getByRole("button", { name: "Sign In" }).click();
  await page.getByRole("button", { name: "My Orders" }).click();
  await page.getByRole("button", { name: /#ORD-1039\b/ }).click();

  const delivery = page.getByTestId("delivery-details");
  await expect(delivery).toContainText("Rahman Ali");
  await expect(delivery).toContainText("SAA 4521 B");

  await page.getByRole("button", { name: "Confirm delivery received" }).click();
  await page.getByRole("button", { name: "4 stars" }).click();
  await page.getByRole("button", { name: "Submit Rating" }).click();
  await expect(page.getByTestId("order-detail").getByText("Delivered", { exact: true }).first()).toBeVisible();
  await expect(page.getByText("You rated this order")).toBeVisible();
});
