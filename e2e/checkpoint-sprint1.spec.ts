import { expect, test, type Page } from "@playwright/test";

const fixture = (name: string) => new URL(`./fixtures/${name}`, import.meta.url).pathname;

async function signOut(page: Page) {
  await page.getByRole("button", { name: "Sign Out" }).click();
  await expect(page).toHaveURL("/login");
}
async function quickLogin(page: Page, role: "Contractor" | "Admin") {
  await page.getByRole("button", { name: role, exact: true }).click();
  await expect(page).toHaveURL(role === "Admin" ? "/admin" : "/contractor");
}

test("new supplier is approved and their stock reaches the catalogue", async ({ page }) => {
  test.setTimeout(90_000);
  const stamp = Date.now();
  const company = `Checkpoint Supplies ${stamp}`;
  const material = `Checkpoint Sand ${stamp}`;
  const email = `checkpoint-${stamp}@test.supplykita.dev`;

  // 1. Sign up as a supplier.
  await page.goto("/signup");
  await page.getByRole("button", { name: "supplier", exact: true }).click();
  await page.getByLabel("Full Name").fill("Checkpoint Tester");
  await page.getByLabel("Company Name").fill(company);
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill("checkpoint-123");
  await page.getByRole("button", { name: "Create Account" }).click();
  await expect(page).toHaveURL("/supplier");

  // 2. Submit SSM.
  await page.getByRole("button", { name: "SSM Verification" }).click();
  await page.getByLabel("SSM Registration Number").fill("202601099999");
  await page.getByLabel("SSM certificate file").setInputFiles(fixture("ssm.pdf"));
  await page.getByRole("button", { name: "Submit for Verification" }).click();
  await expect(page.getByText("Under Review", { exact: true })).toBeVisible();

  // 3. Add a material with a photo.
  await page.getByRole("button", { name: "Inventory" }).click();
  await page.getByRole("button", { name: "Add Material" }).click();
  await page.getByLabel("Material Name").fill(material);
  await page.getByLabel("Category").selectOption("Aggregate");
  await page.getByLabel("Qty").fill("40");
  await page.getByLabel("Unit").fill("tonne");
  await page.getByLabel("Price (RM)").fill("70");
  await page.getByLabel("Min Stock Alert").fill("5");
  await page.getByLabel("Material photo").setInputFiles(fixture("sand.png"));
  await page.getByRole("button", { name: "Add Material" }).last().click();
  await expect(page.getByText(material, { exact: true })).toBeVisible();
  await signOut(page);

  // 4. A contractor invites the supplier (V2 network) but can't see it yet.
  await quickLogin(page, "Contractor");
  await page.getByRole("button", { name: "My Suppliers" }).click();
  await page.getByLabel("Supplier email").fill(email);
  await page.getByRole("button", { name: "Send invite" }).click();
  await expect(page.getByTestId("pending-link").filter({ hasText: company })).toBeVisible();
  await page.getByRole("button", { name: "Browse Catalog" }).click();
  await expect(page.getByTestId("material-card").filter({ hasText: "Portland Cement 50kg" })).toBeVisible();
  await expect(page.getByTestId("material-card").filter({ hasText: material })).toHaveCount(0);
  await signOut(page);

  // 5. The admin approves the supplier.
  await quickLogin(page, "Admin");
  await page.getByRole("button", { name: "Verification Queue" }).click();
  await page.getByRole("row", { name: new RegExp(company) }).getByRole("button", { name: "Review Document" }).click();
  await page.getByRole("button", { name: "Approve and Verify" }).click();
  await expect(page.getByRole("row", { name: new RegExp(company) })).toContainText("Verified");
  await signOut(page);

  // 5b. The supplier accepts the contractor's request.
  await page.getByPlaceholder("your@email.com").fill(email);
  await page.locator('input[type="password"]').fill("checkpoint-123");
  await page.getByRole("button", { name: "Sign In" }).click();
  await page.getByRole("button", { name: /My Contractors/ }).click();
  await page.getByTestId("link-request").filter({ hasText: "Maju Bina Construction" }).getByRole("button", { name: "Accept" }).click();
  await expect(page.getByTestId("link-request")).toHaveCount(0);
  await signOut(page);

  // 6. Now the contractor sees it, with its photo.
  await quickLogin(page, "Contractor");
  await page.getByRole("button", { name: "Browse Catalog" }).click();
  await expect(page.getByTestId("material-card").filter({ hasText: material })).toBeVisible();
  const photo = page.locator(`img[alt="${material}"]`);
  await expect.poll(() => photo.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0)).toBe(true);
});
