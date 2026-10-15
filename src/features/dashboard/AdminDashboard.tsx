import { Users, FileText, Building2, UserCheck, Shield } from "lucide-react";
import { BarChart, Bar, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";
import type { User, Order } from "@/types/domain";
import { KPICard } from "@/components/KPICard";

const ORDER_TREND = [
  { month: "Aug", orders: 18 }, { month: "Sep", orders: 24 }, { month: "Oct", orders: 21 },
  { month: "Nov", orders: 29 }, { month: "Dec", orders: 35 }, { month: "Jan", orders: 27 },
];

const DEMAND_DATA = [
  { name: "Cement", orders: 42 }, { name: "Steel", orders: 38 }, { name: "Bricks", orders: 31 },
  { name: "Wood", orders: 28 }, { name: "Roofing", orders: 24 }, { name: "Paint", orders: 19 },
];

const REGIONAL_DATA = [
  { district: "KK", demand: 85, supply: 72 }, { district: "Sandakan", demand: 64, supply: 58 },
  { district: "Tawau", demand: 48, supply: 31 }, { district: "Lahad Datu", demand: 35, supply: 19 },
  { district: "Tuaran", demand: 29, supply: 24 }, { district: "Labuan", demand: 22, supply: 18 },
];

export function AdminDashboard({ users, orders }: { users: User[]; orders: Order[] }) {
  const pending = users.filter(u => u.ssmStatus === "Pending").length;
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
        <KPICard label="Total Orders" value={142} icon={<FileText size={20} className="text-green-600" />} bg="bg-green-50" sub="All time" />
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5">
          <h3 className="font-bold text-gray-900 mb-1">Most Demanded Materials</h3>
          <p className="text-xs text-gray-400 mb-4">By order frequency, last 6 months</p>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={DEMAND_DATA} margin={{ top: 0, right: 0, left: -20, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
              <XAxis dataKey="name" tick={{ fontSize: 10, fill: "#94a3b8" }} />
              <YAxis tick={{ fontSize: 10, fill: "#94a3b8" }} />
              <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8 }} />
              <Bar dataKey="orders" fill="#F1C40F" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
        <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5">
          <h3 className="font-bold text-gray-900 mb-1">Regional Supply Gaps</h3>
          <p className="text-xs text-gray-400 mb-4">Demand vs available supply by district</p>
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={REGIONAL_DATA} margin={{ top: 0, right: 0, left: -20, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
              <XAxis dataKey="district" tick={{ fontSize: 10, fill: "#94a3b8" }} />
              <YAxis tick={{ fontSize: 10, fill: "#94a3b8" }} />
              <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8 }} />
              <Bar dataKey="demand" name="Demand" fill="#E67E22" radius={[4, 4, 0, 0]} />
              <Bar dataKey="supply" name="Supply" fill="#2C3E50" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
          <div className="flex gap-4 mt-2">
            <div className="flex items-center gap-1.5 text-xs text-gray-500"><span className="w-3 h-3 rounded-sm bg-[#E67E22] inline-block" />Demand</div>
            <div className="flex items-center gap-1.5 text-xs text-gray-500"><span className="w-3 h-3 rounded-sm bg-[#2C3E50] inline-block" />Supply</div>
          </div>
        </div>
      </div>
      <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5">
        <h3 className="font-bold text-gray-900 mb-4">Order Volume Trend</h3>
        <ResponsiveContainer width="100%" height={160}>
          <LineChart data={ORDER_TREND} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
            <XAxis dataKey="month" tick={{ fontSize: 11, fill: "#94a3b8" }} />
            <YAxis tick={{ fontSize: 11, fill: "#94a3b8" }} />
            <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8 }} />
            <Line type="monotone" dataKey="orders" stroke="#2C3E50" strokeWidth={2.5} dot={{ fill: "#2C3E50", r: 4 }} activeDot={{ r: 6 }} />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
