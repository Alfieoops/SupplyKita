import { execFileSync } from "node:child_process";
import { expect, test, type Page } from "@playwright/test";
import { asUser } from "./db";
import { signIn } from "./login";
import { adminPassword } from "../src/test/adminPassword";
import { DEFAULT_LAYOUT } from "../src/features/dashboard/widgets";

// The admin's layout, phone and password are put back afterwards, even if a test fails.
test.afterAll(async () => {
  execFileSync("npm", ["run", "admin:reset-password"], { stdio: "ignore" });
  const admin = await asUser("admin@supplykita.com");
  await admin.rpc("save_dashboard_layout", { p_layout: DEFAULT_LAYOUT as never });
  await admin.from("users").update({ phone_number: "+6088-111 222" }).eq("email", "admin@supplykita.com");
});

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await signIn(page, "Admin");
  await expect(page).toHaveURL("/admin");
});

const widgets = (page: Page) => page.locator("[data-testid^='widget-']");

test("the admin's dashboard layout is saved to their account", async ({ page }) => {
  await page.getByRole("button", { name: "Customise" }).click();
  const panel = page.getByRole("dialog", { name: "Customise dashboard" });
  await panel.getByRole("switch", { name: "Show Suppliers" }).click();
  const up = panel.getByRole("button", { name: "Move Recent sign-ups up" });
  // Recent sign-ups starts last of 10: nine moves take it to the top (no polling on the button's state).
  for (let i = 0; i < 9; i++) await up.click();
  await expect(up).toBeDisabled();
  await panel.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Dashboard saved")).toBeVisible();
  await page.reload();
  await expect(widgets(page).first()).toHaveAttribute("data-testid", "widget-recent-signups");
  await expect(page.getByTestId("widget-suppliers")).toHaveCount(0);
});

test("the admin edits their phone on the Profile page", async ({ page }) => {
  await page.locator("aside nav button", { hasText: "Profile" }).click();
  await page.getByLabel("Phone").fill("+6088-000 111");
  await page.getByRole("button", { name: "Save details" }).click();
  await expect(page.getByText("Details saved")).toBeVisible();
  await page.reload();
  await expect(page.getByLabel("Phone")).toHaveValue("+6088-000 111");
});

test("the admin changes their password and back", async ({ page }) => {
  const change = async (from: string, to: string) => {
    await page.getByLabel("Current password").fill(from);
    await page.getByLabel("New password", { exact: true }).fill(to);
    await page.getByLabel("Confirm new password").fill(to);
    await page.getByRole("button", { name: "Change password" }).click();
    // The form clears only when this change succeeds (an earlier "Password changed" toast may still be showing).
    await expect(page.getByLabel("Current password")).toHaveValue("");
    await expect(page.getByText("Password changed").first()).toBeVisible();
  };
  await page.locator("aside nav button", { hasText: "Profile" }).click();
  try {
    await change(adminPassword(), "E2E-temp-pass-1");
  } finally {
    await change("E2E-temp-pass-1", adminPassword()).catch(() => execFileSync("npm", ["run", "admin:reset-password"], { stdio: "ignore" }));
  }
  await page.getByRole("button", { name: /Sign Out/i }).click();
  await expect(page).toHaveURL(/\/login/);
  await signIn(page, "Admin");
  await expect(page).toHaveURL("/admin");
});
