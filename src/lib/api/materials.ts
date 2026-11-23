import type { Material } from "@/types/domain";
import { supabase } from "@/lib/supabase";
import { ApiError, check, checkChanged } from "./errors";
import { toMaterial, type DirectoryEntry, type MaterialWithSupplier } from "./mappers";

const MATERIAL_SELECT = "*, suppliers(company_name)";
const MAX_IMAGE_BYTES = 2 * 1024 * 1024;
const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];

export interface MaterialInput {
  name: string; category: string; price: number | null; qty: number;  // null price = "Price on request"
  unit: string; minStock: number;
  district?: string; description?: string; grade?: string; weight?: string; imagePath?: string; isActive?: boolean;
}

function toRow(m: Partial<MaterialInput>) {
  return {
    name: m.name, category: m.category, unit_price: m.price, stock_level: m.qty, uom: m.unit, min_stock: m.minStock,
    district: m.district, description: m.description, grade: m.grade, weight: m.weight, image_path: m.imagePath, is_active: m.isActive,
  };
}

async function currentUserId(): Promise<string> {
  const { data } = await supabase.auth.getUser();
  if (!data.user) throw new ApiError("You are signed out. Please sign in again.");
  return data.user.id;
}

// RLS decides visibility: suppliers see their own, contractors see listable ones.
export async function listMaterials(): Promise<Material[]> {
  const [materials, directory, ratings] = await Promise.all([
    supabase.from("materials").select(MATERIAL_SELECT).order("material_id"),
    supabase.from("supplier_directory").select("*"),
    supabase.from("material_rating_summary").select("*"),
  ]);
  const rows = check(materials, "Loading materials") as unknown as MaterialWithSupplier[];
  const bySupplier = new Map((check(directory, "Loading suppliers") ?? []).map(d => [d.supplier_id!, d as DirectoryEntry]));
  // Material stars are a nice-to-have: a failed load shows no stars rather than no catalog.
  const stars = new Map((ratings.data ?? []).map(r => [String(r.material_id), r]));
  return rows.map(r => {
    const m = toMaterial(r, bySupplier.get(r.supplier_id));
    const s = stars.get(m.id);
    return s?.review_count ? { ...m, rating: Number(s.avg_score), ratingCount: s.review_count } : m;
  });
}

export async function createMaterial(input: MaterialInput): Promise<Material> {
  const supplier_id = await currentUserId();
  const row = check(
    await supabase.from("materials").insert({ ...toRow(input), supplier_id } as never).select(MATERIAL_SELECT).single(),
    "Adding the material",
  );
  return toMaterial(row as unknown as MaterialWithSupplier);
}

export async function updateMaterial(id: string, patch: Partial<MaterialInput>): Promise<Material> {
  const [row] = checkChanged(
    await supabase.from("materials").update(toRow(patch)).eq("material_id", Number(id)).select(MATERIAL_SELECT),
    "Updating the material",
  );
  return toMaterial(row as unknown as MaterialWithSupplier);
}

export async function deleteMaterial(id: string): Promise<void> {
  checkChanged(await supabase.from("materials").delete().eq("material_id", Number(id)).select("material_id"), "Deleting the material");
}

export async function uploadMaterialImage(file: File): Promise<string> {
  if (!IMAGE_TYPES.includes(file.type)) throw new ApiError("Photos must be JPG, PNG or WebP.");
  if (file.size > MAX_IMAGE_BYTES) throw new ApiError("Photos must be 2 MB or smaller.");
  const uid = await currentUserId();
  const path = `${uid}/${Date.now()}-${file.name.replace(/[^\w.-]+/g, "_")}`;
  check(await supabase.storage.from("material-images").upload(path, file, { contentType: file.type }), "Uploading the photo");
  return path;
}
