import { useState } from "react";
import { toast } from "sonner";
import { AlertTriangle, KeyRound, UserCircle } from "lucide-react";
import type { User } from "@/types/domain";

const input = "w-full px-3.5 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-yellow-400/30 bg-[#F4F7F6]";
const label = "block text-xs font-semibold text-gray-600 mb-1";
const Err = ({ text }: { text: string }) => <div className="flex items-center gap-2 text-red-600 text-sm bg-red-50 px-3 py-2 rounded-xl border border-red-100"><AlertTriangle size={14} />{text}</div>;

// The admin's own details and password. The sign-in email is fixed (the tests and demo logins use it).
export function AdminProfile({ me, onSaveDetails, onChangePassword }: {
  me: User; onSaveDetails(p: { name: string; phone?: string }): Promise<void>; onChangePassword(current: string, next: string): Promise<void>;
}) {
  const [name, setName] = useState(me.name);
  const [phone, setPhone] = useState(me.phone ?? "");
  const [details, setDetails] = useState({ busy: false, error: "" });
  const [pw, setPw] = useState({ current: "", next: "", confirm: "" });
  const [pwState, setPwState] = useState({ busy: false, error: "", done: false });

  async function saveDetails() {
    setDetails({ busy: true, error: "" });
    try {
      await onSaveDetails({ name: name.trim(), phone: phone.trim() || undefined });
      setDetails({ busy: false, error: "" });
      toast.success("Details saved");
    } catch (e) {
      setDetails({ busy: false, error: e instanceof Error ? e.message : "Saving your details failed." });
    }
  }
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
    <div className="max-w-2xl space-y-5">
      <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-6 space-y-4">
        <h3 className="font-bold text-gray-900 flex items-center gap-2"><UserCircle size={18} />Your details</h3>
        <div className="grid sm:grid-cols-2 gap-4">
          <div><label htmlFor="ap-name" className={label}>Name</label><input id="ap-name" value={name} maxLength={100} onChange={e => setName(e.target.value)} className={input} /></div>
          <div><label htmlFor="ap-phone" className={label}>Phone</label><input id="ap-phone" type="tel" value={phone} maxLength={30} onChange={e => setPhone(e.target.value)} className={input} /></div>
          <div>
            <label htmlFor="ap-email" className={label}>Email</label>
            <input id="ap-email" value={me.email} readOnly className={`${input} text-gray-500 cursor-not-allowed`} />
            <p className="text-[11px] text-gray-400 mt-1">This is your sign-in address.</p>
          </div>
          <div><p className={label}>Role</p><p className="text-sm font-semibold text-gray-800 py-2.5">Administrator</p></div>
        </div>
        {details.error && <Err text={details.error} />}
        <button onClick={saveDetails} disabled={details.busy} className="px-5 py-2.5 bg-[#2C3E50] text-white text-sm font-bold rounded-xl disabled:opacity-50">{details.busy ? "Saving..." : "Save details"}</button>
      </div>

      <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-6 space-y-4">
        <h3 className="font-bold text-gray-900 flex items-center gap-2"><KeyRound size={18} />Change password</h3>
        <div className="grid sm:grid-cols-3 gap-4">
          {([["current", "Current password"], ["next", "New password"], ["confirm", "Confirm new password"]] as const).map(([k, l]) => (
            <div key={k}><label htmlFor={`ap-${k}`} className={label}>{l}</label>
              <input id={`ap-${k}`} type="password" autoComplete={k === "current" ? "current-password" : "new-password"} value={pw[k]}
                onChange={e => setPw(p => ({ ...p, [k]: e.target.value }))} className={input} /></div>
          ))}
        </div>
        {pwState.error && <Err text={pwState.error} />}
        {pwState.done && <p className="text-sm text-green-700 bg-green-50 border border-green-100 rounded-xl px-3 py-2">Update ADMIN_PASSWORD in .env.local so the automated tests can still sign in.</p>}
        <button onClick={changePassword} disabled={pwState.busy} className="px-5 py-2.5 bg-[#2C3E50] text-white text-sm font-bold rounded-xl disabled:opacity-50">{pwState.busy ? "Changing..." : "Change password"}</button>
      </div>
    </div>
  );
}
