import { useState } from "react";
import { CheckCircle, Eye, Receipt, CalendarClock } from "lucide-react";
import { Button } from "@/app/components/ui/button";
import type { User, Order } from "@/types/domain";
import { fmt } from "@/lib/format";
import { PaymentStatusBadge } from "@/components/badges";
import { KPICard } from "@/components/KPICard";
import { InvoiceModal } from "@/features/invoices/InvoiceModal";

// Invoices page (supplier and contractor). Shows totals (invoices, paid, outstanding) and a table of the
// user's invoices; clicking one opens the printable invoice.
export function InvoicesPage({ orders, user, setPage }: { orders: Order[]; user: User; setPage: (p: string) => void }) {
  const invoices = orders.filter(order => (user.role === "contractor" ? order.contractorId : order.supplierId) === user.id);
  const [selected, setSelected] = useState<Order | null>(null);
  const paidTotal = invoices.filter(order => order.paymentStatus === "Paid").reduce((sum, order) => sum + order.total, 0);
  const outstandingTotal = invoices.filter(order => order.paymentStatus !== "Paid" && order.status !== "Cancelled").reduce((sum, order) => sum + order.total, 0);
  // Payments are handled where their checks live: the Fulfillment Hub (supplier) or My Orders (contractor).
  const needsAction = (o: Order) => o.status !== "Cancelled" && (user.role === "supplier"
    ? o.paymentStatus === "Pending verification" || (o.paymentMethod === "Credit Terms (30 days)" && o.paymentStatus === "Unpaid")
    : o.paymentMethod === "Bank Transfer" && o.paymentStatus === "Unpaid");

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <KPICard label="Total Invoices" value={invoices.length} icon={<Receipt size={20} className="text-primary" />} bg="bg-slate-100" />
        <KPICard label="Paid Value" value={fmt(paidTotal)} icon={<CheckCircle size={20} className="text-green-600" />} bg="bg-green-50" />
        <KPICard label="Outstanding" value={fmt(outstandingTotal)} icon={<CalendarClock size={20} className="text-amber-600" />} bg="bg-amber-50" />
      </div>
      <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
          <div>
            <h3 className="font-bold text-gray-900">{user.role === "supplier" ? "Sales Invoices" : "Purchase Invoices"}</h3>
            <p className="text-xs text-gray-500 mt-0.5">Generated from your orders</p>
          </div>
          <span className="text-xs font-semibold text-gray-500">{invoices.length} documents</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-100 text-xs text-gray-500">
                <th className="text-left px-5 py-3 font-bold">INVOICE</th>
                <th className="text-left px-5 py-3 font-bold">{user.role === "supplier" ? "CONTRACTOR" : "PROJECT / PO"}</th>
                <th className="text-left px-5 py-3 font-bold">PAYMENT</th>
                <th className="text-right px-5 py-3 font-bold">AMOUNT</th>
                <th className="text-right px-5 py-3 font-bold">ACTION</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {invoices.map(order => (
                <tr key={order.id} className={`hover:bg-gray-50/70 ${order.status === "Cancelled" ? "opacity-50" : ""}`}>
                  <td className="px-5 py-4">
                    <p className="font-mono text-xs font-bold text-gray-900">{order.invoiceNo || `INV-${order.id}`}</p>
                    <p className="text-xs text-gray-400 mt-1">{order.date} · #{order.id}{order.status === "Cancelled" ? " · cancelled" : ""}</p>
                  </td>
                  <td className="px-5 py-4">
                    <p className="font-semibold text-gray-800">{user.role === "supplier" ? order.contractor : order.supplierName || "Supplier order"}</p>
                    {user.role === "contractor" && <p className="text-xs text-gray-500 mt-1">{order.projectName || "General procurement"}</p>}
                    <p className="text-xs text-gray-400 mt-1">{order.purchaseOrderNo || "No PO reference"}</p>
                  </td>
                  <td className="px-5 py-4">
                    <PaymentStatusBadge status={order.paymentStatus} />
                    <p className="text-xs text-gray-400 mt-1">{order.paymentMethod || "Bank Transfer"}</p>
                  </td>
                  <td className="px-5 py-4 text-right font-bold text-gray-900">{fmt(order.total)}</td>
                  <td className="px-5 py-4">
                    <div className="flex justify-end gap-2">
                      {needsAction(order) && (
                        <Button variant="outline" size="sm" onClick={() => setPage(user.role === "supplier" ? "s-fulfillment" : "c-orders")}>
                          {user.role === "supplier" ? "Review payment" : "Upload slip"}
                        </Button>
                      )}
                      <Button size="sm" onClick={() => setSelected(order)}><Eye size={14} />View</Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      {selected && (
        <InvoiceModal order={orders.find(order => order.id === selected.id) || selected} onClose={() => setSelected(null)} />
      )}
    </div>
  );
}
