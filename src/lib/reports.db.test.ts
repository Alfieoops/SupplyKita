import { describe, expect, it } from "vitest";
import { newClient, signInAs, signUpFresh } from "@/test/dbClients";

type Count = { status: string; count: number };
const tally = (rows: { order_status: string }[]) =>
  rows.reduce<Record<string, number>>((m, r) => ({ ...m, [r.order_status]: (m[r.order_status] ?? 0) + 1 }), {});
const asMap = (list: Count[]) => Object.fromEntries(list.filter(c => c.count > 0).map(c => [c.status, c.count]));
const COUNTED = ["Processing", "Shipped", "Delivered"];
const tomorrow = () => new Date(Date.now() + 86400000).toLocaleDateString("en-CA", { timeZone: "Asia/Kuching" });

describe("admin report", () => {
  it("matches the orders in the database", async () => {
    const admin = await signInAs("admin@supplykita.com");
    const { data: orders } = await admin.from("orders").select("order_status, total_amount");
    const { data, error } = await admin.rpc("report_admin", {});
    expect(error).toBeNull();
    const r = data as unknown as { orders_by_status: Count[]; total_orders: number; sales_by_month: { value: number }[] };
    expect(asMap(r.orders_by_status)).toEqual(tally(orders!));
    expect(r.total_orders).toBe(orders!.length);
    const counted = orders!.filter(o => COUNTED.includes(o.order_status)).reduce((s, o) => s + Number(o.total_amount), 0);
    expect(r.sales_by_month.reduce((s, m) => s + Number(m.value), 0)).toBeCloseTo(counted, 2);
  });

  it("counts SSM statuses", async () => {
    const admin = await signInAs("admin@supplykita.com");
    const { data: sup } = await admin.from("suppliers").select("verify_status");
    const { data } = await admin.rpc("report_admin", {});
    const ssm = (data as unknown as { ssm: Record<string, number> }).ssm;
    expect(ssm.verified).toBe(sup!.filter(s => s.verify_status === "Verified").length);
    expect(ssm.pending).toBe(sup!.filter(s => s.verify_status === "Pending").length);
  });

  it("excludes orders outside the date range", async () => {
    const admin = await signInAs("admin@supplykita.com");
    const { data } = await admin.rpc("report_admin", { p_from: tomorrow() });
    expect((data as unknown as { total_orders: number }).total_orders).toBe(0);
  });

  it("is refused for a supplier", async () => {
    const s = await signInAs("supplier@supplykita.com");
    const { error } = await s.rpc("report_admin", {});
    expect(error).not.toBeNull();
  });
});

describe("supplier report", () => {
  it("covers only the supplier's own orders and lists low stock", async () => {
    const s = await signInAs("supplier@supplykita.com");
    const { data: own } = await s.from("orders").select("order_status");
    const { data } = await s.rpc("report_supplier", {});
    const r = data as unknown as { orders_by_status: Count[]; low_stock: { name: string }[] };
    expect(asMap(r.orders_by_status)).toEqual(tally(own!));
    expect(r.low_stock.map(m => m.name)).toContain("PVC Pipe 4 inch");
  });

  it("is empty but valid for a new supplier", async () => {
    const f = await signUpFresh("supplier");
    const { data, error } = await f.client.rpc("report_supplier", {});
    expect(error).toBeNull();
    expect(data).toMatchObject({ total_revenue: 0, total_orders: 0, avg_rating: null, revenue_by_month: [], top_materials: [] });
  });

  it("is refused for a contractor", async () => {
    const c = await signInAs("contractor@supplykita.com");
    const { error } = await c.rpc("report_supplier", {});
    expect(error).not.toBeNull();
  });
});

describe("contractor report", () => {
  it("shows spend per project against budget", async () => {
    const c = await signInAs("contractor@supplykita.com");
    const { data } = await c.rpc("report_contractor", {});
    const projects = (data as unknown as { spend_by_project: { project: string; spent: number; budget: number }[] }).spend_by_project;
    expect(projects.find(p => p.project === "KK City Hospital Renovation")).toMatchObject({ spent: 1260, budget: 1200000 });
    expect(projects.find(p => p.project === "Taman Sri Perdana Housing Phase 2")).toMatchObject({ spent: 0 });
  });
});

describe("public stats", () => {
  it("works without signing in", async () => {
    const { data, error } = await newClient().rpc("public_stats");
    expect(error).toBeNull();
    expect((data as unknown as { verified_suppliers: number }).verified_suppliers).toBeGreaterThanOrEqual(2);
  });
});
