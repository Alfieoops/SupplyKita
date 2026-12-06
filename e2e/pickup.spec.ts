import { expect, test } from "@playwright/test";
import { asUser } from "./db";

// V2 Stage 4: self-pickup from checkout to collection, material stars, and Order again.
const po = `E2E-PICK-${Date.now()}`;

test("self-pickup order: no delivery fee, ready for pickup, collected, then material stars", async ({ page }) => {
  test.setTimeout(90_000);
  await page.goto("/");
  await page.getByRole("button", { name: "Contractor", exact: true }).click();
  await page.getByRole("button", { name: "Browse Catalog" }).click();
  await page.getByTestId("material-card").filter({ hasText: "Portland Cement 50kg" }).getByRole("button", { name: /Add to Cart/ }).click();
  await page.locator("aside nav button", { hasText: "Cart" }).click();
  await page.getByRole("radio", { name: /Self-pickup/ }).click();
  await expect(page.getByLabel("Delivery address")).toHaveCount(0);
  await expect(page.getByText("Self-pickup, no delivery fee")).toBeVisible();
  await page.getByLabel("Purchase order reference").fill(po);
  await page.getByRole("combobox", { name: "Payment method" }).click();
  await page.getByRole("option", { name: /Credit Terms/ }).click();
  await page.getByRole("button", { name: /Confirm Purchase/ }).click();
  await expect(page).toHaveURL("/contractor/orders");

  const contractor = await asUser("contractor@supplykita.com");
  const { data: order } = await contractor.from("orders").select("order_id, fulfilment, delivery_fee").eq("po_number", po).single();
  expect(order).toMatchObject({ fulfilment: "Pickup", delivery_fee: 0 });

  // The supplier accepts and marks it ready (through the API; the supplier screens are covered below).
  const supplier = await asUser("supplier@supplykita.com");
  expect((await supplier.rpc("accept_order", { p_order_id: order!.order_id })).error).toBeNull();
  expect((await supplier.rpc("ready_for_pickup", { p_order_id: order!.order_id })).error).toBeNull();

  await page.goto(`/contractor/orders?order=ORD-${order!.order_id}`);
  await expect(page.getByTestId("pickup-details")).toContainText("Ready to collect from Borneo Building Supplies");
  await page.getByRole("button", { name: "Confirm collected" }).click();
  await page.getByRole("button", { name: "5 stars", exact: true }).click();
  await page.getByRole("button", { name: "Portland Cement 50kg: 4 stars" }).click();
  await page.getByRole("button", { name: "Submit Rating" }).click();
  await expect(page.getByText("Rate Your Supplier")).toHaveCount(0);

  const { data: review } = await contractor.from("material_reviews").select("score").eq("order_id", order!.order_id).single();
  expect(review!.score).toBe(4);
  await page.getByRole("button", { name: "Browse Catalog" }).click();
  await expect(page.getByTestId("material-card").filter({ hasText: "Portland Cement 50kg" }).getByText(/★ \d\.\d \(\d+\)/)).toBeVisible();
});

test("supplier sees the self-pickup tag and the ready-for-pickup button", async ({ page }) => {
  const contractor = await asUser("contractor@supplykita.com");
  const { data: project } = await contractor.from("projects").select("project_id").eq("is_default", true).single();
  const { data, error } = await contractor.rpc("place_order", {
    p_project_id: project!.project_id, p_delivery_address: "Self-pickup", p_payment_method: "Credit Terms (30 days)",
    p_po_number: `${po}-S`, p_items: [{ material_id: 7, quantity: 1 }], p_fulfilment: "Pickup",
  });
  expect(error).toBeNull();
  const id = data![0].order_ids[0];
  await (await asUser("supplier@supplykita.com")).rpc("accept_order", { p_order_id: id });

  await page.goto("/");
  await page.getByRole("button", { name: "Supplier", exact: true }).click();
  await expect(page).toHaveURL("/supplier");
  await page.goto(`/supplier/fulfillment?order=ORD-${id}`);
  const detail = page.getByTestId("order-detail");
  await expect(detail).toContainText("self-pickup: the contractor collects from you");
  await detail.getByRole("button", { name: "Mark ready for pickup" }).click();
  await expect(detail).toContainText("Ready for pickup since");
});

test("Order again puts a past order's materials back in the cart", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Contractor", exact: true }).click();
  await expect(page).toHaveURL("/contractor");
  await page.goto("/contractor/orders?order=ORD-1033");
  await page.getByRole("button", { name: "Order again" }).click();
  await expect(page).toHaveURL("/contractor/cart");
  await expect(page.getByText("Gypsum Board 9mm").first()).toBeVisible();
});

// V2 Stage 5 (evaluation feedback): each supplier says whether they deliver, and checkout follows it.
test.describe("supplier delivery setting", () => {
  test.describe.configure({ mode: "serial" });

  test("supplier sets 'Delivery only' on the profile page", async ({ page }) => {
    const supplier = await asUser("supplier@supplykita.com");
    try {
      await page.goto("/");
      await page.getByRole("button", { name: "Supplier", exact: true }).click();
      await expect(page).toHaveURL("/supplier");
      await page.goto("/supplier/profile");
      await page.getByLabel("How contractors get their orders").selectOption("Delivery");
      await page.getByRole("button", { name: "Save Changes" }).click();
      await expect.poll(async () => (await supplier.from("suppliers").select("fulfilment_options").single()).data?.fulfilment_options).toBe("Delivery");
    } finally {
      await supplier.from("suppliers").update({ fulfilment_options: "Both" }).eq("supplier_id", "00000000-0000-0000-0000-000000000001");
    }
  });

  test("checkout lets the contractor choose per supplier", async ({ page }) => {
    const kk = await asUser("supplier3@supplykita.com");
    await kk.from("suppliers").update({ fulfilment_options: "Pickup" }).eq("supplier_id", "00000000-0000-0000-0000-000000000005");
    try {
      await page.goto("/");
      await page.getByRole("button", { name: "Contractor", exact: true }).click();
      await page.getByRole("button", { name: "Browse Catalog" }).click();
      for (const name of ["Portland Cement 50kg", "Weather Shield Paint 20L"]) {
        await page.getByTestId("material-card").filter({ hasText: name }).getByRole("button", { name: /Add to Cart/ }).click();
      }
      await page.locator("aside nav button", { hasText: "Cart" }).click();
      // KK Hardware only offers pickup; Borneo offers both and starts on delivery.
      await expect(page.getByText("Self-pickup only")).toBeVisible();
      const borneo = page.getByRole("radiogroup", { name: /Borneo Building Supplies/ });
      await expect(borneo.getByRole("radio", { name: "Delivery" })).toHaveAttribute("aria-checked", "true");
      await expect(page.getByLabel("Delivery address")).toBeVisible();
      await borneo.getByRole("radio", { name: "Self-pickup" }).click();
      await expect(page.getByLabel("Delivery address")).toHaveCount(0);
    } finally {
      await kk.from("suppliers").update({ fulfilment_options: "Both" }).eq("supplier_id", "00000000-0000-0000-0000-000000000005");
    }
  });
});
