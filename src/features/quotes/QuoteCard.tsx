import { useState } from "react";
import { CheckCircle, FileText, XCircle } from "lucide-react";
import type { Quote, QuoteStatus, User } from "@/types/domain";
import type { QuoteResponseInput } from "@/lib/api/quotes";
import { fmt } from "@/lib/format";

const LABEL: Record<QuoteStatus, string> = { requested: "Requested", offered: "Offer", countered: "Counter-offer", accepted: "Accepted", declined: "Declined", expired: "Expired" };
const BADGE: Record<QuoteStatus, string> = {
  requested: "bg-blue-100 text-blue-700", offered: "bg-amber-100 text-amber-700", countered: "bg-amber-100 text-amber-700",
  accepted: "bg-green-100 text-green-700", declined: "bg-gray-100 text-gray-500", expired: "bg-gray-100 text-gray-500",
};
const MAX_ROUNDS = 5;
// The date n days from today (Malaysian time), used as the default "valid until" date.
const inDays = (n: number) => new Date(Date.now() + n * 86400000).toLocaleDateString("en-CA", { timeZone: "Asia/Kuching" });
const input = "w-full px-2.5 py-1.5 border border-gray-200 rounded-lg text-sm focus:outline-none bg-white";

export interface QuoteActions {
  respond(id: string, input: QuoteResponseInput): Promise<void>;
  accept(id: string): Promise<string>;
  decline(id: string, reason?: string): Promise<void>;
}

