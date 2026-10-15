import { useState } from "react";
import { FileText, X, CheckCircle, Truck, Building2, ShoppingBag, Eye, Star, Folder, XCircle } from "lucide-react";
import { Select } from "@/app/components/ui/select";
import type { OrderStatus, User, Material, Order, Project } from "@/types/domain";
import { fmt } from "@/lib/format";
import { getStockStatus } from "@/lib/stock";
import { OrderStatusBadge, PaymentStatusBadge } from "@/components/badges";

export function ContractorOrders({ orders, user, materials, setMaterials, projects, setProjects, setOrders, onRate }: { orders: Order[]; user: User; materials: Material[]; setMaterials: (materials: Material[]) => void; projects: Project[]; setProjects: (projects: Project[]) => void; setOrders: (o: Order[]) => void; onRate: (id: string) => void }) {
  const myOrders = orders.filter(o => o.contractorId === user.id);
  const [sel, setSel] = useState<Order | null>(null);
  const STEPS: OrderStatus[] = ["Pending", "Processing", "Shipped", "Delivered"];
  const STEP_ICONS = [FileText, CheckCircle, Truck, Star];
  function cancelOrder(order: Order) {
    if (order.status !== "Pending" || !confirm(`Cancel order #${order.id}? Reserved stock will be returned to the supplier.`)) return;
    const restored = new Map<string, number>();
    order.items.forEach(item => {
      if (item.materialId) restored.set(item.materialId, (restored.get(item.materialId) || 0) + item.qty);
    });
    setMaterials(materials.map(material => {
      const restoredQty = restored.get(material.id);
      if (!restoredQty) return material;
      const qty = material.qty + restoredQty;
      return { ...material, qty, status: getStockStatus(qty, material.minStock) };
    }));
    if (order.projectId) {
      setProjects(projects.map(project => project.id === order.projectId ? {
        ...project,
        spent: Math.max(0, project.spent - order.total),
        ordersCount: Math.max(0, project.ordersCount - 1),
      } : project));
    }
    setOrders(orders.map(item => item.id === order.id ? { ...item, status: "Cancelled" } : item));
    setSel({ ...order, status: "Cancelled" });
  }
  return (
    <div className="grid grid-cols-1 lg:grid-cols-5 gap-5">
      <div className="lg:col-span-3 bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-gray-100"><h3 className="font-bold text-gray-900">My Orders ({myOrders.length})</h3></div>
        {myOrders.length === 0 ? (
          <div className="p-12 text-center text-gray-400"><ShoppingBag size={36} className="mx-auto mb-3 opacity-40" /><p className="text-sm">No orders yet</p></div>
        ) : (
          <div className="divide-y divide-gray-50">
            {myOrders.map(o => (
              <button key={o.id} onClick={() => setSel(o)} className={`w-full text-left px-5 py-4 hover:bg-gray-50/70 transition-colors ${sel?.id === o.id ? "bg-yellow-50/60 border-l-2 border-[#F1C40F]" : ""}`}>
                <div className="flex items-center justify-between mb-1">
                  <span className="font-mono text-xs font-bold text-gray-500">#{o.id}</span>
                  <OrderStatusBadge status={o.status} />
                </div>
                <p className="text-sm font-bold text-gray-900">{o.items[0]?.name}{o.items.length > 1 ? ` +${o.items.length - 1} more` : ""}</p>
                {o.supplierName && <p className="text-xs text-gray-500 mt-0.5 flex items-center gap-1"><Building2 size={10} />{o.supplierName}</p>}
                {o.projectName && <p className="text-xs text-gray-400 mt-0.5 flex items-center gap-1"><Folder size={10} />{o.projectName}</p>}
                <div className="flex justify-between mt-1"><span className="text-xs text-gray-400">{o.date}</span><span className="text-sm font-bold text-gray-900">{fmt(o.total)}</span></div>
              </button>
            ))}
          </div>
        )}
      </div>
      <div className="lg:col-span-2">
        {sel ? (
          <div className="bg-white rounded-xl border border-gray-100 shadow-sm">
            <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
              <h3 className="font-bold text-gray-900">#{sel.id}</h3>
              <button onClick={() => setSel(null)} className="text-gray-400 hover:text-gray-600"><X size={16} /></button>
            </div>
            <div className="p-5 space-y-5">
              <div className="flex items-center justify-between bg-gray-50 rounded-xl p-3">
                <div>
                  <p className="text-xs font-bold text-gray-800">{sel.supplierName || "Supplier order"}</p>
                  <p className="text-[11px] text-gray-400 mt-0.5">Procurement {sel.procurementId || sel.id}</p>
                </div>
                <PaymentStatusBadge status={sel.paymentStatus} />
              </div>
              {sel.status === "Cancelled" ? (
                <div className="flex items-start gap-2 bg-red-50 border border-red-100 rounded-xl p-3 text-sm text-red-700">
                  <XCircle size={16} className="mt-0.5 flex-shrink-0" />
                  <div><p className="font-bold">Order cancelled</p><p className="text-xs mt-0.5">Reserved inventory has been returned to the supplier.</p></div>
                </div>
              ) : <div>
                <p className="text-xs font-bold text-gray-400 uppercase tracking-wide mb-3">Delivery Tracking</p>
                <div className="relative">
                  <div className="absolute top-4 left-4 right-4 h-0.5 bg-gray-200 z-0" />
                  <div className="relative flex justify-between z-10">
                    {STEPS.map((s, i) => {
                      const Icon = STEP_ICONS[i];
                      const active = STEPS.indexOf(sel.status) >= i;
                      return (
                        <div key={s} className="flex flex-col items-center gap-1.5">
                          <div className={`w-8 h-8 rounded-full border-2 flex items-center justify-center transition-all ${active ? "bg-[#2C3E50] border-[#2C3E50] text-white" : "bg-white border-gray-200 text-gray-400"}`}><Icon size={14} /></div>
                          <span className={`text-[10px] font-bold ${active ? "text-[#2C3E50]" : "text-gray-300"}`}>{s}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>}
              <div>
                <p className="text-xs font-bold text-gray-400 uppercase tracking-wide mb-2">Items</p>
                {sel.items.map((item, i) => (
                  <div key={i} className="flex justify-between text-sm mb-1.5">
                    <span className="text-gray-700">{item.name} <span className="text-gray-400">x{item.qty}</span></span>
                    <span className="font-semibold">{fmt(item.qty * item.price)}</span>
                  </div>
                ))}
                <div className="flex justify-between font-bold mt-2 pt-2 border-t border-gray-100 text-sm">
                  <span>Total</span><span className="text-[#2C3E50]">{fmt(sel.total)}</span>
                </div>
              </div>
              {sel.status === "Delivered" && !sel.rated && (
                <button onClick={() => onRate(sel.id)} className="w-full py-2.5 bg-amber-400 hover:bg-amber-500 text-[#1a252f] font-bold rounded-xl text-sm flex items-center justify-center gap-2 transition-colors">
                  <Star size={15} />Rate This Supplier
                </button>
              )}
              {sel.status === "Pending" && (
                <button onClick={() => cancelOrder(sel)} className="w-full py-2.5 border-2 border-red-100 text-red-600 hover:bg-red-50 font-bold rounded-xl text-sm flex items-center justify-center gap-2 transition-colors">
                  <XCircle size={15} />Cancel Order
                </button>
              )}
              {sel.rated && (
                <div className="flex items-center gap-2 text-sm text-gray-500 bg-gray-50 rounded-xl p-3">
                  <Star size={15} className="text-amber-400 fill-amber-400" /><span>You have rated this order. Thank you!</span>
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="bg-white rounded-xl border border-gray-100 shadow-sm flex items-center justify-center h-64">
            <div className="text-center text-gray-400"><Eye size={28} className="mx-auto mb-2 opacity-40" /><p className="text-sm">Select an order to track</p></div>
          </div>
        )}
      </div>
    </div>
  );
}
