import { expect, test, type Browser, type Page } from "@playwright/test";

async function signedIn(browser: Browser, role: "Supplier" | "Contractor"): Promise<Page> {
  const page = await (await browser.newContext()).newPage();
  await page.goto("/");
  await page.getByRole("button", { name: role, exact: true }).click();
  await expect(page).toHaveURL(role === "Supplier" ? "/supplier" : "/contractor");
  return page;
}

test("a message sent from an order page shows on the same order for the supplier (FR-A1)", async ({ browser }) => {
  const text = `E2E: Can you deliver before 3pm? ${Date.now()}`;
  const contractor = await signedIn(browser, "Contractor");
  await contractor.goto("/contractor/orders?order=ORD-1042");
  const panel = contractor.getByTestId("order-messages");
  await panel.getByLabel("Message about this order").fill(text);
  await panel.getByRole("button", { name: "Send" }).click();
  await expect(panel.getByText(text)).toBeVisible();

  const supplier = await signedIn(browser, "Supplier");
  await supplier.goto("/supplier/fulfillment?order=ORD-1042");
  await expect(supplier.getByTestId("order-messages").getByText(text)).toBeVisible();
  await supplier.goto("/supplier/messages");
  await supplier.getByRole("button", { name: /Maju Bina Construction/ }).click();
  const bubble = supplier.getByTestId("thread").locator("div", { hasText: text }).last();
  await expect(bubble).toContainText("ORD-1042");
});

test("supplier report shows quote response time", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Supplier", exact: true }).click();
  await page.locator("aside nav button", { hasText: "Reports" }).click();
  await expect(page.getByText("Quote response")).toBeVisible();
  await expect(page.getByText("arrives with quotations")).toHaveCount(0);
});
