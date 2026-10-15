import { X, Box, Receipt } from "lucide-react";
import { Button } from "@/app/components/ui/button";
import type { User, Material, Order, Project } from "@/types/domain";
import { fmt } from "@/lib/format";
import { PaymentStatusBadge } from "@/components/badges";

// Built only from the order's own snapshot, so it shows the parties as they were when ordered.
export function InvoiceModal({ order, onClose }: { order: Order; onClose: () => void }) {
  const invoiceNo = order.invoiceNo || "INV-" + order.id;
  const doNo = "DO-" + order.id;
  const today = new Date().toLocaleDateString("en-MY", { day: "2-digit", month: "long", year: "numeric" });
  return (
    <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
      <div role="dialog" aria-label="Digital Invoice & Delivery Order" className="bg-white rounded-2xl shadow-2xl w-full max-w-xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
          <div className="flex items-center gap-2"><Receipt size={18} className="text-[#2C3E50]" /><span className="font-bold text-gray-900">Digital Invoice &amp; Delivery Order</span></div>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600"><X size={18} /></button>
        </div>
        <div className="p-6 space-y-5">
          <div className="flex justify-between items-start">
            <div>
              <div className="flex items-center gap-2 mb-2">
                <div className="w-7 h-7 bg-[#2C3E50] rounded-lg flex items-center justify-center"><Box size={14} className="text-white" /></div>
                <span className="font-bold text-[#2C3E50] text-lg">SupplyKita</span>
              </div>
              <p className="text-xs text-gray-500">B2B Material Procurement Platform</p>
            </div>
            <div className="text-right">
              <p className="text-sm font-bold text-gray-900">{invoiceNo}</p>
              <p className="text-xs text-gray-500">DO: {doNo}</p>
              <p className="text-xs text-gray-500">Date: {order.date || today}</p>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4 p-4 bg-gray-50 rounded-xl text-sm">
            <div>
              <p className="text-xs font-bold text-gray-500 uppercase mb-1.5">Supplier</p>
              <p className="font-semibold text-gray-900">{order.supplierName}</p>
              <p className="text-gray-500 text-xs">{order.supplierPhone || ""}</p>
              <p className="text-gray-500 text-xs">SSM: {order.supplierSsm || "—"}</p>
            </div>
            <div>
              <p className="text-xs font-bold text-gray-500 uppercase mb-1.5">Bill To</p>
              <p className="font-semibold text-gray-900">{order.contractor}</p>
              {order.contractorPhone && <p className="text-gray-500 text-xs">{order.contractorPhone}</p>}
              <p className="text-gray-500 text-xs">Order: #{order.id}</p>
              {order.purchaseOrderNo && <p className="text-gray-500 text-xs">PO: {order.purchaseOrderNo}</p>}
              {order.projectName && <p className="text-gray-500 text-xs">Project: {order.projectName}</p>}
            </div>
          </div>
          <table className="w-full text-sm">
            <thead><tr className="border-b-2 border-gray-200">
              <th className="text-left text-xs font-bold text-gray-500 pb-2">ITEM</th>
              <th className="text-right text-xs font-bold text-gray-500 pb-2">QTY</th>
              <th className="text-right text-xs font-bold text-gray-500 pb-2">UNIT PRICE</th>
              <th className="text-right text-xs font-bold text-gray-500 pb-2">AMOUNT</th>
            </tr></thead>
            <tbody className="divide-y divide-gray-50">
              {order.items.map((item, i) => (
                <tr key={i}>
                  <td className="py-2 text-gray-800">{item.name}</td>
                  <td className="py-2 text-right text-gray-600">{item.qty} {item.unit}</td>
                  <td className="py-2 text-right text-gray-600">{fmt(item.price)}</td>
                  <td className="py-2 text-right font-medium text-gray-900">{fmt(item.qty * item.price)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot><tr><td colSpan={3} className="pt-2 text-right text-gray-500">Delivery fee</td><td className="pt-2 text-right text-gray-600">{fmt(order.deliveryFee ?? 0)}</td></tr><tr className="border-t-2 border-gray-200">
              <td colSpan={3} className="pt-3 text-right font-bold text-gray-900">TOTAL</td>
              <td className="pt-3 text-right font-bold text-[#2C3E50] text-lg">{fmt(order.total)}</td>
            </tr></tfoot>
          </table>
          <div className="grid grid-cols-2 gap-4 p-4 bg-gray-50 rounded-xl text-xs">
            <div>
              <p className="font-bold text-gray-500 uppercase mb-1">Payment</p>
              <p className="font-semibold text-gray-900">{order.paymentMethod || "Bank Transfer"}</p>
              {order.dueDate && <p className="text-gray-500 mt-0.5">Due {order.dueDate}</p>}
            </div>
            <div className="text-right">
              <p className="font-bold text-gray-500 uppercase mb-1">Status</p>
              <PaymentStatusBadge status={order.paymentStatus} />
            </div>
          </div>
          {order.driverName && (
            <div className="grid grid-cols-2 gap-4 p-4 bg-gray-50 rounded-xl text-xs">
              <div><p className="font-bold text-gray-500 uppercase mb-1">Delivery</p><p className="text-gray-900">{order.deliveryDate}{order.eta ? ` · ${order.eta}` : ""}</p><p className="text-gray-500">{order.deliveryAddress}</p></div>
              <div className="text-right"><p className="font-bold text-gray-500 uppercase mb-1">Driver / Vehicle</p><p className="text-gray-900">{order.driverName} · {order.driverPhone}</p><p className="text-gray-500">{order.vehicleNo}</p></div>
            </div>
          )}
          {order.status === "Cancelled" && <p className="text-xs font-bold text-red-600 text-center">This order was cancelled{order.cancelReason ? `: ${order.cancelReason}` : ""}.</p>}
          <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 text-xs text-amber-800">
            <p className="font-semibold mb-1">Delivery Order Terms</p>
            <p>Goods are to be inspected upon delivery. Any discrepancies must be reported within 24 hours. This document serves as both Invoice and Delivery Order.</p>
          </div>
          <Button onClick={() => window.print()} className="w-full py-3 h-auto rounded-xl font-bold">
            <Receipt size={16} />Print / Download Invoice &amp; DO
          </Button>
        </div>
      </div>
    </div>
  );
}
