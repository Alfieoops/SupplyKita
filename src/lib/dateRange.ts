export type RangePreset = "This month" | "Last 30 days" | "This year" | "All time" | "Custom";
export const RANGE_PRESETS: RangePreset[] = ["This month", "Last 30 days", "This year", "All time", "Custom"];
export interface DateRange { from: string | null; to: string | null }

const today = (now: Date) => now.toLocaleDateString("en-CA", { timeZone: "Asia/Kuching" }); // YYYY-MM-DD
export const malaysiaToday = (now = new Date()) => today(now);
// Builds a "YYYY-MM-DD" date (day 0 means the last day of the month before).
const iso = (y: number, m: number, d: number) => new Date(Date.UTC(y, m - 1, d)).toISOString().slice(0, 10);

// Report ranges as inclusive Malaysian calendar dates; null means unbounded.
export function rangeFor(preset: RangePreset, now: Date, custom: { from?: string; to?: string } = {}): DateRange {
  const [y, m, d] = today(now).split("-").map(Number);
  switch (preset) {
    case "This month": return { from: iso(y, m, 1), to: iso(y, m + 1, 0) };
    case "Last 30 days": return { from: iso(y, m, d - 29), to: iso(y, m, d) };
    case "This year": return { from: iso(y, 1, 1), to: iso(y, 12, 31) };
    case "All time": return { from: null, to: null };
    case "Custom": {
      const from = custom.from || null, to = custom.to || null;
      return from && to && from > to ? { from: to, to: from } : { from, to };
    }
  }
}

// Date range as text for file names, e.g. "2026-10-01-to-2026-10-31".
export const rangeLabel = (r: DateRange) => `${r.from ?? "all"}-to-${r.to ?? "all"}`;
