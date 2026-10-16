import type { Json } from "@/types/database";
import { supabase } from "@/lib/supabase";
import { DEFAULT_LAYOUT, mergeLayout, type LayoutEntry } from "@/features/dashboard/widgets";
import { check } from "./errors";

// The signed-in user's dashboard layout, merged with the current widget list (default when none saved).
export async function getDashboardLayout(): Promise<LayoutEntry[]> {
  const row = check(await supabase.from("dashboard_layouts").select("layout").maybeSingle(), "Loading your dashboard layout");
  return row ? mergeLayout(row.layout) : DEFAULT_LAYOUT;
}

export async function saveDashboardLayout(layout: LayoutEntry[]): Promise<void> {
  check(await supabase.rpc("save_dashboard_layout", { p_layout: layout as unknown as Json }), "Saving your dashboard");
}
