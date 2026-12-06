import type { User, UserStatus } from "@/types/domain";
import { supabase } from "@/lib/supabase";
import { ApiError, check, checkChanged } from "./errors";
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
  fulfilmentOptions?: "Both" | "Delivery" | "Pickup";
  deliveryFeeType?: "Flat" | "PerKm"; deliveryFeePerKm?: number; deliveryFeeMin?: number;
}

export async function updateSupplierProfile(userId: string, p: SupplierProfilePatch): Promise<void> {
  const userPatch = { username: p.name, phone_number: p.phone };
  if (Object.values(userPatch).some(v => v !== undefined)) {
    checkChanged(await supabase.from("users").update(userPatch).eq("user_id", userId).select("user_id"), "Saving your details");
  }
  const supplierPatch = {
    company_name: p.company, business_address: p.address, district: p.district, category: p.category,
    lat: p.lat, lng: p.lng, flat_delivery_fee: p.flatDeliveryFee, fulfilment_options: p.fulfilmentOptions,
    delivery_fee_type: p.deliveryFeeType, delivery_fee_per_km: p.deliveryFeePerKm, delivery_fee_min: p.deliveryFeeMin,
  };
  if (Object.values(supplierPatch).some(v => v !== undefined)) {
    checkChanged(await supabase.from("suppliers").update(supplierPatch).eq("supplier_id", userId).select("supplier_id"), "Saving your business profile");
  }
}

// The signed-in user's own name and phone. Email, role and status can't change here (guard trigger).
export async function updateMyProfile(userId: string, p: { name: string; phone?: string }): Promise<void> {
  const name = p.name.trim();
  const phone = p.phone?.trim() ?? "";
  if (!name || name.length > 100) throw new ApiError("Enter a name of up to 100 characters.");
  if (phone.length > 30) throw new ApiError("Phone can be at most 30 characters.");
  checkChanged(await supabase.from("users").update({ username: name, phone_number: phone || null }).eq("user_id", userId).select("user_id"),
    "Saving your details");
}

// Checks the current password by signing in with it, so a borrowed signed-in laptop can't change it.
export async function changePassword(email: string, current: string, next: string): Promise<void> {
  if (next.length < 8) throw new ApiError("At least 8 characters");
  const { error: wrong } = await supabase.auth.signInWithPassword({ email, password: current });
  if (wrong) throw new ApiError("Current password is incorrect");
  const { error } = await supabase.auth.updateUser({ password: next });
  if (error) throw new ApiError(error.message);
}

export interface ContractorProfilePatch { name: string; phone?: string; company: string; address?: string; district?: string }

// A contractor's own details: name and phone on the user record; company, office address (the default
// delivery address at checkout) and district on the contractor record. Past orders keep their own copies.
export async function updateContractorProfile(userId: string, p: ContractorProfilePatch): Promise<void> {
  const company = p.company.trim();
  const address = p.address?.trim() ?? "";
  if (!company || company.length > 100) throw new ApiError("Enter a company name of up to 100 characters.");
  if (address.length > 500) throw new ApiError("Office address can be at most 500 characters.");
  await updateMyProfile(userId, { name: p.name, phone: p.phone });
  checkChanged(await supabase.from("contractors")
    .update({ company_name: company, office_address: address || null, district: p.district || null })
    .eq("contractor_id", userId).select("contractor_id"), "Saving your company details");
}

// V2 Stage 5: profile photo. Each upload gets a new file name, so browsers never show a cached old photo.
const AVATAR_TYPES = ["image/jpeg", "image/png", "image/webp"];
export async function uploadAvatar(userId: string, file: File, oldPath?: string | null): Promise<void> {
  if (!AVATAR_TYPES.includes(file.type)) throw new ApiError("Choose a JPG, PNG or WebP image.");
  if (file.size > 2 * 1024 * 1024) throw new ApiError("The photo can be at most 2 MB.");
  const path = `${userId}/avatar-${Date.now()}.${file.type.split("/")[1]}`;
  check(await supabase.storage.from("avatars").upload(path, file, { contentType: file.type }), "Uploading the photo");
  checkChanged(await supabase.from("users").update({ avatar_path: path }).eq("user_id", userId).select("user_id"), "Saving your photo");
  if (oldPath) await supabase.storage.from("avatars").remove([oldPath]);
}

export async function removeAvatar(userId: string, oldPath?: string | null): Promise<void> {
  checkChanged(await supabase.from("users").update({ avatar_path: null }).eq("user_id", userId).select("user_id"), "Removing your photo");
  if (oldPath) await supabase.storage.from("avatars").remove([oldPath]);
}
