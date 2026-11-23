import { useState } from "react";
import { Plus, X } from "lucide-react";
import type { Material, PaymentMethod, Project } from "@/types/domain";
import type { QuoteRequestInput } from "@/lib/api/quotes";
import { malaysiaToday } from "@/lib/dateRange";

type Row = { materialId: string; quantity: string; targetPrice: string };
const input = "w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none bg-white";

// The contractor asks one supplier for prices (report Fig. 4.16, step 1).
export function RequestQuoteDialog({ supplierId, materials, projects, defaultAddress, initialRows, onSubmit, onClose }: {
  supplierId: string; materials: Material[]; projects: Project[]; defaultAddress: string;
  initialRows?: { materialId: string; quantity: number }[];
  onSubmit: (input: QuoteRequestInput) => Promise<void>; onClose: () => void;
}) {
  const own = materials.filter(m => m.supplierId === supplierId);
  const [rows, setRows] = useState<Row[]>(initialRows?.map(r => ({ materialId: r.materialId, quantity: String(r.quantity), targetPrice: "" }))
    ?? [{ materialId: "", quantity: "", targetPrice: "" }]);
  const [projectId, setProjectId] = useState((projects.find(p => p.isDefault) ?? projects[0])?.id ?? "");
  const [milestoneId, setMilestoneId] = useState("");
  const milestones = (projects.find(p => p.id === projectId)?.milestones ?? []).filter(m => !m.doneAt);
  const [neededBy, setNeededBy] = useState("");
  const [address, setAddress] = useState(defaultAddress);
  const [method, setMethod] = useState<PaymentMethod>("Credit Terms (30 days)");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  // Updates one row of the material list (material, quantity or target price).
  const set = (i: number, patch: Partial<Row>) => setRows(rs => rs.map((r, j) => (j === i ? { ...r, ...patch } : r)));

  // "Send request" button: checks each material is listed once with a whole quantity, target prices are above
  // RM 0, the date is not in the past, and a project and address are chosen, then sends the quote request.
  async function submit() {
    const items = rows.filter(r => r.materialId).map(r => ({ materialId: r.materialId, quantity: Number(r.quantity), targetPrice: r.targetPrice ? Number(r.targetPrice) : undefined }));
    if (items.length === 0) { setError("Add at least one material."); return; }
    if (new Set(items.map(i => i.materialId)).size !== items.length) { setError("List each material only once, with its total quantity."); return; }
    if (items.some(i => !Number.isInteger(i.quantity) || i.quantity <= 0)) { setError("Quantities must be whole numbers above 0."); return; }
    if (items.some(i => i.targetPrice != null && !(i.targetPrice > 0))) { setError("Target prices must be above RM 0."); return; }
    if (neededBy && neededBy < malaysiaToday()) { setError("Needed by can't be in the past."); return; }
    if (!projectId || !address.trim()) { setError("Choose a project folder and a delivery address."); return; }
    setBusy(true); setError("");
    try { await onSubmit({ supplierId, projectId, deliveryAddress: address.trim(), paymentMethod: method, neededBy: neededBy || undefined, items, note, milestoneId: milestoneId || undefined }); }
    catch (e) { setError(e instanceof Error ? e.message : "The request could not be sent."); setBusy(false); }
  }

  return (
    <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
      <div role="dialog" aria-label="Request a quote" className="bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
          <h3 className="font-bold text-gray-900">Request a quote</h3>
          <button onClick={onClose} aria-label="Close" className="text-gray-400 hover:text-gray-600"><X size={18} /></button>
        </div>
        <div className="p-6 space-y-3">
          {rows.map((r, i) => (
            <div key={i} className="grid grid-cols-6 gap-2 items-end">
              <label className="col-span-3 text-xs font-semibold text-gray-600">Material
                <select aria-label={`Material ${i + 1}`} value={r.materialId} onChange={e => set(i, { materialId: e.target.value })} className={input}>
                  <option value="">Choose...</option>
                  {own.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}
                </select>
              </label>
              <label className="col-span-1 text-xs font-semibold text-gray-600">Qty<input aria-label={`Quantity ${i + 1}`} type="number" min="1" step="1" value={r.quantity} onChange={e => set(i, { quantity: e.target.value })} className={input} /></label>
              <label className="col-span-2 text-xs font-semibold text-gray-600">Target RM (optional)<input aria-label={`Target price ${i + 1}`} type="number" min="0.01" step="0.01" value={r.targetPrice} onChange={e => set(i, { targetPrice: e.target.value })} className={input} /></label>
            </div>
          ))}
          <button onClick={() => setRows(rs => [...rs, { materialId: "", quantity: "", targetPrice: "" }])} className="text-xs font-bold text-[#2C3E50] flex items-center gap-1"><Plus size={12} />Add material</button>
          <div className="grid grid-cols-2 gap-2">
            <label className="text-xs font-semibold text-gray-600">Project folder
              <select aria-label="Project folder" value={projectId} onChange={e => { setProjectId(e.target.value); setMilestoneId(""); }} className={input}>
                {projects.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </label>
            <label className="text-xs font-semibold text-gray-600">Needed by<input aria-label="Needed by" type="date" min={malaysiaToday()} value={neededBy} onChange={e => setNeededBy(e.target.value)} className={input} /></label>
          </div>
          {milestones.length > 0 && (
            <label className="block text-xs font-semibold text-gray-600">Milestone (optional)
              <select aria-label="Milestone" value={milestoneId} onChange={e => { setMilestoneId(e.target.value); const due = milestones.find(m => m.id === e.target.value)?.dueDate; if (due && !neededBy && due >= malaysiaToday()) setNeededBy(due); }} className={input}>
                <option value="">None</option>
                {milestones.map(m => <option key={m.id} value={m.id}>{m.name}{m.dueDate ? ` (due ${m.dueDate})` : ""}</option>)}
              </select>
            </label>
          )}
          <label className="block text-xs font-semibold text-gray-600">Delivery address<input aria-label="Delivery address" maxLength={500} value={address} onChange={e => setAddress(e.target.value)} className={input} /></label>
          <label className="block text-xs font-semibold text-gray-600">Payment method
            <select aria-label="Payment method" value={method} onChange={e => setMethod(e.target.value as PaymentMethod)} className={input}>
              <option>Online Banking</option><option>Bank Transfer</option><option>Credit Terms (30 days)</option>
            </select>
          </label>
          <label className="block text-xs font-semibold text-gray-600">Note<textarea aria-label="Note" value={note} onChange={e => setNote(e.target.value)} rows={2} maxLength={1000} className={`${input} resize-none`} /></label>
          {error && <p className="text-sm text-red-600">{error}</p>}
          <div className="flex gap-2 pt-1">
            <button onClick={onClose} className="flex-1 py-2.5 border border-gray-200 text-sm font-bold rounded-xl">Cancel</button>
            <button onClick={submit} disabled={busy} className="flex-1 py-2.5 bg-[#2C3E50] text-white text-sm font-bold rounded-xl disabled:opacity-50">{busy ? "Sending..." : "Send request"}</button>
          </div>
        </div>
      </div>
    </div>
  );
}
