import { expect, test } from "@playwright/test";
import { asUser } from "./db";

let orderId: number | undefined;

test.afterAll(async () => {
  if (orderId) await (await asUser("contractor@supplykita.com")).rpc("cancel_order", { p_order_id: orderId });
});

test("supplier is notified live and the notification opens the order", async ({ page }) => {
  const supplier = await asUser("supplier@supplykita.com");
  await supplier.rpc("mark_notifications_read", {});

  await page.goto("/");
  await page.getByRole("button", { name: "Supplier", exact: true }).click();
  await expect(page).toHaveURL("/supplier");
  // Other tests running in parallel may notify this supplier too, so check our own notification only.
  const bell = page.getByRole("button", { name: "Notifications" });
  await page.waitForTimeout(1500); // let the realtime subscription connect

  const contractor = await asUser("contractor@supplykita.com");
  const { data: project } = await contractor.from("projects").select("project_id").eq("is_default", true).single();
  const { data, error } = await contractor.rpc("place_order", {
    p_project_id: project!.project_id, p_delivery_address: "Site office", p_payment_method: "Credit Terms (30 days)",
    p_po_number: `E2E-NTF-${Date.now()}`, p_items: [{ material_id: 1, quantity: 1 }],
  });
  if (error) throw error;
  orderId = data![0].order_ids[0];

  await expect(bell).toContainText(/\d/);
  await expect(page.getByText(`New order ORD-${orderId}`).first()).toBeVisible(); // toast
  await bell.click();
  await page.getByRole("button", { name: new RegExp(`New order ORD-${orderId}`) }).click();
  await expect(page).toHaveURL(`/supplier/fulfillment?order=ORD-${orderId}`);
  await expect(page.getByTestId("order-detail")).toContainText(`#ORD-${orderId}`);
  await expect.poll(async () => (await supplier.from("notifications").select("read_at")
    .eq("title", `New order ORD-${orderId}`).single()).data?.read_at).not.toBeNull();
});
