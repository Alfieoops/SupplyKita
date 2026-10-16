import { expect, test, type Page } from "@playwright/test";
import { PAGE_PATHS, PAGE_TITLES, type PageId } from "../src/app/routes/paths";
import { adminPassword } from "../src/test/adminPassword";

const NAV: Record<"Supplier" | "Contractor" | "Admin", PageId[]> = {
  Supplier: ["s-dashboard", "s-inventory", "s-fulfillment", "s-messages", "s-invoices", "s-reports", "s-ssm", "s-profile"],
  Contractor: ["c-dashboard", "c-catalog", "c-compare", "c-cart", "c-orders", "c-messages", "c-invoices", "c-reports"],
  Admin: ["a-dashboard", "a-verification", "a-users", "a-reports"],
};

// The Admin quick-login button exists only on the dev server, so the admin signs in through the form
// (this also works against the live site).
async function quickLogin(page: Page, role: keyof typeof NAV) {
  if (role !== "Admin") return page.getByRole("button", { name: role, exact: true }).click();
  await page.getByPlaceholder("your@email.com").fill("admin@supplykita.com");
  await page.locator('input[type="password"]').fill(adminPassword());
  await page.getByRole("button", { name: "Sign In" }).click();
}

// Client-side navigation without a reload (used to reach /login while signed in).
const pushPath = (page: Page, path: string) =>
  page.evaluate(p => { history.pushState({}, "", p); dispatchEvent(new PopStateEvent("popstate")); }, path);

for (const role of Object.keys(NAV) as (keyof typeof NAV)[]) {
  test(`${role} can open every page`, async ({ page }) => {
    await page.goto("/");
    await quickLogin(page, role);
    for (const [i, id] of NAV[role].entries()) {
      await page.locator("aside nav button").nth(i).click();
      await expect(page).toHaveURL(PAGE_PATHS[id]);
      await expect(page.locator("header h1")).toHaveText(PAGE_TITLES[id]);
    }
  });
}

test("contractor cannot open admin pages", async ({ page }) => {
  await page.goto("/");
  await quickLogin(page, "Contractor");
  await expect(page).toHaveURL("/contractor");
  await page.goto("/admin/users");
  await expect(page).toHaveURL("/contractor");
});

test("session survives reload", async ({ page }) => {
  await page.goto("/");
  await quickLogin(page, "Supplier");
  await expect(page).toHaveURL("/supplier");
  await page.goto("/supplier/inventory");
  await page.reload();
  await expect(page).toHaveURL("/supplier/inventory");
  await expect(page.locator("header h1")).toHaveText("Inventory Command Center");
});

test("deep link survives login", async ({ page }) => {
  await page.goto("/supplier/inventory");
  await expect(page).toHaveURL("/login");
  await quickLogin(page, "Supplier");
  await expect(page).toHaveURL("/supplier/inventory");
});

test("back button works", async ({ page }) => {
  await page.goto("/");
  await quickLogin(page, "Contractor");
  await page.getByRole("button", { name: "Browse Catalog" }).click();
  await page.locator("aside nav button", { hasText: "Cart" }).click();
  await expect(page).toHaveURL("/contractor/cart");
  await page.goBack();
  await expect(page).toHaveURL("/contractor/catalog");
});

test("cart badge updates", async ({ page }) => {
  await page.goto("/");
  await quickLogin(page, "Contractor");
  await page.getByRole("button", { name: "Browse Catalog" }).click();
  await page.locator("main button", { hasText: /add to cart/i }).first().click();
  await expect(page.locator("aside nav button", { hasText: "Cart" })).toContainText("1");
});

test("unknown route when logged out goes to login", async ({ page }) => {
  await page.goto("/nope");
  await expect(page).toHaveURL("/login");
});

test("register link opens sign-up", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Register now" }).click();
  await expect(page).toHaveURL("/signup");
  await expect(page.getByRole("heading", { name: "Create Account" })).toBeVisible();
});

test("logging out then back in lands on the dashboard", async ({ page }) => {
  await page.goto("/");
  await quickLogin(page, "Supplier");
  await page.getByRole("button", { name: "Inventory" }).click();
  await expect(page).toHaveURL("/supplier/inventory");
  await page.getByRole("button", { name: "Sign Out" }).click();
  await expect(page).toHaveURL("/login");
  await quickLogin(page, "Supplier");
  await expect(page).toHaveURL("/supplier");
});

test("a second user does not inherit the previous cart", async ({ page }) => {
  await page.goto("/");
  await quickLogin(page, "Contractor");
  await page.getByRole("button", { name: "Browse Catalog" }).click();
  await page.locator("main button", { hasText: /add to cart/i }).first().click();
  await expect(page.locator("aside nav button", { hasText: "Cart" })).toContainText("1");
  await pushPath(page, "/login");
  await page.getByPlaceholder("your@email.com").fill("contractor2@supplykita.com");
  await page.locator('input[type="password"]').fill("demo123");
  await page.getByRole("button", { name: "Sign In" }).click();
  await expect(page).toHaveURL("/contractor");
  await expect(page.locator("aside nav button", { hasText: "Cart" })).toHaveText("Cart");
});
