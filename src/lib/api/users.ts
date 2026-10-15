import type { User, UserStatus } from "@/types/domain";
import { supabase } from "@/lib/supabase";
import { check, checkChanged } from "./errors";
import { toUser, type UserWithRole } from "./mappers";

// suppliers links to users twice (supplier_id and ssm_reviewed_by), so name the join.
const USER_SELECT = "*, suppliers!suppliers_supplier_id_fkey(*), contractors(*), admins(*)";

// RLS decides the rows: admins see everyone, other users see themselves.
export async function listUsers(): Promise<User[]> {
  const rows = check(await supabase.from("users").select(USER_SELECT).order("created_at"), "Loading users");
  return (rows as unknown as UserWithRole[]).map(toUser);
}

export async function getCurrentUser(): Promise<User | null> {
  const { data } = await supabase.auth.getUser();
  if (!data.user) return null;
  const row = check(await supabase.from("users").select(USER_SELECT).eq("user_id", data.user.id).maybeSingle(), "Loading your profile");
  return row ? toUser(row as unknown as UserWithRole) : null;
}

export async function setUserStatus(userId: string, status: UserStatus): Promise<void> {
  checkChanged(await supabase.from("users").update({ status }).eq("user_id", userId).select("user_id"), "Updating account status");
}

export interface SupplierProfilePatch {
  name?: string; phone?: string; company?: string; address?: string; district?: string;
  category?: string; lat?: number; lng?: number; flatDeliveryFee?: number;
}

export async function updateSupplierProfile(userId: string, p: SupplierProfilePatch): Promise<void> {
  const userPatch = { username: p.name, phone_number: p.phone };
  if (Object.values(userPatch).some(v => v !== undefined)) {
    checkChanged(await supabase.from("users").update(userPatch).eq("user_id", userId).select("user_id"), "Saving your details");
  }
  const supplierPatch = {
    company_name: p.company, business_address: p.address, district: p.district, category: p.category,
    lat: p.lat, lng: p.lng, flat_delivery_fee: p.flatDeliveryFee,
  };
  if (Object.values(supplierPatch).some(v => v !== undefined)) {
    checkChanged(await supabase.from("suppliers").update(supplierPatch).eq("supplier_id", userId).select("supplier_id"), "Saving your business profile");
  }
}
