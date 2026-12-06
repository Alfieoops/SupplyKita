import { estimateDeliveryFee } from "@/lib/deliveryFee";
import { useState } from "react";
import { ShoppingCart, X, CheckCircle, AlertTriangle, ArrowRight, Folder, FolderPlus, CreditCard, Landmark } from "lucide-react";
import { Input } from "@/app/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/app/components/ui/select";
import type { PaymentMethod, User, Material, CartItem, Project, FulfilmentOptions } from "@/types/domain";
import type { PlaceOrderInput } from "@/lib/api/orders";
import type { ProjectInput } from "@/lib/api/projects";
import { LocationPicker } from "@/features/profile/LocationPicker";
import { fmt } from "@/lib/format";

// Cart & Checkout page (contractor). Lists the cart grouped by supplier, lets the contractor pick a
// project folder (or create one), delivery address, PO number and payment method, then places the order.
// A material's supplier delivery fee rule, as checkout needs it.
const feeRule = (m: Material) => ({ type: m.supplierFeeType, flat: m.supplierDeliveryFee, perKm: m.supplierFeePerKm, min: m.supplierFeeMin });

export function ContractorCart({ cart, setCart, user, materials, projects, onPlaceOrder, onCreateProject, setPage, onRequestQuote }: {
  cart: CartItem[]; setCart: (c: CartItem[]) => void; user: User; materials: Material[]; projects: Project[];
  onPlaceOrder: (input: PlaceOrderInput) => Promise<string[]>;
  onCreateProject: (input: ProjectInput) => Promise<Project>;
  setPage: (p: string) => void;
  onRequestQuote?: (supplierId: string) => Promise<void>;
}) {
  // Project folders the contractor can order under (finished projects are hidden); the default folder is preselected.
  const myProjects = projects.filter(p => p.contractorId === user.id && p.status !== "Completed");
  const [selProject, setSelProject] = useState(() => (myProjects.find(p => p.isDefault) ?? myProjects[0])?.id ?? "");
  const [milestoneId, setMilestoneId] = useState("");  // optional; reset when the project changes
  const milestones = (myProjects.find(p => p.id === selProject)?.milestones ?? []).filter(m => !m.doneAt);
  const [newProject, setNewProject] = useState({ name: "", location: "", district: "Kota Kinabalu", budget: "" });
  const [newPin, setNewPin] = useState<{ lat?: number; lng?: number }>({});
  const [showNew, setShowNew] = useState(false);
  const [purchaseOrderNo, setPurchaseOrderNo] = useState("PO-" + new Date().getFullYear() + "-");
  const [deliveryAddress, setDeliveryAddress] = useState(user.address || "");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("Online Banking");
  // V2 Stage 5: the suppliers the contractor will collect from; every other supplier delivers.
  const [pickupIds, setPickupIds] = useState<string[]>([]);
  const [stockError, setStockError] = useState("");
  const [busy, setBusy] = useState(false);
  // Quantity box / remove button: 0 removes the item; a quantity above the stock is ignored.
  function updateQty(id: string, qty: number) {
    const material = materials.find(item => item.id === id);
    if (qty <= 0) setCart(cart.filter(c => c.material.id !== id));
    else if (material && qty <= material.qty) {
      setCart(cart.map(c => c.material.id === id ? { ...c, material, qty } : c));
      setStockError("");
    }
  }
  // Always use the latest copy of a material (price and stock may have changed since it was added).
  const current = (m: Material) => materials.find(x => x.id === m.id) ?? m;
  // Estimate only: the database sets the final prices and delivery fees when the order is placed.
  // The delivery site: the chosen project folder, or the pin of the one being added.
  const site = showNew ? newPin : (myProjects.find(p => p.id === selProject) ?? {});
  const supplierBreakdown = Array.from(cart.reduce((groups, item) => {
    const material = current(item.material);
    const offers = material.supplierFulfilment ?? "Both";
    // A supplier that only does pickup is always pickup; one that only delivers always delivers.
    const pickup = offers === "Pickup" || (offers === "Both" && !!material.supplierId && pickupIds.includes(material.supplierId));
    const g = groups.get(material.supplier) ?? { items: 0, fee: pickup ? 0 : estimateDeliveryFee(feeRule(material), { lat: material.supplierLat, lng: material.supplierLng }, site),
      perKm: material.supplierFeeType === "PerKm", supplierId: material.supplierId, offers, pickup };
    groups.set(material.supplier, { ...g, items: g.items + (material.price ?? 0) * item.qty });
    return groups;
  }, new Map<string, { items: number; fee: number; perKm: boolean; supplierId?: string; offers: FulfilmentOptions; pickup: boolean }>()).entries());
  const anyDelivery = supplierBreakdown.some(([, g]) => !g.pickup);
  const anyPickup = supplierBreakdown.some(([, g]) => g.pickup);
  // Delivery / Self-pickup toggle on a supplier that offers both.
  const choose = (supplierId: string, pickup: boolean) =>
    setPickupIds(ids => pickup ? [...ids.filter(id => id !== supplierId), supplierId] : ids.filter(id => id !== supplierId));
  const subtotal = supplierBreakdown.reduce((s, [, g]) => s + g.items, 0);
  const deliveryTotal = supplierBreakdown.reduce((s, [, g]) => s + g.fee, 0);
  const total = subtotal + deliveryTotal;

  // "Confirm Purchase" button: checks the project, PO number and address are filled in, creates the new
  // project folder first if one was being added, then places the order (the database makes one order per
  // supplier), empties the cart and opens My Orders. Any error (e.g. not enough stock) is shown in the cart.
  async function placeOrder() {
    if (cart.length === 0 || busy) return;
    setStockError("");
    if (!showNew && !selProject) { setStockError("Choose a project folder for this order."); return; }
    if (showNew && (!newProject.name.trim() || !newProject.location.trim() || !(Number(newProject.budget) > 0))) {
      setStockError("Complete the new project's name, site location and budget."); return;
    }
    if (!purchaseOrderNo.trim() || (anyDelivery && !deliveryAddress.trim())) { setStockError("Enter the purchase order reference and delivery address."); return; }
    setBusy(true);
    try {
      let projectId = selProject;
      if (showNew) {
        projectId = (await onCreateProject({ name: newProject.name.trim(), location: newProject.location.trim(), district: newProject.district.trim() || "Kota Kinabalu",
          budget: Number(newProject.budget), lat: newPin.lat, lng: newPin.lng })).id;
        // The folder now exists: select it so a retry doesn't create it again.
        setSelProject(projectId);
        setShowNew(false);
      }
      await onPlaceOrder({ projectId, deliveryAddress: anyDelivery ? deliveryAddress.trim() : "Self-pickup from the supplier", paymentMethod,
        fulfilment: anyDelivery ? "Delivery" : "Pickup",
        pickupSuppliers: supplierBreakdown.filter(([, g]) => g.pickup && g.supplierId).map(([, g]) => g.supplierId!), poNumber: purchaseOrderNo.trim(),
        items: cart.map(c => ({ materialId: c.material.id, qty: c.qty })), milestoneId: showNew ? undefined : milestoneId || undefined });
      setCart([]);
      setPage("c-orders");
    } catch (e) {
      setStockError(e instanceof Error ? e.message : "The order could not be placed.");
    } finally {
      setBusy(false);
    }
  }
  if (cart.length === 0) {
    return (
      <div className="max-w-lg mx-auto mt-16 text-center">
        <div className="w-20 h-20 rounded-2xl bg-gray-100 flex items-center justify-center mx-auto mb-4"><ShoppingCart size={36} className="text-gray-300" /></div>
        <h3 className="text-lg font-bold text-gray-900 mb-2">Your cart is empty</h3>
        <p className="text-gray-500 text-sm mb-5">Add materials from the catalog to get started.</p>
        <button onClick={() => setPage("c-catalog")} className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#2C3E50] text-white text-sm font-bold rounded-xl">Browse Catalog <ArrowRight size={15} /></button>
      </div>
    );
  }
  return (
    <div className="max-w-2xl space-y-4">
      <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-gray-100"><h3 className="font-bold text-gray-900">Cart ({cart.length} items)</h3></div>
        <div className="divide-y divide-gray-50">
          {cart.map(c => (
            <div key={c.material.id} className="flex items-center gap-4 px-5 py-4">
              {(() => {
                const material = materials.find(item => item.id === c.material.id) || c.material;
                const exceedsStock = c.qty > material.qty;
                return <>
              <div className="w-12 h-10 rounded-xl bg-gray-100 overflow-hidden flex-shrink-0">
                {material.image && <img src={material.image} alt={material.name} className="w-full h-full object-cover" />}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-bold text-gray-900 truncate">{material.name}</p>
                <p className="text-xs text-gray-400">{material.price != null ? fmt(material.price) : "Price on request"} / {material.unit} · {material.qty.toLocaleString()} available</p>
                {material.price == null && <p className="text-xs text-red-600 font-semibold mt-1">Now price on request: remove it and request a quote</p>}
                {exceedsStock && <p className="text-xs text-red-600 font-semibold mt-1">Reduce quantity to available stock</p>}
              </div>
              <div className="flex items-center gap-2">
                <button onClick={() => updateQty(material.id, c.qty - 1)} className="w-7 h-7 rounded-lg border border-gray-200 flex items-center justify-center text-gray-600 hover:bg-gray-50 font-bold">-</button>
                <span className="w-8 text-center text-sm font-bold">{c.qty}</span>
                <button onClick={() => updateQty(material.id, c.qty + 1)} disabled={c.qty >= material.qty} className="w-7 h-7 rounded-lg border border-gray-200 flex items-center justify-center text-gray-600 hover:bg-gray-50 font-bold disabled:opacity-40 disabled:cursor-not-allowed">+</button>
              </div>
              <span className="w-24 text-right text-sm font-bold text-gray-900">{material.price != null ? fmt(material.price * c.qty) : "—"}</span>
              <button onClick={() => setCart(cart.filter(ci => ci.material.id !== material.id))} className="text-gray-300 hover:text-red-500 transition-colors"><X size={15} /></button>
                </>;
              })()}
            </div>
          ))}
        </div>
      </div>
      {stockError && (
        <div className="flex items-start gap-2 bg-red-50 border border-red-200 rounded-xl p-4 text-sm text-red-700">
          <AlertTriangle size={16} className="mt-0.5 flex-shrink-0" />
          <div><p className="font-bold">Order not placed</p><p className="text-xs mt-1">{stockError}</p></div>
        </div>
      )}
      <div className="bg-amber-50 border border-amber-200 rounded-xl p-5">
        <div className="flex items-center gap-2 mb-3"><Folder size={16} className="text-amber-600" /><h4 className="font-bold text-amber-900 text-sm">Link to Project Folder</h4><span className="text-xs text-amber-600 bg-amber-100 px-2 py-0.5 rounded-full font-semibold">Required</span></div>
        <p className="text-xs text-amber-700 mb-3">Assign this order to a project for cost accounting purposes.</p>
        {!showNew && (
          <select id="cart-project" aria-label="Project folder" value={selProject} onChange={e => { setSelProject(e.target.value); setMilestoneId(""); }} className="w-full px-3 py-2 border border-amber-200 rounded-xl text-sm focus:outline-none bg-white mb-2">
            <option value="">Select a project...</option>
            {myProjects.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        )}
        {!showNew && milestones.length > 0 && (
          <select aria-label="Milestone" value={milestoneId} onChange={e => setMilestoneId(e.target.value)} className="w-full px-3 py-2 border border-amber-200 rounded-xl text-sm focus:outline-none bg-white mb-2">
            <option value="">No milestone (optional)</option>
            {milestones.map(m => <option key={m.id} value={m.id}>For milestone: {m.name}</option>)}
          </select>
        )}
        {showNew && (
          <div className="grid grid-cols-2 gap-2 mb-2">
            <input value={newProject.name} onChange={e => setNewProject(project => ({ ...project, name: e.target.value }))} placeholder="Project name"
              className="col-span-2 w-full px-3 py-2 border border-amber-200 rounded-xl text-sm focus:outline-none bg-white" />
            <input value={newProject.location} onChange={e => setNewProject(project => ({ ...project, location: e.target.value }))} placeholder="Site location"
              className="col-span-2 w-full px-3 py-2 border border-amber-200 rounded-xl text-sm focus:outline-none bg-white" />
            <input value={newProject.district} onChange={e => setNewProject(project => ({ ...project, district: e.target.value }))} placeholder="District"
              className="w-full px-3 py-2 border border-amber-200 rounded-xl text-sm focus:outline-none bg-white" />
            <input type="number" min="1" aria-label="Budget (RM)" value={newProject.budget} onChange={e => setNewProject(project => ({ ...project, budget: e.target.value }))} placeholder="Budget (RM)"
              className="w-full px-3 py-2 border border-amber-200 rounded-xl text-sm focus:outline-none bg-white" />
          </div>
        )}
        {showNew && <div className="mb-2"><LocationPicker value={newPin} onChange={p => setNewPin({ lat: p.lat, lng: p.lng })} /></div>}
        <button onClick={() => { setShowNew(v => !v); setSelProject(showNew ? ((myProjects.find(p => p.isDefault) ?? myProjects[0])?.id ?? "") : ""); }} className="flex items-center gap-1.5 text-xs text-amber-700 font-bold hover:text-amber-900">
          <FolderPlus size={13} />{showNew ? "Use existing project" : "Create new project folder"}
        </button>
      </div>
      <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5">
        <div className="flex items-center gap-2 mb-1">
          <CreditCard size={16} className="text-primary" />
          <h4 className="font-bold text-gray-900 text-sm">Purchase &amp; Payment</h4>
        </div>
        <p className="text-xs text-gray-500 mb-4">Complete the procurement details used on your purchase order and invoice.</p>
        <div className="space-y-3">
          <div className="rounded-xl border border-gray-100 divide-y divide-gray-100">
            <div className="flex items-center justify-between px-3 py-2.5 bg-gray-50 rounded-t-xl">
              <span className="text-xs font-bold text-gray-600">Supplier payment split</span>
              <span className="text-xs text-gray-500">{supplierBreakdown.length} supplier{supplierBreakdown.length > 1 ? "s" : ""}</span>
            </div>
            {supplierBreakdown.map(([supplierName, g]) => (
              <div key={supplierName} className="flex items-center justify-between px-3 py-2.5 text-xs">
                <span><span className="block text-sm font-bold text-gray-900">{supplierName}</span><span className="block text-xs font-normal text-gray-400">{g.pickup ? "Self-pickup, no delivery fee" : `Delivery fee ${fmt(g.fee)}${g.perKm ? " (by distance, estimate)" : ""}`}</span>
                  {g.offers === "Both" && g.supplierId ? (
                    <span role="radiogroup" aria-label={`${supplierName}: delivery or pickup`} className="inline-flex mt-1 rounded-lg border border-gray-200 overflow-hidden">
                      {([["Delivery", false], ["Self-pickup", true]] as const).map(([label, value]) => (
                        <button key={label} type="button" role="radio" aria-checked={g.pickup === value} onClick={() => choose(g.supplierId!, value)}
                          className={`px-2 py-0.5 text-xs font-semibold ${g.pickup === value ? "bg-[#2C3E50] text-white" : "bg-white text-gray-600 hover:bg-gray-50"}`}>{label}</button>
                      ))}
                    </span>
                  ) : (
                    <span className="inline-block mt-1 px-2 py-0.5 rounded-lg bg-gray-100 text-xs font-semibold text-gray-600">{g.offers === "Pickup" ? "Self-pickup only" : "Delivery only"}</span>
                  )}
                  {onRequestQuote && g.supplierId && <button onClick={() => onRequestQuote(g.supplierId!)} className="block text-xs font-semibold text-amber-700 hover:underline mt-1.5">Request a quote instead</button>}</span>
                <span className="font-bold text-gray-900">{fmt(g.items + g.fee)}</span>
              </div>
            ))}
          </div>
          <div>
            <label htmlFor="cart-po" className="block text-xs font-semibold text-gray-600 mb-1.5">Purchase order reference</label>
            <Input id="cart-po" maxLength={50} value={purchaseOrderNo} onChange={e => setPurchaseOrderNo(e.target.value)} placeholder="e.g. PO-MBC-2025-001" />
          </div>
          {anyPickup && (
            <p className="text-xs text-gray-500 bg-gray-50 rounded-lg px-3 py-2">Suppliers you collect from tell you when your order is ready. Message them for directions or a pickup time.</p>
          )}
          {anyDelivery && (
          <div>
            <label htmlFor="cart-address" className="block text-xs font-semibold text-gray-600 mb-1.5">Delivery address</label>
            <Input id="cart-address" maxLength={500} value={deliveryAddress} onChange={e => setDeliveryAddress(e.target.value)} placeholder="Project site delivery address" />
          </div>
          )}
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1.5">Payment method</label>
            <Select value={paymentMethod} onValueChange={(value) => setPaymentMethod(value as PaymentMethod)}>
              <SelectTrigger aria-label="Payment method"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="Online Banking">Online Banking (FPX, simulated)</SelectItem>
                <SelectItem value="Bank Transfer">Bank Transfer (verification required)</SelectItem>
                <SelectItem value="Credit Terms (30 days)">Credit Terms (30 days)</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="flex items-start gap-2 bg-slate-50 rounded-xl p-3 text-xs text-slate-600">
            <Landmark size={14} className="mt-0.5 flex-shrink-0" />
            <span>{paymentMethod === "Online Banking" ? "Paid instantly (simulated FPX)." : paymentMethod === "Bank Transfer" ? "Upload your transfer slip from My Orders; the supplier verifies it before accepting." : "Due 30 days after ordering. The supplier can accept straight away."}</span>
          </div>
        </div>
      </div>
      <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5">
        <div className="flex justify-between text-sm mb-2"><span className="text-gray-500">Subtotal</span><span className="font-semibold">{fmt(subtotal)}</span></div>
        <div className="flex justify-between text-sm mb-4"><span className="text-gray-500">Delivery fees</span><span className="font-semibold">{fmt(deliveryTotal)}</span></div>
        <div className="flex justify-between font-extrabold text-lg border-t border-gray-100 pt-4"><span>Total</span><span className="text-[#2C3E50]">{fmt(total)}</span></div>
        <button onClick={placeOrder} disabled={busy} className="w-full mt-4 py-3 bg-[#2C3E50] hover:bg-[#243342] text-white font-extrabold rounded-xl flex items-center justify-center gap-2 text-sm shadow-md disabled:opacity-60">
          <CheckCircle size={17} />{busy ? "Placing order..." : <>Confirm Purchase &amp; Create Invoice</>}
        </button>
      </div>
    </div>
  );
}
