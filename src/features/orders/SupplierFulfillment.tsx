import { useEffect, useState } from "react";
import { AlertTriangle, CheckCircle, ExternalLink, Eye, Folder, Phone, Receipt, Truck, X, XCircle, Package } from "lucide-react";
import type { Order, OrderStatus, User } from "@/types/domain";
import type { ShipDetails } from "@/lib/api/orders";
import { fmt } from "@/lib/format";
import { OrderStatusBadge, PaymentStatusBadge } from "@/components/badges";
import { InvoiceModal } from "@/features/invoices/InvoiceModal";
import { OrderTimeline } from "./OrderTimeline";

export interface FulfilmentActions {
  accept(id: string): Promise<void>;
  ship(id: string, details: ShipDetails): Promise<void>;
  readyForPickup(id: string): Promise<void>;  // V2 self-pickup orders
  cancel(id: string, reason: string): Promise<void>;
  reviewPayment(id: string, approve: boolean, reason?: string): Promise<void>;
  recordPayment(id: string): Promise<void>;
  openSlip(path: string): Promise<string>;
}

const inputClass = "w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none";
const primary = "w-full py-2.5 bg-[#2C3E50] hover:bg-[#243342] text-white text-sm font-bold rounded-xl flex items-center justify-center gap-2 disabled:opacity-50";
const secondary = "w-full py-2 border-2 border-gray-200 text-gray-700 text-sm font-bold rounded-xl hover:bg-gray-50 flex items-center justify-center gap-2 disabled:opacity-50";

