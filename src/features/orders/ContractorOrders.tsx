import { useEffect, useState } from "react";
import { FileText, X, CheckCircle, Truck, Building2, ShoppingBag, Eye, Star, Folder, XCircle, Package, RotateCcw } from "lucide-react";
import { Select } from "@/app/components/ui/select";
import type { OrderStatus, User, Order } from "@/types/domain";
import { fmt } from "@/lib/format";
import { OrderStatusBadge, PaymentStatusBadge } from "@/components/badges";

export interface ContractorOrderActions {
  cancel(id: string): Promise<void>;
  confirmDelivery(id: string): Promise<void>;
  uploadSlip(id: string, file: File): Promise<void>;
}

// My Orders page (contractor). Left: list of the contractor's orders. Right: the selected order's progress
// tracker, delivery details, payment slip upload, cancel / confirm delivery buttons and chat thread.
export function ContractorOrders({ orders, user, actions, onRate, initialOrderId, renderThread, onOrderAgain }: {
  orders: Order[]; user: User; actions: ContractorOrderActions; onRate: (id: string) => void; initialOrderId?: string;
  renderThread?: (order: Order) => React.ReactNode;
  onOrderAgain?: (order: Order) => void;  // V2: copy this order's items into the cart
}) {
  const myOrders = orders.filter(o => o.contractorId === user.id);
  const [selId, setSelId] = useState<string | null>(initialOrderId ?? null);
  useEffect(() => { if (initialOrderId) setSelId(initialOrderId); }, [initialOrderId]);
  const sel = myOrders.find(o => o.id === selId) ?? null;
  // Clicking an order in the list selects it and clears any old error message.
  const setSel = (o: Order | null) => { setSelId(o?.id ?? null); setError(""); };
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const STEPS: OrderStatus[] = ["Pending", "Processing", "Shipped", "Delivered"];
  const STEP_ICONS = [FileText, CheckCircle, Truck, Star];
  // When the order reached a step of the progress tracker (from its status history), if it has.
  const reachedAt = (o: Order, step: OrderStatus) => o.history?.find(h => h.status === step)?.at;
  // Formats a date as e.g. "4 Nov" in Malaysian time.
  const shortDate = (ts: string) => new Date(ts).toLocaleDateString("en-MY", { timeZone: "Asia/Kuching", day: "numeric", month: "short" });
  // Runs a button's action: disables the buttons while it works and shows any error; true if it worked.
  async function run(action: () => Promise<void>): Promise<boolean> {
    setBusy(true); setError("");
    try { await action(); return true; }
    catch (e) { setError(e instanceof Error ? e.message : "That didn't work. Please try again."); return false; }
    finally { setBusy(false); }
  }
  // "Cancel Order" button: only for Pending orders, and asks "are you sure?" first.
  function cancelOrder(order: Order) {
    if (order.status !== "Pending" || !confirm(`Cancel order #${order.id}?`)) return;
    run(() => actions.cancel(order.id));
  }
  // "Confirm Delivery" button: marks a Shipped order as Delivered, then opens the rating pop-up.
  async function confirmDelivery(order: Order) {
    if (await run(() => actions.confirmDelivery(order.id))) onRate(order.id);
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
                  <OrderStatusBadge status={o.status} pickup={o.fulfilment === "Pickup"} />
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
          <div data-testid="order-detail" className="bg-white rounded-xl border border-gray-100 shadow-sm">
            <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
              <div className="flex items-center gap-2"><h3 className="font-bold text-gray-900">#{sel.id}</h3><OrderStatusBadge status={sel.status} pickup={sel.fulfilment === "Pickup"} /></div>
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
                  <div><p className="font-bold">Order cancelled</p>{sel.cancelReason && <p className="text-xs mt-0.5">Reason: {sel.cancelReason}</p>}</div>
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
                          <span className={`text-[10px] font-bold ${active ? "text-[#2C3E50]" : "text-gray-300"}`}>{sel.fulfilment === "Pickup" ? { Shipped: "Ready", Delivered: "Collected" }[s as string] ?? s : s}</span>
                          <span className="text-[10px] text-gray-400 h-3">{reachedAt(sel, s) ? shortDate(reachedAt(sel, s)!) : ""}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>}
              {sel.fulfilment === "Pickup" && sel.status !== "Cancelled" && (
                <div data-testid="pickup-details" className="bg-slate-50 rounded-xl p-3 text-sm">
                  <p className="text-xs font-bold text-gray-500 uppercase tracking-wide flex items-center gap-1.5"><Package size={12} />Self-pickup</p>
                  <p className="text-gray-700 mt-1">{sel.status === "Shipped" ? `Ready to collect from ${sel.supplierName} since ${sel.deliveryDate}.` : sel.status === "Delivered" ? "Collected." : `${sel.supplierName} will tell you when it's ready to collect.`}</p>
                </div>
              )}
              {(sel.status === "Shipped" || sel.status === "Delivered") && sel.driverName && (
                <div data-testid="delivery-details" className="bg-slate-50 rounded-xl p-3 text-sm space-y-1">
                  <p className="text-xs font-bold text-gray-500 uppercase tracking-wide flex items-center gap-1.5"><Truck size={12} />Delivery</p>
                  <p className="text-gray-700">Scheduled {sel.deliveryDate}{sel.eta ? ` · ETA ${sel.eta}` : ""}</p>
                  <p className="text-gray-700">Driver {sel.driverName} · <a href={`tel:${(sel.driverPhone ?? "").replace(/[^\d+]/g, "")}`} className="text-[#2C3E50] font-semibold hover:underline">{sel.driverPhone}</a></p>
                  <p className="text-gray-700">Vehicle {sel.vehicleNo}</p>
                </div>
              )}
              {sel.status !== "Cancelled" && sel.paymentMethod === "Bank Transfer" && sel.paymentStatus === "Unpaid" && (
                <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 space-y-2">
                  <p className="text-sm font-bold text-amber-900">Upload your bank transfer slip</p>
                  {sel.paymentRejectReason && <p className="text-xs text-red-600">Previous slip rejected: {sel.paymentRejectReason}</p>}
                  <input type="file" accept="application/pdf,image/jpeg,image/png" aria-label="Transfer slip" disabled={busy}
                    onChange={e => { const f = e.target.files?.[0]; if (f) run(() => actions.uploadSlip(sel.id, f)); e.target.value = ""; }}
                    className="w-full text-xs text-gray-600 file:mr-3 file:px-3 file:py-1.5 file:rounded-lg file:border-0 file:bg-white file:text-xs file:font-semibold" />
                  <p className="text-xs text-amber-700">PDF, JPG or PNG · max 5 MB. The supplier verifies it before accepting the order.</p>
                </div>
              )}
              {sel.paymentStatus === "Pending verification" && <p className="text-xs text-amber-700 bg-amber-50 rounded-xl p-3">Slip received. Waiting for the supplier to verify your payment.</p>}
              <div>
                <p className="text-xs font-bold text-gray-400 uppercase tracking-wide mb-2">Items</p>
                {sel.items.map((item, i) => (
                  <div key={i} className="flex justify-between text-sm mb-1.5">
                    <span className="text-gray-700">{item.name} <span className="text-gray-400">x{item.qty}</span></span>
                    <span className="font-semibold">{fmt(item.qty * item.price)}</span>
                  </div>
                ))}
                <div className="flex justify-between text-sm text-gray-500"><span>{sel.fulfilment === "Pickup" ? "Self-pickup" : "Delivery fee"}</span><span>{fmt(sel.deliveryFee ?? 0)}</span></div>
                <div className="flex justify-between font-bold mt-2 pt-2 border-t border-gray-100 text-sm">
                  <span>Total</span><span className="text-[#2C3E50]">{fmt(sel.total)}</span>
                </div>
              </div>
              {sel.status === "Shipped" && (
                <button disabled={busy} onClick={() => confirmDelivery(sel)} className="w-full py-2.5 bg-[#2C3E50] hover:bg-[#243342] text-white font-bold rounded-xl text-sm flex items-center justify-center gap-2 disabled:opacity-50">
                  <CheckCircle size={15} />{sel.fulfilment === "Pickup" ? "Confirm collected" : "Confirm delivery received"}
                </button>
              )}
              {onOrderAgain && (
                <button onClick={() => onOrderAgain(sel)} className="w-full py-2 border border-gray-200 text-gray-700 hover:bg-gray-50 font-bold rounded-xl text-sm flex items-center justify-center gap-2">
                  <RotateCcw size={14} />Order again
                </button>
              )}
              {error && <div className="flex items-center gap-2 text-red-600 text-sm bg-red-50 px-3 py-2 rounded-xl border border-red-100"><XCircle size={14} />{error}</div>}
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
              {renderThread?.(sel)}
              {sel.rated && (
                <div className="flex items-center gap-2 text-sm text-gray-500 bg-gray-50 rounded-xl p-3">
                  <Star size={15} className="text-amber-400 fill-amber-400" /><span>You rated this order {"★".repeat(sel.rating?.score ?? 0)}. Thank you!</span>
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
