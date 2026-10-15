import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { supabase } from "@/lib/supabase";
import { cancelOrder, listOrders, placeOrder } from "./orders";
import { createProject, listProjects } from "./projects";

beforeAll(async () => {
  const { error } = await supabase.auth.signInWithPassword({ email: "contractor@supplykita.com", password: "demo123" });
  if (error) throw error;
});
afterAll(() => supabase.auth.signOut());

describe("orders and projects API", () => {
  it("lists the contractor's seeded order with items", async () => {
    const order = (await listOrders()).find(o => o.id === "ORD-1042");
    expect(order).toMatchObject({ status: "Pending", deliveryFee: 0, supplierName: "Borneo Building Supplies" });
    expect(order!.items).toHaveLength(2);
  });

  it("creates a project folder", async () => {
    const created = await createProject({ name: `API Project ${Date.now()}`, location: "Km 5", district: "Penampang", budget: 5000, lat: 5.9, lng: 116.1 });
    const projects = await listProjects([]);
    expect(projects.find(p => p.id === created.id)).toMatchObject({ name: created.name, budget: 5000, spent: 0 });
    await supabase.from("projects").delete().eq("project_id", Number(created.id));
  });

  it("places an Online Banking order that is paid at once", async () => {
    const def = (await listProjects([])).find(p => p.isDefault)!;
    const [id] = await placeOrder({ projectId: def.id, deliveryAddress: "Site office", paymentMethod: "Online Banking",
      poNumber: "E2E-API", items: [{ materialId: "9", qty: 1 }] });
    const order = (await listOrders()).find(o => o.id === id);
    expect(order).toMatchObject({ status: "Pending", paymentStatus: "Paid", projectName: "General / Head Office" });
    await cancelOrder(id);
  });
});
