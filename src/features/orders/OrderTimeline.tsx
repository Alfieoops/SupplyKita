import type { OrderStatus } from "@/types/domain";

// Formats a time as e.g. "4 Nov, 2:30 pm" in Malaysian time.
const when = (ts: string) =>
  new Date(ts).toLocaleString("en-MY", { timeZone: "Asia/Kuching", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

// The order's recorded status changes, oldest first (from order_status_history).
export function OrderTimeline({ history }: { history: { status: OrderStatus; at: string }[] }) {
  if (history.length === 0) return null;
  return (
    <div>
      <p className="text-xs font-bold text-gray-400 uppercase tracking-wide mb-2">History</p>
      <ol className="space-y-1.5">
        {history.map((h, i) => (
          <li key={i} className="flex justify-between text-xs">
            <span className="font-semibold text-gray-700">{h.status}</span>
            <span className="text-gray-400">{when(h.at)}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}
