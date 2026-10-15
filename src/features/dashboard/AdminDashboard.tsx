import { Building2, FileText, Shield, UserCheck, Users } from "lucide-react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { User } from "@/types/domain";
import type { AdminReport } from "@/lib/api/reports";
import { KPICard } from "@/components/KPICard";
import { fmt } from "@/lib/format";
import { NAVY, monthLabel } from "@/features/reports/format";

const axis = { fontSize: 10, fill: "#94a3b8" };
const Empty = ({ text }: { text: string }) => <p className="h-[180px] flex items-center justify-center text-sm text-gray-400">{text}</p>;

// All figures come from report_admin (all time); nothing here is typed in.
export function AdminDashboard({ users, report }: { users: User[]; report: AdminReport | null }) {
  const pending = users.filter(u => u.ssmStatus === "Pending").length;
  const trend = (report?.sales_by_month ?? []).slice(-6).map(m => ({ month: monthLabel(m.month), orders: m.orders }));
  const demand = (report?.demand_by_category ?? []).slice(0, 6);
  const regional = (report?.regional ?? []).filter(r => r.demand_value > 0 || r.listed_materials > 0).slice(0, 6);
  const maxDemand = Math.max(1, ...regional.map(r => r.demand_value));
  return (
    <div className="space-y-6">
      {pending > 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl px-5 py-3.5 flex items-center gap-3">
          <Shield size={18} className="text-amber-500" />
          <p className="text-sm font-bold text-amber-800">{pending} supplier{pending > 1 ? "s" : ""} pending SSM verification</p>
        </div>
      )}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <KPICard label="Total Users" value={users.length} icon={<Users size={20} className="text-[#2C3E50]" />} bg="bg-slate-100" />
        <KPICard label="Suppliers" value={users.filter(u => u.role === "supplier").length} icon={<Building2 size={20} className="text-orange-600" />} bg="bg-orange-50" />
        <KPICard label="Contractors" value={users.filter(u => u.role === "contractor").length} icon={<UserCheck size={20} className="text-purple-600" />} bg="bg-purple-50" />
        <KPICard testId="kpi-total-orders" label="Total Orders" value={report ? report.total_orders : "—"} icon={<FileText size={20} className="text-green-600" />} bg="bg-green-50" sub="All time" />
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5">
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
        <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5">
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
      </div>
      <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5">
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
    </div>
  );
}
