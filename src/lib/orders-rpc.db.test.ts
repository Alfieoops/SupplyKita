import { beforeAll, describe, expect, it } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database, Json } from "@/types/database";
import { signInAs, signUpFresh } from "@/test/dbClients";
import { connect } from "@/test/orderFixtures";

// Tests run in order and share these accounts: two freshly verified suppliers (A, B)
// each selling one material (stock 10, RM 20, delivery fee RM 15), and one contractor.
type Client = SupabaseClient<Database>;
type Party = { client: Client; userId: string; email?: string };
let A: Party, B: Party, C: Party, admin: Client;
let matA: number, matB: number, projectId: number;

async function verifiedSupplier(): Promise<Party> {
  const s = await signUpFresh("supplier");
  await s.client.rpc("submit_ssm", { p_ssm_number: "TEST-1", p_doc_path: `${s.userId}/cert.pdf` });
  const { error } = await admin.rpc("review_ssm", { p_supplier_id: s.userId, p_approve: true });
  if (error) throw error;
  await s.client.from("suppliers").update({ flat_delivery_fee: 15 }).eq("supplier_id", s.userId);
  return s;
}
async function addMaterial(s: Party, stock = 10): Promise<number> {
  const { data, error } = await s.client.from("materials")
    .insert({ supplier_id: s.userId, name: `RPC Test ${Date.now()}`, category: "Cement", unit_price: 20, stock_level: stock, uom: "bag" })
    .select("material_id").single();
  if (error) throw error;
  return data.material_id;
}
async function place(items: { material_id: number; quantity: number; [k: string]: unknown }[], method = "Online Banking") {
  return C.client.rpc("place_order", {
    p_project_id: projectId, p_delivery_address: "Site office", p_payment_method: method, p_po_number: "RPC-TEST", p_items: items as unknown as Json,
  });
}
async function placeOne(materialId: number, quantity: number, method: string): Promise<number> {
  const { data, error } = await place([{ material_id: materialId, quantity }], method);
  if (error) throw error;
  return data![0].order_ids[0];
}
const stockOf = async (s: Party, id: number) =>
  (await s.client.from("materials").select("stock_level").eq("material_id", id).single()).data!.stock_level;
const orderOf = async (id: number) =>
  (await C.client.from("orders").select("*, order_items(*), order_status_history(status)").eq("order_id", id).single()).data!;

beforeAll(async () => {
  admin = await signInAs("admin@supplykita.com");
  A = await verifiedSupplier();
  B = await verifiedSupplier();
  C = await signUpFresh("contractor");
  await connect(C, A); await connect(C, B);
  matA = await addMaterial(A);
  matB = await addMaterial(B);
  projectId = (await C.client.from("projects").select("project_id").single()).data!.project_id;
});

