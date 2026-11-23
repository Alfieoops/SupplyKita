import { supabase } from "@/lib/supabase";
import type { DateRange } from "@/lib/dateRange";
import { ApiError } from "./errors";

export interface MonthValue { month: string; value: number; orders: number }
export interface StatusCount { status: string; count: number }
export interface TopMaterial { name: string; quantity: number; revenue: number }

export interface AdminReport {
  total_orders: number; sales_by_month: MonthValue[]; orders_by_status: StatusCount[]; top_materials: TopMaterial[];
  top_suppliers: { company: string; revenue: number; orders: number; avg_rating: number | null }[];
  demand_by_category: { category: string; quantity: number; value: number }[];
  regional: { district: string; demand_value: number; listed_materials: number }[];
  avg_hours_to_accept: number | null; avg_hours_to_deliver: number | null; on_time_rate: number | null;
  quote_response_hours: number | null;
  ssm: { not_submitted: number; pending: number; verified: number; rejected: number };
  users: { active: number; suspended: number; suppliers: number; contractors: number };
}
export interface SupplierReport {
  total_orders: number; total_revenue: number; revenue_by_month: MonthValue[]; orders_by_status: StatusCount[];
  top_materials: TopMaterial[]; low_stock: { name: string; stock: number; min_stock: number; uom: string }[];
  avg_rating: number | null; rating_count: number; avg_hours_to_accept: number | null; on_time_rate: number | null;
  quote_response_hours: number | null;
}
export interface ContractorReport {
  total_orders: number; total_spend: number; spend_by_project: { project: string; budget: number; spent: number }[];
  spend_by_milestone: { project: string; milestone: string; due_date: string | null; done: boolean; spent: number }[];  // V2
  spend_by_category: { category: string; value: number }[]; spend_by_month: MonthValue[]; orders_by_status: StatusCount[];
}
export interface PublicStats { verified_suppliers: number; delivered_value: number; on_time_rate: number | null }

// Postgres numerics arrive as numbers or strings depending on size; normalise deeply.
function numbers<T>(v: unknown): T {
  if (Array.isArray(v)) return v.map(numbers) as T;
  if (v && typeof v === "object") return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, numbers(x)])) as T;
  if (typeof v === "string" && /^-?\d+(\.\d+)?$/.test(v)) return Number(v) as T;
  return v as T;
}

async function report<T>(fn: "report_admin" | "report_supplier" | "report_contractor", range: DateRange): Promise<T> {
  const args: { p_from?: string; p_to?: string } = {};
  if (range.from) args.p_from = range.from;
  if (range.to) args.p_to = range.to;
  const { data, error } = await supabase.rpc(fn, args);
  if (error) throw new ApiError(error.message);
  return numbers<T>(data);
}

export const getAdminReport = (range: DateRange) => report<AdminReport>("report_admin", range);
export const getSupplierReport = (range: DateRange) => report<SupplierReport>("report_supplier", range);
export const getContractorReport = (range: DateRange) => report<ContractorReport>("report_contractor", range);

export async function getPublicStats(): Promise<PublicStats> {
  const { data, error } = await supabase.rpc("public_stats");
  if (error) throw new ApiError(error.message);
  return numbers<PublicStats>(data);
}
