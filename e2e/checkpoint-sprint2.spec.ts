import { execSync } from "node:child_process";
import { expect, test, type Page } from "@playwright/test";
import { asUser } from "./db";

const fixture = (name: string) => new URL(`./fixtures/${name}`, import.meta.url).pathname;
const po = `E2E-CP2-${Date.now()}`;

// Put stock and orders back the way the seed defines them.
test.afterAll(() => { execSync("npm run db:clean-tests && npm run db:seed", { stdio: "ignore" }); });

async function login(page: Page, role: "Supplier" | "Contractor") {
  if (await page.getByRole("button", { name: "Sign Out" }).isVisible()) {
    await page.getByRole("button", { name: "Sign Out" }).click();
    await expect(page).toHaveURL("/login");
  }
  await page.getByRole("button", { name: role, exact: true }).click();
  await expect(page).toHaveURL(role === "Supplier" ? "/supplier" : "/contractor");
}
async function openOrder(page: Page, id: number) {
  await page.getByRole("button", { name: new RegExp(`#ORD-${id}\\b`) }).click();
}

test("one order from catalogue to rating", async ({ page }) => {
  test.setTimeout(120_000);
  const supplierDb = await asUser("supplier@supplykita.com");
  const stockBefore = (await supplierDb.from("materials").select("stock_level").eq("material_id", 9).single()).data!.stock_level;

  // 1. Contractor orders 4 Gypsum Boards by bank transfer.
  await page.goto("/");
  await login(page, "Contractor");
  await page.getByRole("button", { name: "Browse Catalog" }).click();
  const card = page.getByTestId("material-card").filter({ hasText: "Gypsum Board 9mm" });
  await card.getByRole("button", { name: /Add to Cart/ }).click();
  for (let i = 0; i < 3; i++) await card.getByRole("button", { name: /Add another/ }).click();
  await page.locator("aside nav button", { hasText: "Cart" }).click();
  await page.getByLabel("Purchase order reference").fill(po);
  await page.getByRole("combobox", { name: "Payment method" }).click();
  await page.getByRole("option", { name: /Bank Transfer/ }).click();
  await page.getByRole("button", { name: /Confirm Purchase/ }).click();
  await expect(page).toHaveURL("/contractor/orders");

  const contractorDb = await asUser("contractor@supplykita.com");
  const { data: placed } = await contractorDb.from("orders").select("order_id").eq("po_number", po).single();
  const id = placed!.order_id;

  // 2. Contractor uploads the transfer slip.
  await openOrder(page, id);
  await page.getByLabel("Transfer slip").setInputFiles(fixture("ssm.pdf"));
  await expect(page.getByText(/Slip received/)).toBeVisible();

  // 3. Supplier verifies payment, accepts (stock drops by 4) and ships.
  await login(page, "Supplier");
  await page.getByRole("button", { name: "Fulfillment Hub" }).click();
  await openOrder(page, id);
  await page.getByRole("button", { name: "Verify payment" }).click();
  await page.getByRole("button", { name: "Accept order" }).click();
  await expect(page.getByTestId("order-detail").getByText("Processing", { exact: true }).first()).toBeVisible();
  expect((await supplierDb.from("materials").select("stock_level").eq("material_id", 9).single()).data!.stock_level).toBe(stockBefore - 4);
  await page.getByRole("button", { name: "Mark as shipped" }).click();
  await page.getByLabel("Delivery date").fill("2026-10-28");
  await page.getByLabel("Driver name").fill("Jainal");
  await page.getByLabel("Driver phone").fill("019-8765432");
  await page.getByLabel("Vehicle no.").fill("SA 9876 C");
  await page.getByRole("button", { name: "Confirm shipment" }).click();
  await expect(page.getByTestId("order-detail").getByText("Shipped", { exact: true }).first()).toBeVisible();

  // 4. Contractor sees the driver, confirms delivery and rates 5 stars.
  await login(page, "Contractor");
  await page.getByRole("button", { name: "My Orders" }).click();
  await openOrder(page, id);
  await expect(page.getByTestId("delivery-details")).toContainText("Jainal");
  await page.getByRole("button", { name: "Confirm delivery received" }).click();
  await page.getByRole("button", { name: "5 stars" }).click();
  await page.getByPlaceholder(/Share your experience/).fill("Checkpoint delivery was spot on.");
  await page.getByRole("button", { name: "Submit Rating" }).click();
  await expect(page.getByText("You rated this order")).toBeVisible();

  // 5. Supplier sees the review and a paid invoice.
  await login(page, "Supplier");
  await expect(page.getByText("Checkpoint delivery was spot on.")).toBeVisible();
  await page.getByRole("button", { name: "Invoices" }).click();
  await expect(page.getByRole("row", { name: new RegExp(`#ORD-${id}\\b`) })).toContainText("Paid");
});
