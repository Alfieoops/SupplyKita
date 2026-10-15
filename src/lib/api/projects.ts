import type { Order, Project } from "@/types/domain";
import { supabase } from "@/lib/supabase";
import { ApiError, check } from "./errors";
import { toProject } from "./mappers";

// Spend is computed from the orders passed in (spec §2: computed, never stored).
export async function listProjects(orders: Order[]): Promise<Project[]> {
  const rows = check(await supabase.from("projects").select("*").order("is_default", { ascending: false }).order("project_id"), "Loading projects");
  return (rows ?? []).map(r => toProject(r, orders));
}

export interface ProjectInput { name: string; location: string; district: string; budget: number; lat?: number; lng?: number }

export async function createProject(input: ProjectInput): Promise<Project> {
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) throw new ApiError("You are signed out. Please sign in again.");
  const row = check(await supabase.from("projects").insert({
    contractor_id: auth.user.id, project_name: input.name, site_location: input.location, district: input.district,
    budget: input.budget, lat: input.lat ?? null, lng: input.lng ?? null,
  }).select("*").single(), "Creating the project");
  if (!row) throw new ApiError("Creating the project failed.");
  return toProject(row, []);
}
