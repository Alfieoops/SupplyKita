import { expect, test } from "@playwright/test";
import { asUser } from "./db";

const po = `E2E-CHK-${Date.now()}`;

test.afterAll(async () => {
  const contractor = await asUser("contractor@supplykita.com");
  const { data } = await contractor.from("orders").select("order_id, order_status").like("po_number", `${po}%`);
  for (const o of data ?? []) if (o.order_status === "Pending") await contractor.rpc("cancel_order", { p_order_id: o.order_id });
});

test("checkout places one order per supplier", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Contractor", exact: true }).click();
  await page.getByRole("button", { name: "Browse Catalog" }).click();
  for (const name of ["Portland Cement 50kg", "Marine Plywood 18mm"]) {
    await page.getByTestId("material-card").filter({ hasText: name }).getByRole("button", { name: /Add to Cart/ }).click();
  }
  await page.locator("aside nav button", { hasText: "Cart" }).click();

  await expect(page.getByLabel("Project folder")).toHaveValue(/\d+/); // default project preselected
  await expect(page.getByText("Delivery fee", { exact: false }).first()).toBeVisible();
  await page.getByLabel("Purchase order reference").fill(po);
  await page.getByRole("combobox", { name: "Payment method" }).click();
  await page.getByRole("option", { name: /Credit Terms/ }).click();
  await page.getByRole("button", { name: /Confirm Purchase/ }).click();

  await expect(page).toHaveURL("/contractor/orders");
  await expect(page.locator("aside nav button", { hasText: "Cart" })).toHaveText("Cart");

  const contractor = await asUser("contractor@supplykita.com");
  const { data } = await contractor.from("orders").select("order_status, payment_status, supplier_company").like("po_number", `${po}%`);
  expect(data).toHaveLength(2);
  expect(new Set(data!.map(o => o.supplier_company))).toEqual(new Set(["Borneo Building Supplies", "Premier Timber Supply"]));
  for (const o of data!) expect(o).toMatchObject({ order_status: "Pending", payment_status: "Unpaid" });
});
