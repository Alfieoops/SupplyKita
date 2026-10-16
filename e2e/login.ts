import type { Page } from "@playwright/test";
import { adminPassword } from "../src/test/adminPassword";

// Signs a demo account in through the normal form. The deployed site has no quick-login buttons,
// so tests that also run against it (E2E_BASE_URL) use this instead.
const ACCOUNTS = {
  Supplier: "supplier@supplykita.com",
  Contractor: "contractor@supplykita.com",
  Admin: "admin@supplykita.com",
} as const;

export async function signIn(page: Page, role: keyof typeof ACCOUNTS) {
  await page.getByPlaceholder("your@email.com").fill(ACCOUNTS[role]);
  await page.locator('input[type="password"]').fill(role === "Admin" ? adminPassword() : "demo123");
  await page.getByRole("button", { name: "Sign In" }).click();
}
