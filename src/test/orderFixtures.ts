import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database, Json } from "@/types/database";
import { signUpFresh } from "./dbClients";

// Shared setup for database tests that need suppliers, materials and orders.
export type Client = SupabaseClient<Database>;
export type Party = { client: Client; userId: string; email?: string };

export async function verifiedSupplier(admin: Client, deliveryFee = 15): Promise<Party> {
  const s = await signUpFresh("supplier");
  await s.client.rpc("submit_ssm", { p_ssm_number: "TEST-1", p_doc_path: `${s.userId}/cert.pdf` });
  const { error } = await admin.rpc("review_ssm", { p_supplier_id: s.userId, p_approve: true });
  if (error) throw error;
  await s.client.from("suppliers").update({ flat_delivery_fee: deliveryFee }).eq("supplier_id", s.userId);
  return s;
}

// V2 supplier network: the contractor invites the supplier by email and the supplier accepts.
export async function connect(c: Party, s: Party): Promise<number> {
  const { data: linkId, error } = await c.client.rpc("invite_supplier", { p_email: s.email! });
  if (error) throw error;
  const accepted = await s.client.rpc("respond_supplier_link", { p_link_id: linkId!, p_accept: true });
  if (accepted.error) throw accepted.error;
  return linkId!;
}

export async function addMaterial(s: Party, opts: { stock?: number; minStock?: number; price?: number } = {}): Promise<number> {
  const { data, error } = await s.client.from("materials").insert({
    supplier_id: s.userId, name: `Fixture ${Date.now()}`, category: "Cement",
    unit_price: opts.price ?? 20, stock_level: opts.stock ?? 10, min_stock: opts.minStock ?? 0, uom: "bag",
  }).select("material_id").single();
  if (error) throw error;
  return data.material_id;
}

export async function defaultProject(c: Party): Promise<number> {
  return (await c.client.from("projects").select("project_id").eq("is_default", true).single()).data!.project_id;
}

export async function placeOrder(c: Party, items: { material_id: number; quantity: number }[], method = "Credit Terms (30 days)"): Promise<number> {
  const { data, error } = await c.client.rpc("place_order", {
    p_project_id: await defaultProject(c), p_delivery_address: "Site office", p_payment_method: method,
    p_po_number: "DBTEST", p_items: items as unknown as Json,
  });
  if (error) throw error;
  return data![0].order_ids[0];
}
