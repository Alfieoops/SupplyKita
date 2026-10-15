import type { Material, Role, SSMStatus, User, UserStatus } from "@/types/domain";
import type { Tables } from "@/types/database";
import { supabase } from "@/lib/supabase";
import { getStockStatus } from "@/lib/stock";

// PostgREST returns one-to-one embeds as an object, but generated types sometimes say array.
const one = <T,>(v: T | T[] | null | undefined): T | undefined => (Array.isArray(v) ? v[0] : v ?? undefined);

export type UserWithRole = Tables<"users"> & {
  suppliers?: Partial<Tables<"suppliers">> | Partial<Tables<"suppliers">>[] | null;
  contractors?: Partial<Tables<"contractors">> | Partial<Tables<"contractors">>[] | null;
  admins?: Partial<Tables<"admins">> | Partial<Tables<"admins">>[] | null;
};

export function toUser(row: UserWithRole): User {
  const s = one(row.suppliers);
  const c = one(row.contractors);
  return {
    id: row.user_id,
    email: row.email,
    name: row.username,
    role: row.role as Role,
    status: row.status as UserStatus,
    phone: row.phone_number ?? undefined,
    company: row.role === "admin" ? "SupplyKita Sdn Bhd" : s?.company_name ?? c?.company_name ?? "",
    address: s?.business_address ?? c?.office_address ?? undefined,
    category: s?.category ?? undefined,
    ssmStatus: s ? (s.verify_status as SSMStatus) : undefined,
    ssmRegNo: s?.ssm_number ?? undefined,
    ssmUploadDate: s?.ssm_submitted_at ? s.ssm_submitted_at.slice(0, 10) : undefined,
    ssmDocPath: s?.ssm_doc_path ?? undefined,
    ssmRejectReason: s?.ssm_reject_reason ?? undefined,
    district: s?.district ?? c?.district ?? undefined,
    lat: s?.lat ?? undefined,
    lng: s?.lng ?? undefined,
    flatDeliveryFee: s?.flat_delivery_fee != null ? Number(s.flat_delivery_fee) : undefined,
  };
}

export function materialImageUrl(path: string | null): string | undefined {
  if (!path) return undefined;
  if (/^https?:\/\//.test(path)) return path;
  return supabase.storage.from("material-images").getPublicUrl(path).data.publicUrl;
}

export type MaterialWithSupplier = Tables<"materials"> & { suppliers?: { company_name: string } | { company_name: string }[] | null };
export type DirectoryEntry = Tables<"supplier_directory">;

// The supplier's own row is embedded for their own stock; everyone else's details come
// from supplier_directory (catalogue-safe fields of listable suppliers).
export function toMaterial(row: MaterialWithSupplier, dir?: DirectoryEntry): Material {
  return {
    id: String(row.material_id),
    name: row.name,
    category: row.category,
    qty: row.stock_level,
    unit: row.uom,
    price: Number(row.unit_price),
    minStock: row.min_stock,
    status: getStockStatus(row.stock_level, row.min_stock),
    supplier: one(row.suppliers)?.company_name ?? dir?.company_name ?? "",
    supplierLat: dir?.lat ?? undefined,
    supplierLng: dir?.lng ?? undefined,
    supplierRating: dir?.avg_rating != null ? Number(dir.avg_rating) : undefined,
    supplierRatingCount: dir?.rating_count ?? undefined,
    supplierPhone: dir?.phone_number ?? undefined,
    supplierSsm: dir?.ssm_number ?? undefined,
    supplierId: row.supplier_id,
    district: row.district ?? undefined,
    description: row.description ?? undefined,
    grade: row.grade ?? undefined,
    weight: row.weight ?? undefined,
    image: materialImageUrl(row.image_path),
  };
}
