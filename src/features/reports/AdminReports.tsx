import type { OrderStatus, Order } from "@/types/domain";
import { fmt } from "@/lib/format";

export function AdminReports({ orders }: { orders: Order[] }) {
  const topMaterials = [
    { name: "Portland Cement 50kg", orders: 42, revenue: 81900 },
    { name: "Zinc Roofing Sheet", orders: 28, revenue: 117600 },
    { name: "Marine Plywood 18mm", orders: 21, revenue: 187740 },
    { name: "Steel Rebar 12mm", orders: 19, revenue: 53200 },
    { name: "Gypsum Board 9mm", orders: 15, revenue: 31500 },
  ];
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {(["Pending","Processing","Shipped","Delivered"] as OrderStatus[]).map(s => {
          const count = orders.filter(o => o.status === s).length;
          const colors: Record<OrderStatus, string> = { Pending: "text-orange-600 bg-orange-50", Processing: "text-blue-600 bg-blue-50", Shipped: "text-purple-600 bg-purple-50", Delivered: "text-green-600 bg-green-50", Cancelled: "text-red-600 bg-red-50" };
          return (
            <div key={s} className={`rounded-xl p-4 ${colors[s].split(" ")[1]} border border-gray-100`}>
              <p className={`text-2xl font-extrabold ${colors[s].split(" ")[0]}`}>{count}</p>
              <p className="text-sm text-gray-700 mt-1 font-semibold">{s}</p>
              <p className="text-xs text-gray-400 mt-0.5">{Math.round((count / orders.length) * 100)}% of total</p>
            </div>
          );
        })}
      </div>
      <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5">
        <h3 className="font-bold text-gray-900 mb-4">Top Materials by Revenue</h3>
        <div className="space-y-3.5">
          {topMaterials.map((m, i) => (
            <div key={m.name} className="flex items-center gap-3">
              <span className="w-6 h-6 rounded-full bg-[#2C3E50] text-white text-xs font-extrabold flex items-center justify-center flex-shrink-0">{i + 1}</span>
              <div className="flex-1 min-w-0">
                <div className="flex justify-between mb-1"><span className="text-sm font-semibold text-gray-800 truncate">{m.name}</span><span className="text-xs text-gray-400 ml-2 flex-shrink-0">{m.orders} orders</span></div>
                <div className="h-1.5 bg-gray-100 rounded-full overflow-hidden"><div className="h-full bg-[#F1C40F] rounded-full" style={{ width: `${(m.orders / 42) * 100}%` }} /></div>
              </div>
              <span className="text-sm font-bold text-gray-900 flex-shrink-0">{fmt(m.revenue)}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