describe("checkout", () => {
  let firstAOrder: number;

  it("splits per supplier and snapshots prices", async () => {
    const { data, error } = await place([{ material_id: matA, quantity: 2 }, { material_id: matB, quantity: 1 }]);
    expect(error).toBeNull();
    const ids = data![0].order_ids;
    expect(ids).toHaveLength(2);
    const orders = await Promise.all(ids.map(orderOf));
    const a = orders.find(o => o.supplier_id === A.userId)!;
    const b = orders.find(o => o.supplier_id === B.userId)!;
    expect(Number(a.total_amount)).toBe(55);
    expect(Number(b.total_amount)).toBe(35);
    expect(Number(a.order_items[0].price_at_purchase)).toBe(20);
    expect(a.order_status_history.map(h => h.status)).toEqual(["Pending"]);
    expect(a.payment_status).toBe("Paid");
    expect(a.invoice_number).toBe(`INV-${new Date().getFullYear()}-${a.order_id}`);
    firstAOrder = a.order_id;
  });

  it("uses database prices", async () => {
    const id = await placeOne(matA, 1, "Online Banking");
    const { data, error } = await place([{ material_id: matA, quantity: 1, unit_price: 0.01, price_at_purchase: 0.01 }]);
    expect(error).toBeNull();
    const o = await orderOf(data![0].order_ids[0]);
    expect(Number(o.order_items[0].price_at_purchase)).toBe(20);
    expect(id).toBeGreaterThan(0);
  });

  it("refuses more than the stock", async () => {
    const { error } = await place([{ material_id: matA, quantity: 11 }]);
    expect(error?.message).toMatch(/only 10/);
  });

  it("refuses a suspended supplier's material", async () => {
    await admin.from("users").update({ status: "Suspended" }).eq("user_id", B.userId);
    const { error } = await place([{ material_id: matB, quantity: 1 }]);
    await admin.from("users").update({ status: "Active" }).eq("user_id", B.userId);
    expect(error).not.toBeNull();
  });

  describe("lifecycle", () => {
    let bankOrder: number, creditOrder: number, raceMat: number, race1: number, race2: number;

    it("bank transfer cannot be accepted before payment", async () => {
      bankOrder = await placeOne(matA, 3, "Bank Transfer");
      const { error } = await A.client.rpc("accept_order", { p_order_id: bankOrder });
      expect(error).not.toBeNull();
    });

    it("slip, verification, then acceptance deducts stock", async () => {
      const before = await stockOf(A, matA);
      await C.client.storage.from("payment-slips").upload(`${C.userId}/${bankOrder}/slip.pdf`, new Blob(["%PDF-1.4"], { type: "application/pdf" }), { contentType: "application/pdf" });
      expect((await C.client.rpc("submit_payment_slip", { p_order_id: bankOrder, p_slip_path: `${C.userId}/${bankOrder}/slip.pdf` })).error).toBeNull();
      expect((await orderOf(bankOrder)).payment_status).toBe("Pending verification");
      expect((await A.client.rpc("review_payment", { p_order_id: bankOrder, p_approve: true })).error).toBeNull();
      expect((await A.client.rpc("accept_order", { p_order_id: bankOrder })).error).toBeNull();
      expect(await stockOf(A, matA)).toBe(before - 3);
      expect((await orderOf(bankOrder)).order_status).toBe("Processing");
    });

    it("credit terms can be accepted straight away", async () => {
      creditOrder = await placeOne(matA, 1, "Credit Terms (30 days)");
      const due = new Date(Date.now() + 30 * 86400000).toLocaleDateString("en-CA", { timeZone: "Asia/Kuching" });
      expect((await orderOf(creditOrder)).due_date).toBe(due);
      expect((await A.client.rpc("accept_order", { p_order_id: creditOrder })).error).toBeNull();
    });

    it("second acceptance fails when stock ran out", async () => {
      raceMat = await addMaterial(A, 10);
      race1 = await placeOne(raceMat, 6, "Credit Terms (30 days)");
      race2 = await placeOne(raceMat, 6, "Credit Terms (30 days)");
      expect((await A.client.rpc("accept_order", { p_order_id: race1 })).error).toBeNull();
      const { error } = await A.client.rpc("accept_order", { p_order_id: race2 });
      expect(error?.message).toMatch(/only 4/);
      expect(await stockOf(A, raceMat)).toBe(4);
    });

    it("shipping needs driver details", async () => {
      const missing = await A.client.rpc("ship_order", { p_order_id: creditOrder, p_delivery_date: "2026-10-20", p_driver_name: "", p_driver_phone: "", p_vehicle_no: "" });
      expect(missing.error).not.toBeNull();
      const ok = await A.client.rpc("ship_order", { p_order_id: creditOrder, p_delivery_date: "2026-10-20", p_driver_name: "Ali", p_driver_phone: "012-3456789", p_vehicle_no: "SAB 1234 A" });
      expect(ok.error).toBeNull();
      expect((await orderOf(creditOrder))).toMatchObject({ order_status: "Shipped", driver_name: "Ali", vehicle_no: "SAB 1234 A" });
    });

    it("cannot confirm delivery before shipping", async () => {
      const { error } = await C.client.rpc("confirm_delivery", { p_order_id: race1 });
      expect(error).not.toBeNull();
    });

    it("supplier cancels a processing order and stock returns", async () => {
      expect((await A.client.rpc("cancel_order", { p_order_id: race1 })).error).not.toBeNull(); // reason required
      expect((await A.client.rpc("cancel_order", { p_order_id: race1, p_reason: "Truck broke down" })).error).toBeNull();
      expect(await stockOf(A, raceMat)).toBe(10);
      expect((await orderOf(race1))).toMatchObject({ order_status: "Cancelled", cancel_reason: "Truck broke down" });
    });

    it("contractor cannot cancel after acceptance", async () => {
      const { error } = await C.client.rpc("cancel_order", { p_order_id: bankOrder });
      expect(error).not.toBeNull();
    });

    it("rating: only after delivery, only once, updates avg_rating", async () => {
      expect((await C.client.rpc("rate_order", { p_order_id: creditOrder, p_score: 5 })).error).not.toBeNull(); // still Shipped
      expect((await C.client.rpc("confirm_delivery", { p_order_id: creditOrder })).error).toBeNull();
      expect((await C.client.rpc("rate_order", { p_order_id: creditOrder, p_score: 5, p_comment: "Fast" })).error).toBeNull();
      expect((await C.client.rpc("rate_order", { p_order_id: creditOrder, p_score: 1 })).error).not.toBeNull(); // once

      await A.client.rpc("accept_order", { p_order_id: firstAOrder });
      await A.client.rpc("ship_order", { p_order_id: firstAOrder, p_delivery_date: "2026-10-20", p_driver_name: "Ali", p_driver_phone: "012", p_vehicle_no: "SAB 1" });
      await C.client.rpc("confirm_delivery", { p_order_id: firstAOrder });
      expect((await C.client.rpc("rate_order", { p_order_id: firstAOrder, p_score: 3 })).error).toBeNull();
      const { data } = await A.client.from("suppliers").select("avg_rating").eq("supplier_id", A.userId).single();
      expect(Number(data!.avg_rating)).toBe(4);
    });
  });
});
