import { supabase } from "@/lib/supabase";
import { DEFAULT_HOURS, type WeeklyHours } from "@/lib/hours";
import { ApiError, check } from "./errors";

const hhmm = (t: string | null) => (t ? t.slice(0, 5) : null);

// A supplier with no saved hours gets the default week (Mon–Fri 8–5, Sat 8–1, Sun closed).
export async function getHours(supplierId: string): Promise<WeeklyHours> {
  const rows = check(await supabase.from("supplier_hours").select("*").eq("supplier_id", supplierId).order("weekday"), "Loading opening hours");
  if (!rows || rows.length === 0) return DEFAULT_HOURS;
  return rows.map(r => ({ weekday: r.weekday, opensAt: hhmm(r.opens_at), closesAt: hhmm(r.closes_at), isClosed: r.is_closed }));
}

export async function saveHours(hours: WeeklyHours): Promise<void> {
  const { data } = await supabase.auth.getUser();
  if (!data.user) throw new ApiError("You are signed out. Please sign in again.");
  const rows = hours.map(h => ({
    supplier_id: data.user!.id, weekday: h.weekday, is_closed: h.isClosed,
    opens_at: h.isClosed ? null : h.opensAt, closes_at: h.isClosed ? null : h.closesAt,
  }));
  check(await supabase.from("supplier_hours").upsert(rows), "Saving opening hours");
}
