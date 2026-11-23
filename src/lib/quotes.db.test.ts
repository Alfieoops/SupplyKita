import { execSync } from "node:child_process";
import { beforeAll, describe, expect, it } from "vitest";
import type { Json } from "@/types/database";
import { signInAs, signUpFresh } from "@/test/dbClients";
import { addMaterial, connect, defaultProject, verifiedSupplier, type Client, type Party } from "@/test/orderFixtures";

let admin: Client, S: Party, C: Party, O: Party, mat: number, project: number;
const inDays = (n: number) => new Date(Date.now() + n * 86400000).toLocaleDateString("en-CA", { timeZone: "Asia/Kuching" });

async function request(quantity = 10, method = "Credit Terms (30 days)", target?: number) {
  const { data, error } = await C.client.rpc("request_quote", {
    p_supplier_id: S.userId, p_project_id: project, p_delivery_address: "Site office", p_payment_method: method,
    p_needed_by: inDays(14), p_items: [{ material_id: mat, quantity, ...(target ? { target_price: target } : {}) }] as unknown as Json,
  });
  if (error) throw error;
  return data as number;
}
const respond = (who: Party, quote: number, price: number, opts: { fee?: number; validUntil?: string } = {}) =>
  who.client.rpc("respond_quote", {
    p_quote_id: quote, p_items: [{ material_id: mat, unit_price: price }] as unknown as Json,
    p_delivery_fee: opts.fee ?? 30, p_lead_time_days: 3, p_valid_until: opts.validUntil ?? inDays(7),
  });
const stock = async () => (await S.client.from("materials").select("stock_level").eq("material_id", mat).single()).data!.stock_level;

beforeAll(async () => {
  admin = await signInAs("admin@supplykita.com");
  S = await verifiedSupplier(admin);
  C = await signUpFresh("contractor");
  O = await signUpFresh("contractor");
  await connect(C, S); await connect(O, S);
  mat = await addMaterial(S, { stock: 100, price: 20 });
  project = await defaultProject(C);
});

