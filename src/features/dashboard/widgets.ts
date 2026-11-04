import type { User } from "@/types/domain";

// The admin dashboard's widgets, in default order. A saved layout lists ids with visibility;
// mergeLayout reconciles it with this list so new widgets appear and removed ones are ignored.
export type WidgetId =
  | "total-users" | "suppliers" | "contractors" | "total-orders" | "sales-month" | "ssm-queue"
  | "demand-chart" | "regional-gaps" | "order-trend" | "recent-signups";
export type WidgetSize = "small" | "chart" | "wide";
export type LayoutEntry = { id: WidgetId; visible: boolean };

export const WIDGETS: { id: WidgetId; title: string; size: WidgetSize }[] = [
  { id: "total-users", title: "Total users", size: "small" },
  { id: "suppliers", title: "Suppliers", size: "small" },
  { id: "contractors", title: "Contractors", size: "small" },
  { id: "total-orders", title: "Total orders", size: "small" },
  { id: "sales-month", title: "Sales this month", size: "small" },
  { id: "ssm-queue", title: "SSM queue", size: "small" },
  { id: "demand-chart", title: "Most demanded materials", size: "chart" },
  { id: "regional-gaps", title: "Regional supply gaps", size: "chart" },
  { id: "order-trend", title: "Order volume trend", size: "wide" },
  { id: "recent-signups", title: "Recent sign-ups", size: "wide" },
];
export const DEFAULT_LAYOUT: LayoutEntry[] = WIDGETS.map(w => ({ id: w.id, visible: true }));
const KNOWN = new Set<string>(WIDGETS.map(w => w.id));

// Reads a saved layout safely: drops unknown or repeated widgets, and adds any new widgets at the end.
export function mergeLayout(saved: unknown): LayoutEntry[] {
  if (!Array.isArray(saved)) return DEFAULT_LAYOUT;
  const out: LayoutEntry[] = [];
  const seen = new Set<string>();
  for (const e of saved) {
    if (!e || typeof e !== "object") continue;
    const { id, visible } = e as { id?: unknown; visible?: unknown };
    if (typeof id !== "string" || typeof visible !== "boolean" || !KNOWN.has(id) || seen.has(id)) continue;
    seen.add(id);
    out.push({ id: id as WidgetId, visible });
  }
  return [...out, ...DEFAULT_LAYOUT.filter(d => !seen.has(d.id))];
}

// Up / down arrows in the customise panel: swaps a widget with its neighbour.
export function moveWidget(layout: LayoutEntry[], id: WidgetId, dir: -1 | 1): LayoutEntry[] {
  const i = layout.findIndex(e => e.id === id);
  const j = i + dir;
  if (i < 0 || j < 0 || j >= layout.length) return layout;
  const next = [...layout];
  [next[i], next[j]] = [next[j], next[i]];
  return next;
}

// Show / hide checkbox in the customise panel.
export function toggleWidget(layout: LayoutEntry[], id: WidgetId): LayoutEntry[] {
  return layout.map(e => (e.id === id ? { ...e, visible: !e.visible } : e));
}

// "Good morning, Mohammad": Malaysian time; morning before 12:00, afternoon before 18:00.
export function greeting(name: string, now: Date): string {
  const hour = Number(new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Kuching", hour: "2-digit", hourCycle: "h23" }).format(now));
  const part = hour < 12 ? "morning" : hour < 18 ? "afternoon" : "evening";
  return `Good ${part}, ${name.trim().split(/\s+/)[0]}`;
}

// How many suppliers are waiting for SSM verification.
export const ssmQueueCount = (users: User[]) => users.filter(u => u.role === "supplier" && u.ssmStatus === "Pending").length;

// The newest suppliers and contractors to join (admins left out), newest first.
export function recentSignups(users: User[], n = 5): User[] {
  return users.filter(u => u.role !== "admin")
    .sort((a, b) => (b.joinedAt ?? "").localeCompare(a.joinedAt ?? ""))
    .slice(0, n);
}

// Splits the shown widgets into runs of small cards and runs of charts/lists, in order. Each run is
// its own grid, so an odd number of cards before a chart can't leave an empty cell beside it.
export function groupRuns(shown: LayoutEntry[]): { kind: "small" | "large"; ids: WidgetId[] }[] {
  const runs: { kind: "small" | "large"; ids: WidgetId[] }[] = [];
  for (const e of shown) {
    const kind = WIDGETS.find(w => w.id === e.id)!.size === "small" ? "small" : "large";
    const last = runs[runs.length - 1];
    if (last && last.kind === kind) last.ids.push(e.id);
    else runs.push({ kind, ids: [e.id] });
  }
  return runs;
}
