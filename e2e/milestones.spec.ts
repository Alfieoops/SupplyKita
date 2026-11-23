import { expect, test } from "@playwright/test";

// V2 Stage 3: project timeline with milestones on the contractor dashboard.
test("a milestone due soon warns about undelivered orders, and milestones can be added and ticked", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Contractor", exact: true }).click();
  await expect(page.getByText(/Structure: columns and slabs is due in 5 days: 1 order not delivered yet/)).toBeVisible();

  await page.getByTestId("project-card").filter({ hasText: "Taman Sri Perdana" }).getByRole("button", { name: "Timeline" }).click();
  const dialog = page.getByRole("dialog", { name: "Project timeline" });
  const structure = dialog.getByTestId("milestone").filter({ hasText: "Structure: columns and slabs" });
  await expect(structure).toContainText("ORD-1042");

  const name = `Landscaping ${Date.now()}`;
  await dialog.getByLabel("Milestone name").fill(name);
  await dialog.getByRole("button", { name: "Add milestone" }).click();
  const added = dialog.getByTestId("milestone").filter({ hasText: name });
  await expect(added).toBeVisible();
  await added.getByLabel(`${name} done`).check();
  await expect(added.getByLabel(`${name} done`)).toBeChecked();
  page.once("dialog", d => d.accept());
  await added.getByRole("button", { name: `Delete ${name}` }).click();
  await expect(added).toHaveCount(0);
});

test("checkout can tag the order to a milestone", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Contractor", exact: true }).click();
  await page.getByRole("button", { name: "Browse Catalog" }).click();
  await page.getByTestId("material-card").filter({ hasText: "Portland Cement 50kg" }).getByRole("button", { name: /Add to Cart/ }).click();
  await page.locator("aside nav button", { hasText: "Cart" }).click();
  await page.getByLabel("Project folder").selectOption({ label: "Taman Sri Perdana Housing Phase 2" });
  await page.getByLabel("Milestone").selectOption({ label: "For milestone: Roofing" });
  await expect(page.getByLabel("Milestone")).toHaveValue("3");
});
