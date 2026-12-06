import { expect, test } from "@playwright/test";
import { asUser } from "./db";

// V2 Stage 5 (evaluation feedback): profile photo and the account menu at the top right.
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64");

test("account menu opens the profile and signs out", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Contractor", exact: true }).click();
  await expect(page).toHaveURL("/contractor");
  await page.getByRole("button", { name: "Account menu" }).click();
  await page.getByRole("menuitem", { name: "My Profile" }).click();
  await expect(page).toHaveURL("/contractor/profile");
  await page.getByRole("button", { name: "Account menu" }).click();
  await page.getByRole("menuitem", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/login/);
});

test("a contractor uploads and removes a profile photo", async ({ page }) => {
  const contractor = await asUser("contractor@supplykita.com");
  const path = async () => (await contractor.from("users").select("avatar_path").eq("email", "contractor@supplykita.com").single()).data?.avatar_path;
  await page.goto("/");
  await page.getByRole("button", { name: "Contractor", exact: true }).click();
  await expect(page).toHaveURL("/contractor");
  await page.goto("/contractor/profile");
  await page.getByLabel("Profile photo file").setInputFiles({ name: "me.png", mimeType: "image/png", buffer: PNG });
  await expect(page.getByRole("button", { name: "Change photo" })).toBeVisible();
  await expect.poll(path).toMatch(/^[0-9a-f-]+\/avatar-\d+\.png$/);
  await expect(page.getByRole("button", { name: "Account menu" }).locator("img")).toHaveAttribute("src", /\/avatars\//);
  await page.getByRole("button", { name: "Remove" }).click();
  await expect(page.getByRole("button", { name: "Upload photo" })).toBeVisible();
  await expect.poll(path).toBeNull();
});
