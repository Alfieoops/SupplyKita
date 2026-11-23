import { setMilestone } from "./projects";
import type { PaymentMethod, Quote } from "@/types/domain";
import { supabase } from "@/lib/supabase";
import { ApiError, check } from "./errors";
import { toQuote, type QuoteRow } from "./messaging-mappers";

async function rpc<T>(fn: string, args: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.rpc(fn as never, args as never);
  if (error) throw new ApiError(error.message);
  return data as T;
}

export async function listQuotes(conversationId?: string): Promise<Quote[]> {
  let q = supabase.from("quotes").select("*, quote_revisions(*)").order("quote_id");
  if (conversationId) q = q.eq("conversation_id", Number(conversationId));
  const rows = check(await q, "Loading quotes");
  return ((rows ?? []) as unknown as QuoteRow[]).map(r => toQuote(r));
}

export interface QuoteRequestInput {
  supplierId: string; projectId: string; deliveryAddress: string; paymentMethod: PaymentMethod; neededBy?: string;
  items: { materialId: string; quantity: number; targetPrice?: number }[]; note?: string;
  milestoneId?: string;  // V2: the order made from this quote is tagged to it
}
export const requestQuote = (i: QuoteRequestInput) => rpc<number>("request_quote", {
  p_supplier_id: i.supplierId, p_project_id: Number(i.projectId), p_delivery_address: i.deliveryAddress,
  p_payment_method: i.paymentMethod, p_needed_by: i.neededBy || null, p_note: i.note || null,
  p_items: i.items.map(l => ({ material_id: Number(l.materialId), quantity: l.quantity, ...(l.targetPrice ? { target_price: l.targetPrice } : {}) })),
}).then(async id => { if (i.milestoneId) await setMilestone(i.milestoneId, [], String(id)).catch(() => {}); return String(id); });

export interface QuoteResponseInput { prices: Record<string, number>; deliveryFee: number; leadTimeDays: number; validUntil: string; note?: string }
export const respondQuote = (quoteId: string, i: QuoteResponseInput) => rpc("respond_quote", {
  p_quote_id: Number(quoteId), p_items: Object.entries(i.prices).map(([id, price]) => ({ material_id: Number(id), unit_price: price })),
  p_delivery_fee: i.deliveryFee, p_lead_time_days: i.leadTimeDays, p_valid_until: i.validUntil, p_note: i.note || null,
}).then(() => {});

export const acceptQuote = (quoteId: string) => rpc<number>("accept_quote", { p_quote_id: Number(quoteId) }).then(id => `ORD-${id}`);
export const declineQuote = (quoteId: string, reason?: string) =>
  rpc("decline_quote", { p_quote_id: Number(quoteId), p_reason: reason || null }).then(() => {});
