import { useState } from "react";
import { Check, HardHat, UserCheck, X } from "lucide-react";
import { toast } from "sonner";
import type { SupplierLink } from "@/lib/api/network";

const card = "bg-white rounded-xl border border-gray-100 shadow-sm";
const since = (ts: string) => new Date(ts).toLocaleDateString("en-MY", { timeZone: "Asia/Kuching", day: "numeric", month: "short", year: "numeric" });

// My Contractors page (supplier). Connection requests from contractors (accept or decline) and the
// contractors who can see this supplier's materials. Suppliers are only visible to these contractors.
export function SupplierContractors({ links, onRespond, onRemove }: {
  links: SupplierLink[]; onRespond(linkId: string, accept: boolean): Promise<void>; onRemove(linkId: string): Promise<void>;
}) {
  const [busyId, setBusyId] = useState<string | null>(null);
  const requests = links.filter(l => l.status === "pending");
  const connected = links.filter(l => l.status === "accepted");

  // Runs Accept / Decline / Remove for one row, showing any error as a toast.
  async function run(id: string, action: () => Promise<void>) {
    setBusyId(id);
    try { await action(); }
    catch (e) { toast.error(e instanceof Error ? e.message : "That didn't work. Please try again."); }
    finally { setBusyId(null); }
  }

  return (
    <div className="max-w-3xl space-y-5">
      <div className={card}>
        <div className="px-5 py-4 border-b border-gray-100">
          <h3 className="font-bold text-gray-900">Connection requests ({requests.length})</h3>
          <p className="text-xs text-gray-400 mt-0.5">Accepting lets that contractor see your materials and prices, chat with you and order.</p>
        </div>
        {requests.length === 0 ? (
          <p className="p-8 text-center text-sm text-gray-400">No new requests</p>
        ) : (
          <ul className="divide-y divide-gray-50">
            {requests.map(l => (
              <li key={l.id} data-testid="link-request" className="px-5 py-4 flex flex-wrap items-center gap-3">
                <HardHat size={18} className="text-amber-500" />
                <div className="flex-1 min-w-[12rem]">
                  <p className="font-semibold text-gray-900">{l.contractorCompany}</p>
                  <p className="text-xs text-gray-400">Asked {since(l.createdAt)}</p>
                </div>
                <button onClick={() => run(l.id, () => onRespond(l.id, true))} disabled={busyId === l.id}
                  className="px-3 py-1.5 text-xs font-bold rounded-lg bg-green-600 hover:bg-green-700 text-white flex items-center gap-1.5 disabled:opacity-50"><Check size={13} />Accept</button>
                <button onClick={() => run(l.id, () => onRespond(l.id, false))} disabled={busyId === l.id}
                  className="px-3 py-1.5 text-xs font-bold rounded-lg border border-gray-200 text-gray-700 hover:bg-gray-50 flex items-center gap-1.5 disabled:opacity-50"><X size={13} />Decline</button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className={card}>
        <div className="px-5 py-4 border-b border-gray-100"><h3 className="font-bold text-gray-900">My Contractors ({connected.length})</h3></div>
        {connected.length === 0 ? (
          <p className="p-8 text-center text-sm text-gray-400">No contractors yet. Contractors invite you by your account email.</p>
        ) : (
          <ul className="divide-y divide-gray-50">
            {connected.map(l => (
              <li key={l.id} className="px-5 py-3 flex flex-wrap items-center gap-3">
                <UserCheck size={16} className="text-green-600" />
                <div className="flex-1 min-w-[12rem]">
                  <p className="font-semibold text-gray-900">{l.contractorCompany}</p>
                  <p className="text-xs text-gray-400">Connected {since(l.respondedAt ?? l.createdAt)}</p>
                </div>
                <button onClick={() => confirm(`Remove ${l.contractorCompany}? They will no longer see your materials. Past orders stay.`) && run(l.id, () => onRemove(l.id))}
                  disabled={busyId === l.id} className="px-3 py-1.5 text-xs font-bold rounded-lg text-red-600 hover:bg-red-50 disabled:opacity-50">Remove</button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
