import { execSync } from "node:child_process";
import { expect, test } from "@playwright/test";
import { fmt } from "../src/lib/format";
import { asUser } from "./db";

test.afterAll(() => { execSync("npm run db:clean-tests && npm run db:seed", { stdio: "ignore" }); });

test("an accepted order shows up in the supplier's revenue and both bells", async ({ page }) => {
  test.setTimeout(90_000);
  const supplier = await asUser("supplier@supplykita.com");
  const before = (await supplier.rpc("report_supplier", {})).data as unknown as { total_revenue: number };
  const fee = Number((await supplier.from("suppliers").select("flat_delivery_fee").single()).data!.flat_delivery_fee);

  await page.goto("/");
  await page.getByRole("button", { name: "Supplier", exact: true }).click();
  await expect(page).toHaveURL("/supplier");
  await page.waitForTimeout(1500); // realtime connects

  // A contractor orders 3 bags of Portland Cement on credit terms.
  const contractor = await asUser("contractor@supplykita.com");
  const { data: project } = await contractor.from("projects").select("project_id").eq("is_default", true).single();
  const { data, error } = await contractor.rpc("place_order", {
    p_project_id: project!.project_id, p_delivery_address: "Site office", p_payment_method: "Credit Terms (30 days)",
    p_po_number: `E2E-CP3-${Date.now()}`, p_items: [{ material_id: 1, quantity: 3 }],
  });
  if (error) throw error;
  const id = data![0].order_ids[0];

  // The supplier sees it live, opens it from the bell and accepts it.
  await page.getByRole("button", { name: "Notifications" }).click();
  await page.getByRole("button", { name: new RegExp(`New order ORD-${id}`) }).click();
  await expect(page.getByTestId("order-detail")).toContainText(`#ORD-${id}`);
  await page.getByRole("button", { name: "Accept order" }).click();
  await expect(page.getByTestId("order-detail").getByText("Processing", { exact: true }).first()).toBeVisible();

  // Revenue went up by exactly this order.
  await page.locator("aside nav button", { hasText: "Reports" }).click();
  await page.getByLabel("Date range").selectOption("All time");
  await expect(page.locator("main")).toContainText(fmt(before.total_revenue + 3 * 19.5 + fee));

  // The contractor's bell says it was accepted.
  await page.getByRole("button", { name: "Sign Out" }).click();
  await page.getByRole("button", { name: "Contractor", exact: true }).click();
  await page.getByRole("button", { name: "Notifications" }).click();
  await expect(page.getByRole("button", { name: new RegExp(`Order ORD-${id} accepted`) })).toBeVisible();
});
