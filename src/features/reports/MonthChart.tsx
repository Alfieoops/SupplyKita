import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { MonthValue } from "@/lib/api/reports";
import { fmt } from "@/lib/format";
import { NAVY, monthLabel } from "./format";

// Value per month as bars (single series, so no legend: the card title names it).
export function MonthChart({ data, label }: { data: MonthValue[]; label: string }) {
  if (data.length === 0) return <p className="text-sm text-gray-400 py-4">No orders in this period</p>;
  return (
    <ResponsiveContainer width="100%" height={220}>
      <BarChart data={data.map(m => ({ ...m, month: monthLabel(m.month) }))} margin={{ top: 0, right: 0, left: 10, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
        <XAxis dataKey="month" tick={{ fontSize: 11, fill: "#94a3b8" }} />
        <YAxis width={84} tick={{ fontSize: 11, fill: "#94a3b8" }} tickFormatter={v => `RM ${Number(v).toLocaleString()}`} />
        <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8 }} formatter={(v: number) => [fmt(v), label]} />
        <Bar dataKey="value" fill={NAVY} radius={[4, 4, 0, 0]} maxBarSize={48} />
      </BarChart>
    </ResponsiveContainer>
  );
}
