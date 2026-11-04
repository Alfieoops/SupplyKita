import { useState } from "react";
import { Link } from "react-router";
import { toast } from "sonner";
import { Building2, FileText, LayoutGrid, Receipt, Shield, ShieldCheck, UserCheck, Users } from "lucide-react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { Order, User } from "@/types/domain";
import type { AdminReport } from "@/lib/api/reports";
import { KPICard } from "@/components/KPICard";
import { fmt } from "@/lib/format";
import { NAVY, monthLabel } from "@/features/reports/format";

const axis = { fontSize: 10, fill: "#94a3b8" };
// Placeholder shown inside a chart card when there is no data yet.
const Empty = ({ text }: { text: string }) => <p className="h-[180px] flex items-center justify-center text-sm text-gray-400">{text}</p>;

import { monthlyRevenue } from "./revenue";
import { CustomisePanel } from "./CustomisePanel";
import { WIDGETS, greeting, groupRuns, recentSignups, ssmQueueCount, type LayoutEntry, type WidgetId } from "./widgets";

const SPAN = { small: "col-span-1", chart: "col-span-1", wide: "col-span-1 lg:col-span-2" } as const;
const card = "bg-white rounded-xl border border-gray-100 shadow-sm p-5 h-full";

// The admin's dashboard: widgets drawn in the admin's saved order, editable through the Customise panel.
// Chart figures come from report_admin (all time); the rest from the users and orders already loaded.
export function AdminDashboard({ me, users, orders, report, layout, layoutNotice, onSaveLayout, now = new Date() }: {
  me: User; users: User[]; orders: Order[]; report: AdminReport | null; layout: LayoutEntry[]; layoutNotice?: string;
  onSaveLayout(l: LayoutEntry[]): Promise<void>; now?: Date;
}) {
  const [draft, setDraft] = useState<LayoutEntry[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const shown = (draft ?? layout).filter(e => e.visible);

  const pending = ssmQueueCount(users);
  const sales = monthlyRevenue(orders, now);
  const trend = (report?.sales_by_month ?? []).slice(-6).map(m => ({ month: monthLabel(m.month), orders: m.orders }));
  const demand = (report?.demand_by_category ?? []).slice(0, 6);
  const regional = (report?.regional ?? []).filter(r => r.demand_value > 0 || r.listed_materials > 0).slice(0, 6);
  const maxDemand = Math.max(1, ...regional.map(r => r.demand_value));
  const today = now.toLocaleDateString("en-MY", { timeZone: "Asia/Kuching", weekday: "long", day: "numeric", month: "long", year: "numeric" });

  // "Customise" button: opens the side panel with a draft copy of the current layout.
  function open() { setError(""); setDraft(draft ?? layout); }
  // "Save" button in the customise panel: stores the new layout for this admin.
  async function save() {
    if (!draft) return;
    setBusy(true); setError("");
    try {
      await onSaveLayout(draft);
      setDraft(null);
      toast.success("Dashboard saved");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Saving your dashboard failed.");
    } finally {
      setBusy(false);
    }
  }

  const widget: Record<WidgetId, () => React.ReactNode> = {
    "total-users": () => <KPICard label="Total Users" value={users.length} icon={<Users size={20} className="text-[#2C3E50]" />} bg="bg-slate-100" />,
    "suppliers": () => <KPICard label="Suppliers" value={users.filter(u => u.role === "supplier").length} icon={<Building2 size={20} className="text-orange-600" />} bg="bg-orange-50" />,
    "contractors": () => <KPICard label="Contractors" value={users.filter(u => u.role === "contractor").length} icon={<UserCheck size={20} className="text-purple-600" />} bg="bg-purple-50" />,
    "total-orders": () => <KPICard testId="kpi-total-orders" label="Total Orders" value={report ? report.total_orders : "—"} icon={<FileText size={20} className="text-green-600" />} bg="bg-green-50" sub="All time" />,
    "sales-month": () => <KPICard label="Sales This Month" value={fmt(sales.thisMonth)} icon={<Receipt size={20} className="text-emerald-600" />} bg="bg-emerald-50"
      sub={sales.changePct === null ? "New this month" : `${sales.changePct >= 0 ? "▲" : "▼"} ${Math.abs(sales.changePct)}% vs last month`} />,
    "ssm-queue": () => (
      <div className={card}>
        <div className="flex items-start justify-between">
          <div>
            <p className="text-xs text-gray-500 font-semibold uppercase tracking-wide">SSM Queue</p>
            {pending > 0 ? <p className="text-2xl font-bold text-gray-900 mt-1">{pending}</p> : <p className="text-sm font-bold text-green-600 mt-2">All caught up</p>}
            <Link to="/admin/verification" className="inline-block text-xs font-bold text-[#2C3E50] hover:underline mt-1">Review</Link>
          </div>
          <div className="w-10 h-10 rounded-xl flex items-center justify-center bg-amber-50"><ShieldCheck size={20} className="text-amber-600" /></div>
        </div>
      </div>
    ),
    "demand-chart": () => (
      <div className={card}>
        <h3 className="font-bold text-gray-900 mb-1">Most Demanded Materials</h3>
        <p className="text-xs text-gray-400 mb-4">Quantity ordered by category (accepted orders, all time)</p>
        {demand.length === 0 ? <Empty text="No accepted orders yet" /> : (
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={demand} margin={{ top: 0, right: 0, left: -10, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
              <XAxis dataKey="category" tick={axis} interval={0} />
              <YAxis tick={axis} allowDecimals={false} />
              <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8 }} formatter={(v: number) => [v.toLocaleString(), "Quantity"]} />
              <Bar dataKey="quantity" fill={NAVY} radius={[4, 4, 0, 0]} maxBarSize={40} />
            </BarChart>
          </ResponsiveContainer>
        )}
      </div>
    ),
    "regional-gaps": () => (
      <div className={card}>
        <h3 className="font-bold text-gray-900 mb-1">Regional Supply Gaps</h3>
        <p className="text-xs text-gray-400 mb-4">Order value by project district, with materials listed by suppliers there</p>
        {regional.length === 0 ? <Empty text="No regional data yet" /> : (
          <ul className="space-y-3">
            {regional.map(r => (
              <li key={r.district}>
                <div className="flex justify-between text-xs mb-1">
                  <span className="font-semibold text-gray-700">{r.district === "Unknown" ? "Projects without a district" : r.district}</span>
                  <span className="text-gray-500">{fmt(r.demand_value)} · {r.listed_materials} listed material{r.listed_materials === 1 ? "" : "s"}</span>
                </div>
                <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
                  <div className="h-full rounded-full" style={{ width: `${(r.demand_value / maxDemand) * 100}%`, background: NAVY }} />
                </div>
                {r.district !== "Unknown" && r.demand_value > 0 && r.listed_materials === 0 && <p className="text-[11px] text-amber-700 mt-0.5">Gap: demand but no local suppliers listed</p>}
              </li>
            ))}
          </ul>
        )}
      </div>
    ),
    "order-trend": () => (
      <div className={card}>
        <h3 className="font-bold text-gray-900 mb-1">Order Volume Trend</h3>
        <p className="text-xs text-gray-400 mb-4">Accepted orders per month (last 6 months with orders)</p>
        {trend.length === 0 ? <Empty text="No accepted orders yet" /> : (
          <ResponsiveContainer width="100%" height={160}>
            <BarChart data={trend} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
              <XAxis dataKey="month" tick={{ fontSize: 11, fill: "#94a3b8" }} />
              <YAxis tick={{ fontSize: 11, fill: "#94a3b8" }} allowDecimals={false} />
              <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8 }} />
              <Bar dataKey="orders" name="Orders" fill={NAVY} radius={[4, 4, 0, 0]} maxBarSize={48} />
            </BarChart>
          </ResponsiveContainer>
        )}
      </div>
    ),
    "recent-signups": () => (
      <div className={card}>
        <h3 className="font-bold text-gray-900 mb-1">Recent Sign-ups</h3>
        <p className="text-xs text-gray-400 mb-4">The newest supplier and contractor accounts</p>
        {recentSignups(users).length === 0 ? <Empty text="No sign-ups yet" /> : (
          <ul className="divide-y divide-gray-50">
            {recentSignups(users).map(u => (
              <li key={u.id} className="flex items-center justify-between py-2 text-sm">
                <span className="font-semibold text-gray-800">{u.name}<span className="ml-2 text-xs font-normal text-gray-400">{u.company}</span></span>
                <span className="text-xs text-gray-500 flex gap-3">
                  <span className="capitalize">{u.role}</span>
                  <span>{u.joinedAt ? new Date(u.joinedAt).toLocaleDateString("en-MY", { timeZone: "Asia/Kuching", day: "numeric", month: "short", year: "numeric" }) : ""}</span>
                  <span className={u.status === "Active" ? "text-green-600" : "text-red-600"}>{u.status}</span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    ),
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-xl font-extrabold text-[#1a252f]">{greeting(me.name, now)}</h2>
          <p className="text-sm text-gray-500">{today}</p>
        </div>
        <button onClick={open} className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold rounded-xl border border-gray-200 bg-white hover:bg-gray-50"><LayoutGrid size={14} />Customise</button>
      </div>
      {layoutNotice && <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">{layoutNotice}</p>}
      {pending > 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl px-5 py-3.5 flex items-center gap-3">
          <Shield size={18} className="text-amber-500" />
          <p className="text-sm font-bold text-amber-800">{pending} supplier{pending > 1 ? "s" : ""} pending SSM verification</p>
        </div>
      )}
      {shown.length === 0 ? (
        <div className="bg-white rounded-xl border border-dashed border-gray-200 p-10 text-center">
          <p className="font-bold text-gray-700">Your dashboard is empty</p>
          <p className="text-sm text-gray-400 mt-1 mb-4">Choose which widgets to show.</p>
          <button onClick={open} className="px-4 py-2 text-xs font-bold rounded-xl bg-[#2C3E50] text-white">Customise</button>
        </div>
      ) : (
        <div className="space-y-4">
          {groupRuns(shown).map(run => (
            <div key={run.ids.join()} className={run.kind === "small" ? "grid grid-cols-2 lg:grid-cols-4 gap-4" : "grid grid-cols-1 lg:grid-cols-2 gap-5"}>
              {run.ids.map(id => (
                <div key={id} data-testid={`widget-${id}`} className={SPAN[WIDGETS.find(w => w.id === id)!.size]}>{widget[id]()}</div>
              ))}
            </div>
          ))}
        </div>
      )}
      {draft && <CustomisePanel draft={draft} onChange={setDraft} onSave={save} onCancel={() => setDraft(null)} busy={busy} error={error} />}
    </div>
  );
}
