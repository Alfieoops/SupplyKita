import { useState } from "react";
import { MapPin, MessageSquare, Phone, Shield, Star, X } from "lucide-react";
import type { Material } from "@/types/domain";
import { openStatus, type WeeklyHours } from "@/lib/hours";
import { formatKm } from "@/lib/geo";

// FR-C3: legitimacy, rating and contact for the supplier of a material. The SSM badge is optional in V2,
// and contact details only show if the supplier chose to share them.
export function SupplierInfoPopover({ material, hours, distance, onClose, onMessage }: {
  material: Material; hours: WeeklyHours | undefined; distance: number | undefined; onClose: () => void;
  onMessage?: () => Promise<void>;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  // "Message supplier" button: opens (or creates) the chat with this supplier; shows an error if it fails.
  async function message() {
    if (!onMessage) return;
    setBusy(true); setError("");
    try { await onMessage(); } catch (e) { setError(e instanceof Error ? e.message : "Could not open the conversation."); setBusy(false); }
  }
  const status = openStatus(hours ?? [], new Date());
  return (
    <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4" onClick={onClose}>
      <div role="dialog" aria-label={material.supplier} className="bg-white rounded-2xl shadow-2xl w-full max-w-sm" onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between px-6 py-5 border-b border-gray-100">
          <h3 className="font-bold text-gray-900">{material.supplier}</h3>
          <button onClick={onClose} aria-label="Close" className="text-gray-400 hover:text-gray-600"><X size={18} /></button>
        </div>
        <div className="p-6 space-y-4 text-sm">
          <div className="flex items-center gap-2">
            {material.supplierVerified ? <>
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-green-100 text-green-700"><Shield size={11} />SSM Verified</span>
              {material.supplierSsm && <span className="text-xs text-gray-400 font-mono">{material.supplierSsm}</span>}
            </> : <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-gray-100 text-gray-500">SSM not verified</span>}
          </div>
          <div className="flex items-center gap-2 text-gray-700">
            <Star size={15} className="text-amber-400 fill-amber-400" />
            {material.supplierRating != null && material.supplierRatingCount
              ? <span><span className="font-bold">{material.supplierRating.toFixed(1)}</span> <span className="text-gray-400">({material.supplierRatingCount} review{material.supplierRatingCount === 1 ? "" : "s"})</span></span>
              : <span className="text-gray-400">No ratings yet</span>}
          </div>
          {material.supplierPhone && (
            <a href={`tel:${material.supplierPhone.replace(/[^\d+]/g, "")}`} className="flex items-center gap-2 text-[#2C3E50] font-semibold hover:underline">
              <Phone size={15} />{material.supplierPhone}
            </a>
          )}
          <div className="flex items-center gap-2 text-gray-600">
            <MapPin size={15} className="text-gray-400" />{material.district ?? "District not set"}
            {distance != null && <span className="text-gray-400">· {formatKm(distance)} from your site</span>}
          </div>
          <p className={`text-xs font-semibold ${status.open ? "text-green-600" : "text-gray-500"}`}>{status.label}</p>
          {onMessage && (
            <button onClick={message} disabled={busy} className="w-full mt-1 py-2.5 bg-[#2C3E50] hover:bg-[#243342] text-white text-sm font-bold rounded-xl flex items-center justify-center gap-2 disabled:opacity-50">
              <MessageSquare size={15} />Message supplier
            </button>
          )}
          {error && <p className="text-xs text-red-600">{error}</p>}
        </div>
      </div>
    </div>
  );
}
