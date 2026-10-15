import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { AdminReport } from "@/lib/api/reports";
import { fmt } from "@/lib/format";
import { downloadCsv, toCsv, type CsvColumn } from "@/lib/csv";
import { rangeLabel, type DateRange, type RangePreset } from "@/lib/dateRange";
import { ReportToolbar } from "./ReportToolbar";
import { NAVY, fmtHours, fmtPct, monthLabel } from "./format";

const card = "bg-white rounded-xl border border-gray-100 shadow-sm p-5 print-break";
const th = "text-left text-xs text-gray-500 font-bold px-3 py-2 uppercase tracking-wide";
const td = "px-3 py-2 text-sm text-gray-700";
const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-");

function Table({ head, rows }: { head: string[]; rows: (string | number)[][] }) {
  if (rows.length === 0) return <p className="text-sm text-gray-400 py-4">No data in this period</p>;
  return (
    <table className="w-full">
      <thead><tr className="border-b border-gray-100">{head.map((h, i) => <th key={h} className={`${th} ${i > 0 ? "text-right" : ""}`}>{h}</th>)}</tr></thead>
      <tbody className="divide-y divide-gray-50">
        {rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j} className={`${td} ${j > 0 ? "text-right" : ""}`}>{c}</td>)}</tr>)}
      </tbody>
    </table>
  );
}

const Stat = ({ label, value, note }: { label: string; value: string; note?: string }) => (
  <div className="rounded-xl bg-gray-50 p-4">
    <p className="text-xs font-bold text-gray-500 uppercase tracking-wide">{label}</p>
    <p className="text-2xl font-extrabold text-gray-900 mt-1">{value}</p>
    {note && <p className="text-xs text-gray-400 mt-0.5">{note}</p>}
  </div>
);

export function AdminReports({ report, error, range, preset, onPreset, custom, onCustom }: {
  report: AdminReport | null; error: string; range: DateRange;
  preset: RangePreset; onPreset: (p: RangePreset) => void; custom: { from?: string; to?: string }; onCustom: (c: { from?: string; to?: string }) => void;
}) {
  const csv = (name: string, rows: Record<string, string | number | null>[], columns: CsvColumn[]) => ({
    label: name, onDownload: () => downloadCsv(`supplykita-${slug(name)}-${rangeLabel(range)}.csv`, toCsv(rows, columns)),
  });
  const r = report;
  const options = r ? [
    csv("Sales by month", r.sales_by_month.map(m => ({ month: m.month, orders: m.orders, value: m.value })),
      [{ key: "month", label: "Month" }, { key: "orders", label: "Orders" }, { key: "value", label: "Value (RM)" }]),
    csv("Orders by status", r.orders_by_status.map(s => ({ status: s.status, count: s.count })),
      [{ key: "status", label: "Status" }, { key: "count", label: "Orders" }]),
    csv("Top materials", r.top_materials.map(m => ({ ...m })),
      [{ key: "name", label: "Material" }, { key: "quantity", label: "Quantity" }, { key: "revenue", label: "Revenue (RM)" }]),
    csv("Top suppliers", r.top_suppliers.map(s => ({ ...s })),
      [{ key: "company", label: "Supplier" }, { key: "orders", label: "Orders" }, { key: "revenue", label: "Revenue (RM)" }, { key: "avg_rating", label: "Average rating" }]),
  ] : [];

  return (
    <div className="space-y-5">
      <ReportToolbar preset={preset} onPreset={onPreset} custom={custom} onCustom={onCustom} csv={options} />
      <p className="text-xs text-gray-500">
        Platform report · {range.from ?? "beginning"} to {range.to ?? "today"} · revenue counts accepted orders (Processing, Shipped, Delivered)
      </p>
      {error && <p className="text-sm text-red-600">{error}</p>}
      {!r ? <p className="text-sm text-gray-400">Loading report...</p> : (
        <>
          <div className={card}>
            <h3 className="font-bold text-gray-900 mb-4">Sales by month</h3>
            {r.sales_by_month.length === 0 ? <p className="text-sm text-gray-400 py-4">No accepted orders in this period</p> : (
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={r.sales_by_month.map(m => ({ ...m, label: monthLabel(m.month) }))} margin={{ top: 0, right: 0, left: 10, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: "#94a3b8" }} />
                  <YAxis tick={{ fontSize: 11, fill: "#94a3b8" }} tickFormatter={v => `RM ${Number(v).toLocaleString()}`} />
                  <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8 }} formatter={(v: number) => [fmt(v), "Sales"]} />
                  <Bar dataKey="value" fill={NAVY} radius={[4, 4, 0, 0]} maxBarSize={48} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>

          <div className={card}>
            <h3 className="font-bold text-gray-900 mb-4">Delivery performance</h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <Stat label="Order to acceptance" value={fmtHours(r.avg_hours_to_accept)} note="Average time for suppliers to accept" />
              <Stat label="Order to delivery" value={fmtHours(r.avg_hours_to_deliver)} note="Average time until the contractor confirms" />
              <Stat label="On-time delivery" value={fmtPct(r.on_time_rate)} note="Confirmed on or before the scheduled date" />
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className={card}>
              <h3 className="font-bold text-gray-900 mb-2">Orders by status</h3>
              <Table head={["Status", "Orders"]} rows={r.orders_by_status.map(s => [s.status, s.count])} />
              <p className="text-xs text-gray-400 mt-2">{r.total_orders} orders in this period</p>
            </div>
            <div className={card}>
              <h3 className="font-bold text-gray-900 mb-2">Top materials</h3>
              <Table head={["Material", "Quantity", "Revenue"]} rows={r.top_materials.map(m => [m.name, m.quantity.toLocaleString(), fmt(m.revenue)])} />
            </div>
            <div className={card}>
              <h3 className="font-bold text-gray-900 mb-2">Top suppliers</h3>
              <Table head={["Supplier", "Orders", "Revenue", "Rating"]}
                rows={r.top_suppliers.map(s => [s.company, s.orders, fmt(s.revenue), s.avg_rating != null ? `${s.avg_rating.toFixed(1)} ★` : "—"])} />
            </div>
            <div className={card}>
              <h3 className="font-bold text-gray-900 mb-2">Supplier verification and users</h3>
              <Table head={["Measure", "Count"]} rows={[
                ["SSM pending review", r.ssm.pending], ["SSM verified", r.ssm.verified], ["SSM rejected", r.ssm.rejected],
                ["SSM not submitted", r.ssm.not_submitted], ["Active accounts", r.users.active], ["Suspended accounts", r.users.suspended],
              ]} />
              <p className="text-xs text-gray-400 mt-2">Current totals (not limited by the date range)</p>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
