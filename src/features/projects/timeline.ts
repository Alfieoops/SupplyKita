import type { Milestone, Order, Project } from "@/types/domain";
import { malaysiaToday } from "@/lib/dateRange";

// V2 project timeline helpers. Dates are "YYYY-MM-DD" in Malaysian time.
const WARN_DAYS = 7;

// Whole days from today to a date: negative when it has passed.
export function daysUntil(date: string, now = new Date()): number {
  return Math.round((Date.parse(date) - Date.parse(malaysiaToday(now))) / 86400000);
}

// "120 days left", "Due today" or "Overdue by 3 days" for the expected completion date.
export function completionLabel(p: Project, now = new Date()): { text: string; overdue: boolean } | null {
  if (!p.endDate) return null;
  if (p.status === "Completed") return { text: "Completed", overdue: false };
  const d = daysUntil(p.endDate, now);
  if (d < 0) return { text: `Overdue by ${-d} day${d === -1 ? "" : "s"}`, overdue: true };
  return { text: d === 0 ? "Due today" : `${d} day${d === 1 ? "" : "s"} left`, overdue: false };
}

// Orders tagged to a milestone that have not arrived yet (cancelled ones don't count).
export const undelivered = (m: Milestone, orders: Order[]) =>
  orders.filter(o => o.milestoneId === m.id && o.status !== "Delivered" && o.status !== "Cancelled");

// Warns when an open milestone is due within a week (or overdue) and some of its materials haven't arrived.
export function milestoneWarning(m: Milestone, orders: Order[], now = new Date()): string | null {
  if (m.doneAt || !m.dueDate) return null;
  const waiting = undelivered(m, orders).length;
  const d = daysUntil(m.dueDate, now);
  if (waiting === 0 || d > WARN_DAYS) return null;
  const when = d < 0 ? `overdue by ${-d} day${d === -1 ? "" : "s"}` : d === 0 ? "due today" : `due in ${d} day${d === 1 ? "" : "s"}`;
  return `${m.name} is ${when}: ${waiting} order${waiting === 1 ? "" : "s"} not delivered yet`;
}

// Milestones done out of the total, for the progress bar.
export function milestoneProgress(p: Project): { done: number; total: number } {
  const ms = p.milestones ?? [];
  return { done: ms.filter(m => m.doneAt).length, total: ms.length };
}
