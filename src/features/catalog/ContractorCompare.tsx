import { Package, Plus, X, CheckCircle, Scale, ShieldCheck } from "lucide-react";
import { Select } from "@/app/components/ui/select";
import type { Project } from "@/types/domain";
import { openStatus, type WeeklyHours } from "@/lib/hours";
import { formatKm } from "@/lib/geo";
import { useDistanceFrom } from "./useDistanceFrom";
import type { Material, CartItem } from "@/types/domain";
import { fmt } from "@/lib/format";
import { StockBadge, DistrictBadge } from "@/components/badges";

// Compare Materials page (contractor). Shows 2 to 3 selected materials side by side: price, stock,
// supplier rating, district, distance and opening hours.
export function ContractorCompare({ materials, compareList, setCompareList, cart, setCart, setPage, projects, hours, userId }: {
  materials: Material[]; compareList: string[]; setCompareList: (l: string[]) => void;
  cart: CartItem[]; setCart: (c: CartItem[]) => void; setPage: (p: string) => void;
  projects: Project[]; hours: Map<string, WeeklyHours>; userId: string;
}) {
  const { project, distanceTo } = useDistanceFrom(projects, userId);
  const items = materials.filter(m => compareList.includes(m.id));
  // "Add to Cart" button on a compared material (same rule as the catalog: never more than the stock).
  function addToCart(m: Material) {
    const ex = cart.find(c => c.material.id === m.id);
    if (m.price == null || m.qty <= 0 || (ex && ex.qty >= m.qty)) return;
    if (ex) setCart(cart.map(c => c.material.id === m.id ? { ...c, material: m, qty: c.qty + 1 } : c));
    else setCart([...cart, { material: m, qty: 1 }]);
  }
  if (items.length < 2) {
    return (
      <div className="text-center py-20 text-gray-400">
        <Scale size={48} className="mx-auto mb-4 opacity-30" />
        <h3 className="text-lg font-bold text-gray-700 mb-2">No items selected for comparison</h3>
        <p className="text-sm mb-5">Select 2 to 3 materials from the catalog to compare side by side.</p>
        <button onClick={() => setPage("c-catalog")} className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#2C3E50] text-white font-bold rounded-xl text-sm"><Package size={15} />Go to Catalog</button>
      </div>
    );
  }
  const rows: { label: string; key: string }[] = [
    { label: "Product", key: "name" }, { label: "Category", key: "category" },
    { label: "Supplier", key: "supplier" }, { label: "SSM Verified", key: "verified" }, { label: "Supplier Rating", key: "rating" }, { label: "Material Rating", key: "materialRating" }, { label: "District", key: "district" },
    { label: project ? `Distance (${project.name})` : "Distance", key: "distance" }, { label: "Opening Hours", key: "hours" }, { label: "Grade / Spec", key: "grade" },
    { label: "Weight / Vol", key: "weight" }, { label: "Price per Unit", key: "price" }, { label: "Unit", key: "unit" },
    { label: "Availability", key: "status" }, { label: "Stock Qty", key: "qty" }, { label: "Order", key: "actions" },
  ];
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-gray-500">Comparing {items.length} materials</p>
        <button onClick={() => { setCompareList([]); setPage("c-catalog"); }} className="text-xs text-[#2C3E50] font-bold hover:underline flex items-center gap-1"><X size={12} />Clear comparison</button>
      </div>
      <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <colgroup><col className="w-36" />{items.map(m => <col key={m.id} />)}</colgroup>
            <tbody>
              {rows.map(({ label, key }) => (
                <tr key={label} className="border-b border-gray-50 last:border-0">
                  <td className="px-5 py-3.5 bg-gray-50 text-xs font-bold text-gray-500 uppercase tracking-wide whitespace-nowrap">{label}</td>
                  {items.map(m => (
                    <td key={m.id} className="px-5 py-3.5 border-l border-gray-50">
                      {key === "name" && (
                        <div className="space-y-2">
                          <div className="w-full h-28 bg-gray-100 rounded-xl overflow-hidden">{m.image && <img src={m.image} alt={m.name} className="w-full h-full object-cover" />}</div>
                          <span className="block font-bold text-gray-900">{m.name}</span>
                        </div>
                      )}
                      {key === "price" && (m.price != null ? <span className="text-xl font-extrabold text-[#2C3E50]">{fmt(m.price)}</span> : <span className="text-sm font-bold text-gray-500">Price on request</span>)}
                      {key === "status" && <StockBadge status={m.status} />}
                      {key === "verified" && (m.supplierVerified ? <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold bg-green-100 text-green-700"><ShieldCheck size={11} />Verified</span> : <span className="text-gray-500">Not verified</span>)}
                      {key === "district" && m.district && <DistrictBadge district={m.district} />}
                      {key === "distance" && <span className="text-gray-700">{distanceTo(m) != null ? formatKm(distanceTo(m)!) : "—"}</span>}
                      {key === "hours" && (() => { const st = openStatus(hours.get(m.supplierId ?? "") ?? [], new Date()); return <span className={st.open ? "text-green-600 font-semibold" : "text-gray-500"}>{st.label}</span>; })()}
                      {key === "rating" && <span className="text-gray-700">{m.supplierRating != null && m.supplierRatingCount ? `★ ${m.supplierRating.toFixed(1)} (${m.supplierRatingCount})` : "No ratings yet"}</span>}
                      {key === "materialRating" && <span className="text-gray-700">{m.rating != null ? `★ ${m.rating.toFixed(1)} (${m.ratingCount})` : "No reviews yet"}</span>}
                      {key === "actions" && m.price == null && <span className="text-xs text-gray-500">Request a quote from the catalog</span>}
                      {key === "actions" && m.price != null && <button onClick={() => addToCart(m)} disabled={m.qty <= 0 || (cart.find(c => c.material.id === m.id)?.qty || 0) >= m.qty}
                        className={`flex items-center gap-1 px-3 py-1.5 text-xs font-bold rounded-xl ${m.qty <= 0 || (cart.find(c => c.material.id === m.id)?.qty || 0) >= m.qty ? "bg-gray-100 text-gray-400 cursor-not-allowed" : cart.some(c => c.material.id === m.id) ? "bg-green-50 text-green-700 border border-green-200" : "bg-[#2C3E50] text-white hover:bg-[#243342]"}`}>
                        {(cart.find(c => c.material.id === m.id)?.qty || 0) >= m.qty ? "Stock limit reached" : cart.some(c => c.material.id === m.id) ? <><CheckCircle size={12} />Add another</> : <><Plus size={12} />Add to Cart</>}
                      </button>}
                      {!["image","name","price","status","district","actions","distance","hours","rating","materialRating","verified"].includes(key) && <span className="text-gray-700">{(m as any)[key] ?? "—"}</span>}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
