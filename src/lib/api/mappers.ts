import type { Material, Order, OrderStatus, PaymentMethod, PaymentStatus, Project, ProjectStatus, Role, SSMStatus, User, UserStatus, Fulfilment, FulfilmentOptions } from "@/types/domain";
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
    company: row.role === "admin" ? "SupplyKita" : s?.company_name ?? c?.company_name ?? "",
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
    fulfilmentOptions: (s?.fulfilment_options as FulfilmentOptions | undefined) ?? undefined,
    deliveryFeeType: (s?.delivery_fee_type as "Flat" | "PerKm" | undefined) ?? undefined,
    deliveryFeePerKm: s?.delivery_fee_per_km != null ? Number(s.delivery_fee_per_km) : undefined,
    deliveryFeeMin: s?.delivery_fee_min != null ? Number(s.delivery_fee_min) : undefined,
    joinedAt: row.created_at ?? undefined,
    avatarPath: row.avatar_path ?? undefined,
    avatarUrl: row.avatar_path ? supabase.storage.from("avatars").getPublicUrl(row.avatar_path).data.publicUrl : undefined,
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
    price: row.unit_price != null ? Number(row.unit_price) : undefined,
    minStock: row.min_stock,
    status: getStockStatus(row.stock_level, row.min_stock),
    supplier: one(row.suppliers)?.company_name ?? dir?.company_name ?? "",
    supplierLat: dir?.lat ?? undefined,
    supplierLng: dir?.lng ?? undefined,
    supplierRating: dir?.avg_rating != null ? Number(dir.avg_rating) : undefined,
    supplierRatingCount: dir?.rating_count ?? undefined,
    supplierPhone: dir?.phone_number ?? undefined,
    supplierSsm: dir?.ssm_number ?? undefined,
    supplierVerified: dir?.ssm_verified ?? undefined,
    supplierDeliveryFee: dir?.flat_delivery_fee != null ? Number(dir.flat_delivery_fee) : undefined,
    supplierFulfilment: (dir?.fulfilment_options as FulfilmentOptions | null) ?? undefined,
    supplierFeeType: (dir?.delivery_fee_type as "Flat" | "PerKm" | null) ?? undefined,
    supplierFeePerKm: dir?.delivery_fee_per_km != null ? Number(dir.delivery_fee_per_km) : undefined,
    supplierFeeMin: dir?.delivery_fee_min != null ? Number(dir.delivery_fee_min) : undefined,
    supplierId: row.supplier_id,
    district: row.district ?? undefined,
    description: row.description ?? undefined,
    grade: row.grade ?? undefined,
    weight: row.weight ?? undefined,
    image: materialImageUrl(row.image_path),
  };
}

// Calendar date in Malaysia time (orders placed after 4 pm UTC belong to the next day).
export const malaysiaDate = (ts: string) => new Date(ts).toLocaleDateString("en-CA", { timeZone: "Asia/Kuching" });

export type OrderRow = Tables<"orders"> & {
  order_items: Tables<"order_items">[];
  order_status_history: Pick<Tables<"order_status_history">, "status" | "changed_at">[];
  payments: Partial<Tables<"payments">>[];
  ratings: Partial<Tables<"ratings">> | Partial<Tables<"ratings">>[] | null;
};

export function toOrder(row: OrderRow): Order {
  const payments = [...(row.payments ?? [])].sort((a, b) => (a.created_at ?? "").localeCompare(b.created_at ?? ""));
  const latest = payments[payments.length - 1];
  const rating = one(row.ratings);
  return {
    id: `ORD-${row.order_id}`,
    procurementId: row.procurement_id != null ? `PR-${row.procurement_id}` : undefined,
    contractor: row.contractor_company,
    contractorId: row.contractor_id,
    contractorPhone: row.contractor_phone ?? undefined,
    supplierId: row.supplier_id,
    supplierName: row.supplier_company,
    supplierPhone: row.supplier_phone ?? undefined,
    supplierSsm: row.supplier_ssm_number ?? undefined,
    projectId: String(row.project_id),
    projectName: row.project_name,
    milestoneId: row.milestone_id != null ? String(row.milestone_id) : undefined,
    fulfilment: row.fulfilment as Fulfilment,
    items: (row.order_items ?? []).map(i => ({
      name: i.material_name, qty: i.quantity, unit: i.uom, price: Number(i.price_at_purchase),
      materialId: i.material_id != null ? String(i.material_id) : undefined, supplierId: row.supplier_id,
    })),
    total: Number(row.total_amount),
    deliveryFee: Number(row.delivery_fee),
    status: row.order_status as OrderStatus,
    date: malaysiaDate(row.order_date),
    invoiceNo: row.invoice_number ?? undefined,
    purchaseOrderNo: row.po_number,
    paymentStatus: row.payment_status as PaymentStatus,
    paymentMethod: row.payment_method as PaymentMethod,
    dueDate: row.due_date ?? undefined,
    deliveryAddress: row.delivery_address,
    deliveryDate: row.delivery_date ?? undefined,
    driverName: row.driver_name ?? undefined,
    driverPhone: row.driver_phone ?? undefined,
    vehicleNo: row.vehicle_no ?? undefined,
    eta: row.eta ?? undefined,
    cancelReason: row.cancel_reason ?? undefined,
    history: [...(row.order_status_history ?? [])]
      .sort((a, b) => a.changed_at.localeCompare(b.changed_at))
      .map(h => ({ status: h.status as OrderStatus, at: h.changed_at })),
    paymentSlipPath: [...payments].reverse().find(p => p.slip_path)?.slip_path ?? undefined,
    paymentRejectReason: row.payment_status === "Unpaid" && latest?.status === "Rejected" ? latest.reject_reason ?? undefined : undefined,
    rated: !!rating,
    rating: rating ? { score: Number(rating.score), comment: rating.comment ?? undefined, at: rating.created_at ?? undefined } : undefined,
  };
}

// Spend and order count are computed from the orders, never stored (spec §2).
export function toProject(row: Tables<"projects"> & { project_milestones?: Tables<"project_milestones">[] }, orders: Order[]): Project {
  const id = String(row.project_id);
  const counted = orders.filter(o => o.projectId === id && o.status !== "Cancelled");
  return {
    id, name: row.project_name, location: row.site_location ?? "", district: row.district ?? "",
    status: row.status as ProjectStatus, budget: Number(row.budget),
    spent: counted.reduce((sum, o) => sum + o.total, 0), ordersCount: counted.length,
    contractorId: row.contractor_id, lat: row.lat ?? undefined, lng: row.lng ?? undefined, isDefault: row.is_default,
    startDate: row.start_date ?? undefined, endDate: row.end_date ?? undefined,
    milestones: [...(row.project_milestones ?? [])]
      .sort((a, b) => (a.due_date ?? "9999").localeCompare(b.due_date ?? "9999") || a.milestone_id - b.milestone_id)
      .map(m => ({ id: String(m.milestone_id), projectId: String(m.project_id), name: m.name, dueDate: m.due_date ?? undefined, doneAt: m.done_at ?? undefined })),
  };
}
