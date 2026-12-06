import { useState } from "react";
import { toast } from "sonner";
import { AlertTriangle, KeyRound } from "lucide-react";

const input = "w-full px-3.5 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-yellow-400/30 bg-[#F4F7F6]";
const label = "block text-xs font-semibold text-gray-600 mb-1";

// Change password, shared by the admin, contractor and supplier profile pages. The current password
// is checked by the caller (lib/api/users changePassword) before the new one is set.
export function PasswordSection({ onChangePassword, note }: {
  onChangePassword(current: string, next: string): Promise<void>;
  note?: string; // shown after a successful change
}) {
  const [pw, setPw] = useState({ current: "", next: "", confirm: "" });
  const [pwState, setPwState] = useState({ busy: false, error: "", done: false });

  // "Change password" button: the new password needs 8+ characters and must match the confirmation.
  async function changePassword() {
    if (pw.next.length < 8) { setPwState({ busy: false, error: "At least 8 characters", done: false }); return; }
    if (pw.next !== pw.confirm) { setPwState({ busy: false, error: "The new passwords don't match", done: false }); return; }
    setPwState({ busy: true, error: "", done: false });
    try {
      await onChangePassword(pw.current, pw.next);
      setPw({ current: "", next: "", confirm: "" });
      setPwState({ busy: false, error: "", done: true });
      toast.success("Password changed");
    } catch (e) {
      setPwState({ busy: false, error: e instanceof Error ? e.message : "Changing your password failed.", done: false });
    }
  }

  return (
      <div id="password" className="bg-white rounded-xl border border-gray-100 shadow-sm p-6 space-y-4 scroll-mt-20">
        <h3 className="font-bold text-gray-900 flex items-center gap-2"><KeyRound size={18} />Change password</h3>
        <div className="grid sm:grid-cols-3 gap-4">
          {([["current", "Current password"], ["next", "New password"], ["confirm", "Confirm new password"]] as const).map(([k, l]) => (
            <div key={k}><label htmlFor={`ap-${k}`} className={label}>{l}</label>
              <input id={`ap-${k}`} type="password" autoComplete={k === "current" ? "current-password" : "new-password"} value={pw[k]}
                onChange={e => setPw(p => ({ ...p, [k]: e.target.value }))} className={input} /></div>
          ))}
        </div>
        {pwState.error && <div className="flex items-center gap-2 text-red-600 text-sm bg-red-50 px-3 py-2 rounded-xl border border-red-100"><AlertTriangle size={14} />{pwState.error}</div>}
        {pwState.done && note && <p className="text-sm text-green-700 bg-green-50 border border-green-100 rounded-xl px-3 py-2">{note}</p>}
        <button onClick={changePassword} disabled={pwState.busy} className="px-5 py-2.5 bg-[#2C3E50] text-white text-sm font-bold rounded-xl disabled:opacity-50">{pwState.busy ? "Changing..." : "Change password"}</button>
      </div>
  );
}
