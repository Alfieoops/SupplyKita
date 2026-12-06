import { useEffect, useState, useMemo } from "react";
import { Package, Search, Plus, CheckCircle, Building2, Filter, Scale, FileText, ShieldCheck, X } from "lucide-react";
import type { Project } from "@/types/domain";
import type { WeeklyHours } from "@/lib/hours";
import { openStatus } from "@/lib/hours";
import { formatKm } from "@/lib/geo";
import { useDistanceFrom } from "./useDistanceFrom";
import { SupplierInfoPopover } from "./SupplierInfoPopover";
import type { Material, CartItem } from "@/types/domain";
import { fmt } from "@/lib/format";
import { StockBadge, DistrictBadge } from "@/components/badges";

type SortBy = "Relevance" | "Nearest" | "Price low to high";

// Browse Catalog page (contractor). Shows materials from the suppliers in the contractor's network, with search,
// filters (category, supplier, district, availability, max price), sorting, distance from the chosen project and open-now status.
export function ContractorCatalog({ materials, cart, setCart, compareList, setCompareList, setPage, projects, hours, userId, initialSearch = "", initialSupplier = "All", onMessageSupplier, onRequestQuote }: {
  materials: Material[]; cart: CartItem[]; setCart: (c: CartItem[]) => void;
  compareList: string[]; setCompareList: (l: string[]) => void; setPage: (p: string) => void;
  projects: Project[]; hours: Map<string, WeeklyHours>; userId: string; initialSearch?: string; initialSupplier?: string;
  onMessageSupplier?: (supplierId: string) => Promise<void>;
  onRequestQuote?: (m: Material) => Promise<void>;
}) {
  // Which project site distances are measured from (see useDistanceFrom).
  const { project, choose, distanceTo } = useDistanceFrom(projects, userId);
  const [sortBy, setSortBy] = useState<SortBy>("Relevance");
  const [infoFor, setInfoFor] = useState<Material | null>(null);
  const [search, setSearch] = useState(initialSearch);
  useEffect(() => setSearch(initialSearch), [initialSearch]);
  const [catFilter, setCatFilter] = useState("All");
  const [supFilter, setSupFilter] = useState(initialSupplier);
  useEffect(() => setSupFilter(initialSupplier), [initialSupplier]);
  const [distFilter, setDistFilter] = useState("All");
  const [availOnly, setAvailOnly] = useState(false);
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [showFilters, setShowFilters] = useState(false);  // narrow screens: the Filters panel opens from a button
  const [maxPrice, setMaxPrice] = useState(300);
  // Choices for the Category, Supplier and District filter drop-downs ("All" plus every value in the catalog).
  const cats = useMemo(() => ["All", ...Array.from(new Set(materials.map(m => m.category)))], [materials]);
  const sups = useMemo(() => ["All", ...Array.from(new Set(materials.map(m => m.supplier)))], [materials]);
  const dists = useMemo(() => ["All", ...Array.from(new Set(materials.filter(m => m.district).map(m => m.district!)))], [materials]);
  // The list actually shown: applies the search box and every filter, then the chosen sort order.
  const filtered = useMemo(() => materials.filter(m => {
    if (search && !m.name.toLowerCase().includes(search.toLowerCase()) && !m.category.toLowerCase().includes(search.toLowerCase())) return false;
    if (catFilter !== "All" && m.category !== catFilter) return false;
    if (supFilter !== "All" && m.supplier !== supFilter) return false;
    if (distFilter !== "All" && m.district !== distFilter) return false;
    if (availOnly && m.status === "Out of stock") return false;
    if (verifiedOnly && !m.supplierVerified) return false;
    if (m.price != null && m.price > maxPrice) return false;  // price-on-request items always show
    return true;
  }).sort((a, b) => {
    if (sortBy === "Price low to high") return (a.price ?? Infinity) - (b.price ?? Infinity);
    if (sortBy === "Nearest") return (distanceTo(a) ?? Infinity) - (distanceTo(b) ?? Infinity);
    return 0;
  }), [materials, search, catFilter, supFilter, distFilter, availOnly, verifiedOnly, maxPrice, sortBy, project]); // eslint-disable-line react-hooks/exhaustive-deps
  // "Add to Cart" button: adds one unit, or one more if it is already in the cart, but never more than the stock.
  function addToCart(m: Material) {
    const ex = cart.find(c => c.material.id === m.id);
    if (m.price == null || m.qty <= 0 || (ex && ex.qty >= m.qty)) return;
    if (ex) setCart(cart.map(c => c.material.id === m.id ? { ...c, material: m, qty: c.qty + 1 } : c));
    else setCart([...cart, { material: m, qty: 1 }]);
  }
  // "Compare" checkbox: adds or removes the material from the comparison list (up to 3 materials).
  function toggleCompare(id: string) {
    if (compareList.includes(id)) setCompareList(compareList.filter(i => i !== id));
    else if (compareList.length < 3) setCompareList([...compareList, id]);
  }
  const cartIds = new Set(cart.map(c => c.material.id));
  return (
    <div className="flex flex-col lg:flex-row gap-5">
      <aside className={`${showFilters ? "block" : "hidden"} lg:block w-full lg:w-56 flex-shrink-0`}>
        <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-4 lg:sticky lg:top-20">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-xs font-extrabold text-gray-700 uppercase tracking-widest flex items-center gap-1.5"><Filter size={13} />Filters</h3>
            <button type="button" onClick={() => setShowFilters(false)} aria-label="Close filters"
              className="lg:hidden p-1.5 -m-1.5 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-100"><X size={18} /></button>
          </div>
          <div className="space-y-5">
            <div>
              <p className="text-xs font-bold text-gray-500 mb-2">Category</p>
              <div className="space-y-0.5">{cats.map(c => <button key={c} onClick={() => setCatFilter(c)} className={`w-full text-left text-xs px-2 py-1.5 rounded-lg transition-colors ${catFilter === c ? "bg-[#2C3E50] text-white font-bold" : "text-gray-600 hover:bg-gray-50"}`}>{c}</button>)}</div>
            </div>
            <div>
              <p className="text-xs font-bold text-gray-500 mb-2">District</p>
              <select value={distFilter} onChange={e => setDistFilter(e.target.value)} className="w-full px-2 py-1.5 text-xs border border-gray-200 rounded-lg focus:outline-none">
                {dists.map(d => <option key={d}>{d}</option>)}
              </select>
            </div>
            <div>
              <p className="text-xs font-bold text-gray-500 mb-2">Max Price: RM {maxPrice}</p>
              <input type="range" min={1} max={300} value={maxPrice} onChange={e => setMaxPrice(Number(e.target.value))} className="w-full accent-[#F1C40F]" />
            </div>
            <div>
              <p className="text-xs font-bold text-gray-500 mb-2">Supplier</p>
              <select value={supFilter} onChange={e => setSupFilter(e.target.value)} className="w-full px-2 py-1.5 text-xs border border-gray-200 rounded-lg focus:outline-none">
                {sups.map(s => <option key={s}>{s}</option>)}
              </select>
            </div>
            <label className="flex items-center gap-2 text-xs text-gray-600 cursor-pointer">
              <input type="checkbox" checked={availOnly} onChange={e => setAvailOnly(e.target.checked)} className="accent-[#F1C40F]" />
              In stock only
            </label>
            <label className="flex items-center gap-2 text-xs text-gray-600 cursor-pointer">
              <input type="checkbox" checked={verifiedOnly} onChange={e => setVerifiedOnly(e.target.checked)} className="accent-[#F1C40F]" />
              SSM-verified suppliers only
            </label>
          </div>
        </div>
      </aside>
      <div className="flex-1 space-y-4">
        <div className="flex gap-2 items-center">
          <button type="button" onClick={() => setShowFilters(v => !v)} aria-expanded={showFilters}
            className={`lg:hidden flex items-center gap-1.5 px-3 py-2 text-sm font-semibold border rounded-xl ${showFilters ? "bg-[#2C3E50] text-white border-[#2C3E50]" : "bg-white text-gray-700 border-gray-200"}`}>
            <Filter size={14} />Filters
          </button>
          <div className="relative flex-1"><Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search materials..."
              className="w-full pl-8 pr-3 py-2 text-sm border border-gray-200 rounded-xl bg-white focus:outline-none" /></div>
          <label htmlFor="distance-from" className="sr-only">Distance from</label>
          <select id="distance-from" value={project?.id ?? ""} onChange={e => choose(e.target.value)} title="Distance from"
            className="px-3 py-2 text-sm border border-gray-200 rounded-xl bg-white focus:outline-none max-w-[14rem]">
            {projects.length === 0 && <option value="">No project folders</option>}
            {projects.map(p => <option key={p.id} value={p.id}>{p.name}{p.lat == null ? " (no map pin)" : ""}</option>)}
          </select>
          <label htmlFor="sort-by" className="sr-only">Sort by</label>
          <select id="sort-by" value={sortBy} onChange={e => setSortBy(e.target.value as SortBy)}
            className="px-3 py-2 text-sm border border-gray-200 rounded-xl bg-white focus:outline-none">
            {(["Relevance", "Nearest", "Price low to high"] as SortBy[]).map(o => <option key={o}>{o}</option>)}
          </select>
          {compareList.length > 0 && (
            <button onClick={() => setPage("c-compare")} className="flex items-center gap-2 px-4 py-2 bg-[#F1C40F] hover:bg-[#d4ab0d] text-[#1a252f] text-sm font-bold rounded-xl flex-shrink-0">
              <Scale size={14} />Compare ({compareList.length}/3)
            </button>
          )}
        </div>
        <p className="text-xs text-gray-500 font-medium">
          {filtered.length} materials found
          {project && project.lat == null && <span className="text-gray-400"> · Add a map pin to "{project.name}" on your dashboard to see distances</span>}
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map(m => {
            const inCompare = compareList.includes(m.id);
            const cartItem = cart.find(c => c.material.id === m.id);
            const atStockLimit = !!cartItem && cartItem.qty >= m.qty;
            const distance = distanceTo(m);
            const open = openStatus(hours.get(m.supplierId ?? "") ?? [], new Date());
            return (
              <div key={m.id} data-testid="material-card" className={`bg-white rounded-xl border shadow-sm hover:shadow-md transition-all overflow-hidden ${inCompare ? "border-[#F1C40F] ring-2 ring-[#F1C40F]/30" : "border-gray-100"}`}>
                <div className="relative h-[160px] bg-gray-100 overflow-hidden">
                  {m.image && <img src={m.image} alt={m.name} className="w-full h-full object-cover" />}
                  <div className="absolute top-2 left-2"><StockBadge status={m.status} /></div>
                  <div className="absolute top-2 right-2"><DistrictBadge district={m.district || "KK"} /></div>
                  <label className="absolute bottom-2 right-2 flex items-center gap-1.5 bg-white/90 px-2 py-1 rounded-lg cursor-pointer shadow-sm border border-gray-200">
                    <input type="checkbox" checked={inCompare} onChange={() => toggleCompare(m.id)} className="accent-[#2C3E50] w-3 h-3" />
                    <span className="text-[10px] font-bold text-gray-600">Compare</span>
                  </label>
                </div>
                <div className="p-4">
                  <h4 className="font-bold text-gray-900 text-sm leading-snug mb-0.5">{m.name}</h4>
                  <p className="text-xs text-gray-400 mb-1 flex items-center gap-1"><Building2 size={10} />
                    <button onClick={() => setInfoFor(m)} className="hover:text-[#2C3E50] hover:underline text-left">{m.supplier}</button>
                    {m.supplierVerified && <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[10px] font-semibold bg-green-100 text-green-700"><ShieldCheck size={10} />Verified</span>}
                  </p>
                  <p className="text-xs mb-1 flex items-center gap-2">
                    {distance != null && <span className="font-semibold text-[#2C3E50]">{formatKm(distance)}</span>}
                    <span className={open.open ? "text-green-600 font-semibold" : "text-gray-400"}>{open.label}</span>
                  </p>
                  <p className="text-xs text-gray-400 mb-2">{m.category} · per {m.unit}
                    {m.rating != null && <span className="ml-1.5 text-amber-600 font-semibold" title={`${m.ratingCount} material review${m.ratingCount === 1 ? "" : "s"}`}>★ {m.rating.toFixed(1)} ({m.ratingCount})</span>}</p>
                  {m.grade && <span className="text-xs text-[#2C3E50] font-semibold bg-slate-50 px-2 py-0.5 rounded-lg">{m.grade}</span>}
                  <div className="flex items-center justify-between mt-3">
                    {m.price == null ? (
                      <>
                        <span className="text-sm font-bold text-gray-500">Price on request</span>
                        <button onClick={() => onRequestQuote?.(m)} disabled={!onRequestQuote}
                          className="flex items-center gap-1 px-3 py-1.5 text-xs font-bold rounded-xl bg-[#F1C40F] hover:bg-[#d4ac0d] text-[#1a252f] disabled:opacity-50">
                          <FileText size={12} />Request quote
                        </button>
                      </>
                    ) : (<>
                    <span className="text-xl font-extrabold text-gray-900">{fmt(m.price)}</span>
                    <button onClick={() => addToCart(m)} disabled={m.qty <= 0 || atStockLimit}
                      className={`flex items-center gap-1 px-3 py-1.5 text-xs font-bold rounded-xl transition-all ${m.qty <= 0 || atStockLimit ? "bg-gray-100 text-gray-400 cursor-not-allowed" : cartIds.has(m.id) ? "bg-green-50 text-green-700 border-2 border-green-200" : "bg-[#2C3E50] hover:bg-[#243342] text-white"}`}>
                      {atStockLimit ? "Stock limit reached" : cartIds.has(m.id) ? <><CheckCircle size={12} />Add another</> : <><Plus size={12} />Add to Cart</>}
                    </button>
                    </>)}
                  </div>
                </div>
              </div>
            );
          })}
          {materials.length === 0 && (
            <div className="col-span-3 text-center py-16 text-gray-400">
              <Building2 size={40} className="mx-auto mb-3 opacity-40" />
              <p className="text-sm font-semibold text-gray-600">Your catalog is empty</p>
              <p className="text-sm mt-1">It shows materials from the suppliers in your network. Invite the suppliers you work with to get started.</p>
              <button onClick={() => setPage("c-suppliers")} className="mt-4 px-4 py-2 bg-[#2C3E50] text-white text-xs font-bold rounded-lg">Invite a supplier</button>
            </div>
          )}
          {materials.length > 0 && filtered.length === 0 && (
            <div className="col-span-3 text-center py-16 text-gray-400">
              <Package size={40} className="mx-auto mb-3 opacity-40" /><p className="text-sm">No materials match your filters</p>
              <button onClick={() => { setSearch(""); setCatFilter("All"); setDistFilter("All"); setSupFilter("All"); setAvailOnly(false); setVerifiedOnly(false); setMaxPrice(300); }} className="mt-3 text-xs text-[#2C3E50] font-bold hover:underline">Clear all filters</button>
            </div>
          )}
        </div>
      </div>
      {infoFor && <SupplierInfoPopover material={infoFor} hours={hours.get(infoFor.supplierId ?? "")} distance={distanceTo(infoFor)} onClose={() => setInfoFor(null)}
        onMessage={onMessageSupplier && infoFor.supplierId ? () => onMessageSupplier(infoFor.supplierId!) : undefined} />}
    </div>
  );
}
