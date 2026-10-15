import { expect, test } from "@playwright/test";

test("supplier's invoice uses the order's own records", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Supplier", exact: true }).click();
  await page.getByRole("button", { name: "Invoices" }).click();
  await page.getByRole("row", { name: /#ORD-1042\b/ }).getByRole("button", { name: "View", exact: true }).click();
  const invoice = page.getByRole("dialog", { name: "Digital Invoice & Delivery Order" });
  await expect(invoice).toContainText(new RegExp(`INV-${new Date().getFullYear()}-1042`));
  await expect(invoice).toContainText("SSM: 198901012345");
  await expect(invoice).toContainText("Maju Bina Construction");
  await expect(invoice).toContainText("Delivery fee");
});

test("contractor's invoice shows the supplier's details, not the contractor's", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Contractor", exact: true }).click();
  await page.getByRole("button", { name: "Invoices & Payments" }).click();
  await page.getByRole("row", { name: /#ORD-1033\b/ }).getByRole("button", { name: "View", exact: true }).click();
  const invoice = page.getByRole("dialog", { name: "Digital Invoice & Delivery Order" });
  await expect(invoice).toContainText("Borneo Building Supplies");
  await expect(invoice).toContainText("SSM: 198901012345");
});
