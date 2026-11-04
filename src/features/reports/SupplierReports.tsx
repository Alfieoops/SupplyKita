import type { SupplierReport } from "@/lib/api/reports";
import { fmt } from "@/lib/format";
import { downloadCsv, toCsv } from "@/lib/csv";
import { rangeLabel, type DateRange, type RangePreset } from "@/lib/dateRange";
import { ReportToolbar } from "./ReportToolbar";
import { MonthChart } from "./MonthChart";
import { Stat, Table, card } from "./parts";
import { fmtHours, fmtPct } from "./format";

// Reports page (supplier): revenue by month, orders by status, top materials, low stock, rating and
// service figures (time to accept, on-time delivery, quote response time).
export function SupplierReports({ report, error, range, preset, onPreset, custom, onCustom }: {
  report: SupplierReport | null; error: string; range: DateRange;
  preset: RangePreset; onPreset: (p: RangePreset) => void; custom: { from?: string; to?: string }; onCustom: (c: { from?: string; to?: string }) => void;
}) {
  const r = report;
  // CSV file name, e.g. "supplykita-revenue-2026-10.csv".
  const file = (name: string) => `supplykita-${name}-${rangeLabel(range)}.csv`;
  const options = r ? [
    { label: "Revenue by month", onDownload: () => downloadCsv(file("revenue-by-month"), toCsv(r.revenue_by_month.map(m => ({ ...m })),
      [{ key: "month", label: "Month" }, { key: "orders", label: "Orders" }, { key: "value", label: "Revenue (RM)" }])) },
    { label: "Top materials", onDownload: () => downloadCsv(file("top-materials"), toCsv(r.top_materials.map(m => ({ ...m })),
      [{ key: "name", label: "Material" }, { key: "quantity", label: "Quantity" }, { key: "revenue", label: "Revenue (RM)" }])) },
    { label: "Low stock", onDownload: () => downloadCsv(file("low-stock"), toCsv(r.low_stock.map(m => ({ ...m })),
      [{ key: "name", label: "Material" }, { key: "stock", label: "In stock" }, { key: "min_stock", label: "Alert level" }, { key: "uom", label: "Unit" }])) },
  ] : [];
  return (
    <div className="space-y-5">
      <ReportToolbar preset={preset} onPreset={onPreset} custom={custom} onCustom={onCustom} csv={options} />
      <p className="text-xs text-gray-500">Sales report · {range.from ?? "beginning"} to {range.to ?? "today"} · revenue counts accepted orders</p>
      {error && <p className="text-sm text-red-600">{error}</p>}
      {!r ? <p className="text-sm text-gray-400">Loading report...</p> : (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
            <Stat label="Revenue" value={fmt(r.total_revenue)} note={`${r.total_orders} order${r.total_orders === 1 ? "" : "s"} in this period`} />
            <Stat label="Average rating" value={r.avg_rating != null ? `${r.avg_rating.toFixed(1)} ★` : "—"} note={`${r.rating_count} review${r.rating_count === 1 ? "" : "s"} (all time)`} />
            <Stat label="Time to accept" value={fmtHours(r.avg_hours_to_accept)} note="Average from order to acceptance" />
            <Stat label="On-time delivery" value={fmtPct(r.on_time_rate)} note="Confirmed on or before the scheduled date" />
            <Stat label="Quote response" value={fmtHours(r.quote_response_hours)} note="Average from request to your first offer" />
          </div>
          <div className={card}><h3 className="font-bold text-gray-900 mb-4">Revenue by month</h3><MonthChart data={r.revenue_by_month} label="Revenue" /></div>
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            <div className={card}>
              <h3 className="font-bold text-gray-900 mb-2">Top materials</h3>
              <Table head={["Material", "Qty", "Revenue"]} rows={r.top_materials.map(m => [m.name, m.quantity.toLocaleString(), fmt(m.revenue)])} />
            </div>
            <div className={card}>
              <h3 className="font-bold text-gray-900 mb-2">Orders by status</h3>
              <Table head={["Status", "Orders"]} rows={r.orders_by_status.map(s => [s.status, s.count])} />
            </div>
            <div className={card}>
              <h3 className="font-bold text-gray-900 mb-2">Low stock</h3>
              {r.low_stock.length === 0 ? <p className="text-sm text-gray-400 py-4">Everything is above its alert level</p>
                : <Table head={["Material", "In stock", "Alert at"]} rows={r.low_stock.map(m => [m.name, `${m.stock} ${m.uom}`, m.min_stock])} />}
              <p className="text-xs text-gray-400 mt-2">Current stock (not limited by the date range)</p>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
