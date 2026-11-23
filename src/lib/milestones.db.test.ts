import { beforeAll, describe, expect, it } from "vitest";
import type { Json } from "@/types/database";
import { signInAs, signUpFresh } from "@/test/dbClients";
import { addMaterial, connect, defaultProject, placeOrder, verifiedSupplier, type Client, type Party } from "@/test/orderFixtures";

// V2 Stage 3: project timelines with milestones; orders and quotes tagged to a milestone.
let admin: Client, S: Party, C: Party, O: Party, mat: number, project: number;
const inDays = (n: number) => new Date(Date.now() + n * 86400000).toLocaleDateString("en-CA", { timeZone: "Asia/Kuching" });
async function milestone(c: Party, projectId: number, name: string) {
  const { data, error } = await c.client.from("project_milestones").insert({ project_id: projectId, name, due_date: inDays(10) }).select("milestone_id").single();
  if (error) throw error;
  return data.milestone_id;
}

beforeAll(async () => {
  admin = await signInAs("admin@supplykita.com");
  S = await verifiedSupplier(admin);
  C = await signUpFresh("contractor");
  O = await signUpFresh("contractor");
  await connect(C, S);
  mat = await addMaterial(S, { stock: 100, price: 10 });
  project = await defaultProject(C);
});

describe("project milestones", () => {
  it("a project's dates must be in order", async () => {
    const bad = await C.client.from("projects").update({ start_date: inDays(10), end_date: inDays(1) }).eq("project_id", project);
    expect(bad.error).not.toBeNull();
    expect((await C.client.from("projects").update({ start_date: inDays(-1), end_date: inDays(90) }).eq("project_id", project)).error).toBeNull();
  });

  it("only the project's contractor can see or add its milestones", async () => {
    const m = await milestone(C, project, "Foundation");
    expect((await O.client.from("project_milestones").select("milestone_id").eq("milestone_id", m)).data).toEqual([]);
    expect((await O.client.from("project_milestones").insert({ project_id: project, name: "Sneaky" })).error).not.toBeNull();
    expect((await C.client.from("project_milestones").insert({ project_id: project, name: "  " })).error).not.toBeNull();
  });

  it("tags an order to a milestone, and refuses someone else's order or milestone", async () => {
    const m = await milestone(C, project, "Structure");
    const order = await placeOrder(C, [{ material_id: mat, quantity: 2 }]);
    expect((await C.client.rpc("set_milestone", { p_milestone_id: m, p_order_ids: [order] })).error).toBeNull();
    const { data } = await C.client.from("orders").select("milestone_id").eq("order_id", order).single();
    expect(data!.milestone_id).toBe(m);
    expect((await O.client.rpc("set_milestone", { p_milestone_id: m, p_order_ids: [order] })).error?.message).toMatch(/not found/);

    const other = (await C.client.from("projects").insert({ contractor_id: C.userId, project_name: "Other site", budget: 1000 }).select("project_id").single()).data!.project_id;
    const elsewhere = await milestone(C, other, "Elsewhere");
    expect((await C.client.rpc("set_milestone", { p_milestone_id: elsewhere, p_order_ids: [order] })).error?.message).toMatch(/not in this milestone's project/);
    expect((await C.client.rpc("set_milestone", { p_milestone_id: null as unknown as number, p_order_ids: [order] })).error).toBeNull();
  });

  it("an order made from a quote keeps the quote's milestone, and the report adds it up", async () => {
    const m = await milestone(C, project, "Roofing");
    const { data: q } = await C.client.rpc("request_quote", {
      p_supplier_id: S.userId, p_project_id: project, p_delivery_address: "Site office", p_payment_method: "Credit Terms (30 days)",
      p_needed_by: inDays(7), p_items: [{ material_id: mat, quantity: 3 }] as unknown as Json,
    });
    expect((await C.client.rpc("set_milestone", { p_milestone_id: m, p_quote_id: q! })).error).toBeNull();
    await S.client.rpc("respond_quote", { p_quote_id: q!, p_items: [{ material_id: mat, unit_price: 9 }] as unknown as Json,
      p_delivery_fee: 0, p_lead_time_days: 1, p_valid_until: inDays(3) });
    const { data: orderId } = await C.client.rpc("accept_quote", { p_quote_id: q! });
    const { data: order } = await C.client.from("orders").select("milestone_id").eq("order_id", orderId as number).single();
    expect(order!.milestone_id).toBe(m);

    const { data: report } = await C.client.rpc("report_contractor", {});
    const row = (report as { spend_by_milestone: { milestone: string; spent: number }[] }).spend_by_milestone.find(r => r.milestone === "Roofing");
    expect(Number(row!.spent)).toBe(27);
  });

  it("deleting a milestone keeps its orders, untagged", async () => {
    const m = await milestone(C, project, "Temporary");
    const order = await placeOrder(C, [{ material_id: mat, quantity: 1 }]);
    await C.client.rpc("set_milestone", { p_milestone_id: m, p_order_ids: [order] });
    expect((await C.client.from("project_milestones").delete().eq("milestone_id", m)).error).toBeNull();
    const { data } = await C.client.from("orders").select("milestone_id").eq("order_id", order).single();
    expect(data!.milestone_id).toBeNull();
  });
});
