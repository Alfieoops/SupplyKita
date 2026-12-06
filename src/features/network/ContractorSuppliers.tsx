import { useState } from "react";
import { Building2, Clock, Copy, MessageSquare, Package, Send, ShieldCheck, UserPlus, X } from "lucide-react";
import { toast } from "sonner";
import type { Material } from "@/types/domain";
import type { SupplierLink } from "@/lib/api/network";

export interface SupplierNetworkActions {
  invite(email: string): Promise<void>;
  remove(linkId: string): Promise<void>;
  message(supplierId: string): Promise<void>;
  viewMaterials(company: string): void;
}

const card = "bg-white rounded-xl border border-gray-100 shadow-sm";
const since = (ts: string) => new Date(ts).toLocaleDateString("en-MY", { timeZone: "Asia/Kuching", day: "numeric", month: "short", year: "numeric" });

// My Suppliers page (contractor). The contractor's private network: invite a supplier by email,
// see who has accepted, and remove or cancel links. Only these suppliers appear in the catalog.
export function ContractorSuppliers({ links, materials, actions }: { links: SupplierLink[]; materials: Material[]; actions: SupplierNetworkActions }) {
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const isVerified = (l: SupplierLink) => materials.some(m => m.supplierId === l.supplierId && m.supplierVerified);
  const allConnected = links.filter(l => l.status === "accepted");
  const connected = verifiedOnly ? allConnected.filter(isVerified) : allConnected;
  const waiting = links.filter(l => l.status !== "accepted");
  const signupLink = `${window.location.origin}/signup`;

  // "Send invite" button: invites the supplier by email; they appear under "Waiting" until they accept.
  async function invite(e: React.FormEvent) {
    e.preventDefault();
    if (!email.trim() || busy) return;
    setBusy(true); setError("");
    try { await actions.invite(email.trim()); setEmail(""); toast.success("Invite sent"); }
    catch (x) { setError(x instanceof Error ? x.message : "The invite could not be sent."); }
    finally { setBusy(false); }
  }
  // "Remove" / "Cancel invite" buttons: asks first; past orders and chats are kept.
  async function remove(l: SupplierLink) {
    const name = l.supplierCompany ?? l.invitedEmail;
    if (!confirm(l.status === "accepted" ? `Remove ${name} from your suppliers? Past orders stay.` : `Cancel the invite to ${name}?`)) return;
    try { await actions.remove(l.id); }
    catch (x) { toast.error(x instanceof Error ? x.message : "That didn't work. Please try again."); }
  }
  // "Copy link" button: the sign-up page address, for suppliers who don't have an account yet.
  function copySignup() {
    navigator.clipboard?.writeText(signupLink).then(() => toast.success("Sign-up link copied"), () => toast.error("Copy failed"));
  }

  return (
    <div className="max-w-3xl space-y-5">
      <form onSubmit={invite} className={`${card} p-5`}>
        <h3 className="font-bold text-gray-900 flex items-center gap-2"><UserPlus size={17} />Invite a supplier</h3>
        <p className="text-sm text-gray-500 mt-1">Your catalog only shows suppliers you work with. Enter the email they use (or will use) for SupplyKita.</p>
        <div className="mt-4 flex gap-2">
          <input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="supplier@company.com" aria-label="Supplier email"
            className="flex-1 min-w-0 px-3 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none bg-[#F4F7F6]" />
          <button type="submit" disabled={busy || !email.trim()} className="px-4 py-2.5 bg-[#2C3E50] hover:bg-[#243342] text-white text-sm font-bold rounded-xl flex items-center gap-2 disabled:opacity-50">
            <Send size={14} />{busy ? "Sending..." : "Send invite"}
          </button>
        </div>
        {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
        <div className="mt-4 flex flex-wrap items-center gap-2 text-xs text-gray-500 bg-gray-50 rounded-lg px-3 py-2">
          <span>Supplier not on SupplyKita yet? Send them this link; they'll be asked to connect once they sign up with the same email:</span>
          <span className="font-mono text-gray-700">{signupLink}</span>
          <button type="button" onClick={copySignup} className="inline-flex items-center gap-1 text-xs font-bold text-[#2C3E50] hover:underline"><Copy size={12} />Copy link</button>
        </div>
      </form>

      <div className={card}>
        <div className="px-5 py-4 border-b border-gray-100 flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-bold text-gray-900">My Suppliers ({allConnected.length})</h3>
          {allConnected.length > 0 && <label className="flex items-center gap-2 text-xs text-gray-600 cursor-pointer">
            <input type="checkbox" checked={verifiedOnly} onChange={e => setVerifiedOnly(e.target.checked)} className="accent-[#F1C40F]" />
            SSM-verified only
          </label>}
        </div>
        {allConnected.length === 0 ? (
          <div className="p-10 text-center text-gray-400"><Building2 size={36} className="mx-auto mb-3 opacity-40" /><p className="text-sm">No suppliers yet. Invite the first one above.</p></div>
        ) : (
          <ul className="divide-y divide-gray-50">
            {connected.length === 0 && <li className="px-5 py-6 text-center text-sm text-gray-400">None of your suppliers is SSM-verified yet.</li>}
            {connected.map(l => {
              const count = materials.filter(m => m.supplierId === l.supplierId).length;
              return (
                <li key={l.id} data-testid="supplier-link" className="px-5 py-4 flex flex-wrap items-center gap-3">
                  <div className="flex-1 min-w-[12rem]">
                    <p className="font-semibold text-gray-900 flex items-center gap-2">{l.supplierCompany}
                      {isVerified(l) && <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-green-100 text-green-700"><ShieldCheck size={10} />SSM Verified</span>}
                    </p>
                    <p className="text-xs text-gray-400">{l.invitedEmail} · connected {since(l.respondedAt ?? l.createdAt)}</p>
                    {count === 0 && <p className="text-xs text-amber-600 mt-0.5">No materials listed yet, or not available right now</p>}
                  </div>
                  <button onClick={() => actions.viewMaterials(l.supplierCompany ?? "")} disabled={count === 0}
                    className="px-3 py-1.5 text-xs font-bold rounded-lg border border-gray-200 text-gray-700 hover:bg-gray-50 flex items-center gap-1.5 disabled:opacity-40">
                    <Package size={13} />Materials ({count})
                  </button>
                  <button onClick={() => actions.message(l.supplierId!).catch(() => toast.error("Couldn't open the chat. Try again."))}
                    className="px-3 py-1.5 text-xs font-bold rounded-lg border border-gray-200 text-gray-700 hover:bg-gray-50 flex items-center gap-1.5">
                    <MessageSquare size={13} />Message
                  </button>
                  <button onClick={() => remove(l)} className="px-3 py-1.5 text-xs font-bold rounded-lg text-red-600 hover:bg-red-50">Remove</button>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {waiting.length > 0 && (
        <div className={card}>
          <div className="px-5 py-4 border-b border-gray-100"><h3 className="font-bold text-gray-900">Waiting ({waiting.length})</h3></div>
          <ul className="divide-y divide-gray-50">
            {waiting.map(l => (
              <li key={l.id} data-testid="pending-link" className="px-5 py-3 flex flex-wrap items-center gap-3">
                <Clock size={15} className="text-gray-300" />
                <div className="flex-1 min-w-[12rem]">
                  <p className="text-sm font-semibold text-gray-800">{l.supplierCompany ?? l.invitedEmail}</p>
                  <p className="text-xs text-gray-400">
                    {l.status === "declined" ? "Declined your request" : l.supplierId ? "Waiting for them to accept" : "Not on SupplyKita yet: send them the sign-up link"}
                  </p>
                </div>
                {l.status === "declined" && (
                  <button onClick={() => actions.invite(l.invitedEmail).then(() => toast.success("Invite sent again"), x => toast.error(x instanceof Error ? x.message : "Failed"))}
                    className="px-3 py-1.5 text-xs font-bold rounded-lg border border-gray-200 text-gray-700 hover:bg-gray-50">Invite again</button>
                )}
                <button onClick={() => remove(l)} aria-label="Cancel invite" className="p-1.5 rounded-lg text-gray-400 hover:text-red-600 hover:bg-red-50"><X size={15} /></button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