// The supplier's side of the order lifecycle: only the next allowed step is offered.
export function SupplierFulfillment({ orders, currentUser, actions, initialOrderId, renderThread }: { orders: Order[]; currentUser: User; actions: FulfilmentActions; initialOrderId?: string; renderThread?: (order: Order) => React.ReactNode }) {
  const supplierOrders = orders.filter(o => o.supplierId === currentUser.id);
  const [selId, setSelId] = useState<string | null>(initialOrderId ?? null);
  useEffect(() => { if (initialOrderId) setSelId(initialOrderId); }, [initialOrderId]);
  const sel = supplierOrders.find(o => o.id === selId) ?? null;
  const [showInvoice, setShowInvoice] = useState(false);
  const [mode, setMode] = useState<"none" | "ship" | "cancel" | "rejectSlip">("none");
  const [ship, setShip] = useState<ShipDetails>({ deliveryDate: "", driverName: "", driverPhone: "", vehicleNo: "", eta: "" });
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  // Clicking an order in the list opens it and closes any half-filled form.
  function select(o: Order) { setSelId(o.id); setMode("none"); setError(""); setReason(""); }
  // Runs a button's action (accept, ship, cancel, verify slip...): disables buttons while it works, shows any error.
  async function run(action: () => Promise<void>) {
    setBusy(true); setError("");
    try { await action(); setMode("none"); setReason(""); }
    catch (e) { setError(e instanceof Error ? e.message : "That didn't work. Please try again."); }
    finally { setBusy(false); }
  }
  // "View slip" button: opens the contractor's uploaded bank-transfer slip in a new tab.
  async function viewSlip(path: string) {
    const tab = window.open("", "_blank"); // opened synchronously so it isn't blocked as a pop-up
    try { const url = await actions.openSlip(path); if (tab) tab.location.href = url; }
    catch (e) { tab?.close(); setError(e instanceof Error ? e.message : "The slip could not be opened."); }
  }
  // True while the order is still waiting for money (Credit Terms orders are paid later, so they don't wait).
  const awaitingPayment = (o: Order) => o.paymentStatus !== "Paid" && o.paymentMethod !== "Credit Terms (30 days)";

  return (
    <div className="grid grid-cols-1 lg:grid-cols-5 gap-5">
      <div className="lg:col-span-3 bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
          <h3 className="font-bold text-gray-900">Incoming Orders ({supplierOrders.length})</h3>
          <div className="flex gap-1.5">
            {(["Pending", "Processing", "Shipped"] as OrderStatus[]).map(s => (
              <span key={s} className="text-xs font-semibold px-2 py-0.5 rounded-full bg-gray-100 text-gray-500">{s}: {supplierOrders.filter(o => o.status === s).length}</span>
            ))}
          </div>
        </div>
        <div className="divide-y divide-gray-50">
          {supplierOrders.map(o => (
            <button key={o.id} onClick={() => select(o)} className={`w-full text-left px-5 py-4 hover:bg-gray-50/70 transition-colors ${sel?.id === o.id ? "bg-yellow-50/60 border-l-2 border-[#F1C40F]" : ""}`}>
              <div className="flex items-center justify-between mb-1">
                <span className="font-mono text-xs font-bold text-gray-500">#{o.id}</span>
                <OrderStatusBadge status={o.status} pickup={o.fulfilment === "Pickup"} />
              </div>
              <p className="text-sm font-bold text-gray-900">{o.contractor}{o.fulfilment === "Pickup" && <span className="ml-2 text-[10px] font-bold uppercase text-amber-700 bg-amber-50 px-1.5 py-0.5 rounded">Self-pickup</span>}</p>
              <div className="flex justify-between items-center mt-1">
                <span className="text-xs text-gray-400">{o.items.length} item{o.items.length > 1 ? "s" : ""} · {o.date} · {o.paymentStatus}</span>
                <span className="text-sm font-bold text-gray-900">{fmt(o.total)}</span>
              </div>
            </button>
          ))}
          {supplierOrders.length === 0 && <p className="px-5 py-12 text-center text-sm text-gray-400">No orders yet</p>}
        </div>
      </div>
      <div className="lg:col-span-2 space-y-4">
        {sel ? (
          <div data-testid="order-detail" className="bg-white rounded-xl border border-gray-100 shadow-sm">
            <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
              <div className="flex items-center gap-2"><h3 className="font-bold text-gray-900">#{sel.id}</h3><OrderStatusBadge status={sel.status} pickup={sel.fulfilment === "Pickup"} /></div>
              <button onClick={() => setSelId(null)} aria-label="Close" className="text-gray-400 hover:text-gray-600"><X size={16} /></button>
            </div>
            <div className="p-5 space-y-5">
              <div>
                <p className="text-xs font-bold text-gray-400 uppercase tracking-wide mb-2">Buyer</p>
                <p className="text-sm font-bold text-gray-900">{sel.contractor}</p>
                {sel.contractorPhone && <a href={`tel:${sel.contractorPhone.replace(/[^\d+]/g, "")}`} className="text-xs text-[#2C3E50] font-semibold flex items-center gap-1 mt-0.5 hover:underline"><Phone size={11} />{sel.contractorPhone}</a>}
                {sel.projectName && <p className="text-xs text-gray-500 mt-0.5 flex items-center gap-1"><Folder size={11} />{sel.projectName}</p>}
                <p className="text-xs text-gray-500 mt-0.5">PO {sel.purchaseOrderNo} · {sel.fulfilment === "Pickup" ? "self-pickup: the contractor collects from you" : `deliver to ${sel.deliveryAddress}`}</p>
              </div>
              <div>
                <p className="text-xs font-bold text-gray-400 uppercase tracking-wide mb-2">Items</p>
                {sel.items.map((item, i) => (
                  <div key={i} className="flex justify-between text-sm mb-1.5">
                    <span className="text-gray-700">{item.name} <span className="text-gray-400">x{item.qty}</span></span>
                    <span className="font-semibold">{fmt(item.qty * item.price)}</span>
                  </div>
                ))}
                <div className="flex justify-between text-sm text-gray-500"><span>Delivery fee</span><span>{fmt(sel.deliveryFee ?? 0)}</span></div>
                <div className="flex justify-between font-bold mt-2 pt-2 border-t border-gray-100 text-sm">
                  <span>Total</span><span className="text-[#2C3E50]">{fmt(sel.total)}</span>
                </div>
              </div>

              <div>
                <p className="text-xs font-bold text-gray-400 uppercase tracking-wide mb-2">Payment</p>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-gray-700">{sel.paymentMethod}{sel.paymentMethod === "Credit Terms (30 days)" && sel.dueDate ? ` · due ${sel.dueDate}` : ""}</span>
                  <PaymentStatusBadge status={sel.paymentStatus} />
                </div>
                {sel.paymentRejectReason && <p className="text-xs text-red-600 mt-1">Last slip rejected: {sel.paymentRejectReason}</p>}
                {sel.status !== "Cancelled" && sel.paymentStatus === "Pending verification" && (
                  <div className="mt-3 space-y-2">
                    {sel.paymentSlipPath
                      ? <button onClick={() => viewSlip(sel.paymentSlipPath!)} className={secondary}><ExternalLink size={14} />View transfer slip</button>
                      : <p className="text-xs text-gray-400">No slip file attached (demo data).</p>}
                    {mode === "rejectSlip" ? (
                      <>
                        <label htmlFor="slip-reason" className="block text-xs font-semibold text-gray-600">Why is the slip rejected?</label>
                        <textarea id="slip-reason" maxLength={500} value={reason} onChange={e => setReason(e.target.value)} rows={2} className={`${inputClass} resize-none`} />
                        <button disabled={busy} onClick={() => run(() => actions.reviewPayment(sel.id, false, reason))} className={secondary}><XCircle size={14} />Confirm rejection</button>
                      </>
                    ) : (
                      <div className="grid grid-cols-2 gap-2">
                        <button disabled={busy} onClick={() => setMode("rejectSlip")} className={secondary}><XCircle size={14} />Reject slip</button>
                        <button disabled={busy} onClick={() => run(() => actions.reviewPayment(sel.id, true))} className={primary}><CheckCircle size={14} />Verify payment</button>
                      </div>
                    )}
                  </div>
                )}
                {sel.status !== "Cancelled" && sel.paymentMethod === "Credit Terms (30 days)" && sel.paymentStatus === "Unpaid" && (
                  <button disabled={busy} onClick={() => run(() => actions.recordPayment(sel.id))} className={`${secondary} mt-3`}><CheckCircle size={14} />Record payment received</button>
                )}
              </div>

              <div>
                <p className="text-xs font-bold text-gray-400 uppercase tracking-wide mb-2">Next step</p>
                {sel.status === "Pending" && mode === "none" && (
                  <div className="space-y-2">
                    <button disabled={busy || awaitingPayment(sel)} onClick={() => run(() => actions.accept(sel.id))} className={primary}><CheckCircle size={15} />Accept order</button>
                    {awaitingPayment(sel) && <p className="text-xs text-amber-700">Waiting for the contractor's payment to be verified.</p>}
                    <button disabled={busy} onClick={() => setMode("cancel")} className={secondary}><XCircle size={14} />Cancel order</button>
                  </div>
                )}
                {sel.status === "Processing" && mode === "none" && (
                  <div className="space-y-2">
                    {sel.fulfilment === "Pickup"
                      ? <button disabled={busy} onClick={() => run(() => actions.readyForPickup(sel.id))} className={primary}><Package size={15} />Mark ready for pickup</button>
                      : <button disabled={busy} onClick={() => setMode("ship")} className={primary}><Truck size={15} />Mark as shipped</button>}
                    <button disabled={busy} onClick={() => setMode("cancel")} className={secondary}><XCircle size={14} />Cancel order</button>
                  </div>
                )}
                {mode === "ship" && (
                  <div className="space-y-2">
                    {([["deliveryDate", "Delivery date", "date"], ["driverName", "Driver name", "text"], ["driverPhone", "Driver phone", "tel"], ["vehicleNo", "Vehicle no.", "text"], ["eta", "Estimated arrival (optional)", "text"]] as const).map(([k, label, type]) => (
                      <div key={k}>
                        <label htmlFor={`ship-${k}`} className="block text-xs font-semibold text-gray-600 mb-1">{label}</label>
                        <input id={`ship-${k}`} type={type} maxLength={k === "driverPhone" ? 30 : 100} value={ship[k] ?? ""} onChange={e => setShip(s => ({ ...s, [k]: e.target.value }))} className={inputClass} />
                      </div>
                    ))}
                    <div className="grid grid-cols-2 gap-2">
                      <button onClick={() => setMode("none")} className={secondary}>Back</button>
                      <button disabled={busy} onClick={() => run(() => actions.ship(sel.id, ship))} className={primary}><Truck size={14} />Confirm shipment</button>
                    </div>
                  </div>
                )}
                {mode === "cancel" && (
                  <div className="space-y-2">
                    <label htmlFor="cancel-reason" className="block text-xs font-semibold text-gray-600">Reason (shown to the contractor)</label>
                    <textarea id="cancel-reason" maxLength={500} value={reason} onChange={e => setReason(e.target.value)} rows={2} className={`${inputClass} resize-none`} />
                    <div className="grid grid-cols-2 gap-2">
                      <button onClick={() => setMode("none")} className={secondary}>Back</button>
                      <button disabled={busy} onClick={() => run(() => actions.cancel(sel.id, reason))} className="w-full py-2.5 bg-red-500 hover:bg-red-600 text-white text-sm font-bold rounded-xl disabled:opacity-50">Cancel order</button>
                    </div>
                  </div>
                )}
                {sel.status === "Shipped" && sel.fulfilment === "Pickup" && (
                  <p className="text-sm font-semibold text-gray-700 flex items-center gap-1.5"><Package size={14} />Ready for pickup since {sel.deliveryDate}: awaiting collection</p>
                )}
                {sel.status === "Shipped" && sel.fulfilment !== "Pickup" && (
                  <div className="text-sm text-gray-700 space-y-0.5">
                    <p className="font-semibold flex items-center gap-1.5"><Truck size={14} />On the way: awaiting the contractor's confirmation</p>
                    <p className="text-xs text-gray-500">{sel.deliveryDate} · {sel.driverName} ({sel.driverPhone}) · {sel.vehicleNo}{sel.eta ? ` · ETA ${sel.eta}` : ""}</p>
                  </div>
                )}
                {sel.status === "Delivered" && <p className="text-sm text-green-700 font-semibold">{sel.fulfilment === "Pickup" ? "Collected" : "Delivered"}{sel.rating ? ` · rated ${"★".repeat(sel.rating.score)}` : ""}</p>}
                {sel.status === "Cancelled" && <p className="text-sm text-red-600">Cancelled{sel.cancelReason ? `: ${sel.cancelReason}` : ""}</p>}
                {error && <div className="mt-3 flex items-center gap-2 text-red-600 text-sm bg-red-50 px-3 py-2 rounded-xl border border-red-100"><AlertTriangle size={14} />{error}</div>}
              </div>

              <OrderTimeline history={sel.history ?? []} />
              {renderThread?.(sel)}

              <button onClick={() => setShowInvoice(true)} className={primary}>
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
      {showInvoice && sel && <InvoiceModal order={sel} onClose={() => setShowInvoice(false)} />}
    </div>
  );
}
