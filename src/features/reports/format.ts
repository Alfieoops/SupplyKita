// Display helpers for report figures. Missing data shows "—", never 0 or NaN.
export const fmtHours = (h: number | null | undefined) => (h == null ? "—" : `${h.toFixed(1)} h`);
// A ratio as a whole percentage, e.g. 0.92 → "92%".
export const fmtPct = (r: number | null | undefined) => (r == null ? "—" : `${Math.round(r * 100)}%`);
// "2026-10" → "Oct 2026".
export const monthLabel = (ym: string) => {
  const [y, m] = ym.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString("en-MY", { month: "short", year: "numeric", timeZone: "UTC" });
};
export const NAVY = "#2C3E50"; // single-series mark colour (contrast ≥ 3:1 on white)
