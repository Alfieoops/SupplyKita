import { execSync } from "node:child_process";
import { beforeAll, describe, expect, it } from "vitest";
import { signInAs, signUpFresh } from "@/test/dbClients";
import { addMaterial, connect, placeOrder, verifiedSupplier, type Client, type Party } from "@/test/orderFixtures";

let admin: Client, S: Party, C: Party, O: Party, mat: number;
const mine = async (p: { client: Client }) =>
  (await p.client.from("notifications").select("*").order("notification_id")).data ?? [];

beforeAll(async () => {
  admin = await signInAs("admin@supplykita.com");
  S = await verifiedSupplier(admin);
  C = await signUpFresh("contractor");
  O = await signUpFresh("contractor");
  await connect(C, S); await connect(O, S);
  mat = await addMaterial(S, { stock: 10, minStock: 5 });
});

describe("notifications", () => {
  let first: number;

  it("supplier is told about a new order", async () => {
    first = await placeOrder(C, [{ material_id: mat, quantity: 1 }]);
    const n = (await mine(S)).find(x => x.type === "order_placed");
    expect(n).toMatchObject({ title: `New order ORD-${first}` });
    expect(n!.link).toContain(`?order=ORD-${first}`);
  });

  it("contractor is told the order was accepted and shipped", async () => {
    await S.client.rpc("accept_order", { p_order_id: first });
    await S.client.rpc("ship_order", { p_order_id: first, p_delivery_date: "2026-10-30", p_driver_name: "Ali", p_driver_phone: "012", p_vehicle_no: "SAB 77" });
    const types = (await mine(C)).map(x => x.type);
    expect(types).toEqual(expect.arrayContaining(["order_accepted", "order_shipped"]));
    expect((await mine(C)).find(x => x.type === "order_shipped")!.body).toContain("SAB 77");
  });

  it("slip uploaded, then rejected with reason, reaches the right people", async () => {
    const id = await placeOrder(C, [{ material_id: mat, quantity: 1 }], "Bank Transfer");
    await C.client.storage.from("payment-slips").upload(`${C.userId}/${id}/slip.pdf`, new Blob(["%PDF-1.4"], { type: "application/pdf" }), { contentType: "application/pdf" });
    await C.client.rpc("submit_payment_slip", { p_order_id: id, p_slip_path: `${C.userId}/${id}/slip.pdf` });
    expect((await mine(S)).some(x => x.type === "slip_uploaded" && x.title === `Payment slip for ORD-${id}`)).toBe(true);
    await S.client.rpc("review_payment", { p_order_id: id, p_approve: false, p_reason: "Wrong amount" });
    expect((await mine(C)).find(x => x.type === "slip_rejected")!.body).toContain("Wrong amount");
  });

  it("low stock fires once", async () => {
    const big = await placeOrder(C, [{ material_id: mat, quantity: 6 }]);
    await S.client.rpc("accept_order", { p_order_id: big }); // 9 → 3, crosses 5
    const small = await placeOrder(C, [{ material_id: mat, quantity: 1 }]);
    await S.client.rpc("accept_order", { p_order_id: small }); // 3 → 2, already low
    expect((await mine(S)).filter(x => x.type === "stock_low")).toHaveLength(1);
  });

  it("admins are told about an SSM submission, and the supplier is told the decision", async () => {
    const F = await signUpFresh("supplier");
    await F.client.rpc("submit_ssm", { p_ssm_number: "NEW-1", p_doc_path: `${F.userId}/cert.pdf` });
    expect((await mine({ client: admin })).some(x => x.type === "ssm_submitted" && x.title === "SSM submitted: Test supplier Co")).toBe(true);
    await admin.rpc("review_ssm", { p_supplier_id: F.userId, p_approve: true });
    expect((await mine(F)).map(x => x.type)).toContain("ssm_verified");
  });

  it("a contractor's cancellation tells the supplier", async () => {
    const id = await placeOrder(C, [{ material_id: mat, quantity: 1 }]);
    await C.client.rpc("cancel_order", { p_order_id: id });
    expect((await mine(S)).some(x => x.type === "order_cancelled" && x.title === `Order ORD-${id} cancelled`)).toBe(true);
    expect((await mine(C)).some(x => x.type === "order_cancelled" && x.title === `Order ORD-${id} cancelled`)).toBe(false);
  });

  it("a supplier's cancellation tells the contractor why", async () => {
    const id = await placeOrder(C, [{ material_id: mat, quantity: 1 }]);
    await S.client.rpc("cancel_order", { p_order_id: id, p_reason: "Lorry unavailable" });
    const n = (await mine(C)).find(x => x.type === "order_cancelled" && x.title === `Order ORD-${id} cancelled`);
    expect(n!.body).toContain("Lorry unavailable");
  });

  it("delivery, recorded payment and a rating reach the right people", async () => {
    // `first` was accepted and shipped earlier (credit terms, unpaid).
    await C.client.rpc("confirm_delivery", { p_order_id: first });
    expect((await mine(S)).some(x => x.type === "order_delivered" && x.title === `Order ORD-${first} delivered`)).toBe(true);
    await S.client.rpc("record_payment", { p_order_id: first });
    expect((await mine(C)).some(x => x.type === "payment_verified" && x.title === `Payment for ORD-${first} verified`)).toBe(true);
    await C.client.rpc("rate_order", { p_order_id: first, p_score: 4, p_comment: "Good" });
    expect((await mine(S)).some(x => x.type === "rating_received" && x.title === "New 4★ review")).toBe(true);
  });

  it("others cannot read my notifications", async () => {
    const { data } = await O.client.from("notifications").select("*").eq("user_id", S.userId);
    expect(data).toEqual([]);
  });

  it("mark_notifications_read marks only mine", async () => {
    await S.client.rpc("mark_notifications_read", {});
    expect((await mine(S)).every(x => x.read_at)).toBe(true);
    expect((await mine(C)).some(x => !x.read_at)).toBe(true);
  });

  it("seeding is silent", async () => {
    const supplier = await signInAs("supplier@supplykita.com");
    const before = [(await mine({ client: admin })).length, (await mine({ client: supplier })).length];
    execSync("npm run db:seed", { stdio: "ignore" });
    expect([(await mine({ client: admin })).length, (await mine({ client: supplier })).length]).toEqual(before);
  });
});
