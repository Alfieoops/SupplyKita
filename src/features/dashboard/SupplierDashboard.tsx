import { useMemo } from "react";
import { Package, FileText, AlertTriangle, TrendingUp } from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";
import type { User, Material, Order } from "@/types/domain";
import { fmt } from "@/lib/format";
import { getSupplierOrderView } from "@/features/orders/supplierOrderView";
import { OrderStatusBadge } from "@/components/badges";
import { KPICard } from "@/components/KPICard";

export function SupplierDashboard({ orders, materials, user, setPage }: { orders: Order[]; materials: Material[]; user: User; setPage: (p: string) => void }) {
  const supplierMaterials = materials.filter(material =>
    material.supplierId === user.id || (!material.supplierId && material.supplier === user.company)
  );
  const supplierOrders = getSupplierOrderView(orders, materials, user);
  const lowStock = supplierMaterials.filter(m => m.status === "Low" || m.status === "Out of stock");
  const catData = useMemo(() => {
    const map: Record<string, number> = {};
    supplierMaterials.forEach(m => { map[m.category] = (map[m.category] || 0) + m.qty; });
    return Object.entries(map).map(([name, qty]) => ({ name, qty })).sort((a, b) => b.qty - a.qty).slice(0, 7);
  }, [supplierMaterials]);
  return (
    <div className="space-y-5">
      {lowStock.length > 0 && (
        <div className="bg-orange-50 border border-orange-200 rounded-xl px-5 py-3.5 flex items-start gap-3">
          <AlertTriangle size={18} className="text-orange-500 flex-shrink-0 mt-0.5" />
          <div className="flex-1">
            <p className="text-sm font-bold text-orange-800">Low-Stock Alert — {lowStock.length} material{lowStock.length > 1 ? "s" : ""} need attention</p>
            <p className="text-xs text-orange-600 mt-0.5">{lowStock.map(m => m.name).join(", ")}</p>
          </div>
          <button onClick={() => setPage("s-inventory")} className="text-xs font-bold text-orange-600 hover:text-orange-800 flex-shrink-0">Manage Stock →</button>
        </div>
      )}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <KPICard label="Total Materials" value={supplierMaterials.length} icon={<Package size={20} className="text-[#2C3E50]" />} bg="bg-slate-100" />
        <KPICard label="Low-Stock Alerts" value={lowStock.length} icon={<AlertTriangle size={20} className="text-orange-600" />} bg="bg-orange-50" sub="Requires restock" />
        <KPICard label="Pending Orders" value={supplierOrders.filter(o => o.status === "Pending").length} icon={<FileText size={20} className="text-[#E67E22]" />} bg="bg-orange-50" />
        <KPICard label="Monthly Revenue" value="RM 18,420" icon={<TrendingUp size={20} className="text-green-600" />} bg="bg-green-50" trend="12% vs last month" />
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-5">
        <div className="lg:col-span-3 bg-white rounded-xl border border-gray-100 shadow-sm">
          <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
            <h3 className="font-bold text-gray-900">Recent Orders</h3>
            <button onClick={() => setPage("s-fulfillment")} className="text-xs text-[#2C3E50] font-bold hover:underline">View all →</button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead><tr className="bg-gray-50/60 border-b border-gray-100">
                {["Order ID", "Contractor", "Total", "Status"].map(h => <th key={h} className="text-left text-xs text-gray-500 font-bold px-5 py-3 uppercase tracking-wide">{h}</th>)}
              </tr></thead>
              <tbody className="divide-y divide-gray-50">
                {supplierOrders.slice(0, 5).map(o => (
                  <tr key={o.id} className="hover:bg-gray-50/50">
                    <td className="px-5 py-3.5 font-mono text-xs text-gray-500">#{o.id}</td>
                    <td className="px-5 py-3.5 font-medium text-gray-900">{o.contractor}</td>
                    <td className="px-5 py-3.5 font-semibold text-gray-900">{fmt(o.total)}</td>
                    <td className="px-5 py-3.5"><OrderStatusBadge status={o.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
        <div className="lg:col-span-2 bg-white rounded-xl border border-gray-100 shadow-sm p-5">
          <h3 className="font-bold text-gray-900 mb-4">Stock by Category</h3>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={catData} margin={{ top: 0, right: 0, left: -20, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
              <XAxis dataKey="name" tick={{ fontSize: 9, fill: "#94a3b8" }} />
              <YAxis tick={{ fontSize: 10, fill: "#94a3b8" }} />
              <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8 }} />
              <Bar dataKey="qty" fill="#2C3E50" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