// One quote in the chat: lines, latest prices and only the actions this viewer may take now.
export function QuoteCard({ quote, me, otherParty, actions, orderLink }: {
  quote: Quote; me: User; otherParty: string; actions: QuoteActions; orderLink: (orderId: string) => string;
}) {
  const request = quote.revisions[0];
  const latest = quote.revisions[quote.revisions.length - 1];
  const priced = [...quote.revisions].reverse().find(r => r.round > 0);
  const open = quote.status === "requested" || quote.status === "offered" || quote.status === "countered";
  const myTurn = open && (quote.status === "requested" ? me.id === quote.supplierId : latest.proposedBy !== me.id);
  const canCounter = quote.status !== "requested" && latest.round < MAX_ROUNDS;
  const [mode, setMode] = useState<"none" | "respond" | "decline">("none");
  const [prices, setPrices] = useState<Record<string, string>>({});
  const [fee, setFee] = useState(String(priced?.deliveryFee ?? 0));
  const [lead, setLead] = useState(String(priced?.leadTimeDays ?? 3));
  const [validUntil, setValidUntil] = useState(inDays(7));
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  // Runs a quote button's action (offer, accept, decline): disables buttons while it works, shows any error.
  async function run(action: () => Promise<unknown>) {
    setBusy(true); setError("");
    try { await action(); setMode("none"); } catch (e) { setError(e instanceof Error ? e.message : "That didn't work."); } finally { setBusy(false); }
  }
  // "Make offer" / "Counter-offer" button: opens the price form, filled in with the last prices offered.
  function startRespond() {
    setPrices(Object.fromEntries(request.items.map(l => {
      const last = priced?.items.find(p => p.materialId === l.materialId)?.unitPrice ?? l.targetPrice;
      return [l.materialId, last != null ? String(last) : ""];
    })));
    setMode("respond");
  }
  // "Send offer" button: every material needs a price above RM 0, then the offer is sent as the next round.
  function submitResponse() {
    const parsed = Object.fromEntries(Object.entries(prices).map(([k, v]) => [k, Number(v)]));
    if (Object.values(parsed).some(v => !(v > 0))) { setError("Give a price above RM 0 for every material."); return; }
    run(() => actions.respond(quote.id, { prices: parsed, deliveryFee: Number(fee) || 0, leadTimeDays: Number(lead) || 0, validUntil, note }));
  }

  return (
    <div data-testid="quote-card" className="mx-auto w-full max-w-md bg-white border border-gray-200 rounded-xl shadow-sm text-sm">
      <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100">
        <span className="font-bold text-gray-900 flex items-center gap-1.5"><FileText size={14} />Quote QT-{quote.id}</span>
        <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${BADGE[quote.status]}`}>{LABEL[quote.status]}</span>
      </div>
      <div className="px-4 py-3 space-y-2">
        <table className="w-full text-xs">
          <thead><tr className="text-gray-400"><th className="text-left font-semibold pb-1">Material</th><th className="text-right font-semibold">Qty</th><th className="text-right font-semibold">Target</th><th className="text-right font-semibold">Price</th></tr></thead>
          <tbody>
            {request.items.map(l => {
              const price = priced?.items.find(p => p.materialId === l.materialId)?.unitPrice;
              return (
                <tr key={l.materialId} className="text-gray-700">
                  <td className="py-0.5">{l.name}</td><td className="text-right">{l.quantity} {l.uom}</td>
                  <td className="text-right text-gray-400">{l.targetPrice != null ? fmt(l.targetPrice) : "—"}</td>
                  <td className="text-right font-semibold">{price != null ? fmt(price) : "—"}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {priced && (
          <div className="flex flex-wrap justify-between gap-x-4 text-xs text-gray-500 pt-1 border-t border-gray-50">
            <span>Delivery {fmt(priced.deliveryFee ?? 0)} · {priced.leadTimeDays ?? 0} day lead time</span>
            {quote.validUntil && <span>Valid until {quote.validUntil}</span>}
          </div>
        )}
        {quote.total != null && <p className="text-right font-extrabold text-[#2C3E50]">Total {fmt(quote.total)}</p>}
        {request.note && <p className="text-xs text-gray-500 italic">"{request.note}"</p>}
        <p className="text-[11px] text-gray-400">{quote.paymentMethod} · round {latest.round} of {MAX_ROUNDS}{quote.neededBy ? ` · needed by ${quote.neededBy}` : ""}</p>

        {quote.status === "accepted" && quote.orderId && (
          <a href={orderLink(quote.orderId)} className="block text-center text-xs font-bold text-green-700 bg-green-50 rounded-lg py-2">Accepted · {quote.orderId}</a>
        )}
        {open && !myTurn && <p className="text-center text-xs text-gray-500 bg-gray-50 rounded-lg py-2">Waiting for {otherParty}</p>}

        {myTurn && mode === "none" && (
          <div className="flex flex-wrap gap-2 pt-1">
            {quote.status === "requested"
              ? <button disabled={busy} onClick={startRespond} className="flex-1 py-2 bg-[#2C3E50] text-white text-xs font-bold rounded-lg">Make an offer</button>
              : <>
                  <button disabled={busy} onClick={() => run(() => actions.accept(quote.id))} className="flex-1 py-2 bg-green-600 hover:bg-green-700 text-white text-xs font-bold rounded-lg flex items-center justify-center gap-1"><CheckCircle size={13} />Accept</button>
                  {canCounter && <button disabled={busy} onClick={startRespond} className="flex-1 py-2 bg-[#2C3E50] text-white text-xs font-bold rounded-lg">Counter</button>}
                </>}
            <button disabled={busy} onClick={() => setMode("decline")} className="flex-1 py-2 border border-gray-200 text-gray-600 text-xs font-bold rounded-lg flex items-center justify-center gap-1"><XCircle size={13} />Decline</button>
          </div>
        )}
        {mode === "respond" && (
          <div className="space-y-2 pt-1 border-t border-gray-100">
            {request.items.map(l => (
              <label key={l.materialId} className="block text-xs text-gray-600">Price for {l.name} (RM per {l.uom})
                <input aria-label={`Price for ${l.name}`} type="number" min="0.01" max="1000000" step="0.01" value={prices[l.materialId] ?? ""}
                  onChange={e => setPrices(p => ({ ...p, [l.materialId]: e.target.value }))} className={input} />
              </label>
            ))}
            <div className="grid grid-cols-3 gap-2">
              <label className="text-xs text-gray-600">Delivery fee<input aria-label="Delivery fee" type="number" min="0" max="100000" step="0.01" value={fee} onChange={e => setFee(e.target.value)} className={input} /></label>
              <label className="text-xs text-gray-600">Lead time (days)<input aria-label="Lead time" type="number" min="0" max="365" value={lead} onChange={e => setLead(e.target.value)} className={input} /></label>
              <label className="text-xs text-gray-600">Valid until<input aria-label="Valid until" type="date" value={validUntil} onChange={e => setValidUntil(e.target.value)} className={input} /></label>
            </div>
            <input aria-label="Note to the other side" placeholder="Note (optional)" value={note} onChange={e => setNote(e.target.value)} className={input} maxLength={1000} />
            <div className="flex gap-2">
              <button onClick={() => setMode("none")} className="flex-1 py-2 border border-gray-200 text-xs font-bold rounded-lg">Back</button>
              <button disabled={busy} onClick={submitResponse} className="flex-1 py-2 bg-[#2C3E50] text-white text-xs font-bold rounded-lg">
                {quote.status === "requested" ? "Send offer" : "Send counter-offer"}
              </button>
            </div>
          </div>
        )}
        {mode === "decline" && (
          <div className="space-y-2 pt-1 border-t border-gray-100">
            <input aria-label="Reason for declining" placeholder="Reason (optional)" value={note} onChange={e => setNote(e.target.value)} className={input} maxLength={1000} />
            <div className="flex gap-2">
              <button onClick={() => setMode("none")} className="flex-1 py-2 border border-gray-200 text-xs font-bold rounded-lg">Back</button>
              <button disabled={busy} onClick={() => run(() => actions.decline(quote.id, note))} className="flex-1 py-2 bg-red-500 text-white text-xs font-bold rounded-lg">Decline quote</button>
            </div>
          </div>
        )}
        {error && <p className="text-xs text-red-600">{error}</p>}
      </div>
    </div>
  );
}
