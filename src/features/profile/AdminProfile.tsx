import { useState } from "react";
import { toast } from "sonner";
import { AlertTriangle, UserCircle } from "lucide-react";
import { PasswordSection } from "./PasswordSection";
import type { User } from "@/types/domain";

const input = "w-full px-3.5 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-yellow-400/30 bg-[#F4F7F6]";
const label = "block text-xs font-semibold text-gray-600 mb-1";
// Red error box.
const Err = ({ text }: { text: string }) => <div className="flex items-center gap-2 text-red-600 text-sm bg-red-50 px-3 py-2 rounded-xl border border-red-100"><AlertTriangle size={14} />{text}</div>;

// The admin's own details and password. The sign-in email is fixed (the tests and demo logins use it).
export function AdminProfile({ me, onSaveDetails, onChangePassword }: {
  me: User; onSaveDetails(p: { name: string; phone?: string }): Promise<void>; onChangePassword(current: string, next: string): Promise<void>;
}) {
  const [name, setName] = useState(me.name);
  const [phone, setPhone] = useState(me.phone ?? "");
  const [details, setDetails] = useState({ busy: false, error: "" });

  // "Save details" button: saves the admin's name and phone.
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

      <PasswordSection onChangePassword={onChangePassword} note="Update ADMIN_PASSWORD in .env.local so the automated tests can still sign in." />
    </div>
  );
}
