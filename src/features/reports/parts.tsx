// Building blocks shared by the report pages.
export const card = "bg-white rounded-xl border border-gray-100 shadow-sm p-5 print-break";
const th = "text-left text-xs text-gray-500 font-bold px-3 py-2 uppercase tracking-wide";
const td = "px-3 py-2 text-sm text-gray-700";
// Turns a title into a file-name-safe word, e.g. "Top Materials" → "top-materials".
export const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-");

// Simple report table; shows "No orders in this period" when empty.
export function Table({ head, rows }: { head: string[]; rows: (string | number)[][] }) {
  if (rows.length === 0) return <p className="text-sm text-gray-400 py-4">No orders in this period</p>;
  return (
    <table className="w-full">
      <thead><tr className="border-b border-gray-100">{head.map((h, i) => <th key={h} className={`${th} ${i > 0 ? "text-right" : ""}`}>{h}</th>)}</tr></thead>
      <tbody className="divide-y divide-gray-50">
        {rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j} className={`${td} ${j > 0 ? "text-right" : ""}`}>{c}</td>)}</tr>)}
      </tbody>
    </table>
  );
}

// A single big number with its label, e.g. "On-time delivery 92%".
export const Stat = ({ label, value, note }: { label: string; value: string; note?: string }) => (
  <div className="rounded-xl bg-gray-50 p-4">
    <p className="text-xs font-bold text-gray-500 uppercase tracking-wide">{label}</p>
    <p className="text-2xl font-extrabold text-gray-900 mt-1">{value}</p>
    {note && <p className="text-xs text-gray-400 mt-0.5">{note}</p>}
  </div>
);

