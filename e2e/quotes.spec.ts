import { expect, test, type Browser, type Page } from "@playwright/test";
import { asUser } from "./db";

async function signedIn(browser: Browser, role: "Supplier" | "Contractor"): Promise<Page> {
  const page = await (await browser.newContext()).newPage();
  await page.goto("/");
  await page.getByRole("button", { name: role, exact: true }).click();
  await expect(page).toHaveURL(role === "Supplier" ? "/supplier" : "/contractor");
  return page;
}
async function openThread(page: Page, other: RegExp) {
  await page.locator("aside nav button", { hasText: "Messages" }).click();
  await page.getByRole("button", { name: other }).click();
}

test("a quote negotiated over two rounds becomes a Processing order", async ({ browser }) => {
  test.setTimeout(120_000);
  const supplierDb = await asUser("supplier@supplykita.com");
  const stockBefore = (await supplierDb.from("materials").select("stock_level").eq("material_id", 1).single()).data!.stock_level;

  // 1. Contractor requests 50 bags at a target of RM 18 on credit terms.
  const contractor = await signedIn(browser, "Contractor");
  await openThread(contractor, /Borneo Building Supplies/);
  await contractor.getByRole("button", { name: "Request a quote" }).click();
  const dialog = contractor.getByRole("dialog", { name: "Request a quote" });
  await dialog.getByLabel("Material 1").selectOption({ label: "Portland Cement 50kg" });
  await dialog.getByLabel("Quantity 1").fill("50");
  await dialog.getByLabel("Target price 1").fill("18");
  await dialog.getByLabel("Payment method").selectOption("Credit Terms (30 days)");
  await dialog.getByLabel("Note").fill("E2E: checkpoint negotiation");
  await dialog.getByRole("button", { name: "Send request" }).click();
  const card = (p: Page) => p.getByTestId("quote-card").last();
  await expect(card(contractor)).toContainText("Requested");

  // 2. Supplier offers RM 19 + RM 30 delivery.
  const supplier = await signedIn(browser, "Supplier");
  await openThread(supplier, /Maju Bina Construction/);
  await card(supplier).getByRole("button", { name: "Make an offer" }).click();
  await card(supplier).getByLabel("Price for Portland Cement 50kg").fill("19");
  await card(supplier).getByLabel("Delivery fee").fill("30");
  await card(supplier).getByRole("button", { name: "Send offer" }).click();
  await expect(card(supplier)).toContainText("RM 980.00");

  // 3. Contractor counters at RM 18.50 (the card updates live).
  await expect(card(contractor)).toContainText("RM 980.00");
  await card(contractor).getByRole("button", { name: "Counter" }).click();
  await card(contractor).getByLabel("Price for Portland Cement 50kg").fill("18.50");
  await card(contractor).getByRole("button", { name: "Send counter-offer" }).click();
  await expect(card(contractor)).toContainText("RM 955.00");

  // 4. Supplier accepts; it becomes an order.
  await expect(card(supplier)).toContainText("RM 955.00");
  await card(supplier).getByRole("button", { name: "Accept" }).click();
  await expect(card(supplier)).toContainText(/Accepted · ORD-\d+/);
  const orderId = (await card(supplier).textContent())!.match(/ORD-(\d+)/)![1];

  // 5. The order is Processing at the agreed total, and the stock has gone.
  await contractor.locator("aside nav button", { hasText: "My Orders" }).click();
  await contractor.getByRole("button", { name: new RegExp(`#ORD-${orderId}\\b`) }).click();
  await expect(contractor.getByTestId("order-detail")).toContainText("Processing");
  await expect(contractor.getByTestId("order-detail")).toContainText("RM 955.00");
  expect((await supplierDb.from("materials").select("stock_level").eq("material_id", 1).single()).data!.stock_level).toBe(stockBefore - 50);

  // 6. Both bells know.
  await contractor.getByRole("button", { name: "Notifications" }).click();
  await expect(contractor.getByRole("button", { name: /accepted/ }).first()).toBeVisible();
  await supplier.getByRole("button", { name: "Notifications" }).click();
  await expect(supplier.getByRole("button", { name: /Counter-offer on QT-/ }).first()).toBeVisible();
});
