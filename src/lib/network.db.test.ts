import { beforeAll, describe, expect, it } from "vitest";
import type { Json } from "@/types/database";
import { signInAs, signUpFresh } from "@/test/dbClients";
import { addMaterial, connect, defaultProject, verifiedSupplier, type Client, type Party } from "@/test/orderFixtures";

// V2 Stage 1: contractors only see, chat with and buy from suppliers they are linked with.
let admin: Client, S: Party, C: Party, mat: number;
const seesMaterial = async (c: Party) => ((await c.client.from("materials").select("material_id").eq("material_id", mat)).data ?? []).length === 1;
const inDirectory = async (c: Party, s: Party) => ((await c.client.from("supplier_directory").select("supplier_id").eq("supplier_id", s.userId)).data ?? []).length === 1;
const order = async (c: Party) => c.client.rpc("place_order", {
  p_project_id: await defaultProject(c), p_delivery_address: "Site office", p_payment_method: "Credit Terms (30 days)",
  p_po_number: "NET", p_items: [{ material_id: mat, quantity: 1 }] as unknown as Json,
});

beforeAll(async () => {
  admin = await signInAs("admin@supplykita.com");
  S = await verifiedSupplier(admin);
  C = await signUpFresh("contractor");
  mat = await addMaterial(S, { stock: 50 });
});

describe("supplier network", () => {
  it("hides an unlinked supplier: no materials, no directory entry, no chat, no order, no quote", async () => {
    const X = await signUpFresh("contractor");
    expect(await seesMaterial(X)).toBe(false);
    expect(await inDirectory(X, S)).toBe(false);
    expect((await X.client.rpc("start_conversation", { p_supplier_id: S.userId })).error?.message).toMatch(/not available/);
    expect((await order(X)).error).not.toBeNull();
    const quote = await X.client.rpc("request_quote", {
      p_supplier_id: S.userId, p_project_id: await defaultProject(X), p_delivery_address: "Site office",
      p_payment_method: "Bank Transfer", p_needed_by: new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10),
      p_items: [{ material_id: mat, quantity: 1 }] as unknown as Json,
    });
    expect(quote.error?.message).toMatch(/not available/);
  });

  it("a pending invite shows nothing until the supplier accepts", async () => {
    const { data: linkId, error } = await C.client.rpc("invite_supplier", { p_email: S.email!.toUpperCase() });
    expect(error).toBeNull();
    expect(await seesMaterial(C)).toBe(false);
    const { data: req } = await S.client.from("supplier_links").select("status, contractor_id").eq("link_id", linkId!).single();
    expect(req).toMatchObject({ status: "pending", contractor_id: C.userId });
    const { data: note } = await S.client.from("notifications").select("type").eq("user_id", S.userId).eq("type", "link_requested");
    expect(note!.length).toBeGreaterThan(0);

    expect((await S.client.rpc("respond_supplier_link", { p_link_id: linkId!, p_accept: true })).error).toBeNull();
    expect(await seesMaterial(C)).toBe(true);
    expect(await inDirectory(C, S)).toBe(true);
    expect((await order(C)).error).toBeNull();
  });

  it("refuses duplicate invites and non-supplier emails", async () => {
    expect((await C.client.rpc("invite_supplier", { p_email: S.email! })).error?.message).toMatch(/already in your network/);
    expect((await C.client.rpc("invite_supplier", { p_email: "contractor@supplykita.com" })).error?.message).toMatch(/not a supplier/);
    expect((await C.client.rpc("invite_supplier", { p_email: "not-an-email" })).error?.message).toMatch(/valid email/);
  });

  it("only the invited supplier can answer, and only once", async () => {
    const Y = await signUpFresh("contractor");
    const { data: linkId } = await Y.client.rpc("invite_supplier", { p_email: S.email! });
    const other = await verifiedSupplier(admin);
    expect((await other.client.rpc("respond_supplier_link", { p_link_id: linkId!, p_accept: true })).error?.message).toMatch(/not found/);
    expect((await Y.client.rpc("respond_supplier_link", { p_link_id: linkId!, p_accept: true })).error?.message).toMatch(/not found/);
    expect((await S.client.rpc("respond_supplier_link", { p_link_id: linkId!, p_accept: false })).error).toBeNull();
    expect((await S.client.rpc("respond_supplier_link", { p_link_id: linkId!, p_accept: true })).error?.message).toMatch(/already been answered/);
    // A declined invite can be sent again.
    expect((await Y.client.rpc("invite_supplier", { p_email: S.email! })).error).toBeNull();
  });

  it("an invite to an email without an account is picked up when that supplier signs up", async () => {
    const Z = await signUpFresh("contractor");
    const email = `test+future-${Date.now()}@test.supplykita.dev`;
    expect((await Z.client.rpc("invite_supplier", { p_email: email })).error).toBeNull();
    const { data: mine } = await Z.client.from("supplier_links").select("supplier_id, status").single();
    expect(mine).toMatchObject({ supplier_id: null, status: "pending" });

    const { newClient } = await import("@/test/dbClients");
    const client = newClient();
    const { data, error } = await client.auth.signUp({ email, password: "test-pass-123",
      options: { data: { role: "supplier", username: "Future", company_name: "Future Supplies" } } });
    expect(error).toBeNull();
    const { data: req } = await client.from("supplier_links").select("contractor_id, status").single();
    expect(req).toMatchObject({ contractor_id: Z.userId, status: "pending" });
    expect(data.user).not.toBeNull();
  });

  it("removing the link hides the supplier again but keeps past orders", async () => {
    const W = await signUpFresh("contractor");
    const linkId = await connect(W, S);
    expect((await order(W)).error).toBeNull();
    expect((await W.client.rpc("remove_supplier_link", { p_link_id: linkId })).error).toBeNull();
    expect(await seesMaterial(W)).toBe(false);
    expect((await W.client.from("orders").select("order_id").eq("supplier_id", S.userId)).data!.length).toBe(1);
  });

  it("nobody else can read a contractor's links", async () => {
    const outsider = await signUpFresh("contractor");
    expect((await outsider.client.from("supplier_links").select("link_id").eq("contractor_id", C.userId)).data).toEqual([]);
  });
});

