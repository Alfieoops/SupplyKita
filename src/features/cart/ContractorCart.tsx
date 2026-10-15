import { useState } from "react";
import { ShoppingCart, X, CheckCircle, AlertTriangle, ArrowRight, Folder, FolderPlus, CreditCard, Landmark } from "lucide-react";
import { Input } from "@/app/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/app/components/ui/select";
import type { PaymentMethod, User, Material, Order, CartItem, Project } from "@/types/domain";
import { fmt } from "@/lib/format";
import { getStockStatus } from "@/lib/stock";

export function ContractorCart({ cart, setCart, user, users, materials, setMaterials, orders, setOrders, projects, setProjects, setPage }: {
  cart: CartItem[]; setCart: (c: CartItem[]) => void; user: User;
  materials: Material[]; setMaterials: (materials: Material[]) => void;
  users: User[];
  orders: Order[]; setOrders: (o: Order[]) => void; projects: Project[]; setProjects: (projects: Project[]) => void; setPage: (p: string) => void;
}) {
  const [selProject, setSelProject] = useState("");
  const [newProject, setNewProject] = useState({ name: "", location: "", district: "Kota Kinabalu", budget: "" });
  const [showNew, setShowNew] = useState(false);
  const [purchaseOrderNo, setPurchaseOrderNo] = useState("PO-MBC-" + new Date().getFullYear());
  const [deliveryAddress, setDeliveryAddress] = useState(user.address || "");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("Online Banking");
  const [stockError, setStockError] = useState("");
  const myProjects = projects.filter(p => p.contractorId === user.id && p.status !== "Completed");
  function updateQty(id: string, qty: number) {
    const material = materials.find(item => item.id === id);
    if (qty <= 0) setCart(cart.filter(c => c.material.id !== id));
    else if (material && qty <= material.qty) {
      setCart(cart.map(c => c.material.id === id ? { ...c, material, qty } : c));
      setStockError("");
    }
  }
  const total = cart.reduce((s, c) => s + (materials.find(m => m.id === c.material.id)?.price ?? c.material.price) * c.qty, 0);
  const supplierBreakdown = Array.from(cart.reduce((groups, item) => {
    const material = materials.find(candidate => candidate.id === item.material.id) || item.material;
    const current = groups.get(material.supplier) || 0;
    groups.set(material.supplier, current + material.price * item.qty);
    return groups;
  }, new Map<string, number>()).entries());
  function placeOrder() {
    if (cart.length === 0) return;
    if (!selProject && !showNew) { alert("Please select or create a project folder."); return; }
    if (showNew && (!newProject.name.trim() || !newProject.location.trim() || Number(newProject.budget) <= 0)) {
      alert("Please complete the new project name, location, and budget.");
      return;
    }
    if (!purchaseOrderNo.trim() || !deliveryAddress.trim()) { alert("Please complete the purchase order and delivery details."); return; }
    const currentCart = cart.map(item => ({
      ...item,
      material: materials.find(material => material.id === item.material.id) || item.material,
    }));
    const unavailable = currentCart.filter(item => {
      const current = materials.find(material => material.id === item.material.id);
      return !current || current.qty < item.qty;
    });
    if (unavailable.length > 0) {
      setStockError(unavailable.map(item => {
        const available = materials.find(material => material.id === item.material.id)?.qty || 0;
        return `${item.material.name}: ${available} ${item.material.unit} available`;
      }).join(" · "));
      return;
    }
    const existingProject = myProjects.find(p => p.id === selProject);
    const projectId = showNew ? "p" + Date.now() : existingProject!.id;
    const projectName = showNew ? newProject.name.trim() : existingProject!.name;
    const procurementNumber = 1060 + orders.length;
    const procurementId = "PR-" + procurementNumber;
    const date = new Date();
    const dueDate = new Date(date);
    dueDate.setDate(date.getDate() + (paymentMethod === "Credit Terms (30 days)" ? 30 : 0));
    const groups = new Map<string, CartItem[]>();
    currentCart.forEach(item => {
      const supplierId = item.material.supplierId || users.find(candidate =>
        candidate.role === "supplier" && candidate.company === item.material.supplier
      )?.id || "unknown";
      groups.set(supplierId, [...(groups.get(supplierId) || []), item]);
    });
    const newOrders = Array.from(groups.entries()).map(([supplierId, items], index): Order => {
      const supplierName = items[0].material.supplier;
      const suffix = groups.size > 1 ? `-${index + 1}` : "";
      const orderId = `ORD-${procurementNumber}${suffix}`;
      const supplierTotal = items.reduce((sum, item) => sum + item.material.price * item.qty, 0);
      return {
        id: orderId, procurementId, supplierId, supplierName,
        contractor: user.company, contractorId: user.id,
        items: items.map(item => ({
          materialId: item.material.id, supplierId, name: item.material.name,
          qty: item.qty, unit: item.material.unit, price: item.material.price,
        })),
        total: supplierTotal, status: "Pending", date: date.toISOString().split("T")[0],
        projectId, projectName,
        invoiceNo: `INV-${date.getFullYear()}-${procurementNumber}${suffix}`,
        purchaseOrderNo: `${purchaseOrderNo}${suffix}`, deliveryAddress, paymentMethod,
        paymentStatus: paymentMethod === "Online Banking" ? "Paid" : paymentMethod === "Bank Transfer" ? "Pending verification" : "Unpaid",
        dueDate: dueDate.toISOString().split("T")[0],
      };
    });
    const orderedQuantities = new Map(currentCart.map(item => [item.material.id, item.qty]));
    setMaterials(materials.map(material => {
      const orderedQty = orderedQuantities.get(material.id);
      if (!orderedQty) return material;
      const qty = material.qty - orderedQty;
      return { ...material, qty, status: getStockStatus(qty, material.minStock) };
    }));
    if (showNew) {
      setProjects([...projects, {
        id: projectId, name: projectName, location: newProject.location.trim(),
        district: newProject.district.trim() || "Kota Kinabalu", status: "Active",
        budget: Number(newProject.budget), spent: total, ordersCount: newOrders.length,
        contractorId: user.id,
      }]);
    } else {
      setProjects(projects.map(project => project.id === projectId ? {
        ...project, spent: project.spent + total, ordersCount: project.ordersCount + newOrders.length,
      } : project));
    }
    setOrders([...newOrders, ...orders]);
    setCart([]);
    setPage("c-orders");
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
                <p className="text-xs text-gray-400">{fmt(material.price)} / {material.unit} · {material.qty.toLocaleString()} available</p>
                {exceedsStock && <p className="text-xs text-red-600 font-semibold mt-1">Reduce quantity to available stock</p>}
              </div>
              <div className="flex items-center gap-2">
                <button onClick={() => updateQty(material.id, c.qty - 1)} className="w-7 h-7 rounded-lg border border-gray-200 flex items-center justify-center text-gray-600 hover:bg-gray-50 font-bold">-</button>
                <span className="w-8 text-center text-sm font-bold">{c.qty}</span>
                <button onClick={() => updateQty(material.id, c.qty + 1)} disabled={c.qty >= material.qty} className="w-7 h-7 rounded-lg border border-gray-200 flex items-center justify-center text-gray-600 hover:bg-gray-50 font-bold disabled:opacity-40 disabled:cursor-not-allowed">+</button>
              </div>
              <span className="w-24 text-right text-sm font-bold text-gray-900">{fmt(material.price * c.qty)}</span>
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
          <div><p className="font-bold">Stock changed before confirmation</p><p className="text-xs mt-1">{stockError}</p></div>
        </div>
      )}
      <div className="bg-amber-50 border border-amber-200 rounded-xl p-5">
        <div className="flex items-center gap-2 mb-3"><Folder size={16} className="text-amber-600" /><h4 className="font-bold text-amber-900 text-sm">Link to Project Folder</h4><span className="text-xs text-amber-600 bg-amber-100 px-2 py-0.5 rounded-full font-semibold">Required</span></div>
        <p className="text-xs text-amber-700 mb-3">Assign this order to a project for cost accounting purposes.</p>
        {!showNew && (
          <select value={selProject} onChange={e => setSelProject(e.target.value)} className="w-full px-3 py-2 border border-amber-200 rounded-xl text-sm focus:outline-none bg-white mb-2">
            <option value="">Select a project...</option>
            {myProjects.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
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
            <input type="number" min="1" value={newProject.budget} onChange={e => setNewProject(project => ({ ...project, budget: e.target.value }))} placeholder="Budget (RM)"
              className="w-full px-3 py-2 border border-amber-200 rounded-xl text-sm focus:outline-none bg-white" />
          </div>
        )}
        <button onClick={() => { setShowNew(v => !v); setSelProject(""); }} className="flex items-center gap-1.5 text-xs text-amber-700 font-bold hover:text-amber-900">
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
            {supplierBreakdown.map(([supplierName, supplierTotal]) => (
              <div key={supplierName} className="flex items-center justify-between px-3 py-2.5 text-xs">
                <span className="font-semibold text-gray-700">{supplierName}</span>
                <span className="font-bold text-gray-900">{fmt(supplierTotal)}</span>
              </div>
            ))}
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1.5">Purchase order reference</label>
            <Input value={purchaseOrderNo} onChange={e => setPurchaseOrderNo(e.target.value)} placeholder="e.g. PO-MBC-2025-001" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1.5">Delivery address</label>
            <Input value={deliveryAddress} onChange={e => setDeliveryAddress(e.target.value)} placeholder="Project site delivery address" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1.5">Payment method</label>
            <Select value={paymentMethod} onValueChange={(value) => setPaymentMethod(value as PaymentMethod)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="Online Banking">Online Banking (demo instant payment)</SelectItem>
                <SelectItem value="Bank Transfer">Bank Transfer (verification required)</SelectItem>
                <SelectItem value="Credit Terms (30 days)">Credit Terms (30 days)</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="flex items-start gap-2 bg-slate-50 rounded-xl p-3 text-xs text-slate-600">
            <Landmark size={14} className="mt-0.5 flex-shrink-0" />
            <span>{paymentMethod === "Online Banking" ? "This demo payment will be marked paid immediately." : paymentMethod === "Bank Transfer" ? "The supplier will verify the demo bank transfer." : "An invoice will be issued with a 30-day payment due date."}</span>
          </div>
        </div>
      </div>
      <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5">
        <div className="flex justify-between text-sm mb-2"><span className="text-gray-500">Subtotal</span><span className="font-semibold">{fmt(total)}</span></div>
        <div className="flex justify-between text-sm mb-4"><span className="text-gray-500">Delivery</span><span className="text-green-600 font-semibold">To be confirmed</span></div>
        <div className="flex justify-between font-extrabold text-lg border-t border-gray-100 pt-4"><span>Total</span><span className="text-[#2C3E50]">{fmt(total)}</span></div>
        <button onClick={placeOrder} className="w-full mt-4 py-3 bg-[#2C3E50] hover:bg-[#243342] text-white font-extrabold rounded-xl flex items-center justify-center gap-2 text-sm shadow-md">
          <CheckCircle size={17} />Confirm Purchase &amp; Create Invoice
        </button>
      </div>
    </div>
  );
}
