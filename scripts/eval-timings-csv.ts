// Turns evaluation timings into a CSV for the results spreadsheet (Objective 3).
export interface TimingRow {
  kind: "order" | "quote";
  ref: string;
  contractor: string;
  supplier: string;
  started: string;
  accepted: string | null;
  delivered: string | null;
  minutesToAccept: number | null;
  rounds: number | null;
}

const HEADER = "kind,ref,contractor,supplier,started,accepted,delivered,minutes_to_accept,rounds";

// "YYYY-MM-DD HH:mm" in Malaysian time, which is what facilitators note on their sheets.
function myTime(iso: string | null): string {
  if (!iso) return "";
  return new Date(iso).toLocaleString("sv-SE", { timeZone: "Asia/Kuching", hour12: false }).slice(0, 16);
}

function cell(v: string | number | null): string {
  if (v === null) return "";
  const s = String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function toCsv(rows: TimingRow[]): string {
  const lines = rows.map(r => [r.kind, r.ref, r.contractor, r.supplier, myTime(r.started), myTime(r.accepted), myTime(r.delivered),
    r.minutesToAccept, r.rounds].map(cell).join(","));
  return [HEADER, ...lines].join("\n") + "\n";
}

// A real YYYY-MM-DD calendar date. Date.parse alone accepts 2026-02-30 (it rolls over to March).
export function isCalendarDate(d: string | undefined): d is string {
  if (!d || !/^\d{4}-\d{2}-\d{2}$/.test(d)) return false;
  const t = new Date(`${d}T00:00:00Z`);
  return !Number.isNaN(t.getTime()) && t.toISOString().slice(0, 10) === d;
}
