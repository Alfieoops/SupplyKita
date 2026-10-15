import { useState } from "react";
import { X, Eye, Receipt, Folder } from "lucide-react";
import { Select } from "@/app/components/ui/select";
import type { OrderStatus, User, Material, Order } from "@/types/domain";
import { fmt } from "@/lib/format";
import { getSupplierOrderView } from "@/features/orders/supplierOrderView";
import { OrderStatusBadge } from "@/components/badges";
import { InvoiceModal } from "@/features/invoices/InvoiceModal";

export function SupplierFulfillment({ orders, materials, setOrders, currentUser }: { orders: Order[]; materials: Material[]; setOrders: (o: Order[]) => void; currentUser: User }) {
  const [sel, setSel] = useState<Order | null>(null);
  const [showInvoice, setShowInvoice] = useState(false);
  const supplierOrders = getSupplierOrderView(orders, materials, currentUser);
  const STATUS: OrderStatus[] = ["Pending", "Processing", "Shipped", "Delivered"];
  function upd(id: string, status: OrderStatus) {
    setOrders(orders.map(o => o.id === id ? { ...o, status } : o));
    setSel(prev => prev?.id === id ? { ...prev, status } : prev);
  }
  return (
    <div className="grid grid-cols-1 lg:grid-cols-5 gap-5">
      <div className="lg:col-span-3 bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
          <h3 className="font-bold text-gray-900">Incoming Orders ({supplierOrders.length})</h3>
          <div className="flex gap-1.5">
            {(["Pending","Processing","Shipped"] as OrderStatus[]).map(s => (
              <span key={s} className="text-xs font-semibold px-2 py-0.5 rounded-full bg-gray-100 text-gray-500">{s}: {supplierOrders.filter(o => o.status === s).length}</span>
            ))}
          </div>
        </div>
        <div className="divide-y divide-gray-50">
          {supplierOrders.map(o => (
            <button key={o.id} onClick={() => setSel(o)} className={`w-full text-left px-5 py-4 hover:bg-gray-50/70 transition-colors ${sel?.id === o.id ? "bg-yellow-50/60 border-l-2 border-[#F1C40F]" : ""}`}>
              <div className="flex items-center justify-between mb-1">
                <span className="font-mono text-xs font-bold text-gray-500">#{o.id}</span>
                <OrderStatusBadge status={o.status} />
              </div>
              <p className="text-sm font-bold text-gray-900">{o.contractor}</p>
              <div className="flex justify-between items-center mt-1">
                <span className="text-xs text-gray-400">{o.items.length} item{o.items.length > 1 ? "s" : ""} · {o.date}</span>
                <span className="text-sm font-bold text-gray-900">{fmt(o.total)}</span>
              </div>
            </button>
          ))}
        </div>
      </div>
      <div className="lg:col-span-2 space-y-4">
        {sel ? (
          <div className="bg-white rounded-xl border border-gray-100 shadow-sm">
            <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
              <h3 className="font-bold text-gray-900">#{sel.id}</h3>
              <button onClick={() => setSel(null)} className="text-gray-400 hover:text-gray-600"><X size={16} /></button>
            </div>
            <div className="p-5 space-y-5">
              <div>
                <p className="text-xs font-bold text-gray-400 uppercase tracking-wide mb-2">Buyer</p>
                <p className="text-sm font-bold text-gray-900">{sel.contractor}</p>
                {sel.projectName && <p className="text-xs text-gray-500 mt-0.5 flex items-center gap-1"><Folder size={11} />{sel.projectName}</p>}
              </div>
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
              <div>
                <p className="text-xs font-bold text-gray-400 uppercase tracking-wide mb-2">Update Status</p>
                <div className="grid grid-cols-2 gap-2">
                  {STATUS.map(s => (
                    <button key={s} onClick={() => upd(sel.id, s)}
                      className={`py-2 text-xs font-bold rounded-xl border-2 transition-all ${sel.status === s ? "border-[#F1C40F] bg-[#F1C40F]/15 text-[#1a252f]" : "border-gray-200 text-gray-600 hover:border-gray-300"}`}>
                      {s}
                    </button>
                  ))}
                </div>
              </div>
              <button onClick={() => setShowInvoice(true)} className="w-full py-2.5 bg-[#2C3E50] hover:bg-[#243342] text-white text-sm font-bold rounded-xl flex items-center justify-center gap-2">
                <Receipt size={15} />Generate Digital Invoice &amp; DO
              </button>
            </div>
          </div>
        ) : (
          <div className="bg-white rounded-xl border border-gray-100 shadow-sm flex items-center justify-center h-64">
            <div className="text-center text-gray-400"><Eye size={28} className="mx-auto mb-2 opacity-40" /><p className="text-sm">Select an order to manage</p></div>
          </div>
        )}
      </div>
      {showInvoice && sel && <InvoiceModal order={sel} supplier={currentUser} onClose={() => setShowInvoice(false)} />}
    </div>
  );
}
