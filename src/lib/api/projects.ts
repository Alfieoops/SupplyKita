import type { Order, Project } from "@/types/domain";
import { supabase } from "@/lib/supabase";
import { ApiError, check } from "./errors";
import { toProject } from "./mappers";

// Spend is computed from the orders passed in (spec §2: computed, never stored).
export async function listProjects(orders: Order[]): Promise<Project[]> {
  const rows = check(await supabase.from("projects").select("*, project_milestones(*)").order("is_default", { ascending: false }).order("project_id"), "Loading projects");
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

// V2 project timeline: expected dates and milestones.
export async function updateProjectDates(projectId: string, startDate?: string, endDate?: string): Promise<void> {
  const { error } = await supabase.from("projects").update({ start_date: startDate || null, end_date: endDate || null }).eq("project_id", Number(projectId));
  if (error) throw new ApiError(error.message.includes("projects_dates_in_order") ? "The expected completion date must be after the start date." : `Saving the dates failed: ${error.message}`);
}

export async function addMilestone(projectId: string, name: string, dueDate?: string): Promise<void> {
  const { error } = await supabase.from("project_milestones").insert({ project_id: Number(projectId), name: name.trim(), due_date: dueDate || null });
  if (error) throw new ApiError(`Adding the milestone failed: ${error.message}`);
}

export async function updateMilestone(id: string, patch: { name?: string; dueDate?: string | null; done?: boolean }): Promise<void> {
  const { error } = await supabase.from("project_milestones").update({
    ...(patch.name !== undefined ? { name: patch.name.trim() } : {}),
    ...(patch.dueDate !== undefined ? { due_date: patch.dueDate || null } : {}),
    ...(patch.done !== undefined ? { done_at: patch.done ? new Date().toISOString() : null } : {}),
  }).eq("milestone_id", Number(id));
  if (error) throw new ApiError(`Saving the milestone failed: ${error.message}`);
}

export async function deleteMilestone(id: string): Promise<void> {
  const { error } = await supabase.from("project_milestones").delete().eq("milestone_id", Number(id));
  if (error) throw new ApiError(`Deleting the milestone failed: ${error.message}`);
}

// Tags orders ("ORD-1042" or 1042) and/or a quote to a milestone; null removes the tag.
export async function setMilestone(milestoneId: string | null, orderIds: string[], quoteId?: string): Promise<void> {
  const { error } = await supabase.rpc("set_milestone", {
    p_milestone_id: milestoneId ? Number(milestoneId) : (null as unknown as number),
    p_order_ids: orderIds.map(id => Number(id.replace(/^ORD-/, ""))),
    ...(quoteId ? { p_quote_id: Number(quoteId) } : {}),
  });
  if (error) throw new ApiError(`Tagging the milestone failed: ${error.message}`);
}
