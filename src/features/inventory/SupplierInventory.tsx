import { useEffect, useState, useMemo } from "react";
import { AlertTriangle, Search, Plus, Edit2, Trash2, X, CheckCircle, Upload, Image as ImageIcon, DollarSign } from "lucide-react";
import type { MaterialInput } from "@/lib/api/materials";
import type { User, Material } from "@/types/domain";
import { getStockStatus } from "@/lib/stock";
import { StockBadge, DistrictBadge } from "@/components/badges";

export interface InventoryActions {
  create(input: MaterialInput, photo?: File): Promise<void>;
  update(id: string, patch: Partial<MaterialInput>, photo?: File): Promise<void>;
  remove(id: string): Promise<void>;
}

// My Inventory page (supplier). Table of the supplier's materials with search, category filter, quick price
// edit, low-stock warnings, and Add / Edit / Delete material (with an optional photo).
export function SupplierInventory({ materials, user, actions, initialSearch = "" }: { materials: Material[]; user: User; actions: InventoryActions; initialSearch?: string }) {
  const [search, setSearch] = useState(initialSearch);
  useEffect(() => setSearch(initialSearch), [initialSearch]);
  const [catFilter, setCatFilter] = useState("All");
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<Material | null>(null);
  const [editingPriceId, setEditingPriceId] = useState<string | null>(null);
  const [tempPrice, setTempPrice] = useState("");
  const [form, setForm] = useState<Partial<Material>>({});
  const [onRequest, setOnRequest] = useState(false);  // "Price on request" tick box in the form
  const [photo, setPhoto] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [modalError, setModalError] = useState("");
  const supplierMaterials = materials.filter(material =>
    material.supplierId === user.id || (!material.supplierId && material.supplier === user.company)
  );
  // Category filter buttons: "All" plus every category the supplier sells.
  const cats = useMemo(() => ["All", ...Array.from(new Set(supplierMaterials.map(m => m.category)))], [supplierMaterials]);
  // The rows shown: only this supplier's materials, matching the search box and the chosen category.
  const filtered = useMemo(() => materials.filter(m => {
    if (m.supplierId !== user.id && (m.supplierId || m.supplier !== user.company)) return false;
    const ms = m.name.toLowerCase().includes(search.toLowerCase()) || m.category.toLowerCase().includes(search.toLowerCase());
    return ms && (catFilter === "All" || m.category === catFilter);
  }), [materials, search, catFilter, user.id, user.company]);
  // "Add Material" button: opens an empty form with sensible defaults.
  function openAdd() { setOnRequest(false); setEditing(null); setPhoto(null); setModalError(""); setForm({ supplierId: user.id, name: "", category: "Cement", qty: 0, unit: "bag", price: 0, status: "In stock", supplier: user.company, district: "Kota Kinabalu", minStock: 50 }); setShowModal(true); }
  // "Edit" button: opens the form filled in with this material.
  function openEdit(m: Material) { setOnRequest(m.price == null); setEditing(m); setPhoto(null); setModalError(""); setForm({ ...m }); setShowModal(true); }
  // Runs an API call, showing any failure in the page's red alert instead of failing silently.
  async function attempt(action: () => Promise<void>, onError: (msg: string) => void = setError): Promise<boolean> {
    setBusy(true); setError(""); onError("");
    try { await action(); return true; }
    catch (e) { onError(e instanceof Error ? e.message : "Something went wrong."); return false; }
    finally { setBusy(false); }
  }
  // "Save" button in the form: checks the name, a whole quantity of 0 or more and a price above RM 0
  // (unless "Price on request" is ticked), then adds the new material or updates the existing one.
  async function save() {
    if (!form.name?.trim()) { setModalError("Give the material a name."); return; }
    const qty = Number(form.qty), price = Number(form.price), minStock = Number(form.minStock) || 0;
    if (!Number.isFinite(qty) || qty < 0 || !Number.isInteger(qty)) { setModalError("Quantity must be a whole number, 0 or more."); return; }
    if (!onRequest && (!Number.isFinite(price) || price <= 0)) { setModalError("Price must be more than RM 0, or tick \"Price on request\"."); return; }
    const input: MaterialInput = {
      name: form.name.trim(), category: form.category || "Cement", qty, price: onRequest ? null : price, minStock,
      unit: form.unit?.trim() || "unit", district: form.district || undefined,
    };
    const ok = await attempt(() => editing ? actions.update(editing.id, input, photo ?? undefined) : actions.create(input, photo ?? undefined), setModalError);
    if (ok) setShowModal(false);
  }
  // "Delete" button: asks "are you sure?" first, then removes the material.
  function del(id: string) { if (confirm("Delete this material?")) attempt(() => actions.remove(id)); }
  // Quick price edit in the table: saves the new price when it is a number above 0.
  function savePrice(id: string) {
    const p = parseFloat(tempPrice);
    setEditingPriceId(null);
    if (!isNaN(p) && p > 0) attempt(() => actions.update(id, { price: p }));
  }
  // Updates one field of the add/edit form as the supplier types.
  const upd = (k: string, v: string | number) => setForm(f => ({ ...f, [k]: v }));
  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row gap-3 justify-between">
        <div className="flex gap-2 flex-wrap">
          <div className="relative"><Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search inventory..." className="pl-8 pr-3 py-2 text-sm border border-gray-200 rounded-xl bg-white focus:outline-none w-52" /></div>
          <select value={catFilter} onChange={e => setCatFilter(e.target.value)} className="px-3 py-2 text-sm border border-gray-200 rounded-xl bg-white focus:outline-none">
            {cats.map(c => <option key={c}>{c}</option>)}
          </select>
        </div>
        <button onClick={openAdd} className="flex items-center gap-2 px-4 py-2 bg-[#2C3E50] hover:bg-[#243342] text-white text-sm font-bold rounded-xl transition-colors">
          <Plus size={15} />Add Material
        </button>
      </div>
      {error && <div className="flex items-center gap-2 text-red-600 text-sm bg-red-50 px-3 py-2 rounded-xl border border-red-100"><AlertTriangle size={14} />{error}</div>}
      <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead><tr className="bg-gray-50 border-b border-gray-100">
              {["Photo", "Material Name", "Category", "District", "Qty", "Unit", "Price (RM)", "Min Stock", "Status", "Actions"].map(h =>
                <th key={h} className="text-left text-xs text-gray-500 font-bold px-4 py-3 uppercase tracking-wide whitespace-nowrap">{h}</th>
              )}
            </tr></thead>
            <tbody className="divide-y divide-gray-50">
              {filtered.map(m => (
                <tr key={m.id} className={`hover:bg-gray-50/50 transition-colors ${m.status !== "In stock" ? "bg-orange-50/20" : ""}`}>
                  <td className="px-4 py-3">
                    <label className="relative block w-12 h-10 rounded-lg overflow-hidden bg-gray-100 group cursor-pointer">
                      <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" aria-label={`Upload photo for ${m.name}`}
                        onChange={e => { const f = e.target.files?.[0]; if (f) attempt(() => actions.update(m.id, {}, f)); }} />
                      {m.image ? <img src={m.image} alt={m.name} className="w-full h-full object-cover" /> : <ImageIcon size={16} className="absolute inset-0 m-auto text-gray-300" />}
                      <div className="absolute inset-0 bg-black/0 group-hover:bg-black/30 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-all">
                        <Upload size={12} className="text-white" />
                      </div>
                    </label>
                  </td>
                  <td className="px-4 py-3 font-semibold text-gray-900 whitespace-nowrap">{m.name}{m.rating != null && <span className="ml-1.5 text-xs font-semibold text-amber-600">★ {m.rating.toFixed(1)} ({m.ratingCount})</span>}</td>
                  <td className="px-4 py-3 text-gray-500 text-xs">{m.category}</td>
                  <td className="px-4 py-3"><DistrictBadge district={m.district || "KK"} /></td>
                  <td className="px-4 py-3 font-mono font-medium text-gray-800">{m.qty.toLocaleString()}</td>
                  <td className="px-4 py-3 text-gray-500 text-xs">{m.unit}</td>
                  <td className="px-4 py-3">
                    {editingPriceId === m.id ? (
                      <div className="flex items-center gap-1">
                        <input type="number" step="0.01" value={tempPrice} onChange={e => setTempPrice(e.target.value)} autoFocus
                          className="w-20 px-2 py-1 border border-yellow-400 rounded-lg text-xs focus:outline-none" />
                        <button onClick={() => savePrice(m.id)} className="text-green-600 hover:text-green-700"><CheckCircle size={14} /></button>
                        <button onClick={() => setEditingPriceId(null)} className="text-gray-400 hover:text-gray-600"><X size={14} /></button>
                      </div>
                    ) : (
                      <div className="flex items-center gap-1 group">
                        {m.price != null ? <span className="font-semibold text-gray-900">{m.price.toFixed(2)}</span> : <span className="text-xs text-gray-500">On request</span>}
                        <button onClick={() => { setEditingPriceId(m.id); setTempPrice(m.price != null ? String(m.price) : ""); }} className="opacity-0 group-hover:opacity-100 p-0.5 text-gray-400 hover:text-[#2C3E50] transition-all"><DollarSign size={13} /></button>
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-3 text-xs text-gray-500">{m.minStock || "—"}</td>
                  <td className="px-4 py-3"><StockBadge status={m.status} /></td>
                  <td className="px-4 py-3">
                    <div className="flex gap-1.5">
                      <button onClick={() => openEdit(m)} className="p-1.5 text-gray-400 hover:text-[#2C3E50] hover:bg-slate-100 rounded-lg transition-colors"><Edit2 size={14} /></button>
                      <button onClick={() => del(m.id)} className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"><Trash2 size={14} /></button>
                    </div>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && <tr><td colSpan={10} className="px-5 py-12 text-center text-gray-400 text-sm">No materials found</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
      {showModal && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md">
            <div className="flex items-center justify-between px-6 py-5 border-b border-gray-100">
              <h3 className="font-bold text-gray-900">{editing ? "Edit Material" : "Add New Material"}</h3>
              <button onClick={() => setShowModal(false)} className="text-gray-400 hover:text-gray-600"><X size={18} /></button>
            </div>
            <div className="p-6 space-y-4">
              <div><label htmlFor="mat-name" className="block text-sm font-semibold text-gray-700 mb-1">Material Name</label>
                <input id="mat-name" value={form.name || ""} onChange={e => upd("name", e.target.value)} className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none" /></div>
              <div className="grid grid-cols-2 gap-3">
                <div><label htmlFor="mat-category" className="block text-sm font-semibold text-gray-700 mb-1">Category</label>
                  <select id="mat-category" value={form.category || ""} onChange={e => upd("category", e.target.value)} className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none">
                    {["Cement","Steel","Bricks","Aggregate","Wood","Paint","Plumbing","Roofing","Boards"].map(c => <option key={c}>{c}</option>)}
                  </select></div>
                <div><label className="block text-sm font-semibold text-gray-700 mb-1">Status (automatic)</label>
                  <select value={getStockStatus(Number(form.qty) || 0, Number(form.minStock) || 0)} disabled className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm bg-gray-50 text-gray-500">
                    {["In stock","Low","Out of stock"].map(s => <option key={s}>{s}</option>)}
                  </select></div>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div><label htmlFor="mat-qty" className="block text-sm font-semibold text-gray-700 mb-1">Qty</label>
                  <input id="mat-qty" type="number" min="0" step="1" value={form.qty ?? ""} onChange={e => upd("qty", Number(e.target.value))} className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none" /></div>
                <div><label htmlFor="mat-unit" className="block text-sm font-semibold text-gray-700 mb-1">Unit</label>
                  <input id="mat-unit" value={form.unit || ""} onChange={e => upd("unit", e.target.value)} className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none" /></div>
                <div><label htmlFor="mat-price" className="block text-sm font-semibold text-gray-700 mb-1">Price (RM)</label>
                  <input id="mat-price" type="number" min="0.01" step="0.01" value={onRequest ? "" : form.price ?? ""} disabled={onRequest} onChange={e => upd("price", Number(e.target.value))} className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none disabled:bg-gray-50" /></div>
              </div>
              <label className="flex items-start gap-2 text-sm text-gray-700 cursor-pointer">
                <input type="checkbox" checked={onRequest} onChange={e => setOnRequest(e.target.checked)} className="mt-0.5 accent-[#2C3E50]" />
                <span><span className="font-semibold">Price on request</span><span className="block text-xs text-gray-400">Contractors won't see a price; they ask you for a quote instead.</span></span>
              </label>
              <div className="grid grid-cols-2 gap-3">
                <div><label htmlFor="mat-district" className="block text-sm font-semibold text-gray-700 mb-1">District</label>
                  <input id="mat-district" value={form.district || ""} onChange={e => upd("district", e.target.value)} className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none" /></div>
                <div><label htmlFor="mat-min" className="block text-sm font-semibold text-gray-700 mb-1">Min Stock Alert</label>
                  <input id="mat-min" type="number" min="0" value={form.minStock ?? ""} onChange={e => upd("minStock", Number(e.target.value))} className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none" /></div>
              </div>
              <div><label htmlFor="mat-photo" className="block text-sm font-semibold text-gray-700 mb-1">Photo</label>
                <input id="mat-photo" type="file" accept="image/jpeg,image/png,image/webp" aria-label="Material photo"
                  onChange={e => setPhoto(e.target.files?.[0] ?? null)}
                  className="w-full text-sm text-gray-600 file:mr-3 file:px-3 file:py-1.5 file:rounded-lg file:border-0 file:bg-slate-100 file:text-sm file:font-semibold" />
                <p className="text-xs text-gray-400 mt-1">JPG, PNG or WebP · Max 2MB</p></div>
              {modalError && <div className="flex items-center gap-2 text-red-600 text-sm bg-red-50 px-3 py-2 rounded-xl border border-red-100"><AlertTriangle size={14} />{modalError}</div>}
            </div>
            <div className="flex gap-3 px-6 pb-6">
              <button onClick={() => setShowModal(false)} className="flex-1 py-2.5 border border-gray-200 text-gray-700 text-sm font-semibold rounded-xl hover:bg-gray-50">Cancel</button>
              <button onClick={save} disabled={busy} className="flex-1 py-2.5 bg-[#2C3E50] text-white text-sm font-bold rounded-xl hover:bg-[#243342] disabled:opacity-60">{busy ? "Saving..." : editing ? "Save Changes" : "Add Material"}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
