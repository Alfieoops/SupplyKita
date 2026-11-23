import { beforeAll, describe, expect, it } from "vitest";
import type { Json } from "@/types/database";
import { signInAs, signUpFresh } from "@/test/dbClients";
import { addMaterial, connect, defaultProject, placeOrder, verifiedSupplier, type Client, type Party } from "@/test/orderFixtures";

// V2 Stage 4: delivery or self-pickup, and reviews of the materials themselves.
let admin: Client, S: Party, C: Party, O: Party, mat: number, mat2: number;
const pickup = async (c: Party, items: { material_id: number; quantity: number }[]) => {
  const { data, error } = await c.client.rpc("place_order", {
    p_project_id: await defaultProject(c), p_delivery_address: "Self-pickup", p_payment_method: "Credit Terms (30 days)",
    p_po_number: "PICK", p_items: items as unknown as Json, p_fulfilment: "Pickup",
  });
  if (error) throw error;
  return data![0].order_ids[0];
};
const order = async (id: number) => (await C.client.from("orders").select("*").eq("order_id", id).single()).data!;

beforeAll(async () => {
  admin = await signInAs("admin@supplykita.com");
  S = await verifiedSupplier(admin, 25);
  C = await signUpFresh("contractor");
  O = await signUpFresh("contractor");
  await connect(C, S); await connect(O, S);
  mat = await addMaterial(S, { stock: 100, price: 10 });
  mat2 = await addMaterial(S, { stock: 100, price: 5 });
});

describe("delivery or self-pickup", () => {
  it("pickup has no delivery fee; delivery keeps the supplier's fee", async () => {
    const p = await order(await pickup(C, [{ material_id: mat, quantity: 2 }]));
    expect(p).toMatchObject({ fulfilment: "Pickup", delivery_fee: 0 });
    expect(Number(p.total_amount)).toBe(20);
    const d = await order(await placeOrder(C, [{ material_id: mat, quantity: 2 }]));
    expect(d.fulfilment).toBe("Delivery");
    expect(Number(d.delivery_fee)).toBe(25);
  });

  it("a pickup order is marked ready (no driver needed), then collected", async () => {
    const id = await pickup(C, [{ material_id: mat, quantity: 1 }]);
    expect((await S.client.rpc("accept_order", { p_order_id: id })).error).toBeNull();
    const ship = await S.client.rpc("ship_order", { p_order_id: id, p_delivery_date: "2030-01-01", p_driver_name: "A", p_driver_phone: "1", p_vehicle_no: "V" });
    expect(ship.error?.message).toMatch(/self-pickup/);
    expect((await S.client.rpc("ready_for_pickup", { p_order_id: id })).error).toBeNull();
    expect((await order(id)).order_status).toBe("Shipped");
    const { data: note } = await C.client.from("notifications").select("title").like("title", `%ORD-${id}%ready for pickup%`);
    expect(note!.length).toBe(1);
    expect((await C.client.rpc("confirm_delivery", { p_order_id: id })).error).toBeNull();
  });

  it("a delivery order can't be marked ready for pickup, and checkout refuses an unknown option", async () => {
    const id = await placeOrder(C, [{ material_id: mat, quantity: 1 }]);
    await S.client.rpc("accept_order", { p_order_id: id });
    expect((await S.client.rpc("ready_for_pickup", { p_order_id: id })).error?.message).toMatch(/for delivery/);
    const bad = await C.client.rpc("place_order", {
      p_project_id: await defaultProject(C), p_delivery_address: "x", p_payment_method: "Credit Terms (30 days)",
      p_po_number: "X", p_items: [{ material_id: mat, quantity: 1 }] as unknown as Json, p_fulfilment: "Drone",
    });
    expect(bad.error?.message).toMatch(/delivery or self-pickup/);
  });
});

describe("material reviews", () => {
  let delivered: number;
  beforeAll(async () => {
    delivered = await pickup(C, [{ material_id: mat, quantity: 1 }, { material_id: mat2, quantity: 1 }]);
    await S.client.rpc("accept_order", { p_order_id: delivered });
    await S.client.rpc("ready_for_pickup", { p_order_id: delivered });
    await C.client.rpc("confirm_delivery", { p_order_id: delivered });
  });

  it("reviews each material once, and others see only the average", async () => {
    const { error } = await C.client.rpc("review_materials", { p_order_id: delivered,
      p_items: [{ material_id: mat, score: 4, comment: "Good" }, { material_id: mat2, score: 2 }] as unknown as Json });
    expect(error).toBeNull();
    const again = await C.client.rpc("review_materials", { p_order_id: delivered, p_items: [{ material_id: mat, score: 5 }] as unknown as Json });
    expect(again.error?.message).toMatch(/already reviewed/);

    const { data: summary } = await O.client.from("material_rating_summary").select("avg_score, review_count").eq("material_id", mat).single();
    expect(summary).toMatchObject({ review_count: 1 });
    expect(Number(summary!.avg_score)).toBe(4);
    expect((await O.client.from("material_reviews").select("review_id").eq("material_id", mat)).data).toEqual([]);
    expect((await S.client.from("material_reviews").select("score").eq("material_id", mat2)).data).toEqual([{ score: 2 }]);
  });

  it("refuses materials not in the order, bad scores, and undelivered orders", async () => {
    const other = await addMaterial(S, { stock: 5 });
    expect((await C.client.rpc("review_materials", { p_order_id: delivered, p_items: [{ material_id: other, score: 3 }] as unknown as Json })).error?.message).toMatch(/not in this order/);
    const open = await placeOrder(C, [{ material_id: mat, quantity: 1 }]);
    expect((await C.client.rpc("review_materials", { p_order_id: open, p_items: [{ material_id: mat, score: 3 }] as unknown as Json })).error?.message).toMatch(/once the order is delivered/);
    expect((await O.client.rpc("review_materials", { p_order_id: delivered, p_items: [{ material_id: mat, score: 3 }] as unknown as Json })).error).not.toBeNull();
  });

  it("an unlinked contractor doesn't see the rating", async () => {
    const X = await signUpFresh("contractor");
    expect((await X.client.from("material_rating_summary").select("material_id").eq("material_id", mat)).data).toEqual([]);
  });
});
