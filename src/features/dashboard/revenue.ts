import type { Order } from "@/types/domain";

const COUNTED = new Set(["Processing", "Shipped", "Delivered"]);
// The Malaysian calendar month of a date, as "YYYY-MM".
const monthOf = (now: Date) => now.toLocaleDateString("en-CA", { timeZone: "Asia/Kuching" }).slice(0, 7); // "YYYY-MM"

// The month before "YYYY-MM" (January goes back to December of the year before).
function previousMonth(ym: string): string {
  const [y, m] = ym.split("-").map(Number);
  return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, "0")}`;
}

// Revenue from orders the supplier has accepted (Processing/Shipped/Delivered), by Malaysian
// calendar month of the order date. changePct is null when there is nothing to compare with.
export function monthlyRevenue(orders: Order[], now: Date): { thisMonth: number; lastMonth: number; changePct: number | null } {
  const current = monthOf(now);
  const previous = previousMonth(current);
  // Total of the counted orders placed in that month.
  const sum = (ym: string) => orders.filter(o => COUNTED.has(o.status) && o.date.startsWith(ym)).reduce((s, o) => s + o.total, 0);
  const thisMonth = sum(current);
  const lastMonth = sum(previous);
  return { thisMonth, lastMonth, changePct: lastMonth > 0 ? Math.round(((thisMonth - lastMonth) / lastMonth) * 100) : null };
}
