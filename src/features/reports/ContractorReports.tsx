import type { ContractorReport } from "@/lib/api/reports";
import { fmt } from "@/lib/format";
import { downloadCsv, toCsv } from "@/lib/csv";
import { rangeLabel, type DateRange, type RangePreset } from "@/lib/dateRange";
import { ReportToolbar } from "./ReportToolbar";
import { MonthChart } from "./MonthChart";
import { Stat, Table, card } from "./parts";
import { NAVY } from "./format";

// Reports page (contractor): spending by project, category and month, and orders by status.
export function ContractorReports({ report, error, range, preset, onPreset, custom, onCustom }: {
  report: ContractorReport | null; error: string; range: DateRange;
  preset: RangePreset; onPreset: (p: RangePreset) => void; custom: { from?: string; to?: string }; onCustom: (c: { from?: string; to?: string }) => void;
}) {
  const r = report;
  // CSV file name, e.g. "supplykita-spending-2026-10.csv".
  const file = (name: string) => `supplykita-${name}-${rangeLabel(range)}.csv`;
  const options = r ? [
    { label: "Spend by project", onDownload: () => downloadCsv(file("spend-by-project"), toCsv(r.spend_by_project.map(p => ({ ...p })),
      [{ key: "project", label: "Project" }, { key: "budget", label: "Budget (RM)" }, { key: "spent", label: "Spent (RM)" }])) },
    { label: "Spend by milestone", onDownload: () => downloadCsv(file("spend-by-milestone"), toCsv(r.spend_by_milestone.map(m => ({ ...m, done: m.done ? "Yes" : "No" })),
      [{ key: "project", label: "Project" }, { key: "milestone", label: "Milestone" }, { key: "due_date", label: "Due" }, { key: "done", label: "Done" }, { key: "spent", label: "Spent (RM)" }])) },
    { label: "Spend by category", onDownload: () => downloadCsv(file("spend-by-category"), toCsv(r.spend_by_category.map(c => ({ ...c })),
      [{ key: "category", label: "Category" }, { key: "value", label: "Spent (RM)" }])) },
    { label: "Spend by month", onDownload: () => downloadCsv(file("spend-by-month"), toCsv(r.spend_by_month.map(m => ({ ...m })),
      [{ key: "month", label: "Month" }, { key: "orders", label: "Orders" }, { key: "value", label: "Spent (RM)" }])) },
  ] : [];
  return (
    <div className="space-y-5">
      <ReportToolbar preset={preset} onPreset={onPreset} custom={custom} onCustom={onCustom} csv={options} />
      <p className="text-xs text-gray-500">Procurement report · {range.from ?? "beginning"} to {range.to ?? "today"} · spend counts orders the supplier accepted</p>
      {error && <p className="text-sm text-red-600">{error}</p>}
      {!r ? <p className="text-sm text-gray-400">Loading report...</p> : (
        <>
          <div className="grid grid-cols-2 gap-3">
            <Stat label="Total spend" value={fmt(r.total_spend)} note={`${r.total_orders} order${r.total_orders === 1 ? "" : "s"} in this period`} />
            <Stat label="Projects" value={String(r.spend_by_project.length)} note={`${r.spend_by_project.filter(p => p.budget > 0 && p.spent > p.budget).length} over budget`} />
          </div>
          <div className={card}>
            <h3 className="font-bold text-gray-900 mb-4">Spend per project against budget</h3>
            {r.spend_by_project.length === 0 ? <p className="text-sm text-gray-400 py-4">No project folders yet</p> : (
              <ul className="space-y-4">
                {r.spend_by_project.map(p => {
                  const over = p.budget > 0 && p.spent > p.budget;
                  const pct = p.budget > 0 ? Math.min(100, (p.spent / p.budget) * 100) : 0;
                  return (
                    <li key={p.project} data-testid="project-spend">
                      <div className="flex justify-between text-sm mb-1">
                        <span className="font-semibold text-gray-800">{p.project}</span>
                        <span className="text-gray-600">{fmt(p.spent)} <span className="text-gray-400">of {p.budget > 0 ? fmt(p.budget) : "no budget set"}</span></span>
                      </div>
                      <div className="h-2.5 bg-gray-100 rounded-full overflow-hidden">
                        <div className="h-full rounded-full" style={{ width: `${pct}%`, background: over ? "#C0392B" : NAVY }} />
                      </div>
                      {over && <p className="text-xs font-semibold text-red-600 mt-1">Over budget by {fmt(p.spent - p.budget)}</p>}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
          {r.spend_by_milestone.length > 0 && (
            <div className={card}>
              <h3 className="font-bold text-gray-900 mb-4">Spend per milestone</h3>
              <Table head={["Project", "Milestone", "Due", "Status", "Spent"]}
                rows={r.spend_by_milestone.map(m => [m.project, m.milestone, m.due_date ?? "—", m.done ? "Done" : "Open", fmt(m.spent)])} />
            </div>
          )}
          <div className={card}><h3 className="font-bold text-gray-900 mb-4">Spend by month</h3><MonthChart data={r.spend_by_month} label="Spend" /></div>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className={card}>
              <h3 className="font-bold text-gray-900 mb-2">Spend by category</h3>
              <Table head={["Category", "Spent"]} rows={r.spend_by_category.map(c => [c.category, fmt(c.value)])} />
            </div>
            <div className={card}>
              <h3 className="font-bold text-gray-900 mb-2">Orders by status</h3>
              <Table head={["Status", "Orders"]} rows={r.orders_by_status.map(s => [s.status, s.count])} />
            </div>
          </div>
        </>
      )}
    </div>
  );
}
