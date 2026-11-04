import { ArrowDown, ArrowUp, X } from "lucide-react";
import { WIDGETS, moveWidget, toggleWidget, DEFAULT_LAYOUT, type LayoutEntry } from "./widgets";

// The display name of a dashboard widget.
const title = (id: string) => WIDGETS.find(w => w.id === id)!.title;

// Side panel that edits a draft layout; the dashboard previews the draft while it is open.
export function CustomisePanel({ draft, onChange, onSave, onCancel, busy, error }: {
  draft: LayoutEntry[]; onChange(l: LayoutEntry[]): void; onSave(): void; onCancel(): void; busy: boolean; error: string;
}) {
  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/30" onClick={onCancel}>
      <div role="dialog" aria-label="Customise dashboard" onClick={e => e.stopPropagation()}
        className="h-full w-full max-w-sm bg-white shadow-2xl flex flex-col">
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
          <h3 className="font-bold text-gray-900">Customise dashboard</h3>
          <button onClick={onCancel} aria-label="Close" className="text-gray-400 hover:text-gray-600"><X size={18} /></button>
        </div>
        <ul className="flex-1 overflow-y-auto p-3 space-y-1.5">
          {draft.map((e, i) => (
            <li key={e.id} className="flex items-center gap-2 rounded-xl border border-gray-100 px-3 py-2">
              <button role="switch" aria-checked={e.visible} aria-label={`Show ${title(e.id)}`} onClick={() => onChange(toggleWidget(draft, e.id))}
                className={`w-9 h-5 rounded-full relative transition-colors flex-shrink-0 ${e.visible ? "bg-[#2C3E50]" : "bg-gray-200"}`}>
                <span className={`absolute top-0.5 w-4 h-4 rounded-full bg-white transition-all ${e.visible ? "left-[18px]" : "left-0.5"}`} />
              </button>
              <span className={`flex-1 text-sm ${e.visible ? "text-gray-800 font-semibold" : "text-gray-400"}`}>{title(e.id)}</span>
              <button aria-label={`Move ${title(e.id)} up`} disabled={i === 0} onClick={() => onChange(moveWidget(draft, e.id, -1))}
                className="p-1 rounded-lg text-gray-500 hover:bg-gray-100 disabled:opacity-30"><ArrowUp size={14} /></button>
              <button aria-label={`Move ${title(e.id)} down`} disabled={i === draft.length - 1} onClick={() => onChange(moveWidget(draft, e.id, 1))}
                className="p-1 rounded-lg text-gray-500 hover:bg-gray-100 disabled:opacity-30"><ArrowDown size={14} /></button>
            </li>
          ))}
        </ul>
        <div className="border-t border-gray-100 p-4 space-y-2">
          {error && <p className="text-sm text-red-600">{error}</p>}
          <button onClick={() => onChange(DEFAULT_LAYOUT)} className="w-full py-2 text-xs font-bold text-[#2C3E50] hover:underline">Reset to default</button>
          <div className="flex gap-2">
            <button onClick={onCancel} className="flex-1 py-2.5 border border-gray-200 text-sm font-bold rounded-xl">Cancel</button>
            <button onClick={onSave} disabled={busy} className="flex-1 py-2.5 bg-[#2C3E50] text-white text-sm font-bold rounded-xl disabled:opacity-50">{busy ? "Saving..." : "Save"}</button>
          </div>
        </div>
      </div>
    </div>
  );
}
