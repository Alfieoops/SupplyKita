import { expect, test } from "@playwright/test";
import { asUser } from "./db";

let orderId: number;
let stockBefore: number;

test.beforeAll(async () => {
  const contractor = await asUser("contractor@supplykita.com");
  const { data: project } = await contractor.from("projects").select("project_id").eq("is_default", true).single();
  const { data, error } = await contractor.rpc("place_order", {
    p_project_id: project!.project_id, p_delivery_address: "Site office", p_payment_method: "Credit Terms (30 days)",
    p_po_number: `E2E-FUL-${Date.now()}`, p_items: [{ material_id: 1, quantity: 2 }],
  });
  if (error) throw error;
  orderId = data![0].order_ids[0];
  const supplier = await asUser("supplier@supplykita.com");
  stockBefore = (await supplier.from("materials").select("stock_level").eq("material_id", 1).single()).data!.stock_level;
});

test.afterAll(async () => {
  // Finish the order and give the 2 bags back so the demo stock is unchanged.
  const contractor = await asUser("contractor@supplykita.com");
  await contractor.rpc("confirm_delivery", { p_order_id: orderId });
  const supplier = await asUser("supplier@supplykita.com");
  const { data } = await supplier.from("materials").select("stock_level").eq("material_id", 1).single();
  await supplier.from("materials").update({ stock_level: data!.stock_level + 2 }).eq("material_id", 1);
});

test("supplier accepts and ships with driver details", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Supplier", exact: true }).click();
  await page.getByRole("button", { name: "Fulfillment Hub" }).click();
  await page.getByRole("button", { name: new RegExp(`#ORD-${orderId}\\b`) }).click();

  await page.getByRole("button", { name: "Accept order" }).click();
  await expect(page.getByTestId("order-detail").getByText("Processing", { exact: true }).first()).toBeVisible();
  const supplier = await asUser("supplier@supplykita.com");
  expect((await supplier.from("materials").select("stock_level").eq("material_id", 1).single()).data!.stock_level).toBe(stockBefore - 2);

  await page.getByRole("button", { name: "Mark as shipped" }).click();
  await page.getByLabel("Delivery date").fill("2026-10-25");
  await page.getByLabel("Driver name").fill("Ali");
  await page.getByLabel("Driver phone").fill("012-3456789");
  await page.getByLabel("Vehicle no.").fill("SAB 1234 A");
  await page.getByRole("button", { name: "Confirm shipment" }).click();
  await expect(page.getByTestId("order-detail").getByText("Shipped", { exact: true }).first()).toBeVisible();
  await expect(page.getByTestId("order-detail")).toContainText("SAB 1234 A");
});
