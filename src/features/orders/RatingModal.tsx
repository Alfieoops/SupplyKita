import { useState } from "react";
import { Star } from "lucide-react";
import type { Order } from "@/types/domain";

export type MaterialScore = { materialId: string; score: number };

// "Rate this order" pop-up: 1 to 5 stars and an optional comment for the supplier, shown after a delivery
// is confirmed. V2: each material can also get its own stars (optional; unrated ones are skipped).
export function RatingModal({ orderId, materials = [], onClose, onSubmit }: {
  orderId: string; materials?: { id: string; name: string }[]; onClose: () => void;
  onSubmit: (rating: number, comment: string, materialScores: MaterialScore[]) => Promise<void> | void;
}) {
  const [rating, setRating] = useState(0);
  const [scores, setScores] = useState<Record<string, number>>({});
  const [hover, setHover] = useState(0);
  const [comment, setComment] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  // "Submit Rating" button: needs at least one star; shows an error if the rating could not be saved.
  async function submit() {
    if (rating === 0 || saving) return;
    setSaving(true); setError("");
    try { await onSubmit(rating, comment, Object.entries(scores).map(([materialId, score]) => ({ materialId, score }))); }
    catch (e) { setError(e instanceof Error ? e.message : "Your rating could not be saved."); }
    finally { setSaving(false); }
  }
  return (
    <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm max-h-[90vh] overflow-y-auto">
        <div className="p-6 text-center border-b border-gray-100">
          <div className="w-14 h-14 bg-amber-50 rounded-2xl flex items-center justify-center mx-auto mb-3">
            <Star size={26} className="text-amber-500 fill-amber-400" />
          </div>
          <h3 className="text-lg font-bold text-gray-900">Rate Your Supplier</h3>
          <p className="text-sm text-gray-500 mt-1">Order #{orderId} has been delivered</p>
        </div>
        <div className="p-6 space-y-5">
          <div>
            <p className="text-sm font-semibold text-gray-700 mb-3 text-center">How was the service?</p>
            <div className="flex justify-center gap-2">
              {[1,2,3,4,5].map(n => (
                <button key={n} aria-label={`${n} star${n > 1 ? "s" : ""}`} onMouseEnter={() => setHover(n)} onMouseLeave={() => setHover(0)} onClick={() => setRating(n)}>
                  <Star size={32} className={`transition-colors ${n <= (hover || rating) ? "text-amber-400 fill-amber-400" : "text-gray-200"}`} />
                </button>
              ))}
            </div>
            <p className="text-center text-xs text-gray-400 mt-2">{["", "Poor", "Fair", "Good", "Very Good", "Excellent"][hover || rating] || "Click to rate"}</p>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">Comment (optional)</label>
            <textarea value={comment} onChange={e => setComment(e.target.value)} rows={3} placeholder="Share your experience with this supplier..."
              className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none resize-none" />
          </div>
          {materials.length > 0 && (
            <div>
              <p className="text-sm font-semibold text-gray-700 mb-2">Rate the materials (optional)</p>
              <ul className="space-y-1.5">
                {materials.map(m => (
                  <li key={m.id} data-testid="material-score" className="flex items-center justify-between gap-2">
                    <span className="text-sm text-gray-700 truncate">{m.name}</span>
                    <span className="flex gap-0.5 flex-shrink-0">
                      {[1, 2, 3, 4, 5].map(n => (
                        <button key={n} type="button" aria-label={`${m.name}: ${n} star${n > 1 ? "s" : ""}`} onClick={() => setScores(s => ({ ...s, [m.id]: n }))}>
                          <Star size={18} className={n <= (scores[m.id] ?? 0) ? "text-amber-400 fill-amber-400" : "text-gray-200"} />
                        </button>
                      ))}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {error && <p className="text-sm text-red-600 text-center">{error}</p>}
          <div className="flex gap-3">
            <button onClick={onClose} className="flex-1 py-2.5 border border-gray-200 text-gray-700 text-sm font-medium rounded-xl hover:bg-gray-50 transition-colors">Skip</button>
            <button onClick={submit} disabled={rating === 0 || saving}
              className="flex-1 py-2.5 bg-[#2C3E50] text-white text-sm font-semibold rounded-xl hover:bg-[#243342] transition-colors disabled:opacity-40">
              {saving ? "Saving..." : "Submit Rating"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