// V2 Stage 2: SSM is an optional badge and prices are optional.
describe("suppliers share only what they choose", () => {
  it("an unverified supplier can trade with a linked contractor, without a Verified badge", async () => {
    const U = await signUpFresh("supplier");
    const K = await signUpFresh("contractor");
    const m = await addMaterial(U, { stock: 10 });
    await connect(K, U);
    const { data: dir } = await K.client.from("supplier_directory").select("ssm_verified, ssm_number").eq("supplier_id", U.userId).single();
    expect(dir).toMatchObject({ ssm_verified: false, ssm_number: null });
    const { error } = await K.client.rpc("place_order", {
      p_project_id: await defaultProject(K), p_delivery_address: "Site office", p_payment_method: "Credit Terms (30 days)",
      p_po_number: "UNV", p_items: [{ material_id: m, quantity: 1 }] as unknown as Json,
    });
    expect(error).toBeNull();
  });

  it("a price-on-request material can't go through checkout but can be quoted and bought", async () => {
    const { data, error } = await S.client.from("materials").insert({
      supplier_id: S.userId, name: `On request ${Date.now()}`, category: "Wood", unit_price: null, stock_level: 20, min_stock: 0, uom: "sheet",
    }).select("material_id").single();
    expect(error).toBeNull();
    const id = data!.material_id;
    const { data: seen } = await C.client.from("materials").select("unit_price").eq("material_id", id).single();
    expect(seen!.unit_price).toBeNull();

    const checkout = await C.client.rpc("place_order", {
      p_project_id: await defaultProject(C), p_delivery_address: "Site office", p_payment_method: "Credit Terms (30 days)",
      p_po_number: "POR", p_items: [{ material_id: id, quantity: 1 }] as unknown as Json,
    });
    expect(checkout.error?.message).toMatch(/price on request/);

    const { data: q, error: qe } = await C.client.rpc("request_quote", {
      p_supplier_id: S.userId, p_project_id: await defaultProject(C), p_delivery_address: "Site office",
      p_payment_method: "Credit Terms (30 days)", p_needed_by: new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10),
      p_items: [{ material_id: id, quantity: 2 }] as unknown as Json,
    });
    expect(qe).toBeNull();
    expect((await S.client.rpc("respond_quote", {
      p_quote_id: q!, p_items: [{ material_id: id, unit_price: 55 }] as unknown as Json,
      p_delivery_fee: 0, p_lead_time_days: 2, p_valid_until: new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10),
    })).error).toBeNull();
    const { data: orderId, error: ae } = await C.client.rpc("accept_quote", { p_quote_id: q! });
    expect(ae).toBeNull();
    const { data: order } = await C.client.from("orders").select("total_amount").eq("order_id", orderId as number).single();
    expect(Number(order!.total_amount)).toBe(110);
  });
});
