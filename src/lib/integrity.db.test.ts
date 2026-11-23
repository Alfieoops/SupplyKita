import { execSync } from "node:child_process";
import { beforeAll, describe, expect, it } from "vitest";
import { signInAs, signUpFresh } from "@/test/dbClients";
import { addMaterial, connect, defaultProject, placeOrder, verifiedSupplier, type Client, type Party } from "@/test/orderFixtures";
import type { Json } from "@/types/database";

// Sprint 5 integrity fixes: slips must exist, text has limits, suspended suppliers can't touch photos,
// and quote orders don't skew the time-to-accept figure.
let admin: Client, S: Party, C: Party, mat: number;
const pdf = new Blob(["%PDF-1.4 test"], { type: "application/pdf" });
const png = new Blob([Uint8Array.from([137, 80, 78, 71, 13, 10, 26, 10])], { type: "image/png" });
const sql = (q: string) => execSync(`npx supabase db query --linked "${q}"`, { stdio: "ignore" });

beforeAll(async () => {
  admin = await signInAs("admin@supplykita.com");
  S = await verifiedSupplier(admin);
  C = await signUpFresh("contractor");
  await connect(C, S);
  mat = await addMaterial(S, { stock: 1000, price: 20 });
});

describe("integrity fixes", () => {
  it("refuses a payment slip whose file was never uploaded", async () => {
    const id = await placeOrder(C, [{ material_id: mat, quantity: 1 }], "Bank Transfer");
    const { error } = await C.client.rpc("submit_payment_slip", { p_order_id: id, p_slip_path: `${C.userId}/${id}/missing.pdf` });
    expect(error?.message).toMatch(/Upload the slip first/);
  });

  it("refuses to verify a slip on a cancelled order", async () => {
    const id = await placeOrder(C, [{ material_id: mat, quantity: 1 }], "Bank Transfer");
    const path = `${C.userId}/${id}/slip.pdf`;
    expect((await C.client.storage.from("payment-slips").upload(path, pdf, { contentType: "application/pdf" })).error).toBeNull();
    expect((await C.client.rpc("submit_payment_slip", { p_order_id: id, p_slip_path: path })).error).toBeNull();
    expect((await C.client.rpc("cancel_order", { p_order_id: id })).error).toBeNull();
    const { error } = await S.client.rpc("review_payment", { p_order_id: id, p_approve: true });
    expect(error?.message).toMatch(/cancelled/);
  });

  it("refuses over-long order text with a readable message", async () => {
    const po = await C.client.rpc("place_order", {
      p_project_id: await defaultProject(C), p_delivery_address: "Site office", p_payment_method: "Credit Terms (30 days)",
      p_po_number: "P".repeat(51), p_items: [{ material_id: mat, quantity: 1 }] as unknown as Json,
    });
    expect(po.error?.message).toMatch(/PO number.*50/);

    const toCancel = await placeOrder(C, [{ material_id: mat, quantity: 1 }]);
    expect((await S.client.rpc("cancel_order", { p_order_id: toCancel, p_reason: "r".repeat(501) })).error?.message).toMatch(/500/);

    const toShip = await placeOrder(C, [{ material_id: mat, quantity: 1 }]);
    expect((await S.client.rpc("accept_order", { p_order_id: toShip })).error).toBeNull();
    const ship = await S.client.rpc("ship_order", {
      p_order_id: toShip, p_delivery_date: "2026-12-01", p_driver_name: "d".repeat(101), p_driver_phone: "012", p_vehicle_no: "SAB 1",
    });
    expect(ship.error?.message).toMatch(/100/);
  });

  it("stops a suspended supplier changing material photos", async () => {
    const T = await verifiedSupplier(admin);
    const path = `${T.userId}/photo.png`;
    expect((await T.client.storage.from("material-images").upload(path, png, { contentType: "image/png" })).error).toBeNull();
    await admin.from("users").update({ status: "Suspended" }).eq("user_id", T.userId);
    const other = new Blob([Uint8Array.from([137, 80, 78, 71, 13, 10, 26, 10, 0])], { type: "image/png" });
    const overwrite = await T.client.storage.from("material-images").upload(path, other, { contentType: "image/png", upsert: true });
    expect(overwrite.error).not.toBeNull();
  });

  it("excludes quote orders from time-to-accept", async () => {
    const T = await verifiedSupplier(admin);
    await connect(C, T);
    const m = await addMaterial(T, { stock: 100, price: 20 });
    const normal = await placeOrder(C, [{ material_id: m, quantity: 1 }]);
    expect((await T.client.rpc("accept_order", { p_order_id: normal })).error).toBeNull();
    const { data: q, error } = await C.client.rpc("request_quote", {
      p_supplier_id: T.userId, p_project_id: await defaultProject(C), p_delivery_address: "Site office",
      p_payment_method: "Credit Terms (30 days)", p_needed_by: null as unknown as string,
      p_items: [{ material_id: m, quantity: 2 }] as unknown as Json,
    });
    expect(error).toBeNull();
    const validUntil = new Date(Date.now() + 7 * 86400000).toLocaleDateString("en-CA", { timeZone: "Asia/Kuching" });
    expect((await T.client.rpc("respond_quote", { p_quote_id: q as number, p_items: [{ material_id: m, unit_price: 19 }] as unknown as Json,
      p_delivery_fee: 0, p_lead_time_days: 1, p_valid_until: validUntil })).error).toBeNull();
    const { data: quoteOrder } = await C.client.rpc("accept_quote", { p_quote_id: q as number });
    // A quote order's Pending time is when it was created, long after the negotiation began; make that gap large.
    sql(`update public.order_status_history set changed_at = changed_at - interval '10 hours' where order_id = ${quoteOrder} and status = 'Pending'`);
    const { data: report } = await T.client.rpc("report_supplier", {});
    expect(Number((report as { avg_hours_to_accept: number }).avg_hours_to_accept)).toBeLessThan(1);
  });
});
