import { useState } from "react";
import { AlertTriangle, CalendarDays, Flag, Plus, Trash2, X } from "lucide-react";
import type { Order, Project } from "@/types/domain";
import { OrderStatusBadge } from "@/components/badges";
import { fmt } from "@/lib/format";
import { completionLabel, milestoneProgress, milestoneWarning } from "./timeline";

export interface TimelineActions {
  saveDates(startDate?: string, endDate?: string): Promise<void>;
  addMilestone(name: string, dueDate?: string): Promise<void>;
  updateMilestone(id: string, patch: { name?: string; dueDate?: string | null; done?: boolean }): Promise<void>;
  deleteMilestone(id: string): Promise<void>;
}

const input = "px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none bg-[#F4F7F6]";
const shortDate = (d: string) => new Date(d + "T00:00:00").toLocaleDateString("en-MY", { day: "numeric", month: "short", year: "numeric" });

// Project Timeline pop-up (contractor). Start and expected completion dates, the project's milestones
// (tick when done), the orders tagged to each milestone, and a warning when a milestone is close but
// its materials haven't arrived.
export function ProjectTimeline({ project, orders, actions, onClose }: {
  project: Project; orders: Order[]; actions: TimelineActions; onClose(): void;
}) {
  const [dates, setDates] = useState({ start: project.startDate ?? "", end: project.endDate ?? "" });
  const [draft, setDraft] = useState({ name: "", due: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  // Ticks show straight away; a failed save puts the box back.
  const [ticked, setTicked] = useState<Record<string, boolean>>({});
  const milestones = project.milestones ?? [];
  const progress = milestoneProgress(project);
  const label = completionLabel(project);
  const untagged = orders.filter(o => o.projectId === project.id && !o.milestoneId && o.status !== "Cancelled").length;

  // Runs one save (dates, add, tick, delete): disables the form while it works and shows any error.
  async function run(action: () => Promise<void>) {
    setBusy(true); setError("");
    try { await action(); } catch (e) { setError(e instanceof Error ? e.message : "That didn't work. Please try again."); }
    finally { setBusy(false); }
  }
  // "Add milestone" button: needs a name; the due date is optional.
  function add(e: React.FormEvent) {
    e.preventDefault();
    if (!draft.name.trim()) return;
    run(async () => { await actions.addMilestone(draft.name, draft.due || undefined); setDraft({ name: "", due: "" }); });
  }

  return (
    <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4" onClick={onClose}>
      <div role="dialog" aria-label="Project timeline" className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
        <div className="flex items-start justify-between px-6 py-5 border-b border-gray-100">
          <div>
            <h3 className="font-bold text-gray-900">{project.name}</h3>
            <p className="text-xs text-gray-500 mt-0.5">Project timeline · {progress.done} of {progress.total} milestones done
              {label && <span className={label.overdue ? "text-red-600 font-semibold" : ""}> · {label.text}</span>}</p>
          </div>
          <button onClick={onClose} aria-label="Close" className="text-gray-400 hover:text-gray-600"><X size={18} /></button>
        </div>

        <div className="p-6 space-y-6">
          <section>
            <h4 className="text-xs font-bold text-gray-400 uppercase tracking-wide mb-2 flex items-center gap-1.5"><CalendarDays size={13} />Dates</h4>
            <div className="flex flex-wrap items-end gap-3">
              <label className="text-sm font-semibold text-gray-700">Start date
                <input type="date" value={dates.start} onChange={e => setDates(d => ({ ...d, start: e.target.value }))} className={`${input} block mt-1`} /></label>
              <label className="text-sm font-semibold text-gray-700">Expected completion
                <input type="date" value={dates.end} onChange={e => setDates(d => ({ ...d, end: e.target.value }))} className={`${input} block mt-1`} /></label>
              <button onClick={() => run(() => actions.saveDates(dates.start || undefined, dates.end || undefined))} disabled={busy}
                className="px-4 py-2 bg-[#2C3E50] hover:bg-[#243342] text-white text-sm font-bold rounded-xl disabled:opacity-50">Save dates</button>
            </div>
          </section>

          <section>
            <h4 className="text-xs font-bold text-gray-400 uppercase tracking-wide mb-2 flex items-center gap-1.5"><Flag size={13} />Milestones</h4>
            {milestones.length === 0 && <p className="text-sm text-gray-400 mb-3">No milestones yet. Add stages such as Foundation, Structure, Roofing and Finishing.</p>}
            <ol className="space-y-3">
              {milestones.map(m => {
                const tagged = orders.filter(o => o.milestoneId === m.id && o.status !== "Cancelled");
                const warning = milestoneWarning(m, orders);
                const spent = tagged.reduce((s, o) => s + o.total, 0);
                return (
                  <li key={m.id} data-testid="milestone" className={`rounded-xl border p-3 ${warning ? "border-amber-300 bg-amber-50/50" : "border-gray-100"}`}>
                    <div className="flex items-center gap-3">
                      <input type="checkbox" checked={ticked[m.id] ?? !!m.doneAt} disabled={busy} aria-label={`${m.name} done`}
                        onChange={e => {
                          const done = e.target.checked;
                          setTicked(t => ({ ...t, [m.id]: done }));
                          run(() => actions.updateMilestone(m.id, { done }).catch(x => { setTicked(t => { const { [m.id]: _, ...rest } = t; return rest; }); throw x; }));
                        }} className="w-4 h-4 accent-green-600" />
                      <div className="flex-1 min-w-0">
                        <p className={`text-sm font-semibold ${m.doneAt ? "text-gray-400 line-through" : "text-gray-900"}`}>{m.name}</p>
                        <p className="text-xs text-gray-400">{m.dueDate ? `Due ${shortDate(m.dueDate)}` : "No due date"}{tagged.length > 0 && ` · ${tagged.length} order${tagged.length === 1 ? "" : "s"}, ${fmt(spent)}`}</p>
                      </div>
                      <input type="date" value={m.dueDate ?? ""} aria-label={`${m.name} due date`} disabled={busy}
                        onChange={e => run(() => actions.updateMilestone(m.id, { dueDate: e.target.value || null }))} className={`${input} py-1 text-xs`} />
                      <button onClick={() => confirm(`Delete "${m.name}"? Its orders stay, just untagged.`) && run(() => actions.deleteMilestone(m.id))}
                        aria-label={`Delete ${m.name}`} className="p-1.5 text-gray-300 hover:text-red-600 rounded-lg"><Trash2 size={14} /></button>
                    </div>
                    {warning && <p className="mt-2 text-xs font-semibold text-amber-700 flex items-center gap-1.5"><AlertTriangle size={12} />{warning}</p>}
                    {tagged.length > 0 && (
                      <ul className="mt-2 pl-7 space-y-1">
                        {tagged.map(o => (
                          <li key={o.id} className="flex items-center gap-2 text-xs text-gray-600">
                            <a href={`/contractor/orders?order=${o.id}`} className="font-mono font-semibold text-[#2C3E50] hover:underline">{o.id}</a>
                            <span className="truncate">{o.supplierName}</span><OrderStatusBadge status={o.status} />
                          </li>
                        ))}
                      </ul>
                    )}
                  </li>
                );
              })}
            </ol>
            <form onSubmit={add} className="mt-3 flex flex-wrap gap-2">
              <input value={draft.name} onChange={e => setDraft(d => ({ ...d, name: e.target.value }))} placeholder="New milestone, e.g. Foundation" aria-label="Milestone name" maxLength={100} className={`${input} flex-1 min-w-[12rem]`} />
              <input type="date" value={draft.due} onChange={e => setDraft(d => ({ ...d, due: e.target.value }))} aria-label="Milestone due date" className={input} />
              <button type="submit" disabled={busy || !draft.name.trim()} className="px-4 py-2 border border-gray-200 text-sm font-bold rounded-xl text-gray-700 hover:bg-gray-50 flex items-center gap-1.5 disabled:opacity-50"><Plus size={14} />Add milestone</button>
            </form>
            {untagged > 0 && milestones.length > 0 && <p className="mt-3 text-xs text-gray-400">{untagged} order{untagged === 1 ? " is" : "s are"} in this project without a milestone. Choose a milestone at checkout to tag new orders.</p>}
          </section>
          {error && <p className="text-sm text-red-600">{error}</p>}
        </div>
      </div>
    </div>
  );
}