describe("quotations", () => {
  it("negotiates over rounds and the accepted prices become a Processing order (credit terms)", async () => {
    const q = await request(50, "Credit Terms (30 days)", 18);
    expect((await respond(S, q, 19)).error).toBeNull();
    expect((await respond(C, q, 18.5)).error).toBeNull();
    const before = await stock();
    const { data: orderId, error } = await S.client.rpc("accept_quote", { p_quote_id: q });
    expect(error).toBeNull();
    const { data: order } = await C.client.from("orders").select("order_status, total_amount, quote_id, order_items(price_at_purchase, quantity)").eq("order_id", orderId as number).single();
    expect(order).toMatchObject({ order_status: "Processing", quote_id: q });
    expect(Number(order!.total_amount)).toBe(18.5 * 50 + 30);
    expect(Number(order!.order_items[0].price_at_purchase)).toBe(18.5);
    expect(await stock()).toBe(before - 50);
    const { data: quote } = await C.client.from("quotes").select("status, order_id").eq("quote_id", q).single();
    expect(quote).toMatchObject({ status: "accepted", order_id: orderId });
  });

  it("a bank-transfer acceptance creates a Pending order and leaves stock alone", async () => {
    const q = await request(5, "Bank Transfer");
    await respond(S, q, 19);
    const before = await stock();
    const { data: orderId, error } = await C.client.rpc("accept_quote", { p_quote_id: q });
    expect(error).toBeNull();
    const { data: order } = await C.client.from("orders").select("order_status, payment_status").eq("order_id", orderId as number).single();
    expect(order).toMatchObject({ order_status: "Pending", payment_status: "Unpaid" });
    expect(await stock()).toBe(before);
  });

  it("nobody can accept their own offer", async () => {
    const q = await request();
    await respond(S, q, 19);
    expect((await S.client.rpc("accept_quote", { p_quote_id: q })).error).not.toBeNull();
  });

  it("the contractor cannot make the first offer", async () => {
    const q = await request();
    expect((await respond(C, q, 10)).error).not.toBeNull();
  });

  it("refuses a sixth round", async () => {
    const q = await request();
    for (let round = 1; round <= 5; round++) {
      const who = round % 2 === 1 ? S : C;
      expect((await respond(who, q, 20 - round * 0.1)).error).toBeNull();
    }
    expect((await respond(C, q, 19)).error?.message).toMatch(/5 rounds/); // round 5 was the supplier's
  });

  it("a past valid-until is refused, and an offer that has expired cannot be accepted", async () => {
    const q = await request();
    expect((await respond(S, q, 19, { validUntil: inDays(-1) })).error).not.toBeNull();
    await respond(S, q, 19);
    // Time passes: move the offer's expiry into the past directly in the database.
    execSync(`npx supabase db query --linked "update public.quotes set valid_until = current_date - 2 where quote_id = ${q}"`, { stdio: "ignore" });
    expect((await C.client.rpc("accept_quote", { p_quote_id: q })).error?.message).toMatch(/expired/i);
    expect((await C.client.rpc("respond_quote", { p_quote_id: q, p_items: [{ material_id: mat, unit_price: 18 }] as unknown as Json,
      p_delivery_fee: 0, p_lead_time_days: 1, p_valid_until: inDays(3) })).error?.message).toMatch(/expired/i);
  });

  it("accepting when stock ran out fails readably and the quote stays open", async () => {
    const small = await addMaterial(S, { stock: 3, price: 20 });
    const { data: q } = await C.client.rpc("request_quote", {
      p_supplier_id: S.userId, p_project_id: project, p_delivery_address: "Site", p_payment_method: "Credit Terms (30 days)",
      p_needed_by: inDays(14), p_items: [{ material_id: small, quantity: 3 }] as unknown as Json,
    });
    await S.client.rpc("respond_quote", { p_quote_id: q as number, p_items: [{ material_id: small, unit_price: 19 }] as unknown as Json,
      p_delivery_fee: 0, p_lead_time_days: 1, p_valid_until: inDays(7) });
    await S.client.from("materials").update({ stock_level: 1 }).eq("material_id", small);
    const { error } = await C.client.rpc("accept_quote", { p_quote_id: q as number });
    expect(error?.message).toMatch(/only 1/);
    const { data } = await C.client.from("quotes").select("status").eq("quote_id", q as number).single();
    expect(data!.status).toBe("offered");
  });

  it("an outsider can neither respond nor accept", async () => {
    const q = await request();
    await respond(S, q, 19);
    expect((await respond(O, q, 1)).error).not.toBeNull();
    expect((await O.client.rpc("accept_quote", { p_quote_id: q })).error).not.toBeNull();
  });

  it("refuses bad quantities and prices", async () => {
    await expect(request(0)).rejects.toBeTruthy();
    await expect(request(2.5)).rejects.toBeTruthy();
    await expect(request(5, "Credit Terms (30 days)", -1)).rejects.toBeTruthy();
    const q = await request();
    expect((await respond(S, q, 0)).error).not.toBeNull();
  });

  it("refuses the same material twice in one request", async () => {
    const { error } = await C.client.rpc("request_quote", {
      p_supplier_id: S.userId, p_project_id: project, p_delivery_address: "Site", p_payment_method: "Credit Terms (30 days)",
      p_needed_by: inDays(14), p_items: [{ material_id: mat, quantity: 10 }, { material_id: mat, quantity: 5 }] as unknown as Json,
    });
    expect(error?.message).toMatch(/once/i);
  });

  it("a bank-transfer acceptance still checks stock", async () => {
    const small = await addMaterial(S, { stock: 2, price: 20 });
    const { data: q } = await C.client.rpc("request_quote", {
      p_supplier_id: S.userId, p_project_id: project, p_delivery_address: "Site", p_payment_method: "Bank Transfer",
      p_needed_by: inDays(14), p_items: [{ material_id: small, quantity: 5 }] as unknown as Json,
    });
    await S.client.rpc("respond_quote", { p_quote_id: q as number, p_items: [{ material_id: small, unit_price: 19 }] as unknown as Json,
      p_delivery_fee: 0, p_lead_time_days: 1, p_valid_until: inDays(7) });
    const { error } = await C.client.rpc("accept_quote", { p_quote_id: q as number });
    expect(error?.message).toMatch(/only 2/);
  });

  it("rounds offered prices to sen", async () => {
    const q = await request();
    expect((await respond(S, q, 12.345)).error).toBeNull();
    const { data } = await C.client.from("quote_revisions").select("items").eq("quote_id", q).eq("round", 1).single();
    expect((data!.items as { unit_price: number }[])[0].unit_price).toBe(12.35);
  });

  it("refuses an offered price that rounds to RM 0.00", async () => {
    const q = await request();
    expect((await respond(S, q, 0.004)).error?.message).toMatch(/above RM 0/);
  });

  it("refuses a target price that rounds to RM 0.00", async () => {
    const { error } = await C.client.rpc("request_quote", {
      p_supplier_id: S.userId, p_project_id: project, p_delivery_address: "Site office", p_payment_method: "Online Banking",
      p_needed_by: inDays(3), p_items: [{ material_id: mat, quantity: 1, target_price: 0.004 }] as unknown as Json,
    });
    expect(error?.message).toMatch(/above RM 0/);
  });

  it("refuses a delivery fee over RM 100,000", async () => {
    const q = await request();
    expect((await respond(S, q, 19, { fee: 100001 })).error?.message).toMatch(/100,000/);
  });

  it("refuses a needed-by date in the past", async () => {
    const { error } = await C.client.rpc("request_quote", {
      p_supplier_id: S.userId, p_project_id: project, p_delivery_address: "Site office", p_payment_method: "Online Banking",
      p_needed_by: inDays(-1), p_items: [{ material_id: mat, quantity: 1 }] as unknown as Json,
    });
    expect(error?.message).toMatch(/Needed by/);
  });

  it("refuses an over-long quote note with a message", async () => {
    const { error } = await C.client.rpc("request_quote", {
      p_supplier_id: S.userId, p_project_id: project, p_delivery_address: "Site office", p_payment_method: "Online Banking",
      p_needed_by: inDays(3), p_items: [{ material_id: mat, quantity: 1 }] as unknown as Json, p_note: "n".repeat(1001),
    });
    expect(error?.message).toMatch(/1000/);
  });

  it("treats a malformed attachment path as no access", async () => {
    const file = new Blob([Uint8Array.from([137, 80, 78, 71])], { type: "image/png" });
    const { error } = await C.client.storage.from("message-attachments").upload(`abc/${C.userId}/x.png`, file, { contentType: "image/png" });
    expect(error?.message).not.toMatch(/invalid input syntax/i);
    expect(error).not.toBeNull();
  });

  it("declining closes the quote", async () => {
    const q = await request();
    await respond(S, q, 19);
    expect((await C.client.rpc("decline_quote", { p_quote_id: q, p_reason: "Too expensive" })).error).toBeNull();
    expect((await S.client.rpc("accept_quote", { p_quote_id: q })).error).not.toBeNull();
  });

  it("quote cards and notifications reach the other side", async () => {
    const q = await request();
    await respond(S, q, 19);
    const { data: cards } = await C.client.from("messages").select("kind, quote_id").eq("quote_id", q);
    expect(cards!.length).toBeGreaterThanOrEqual(2);
    expect(cards!.every(c => c.kind === "quote")).toBe(true);
    const types = ((await C.client.from("notifications").select("type")).data ?? []).map(n => n.type);
    expect(types).toContain("quote_offered");
    const supplierTypes = ((await S.client.from("notifications").select("type")).data ?? []).map(n => n.type);
    expect(supplierTypes).toContain("quote_requested");
  });

  it("the supplier report includes quote response time", async () => {
    const { data } = await S.client.rpc("report_supplier", {});
    expect((data as unknown as { quote_response_hours: number | null }).quote_response_hours).not.toBeNull();
  });
});
