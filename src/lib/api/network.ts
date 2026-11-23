import { supabase } from "@/lib/supabase";
import { ApiError, check } from "./errors";

// V2 supplier network: a contractor only works with suppliers they have linked with.
export type LinkStatus = "pending" | "accepted" | "declined";
export interface SupplierLink {
  id: string; contractorId: string; contractorCompany: string;
  supplierId?: string; supplierCompany?: string; invitedEmail: string;
  status: LinkStatus; createdAt: string; respondedAt?: string;
}

export async function listLinks(): Promise<SupplierLink[]> {
  const rows = check(await supabase.rpc("list_supplier_links"), "Loading your network");
  return (rows ?? []).map(r => ({
    id: String(r.link_id), contractorId: r.contractor_id, contractorCompany: r.contractor_company,
    supplierId: r.supplier_id ?? undefined, supplierCompany: r.supplier_company ?? undefined, invitedEmail: r.invited_email,
    status: r.status as LinkStatus, createdAt: r.created_at, respondedAt: r.responded_at ?? undefined,
  }));
}

export async function inviteSupplier(email: string): Promise<void> {
  const { error } = await supabase.rpc("invite_supplier", { p_email: email });
  if (error) throw new ApiError(error.message);
}

export async function respondToLink(linkId: string, accept: boolean): Promise<void> {
  const { error } = await supabase.rpc("respond_supplier_link", { p_link_id: Number(linkId), p_accept: accept });
  if (error) throw new ApiError(error.message);
}

export async function removeLink(linkId: string): Promise<void> {
  const { error } = await supabase.rpc("remove_supplier_link", { p_link_id: Number(linkId) });
  if (error) throw new ApiError(error.message);
}
