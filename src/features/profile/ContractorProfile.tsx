import { useState } from "react";
import { toast } from "sonner";
import { AlertTriangle, Building2 } from "lucide-react";
import type { User } from "@/types/domain";
import type { ContractorProfilePatch } from "@/lib/api/users";
import { PasswordSection } from "./PasswordSection";
import { SABAH_DISTRICTS } from "./SupplierProfile";

const input = "w-full px-3.5 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-yellow-400/30 bg-[#F4F7F6]";
const label = "block text-xs font-semibold text-gray-600 mb-1";

// A contractor's own details and password. The office address is offered as the delivery address
// at checkout; orders already placed keep the details they were made with.
export function ContractorProfile({ me, onSave, onChangePassword }: {
  me: User; onSave(p: ContractorProfilePatch): Promise<void>; onChangePassword(current: string, next: string): Promise<void>;
}) {
  const [form, setForm] = useState({ name: me.name, phone: me.phone ?? "", company: me.company, address: me.address ?? "", district: me.district ?? "" });
  const [state, setState] = useState({ busy: false, error: "" });
  // Updates one field of the details form as the contractor types.
  const upd = (k: keyof typeof form) => (e: { target: { value: string } }) => setForm(f => ({ ...f, [k]: e.target.value }));

  // "Save details" button: name and company are required.
  async function save() {
    if (!form.name.trim() || !form.company.trim()) { setState({ busy: false, error: "Enter your name and company name." }); return; }
    setState({ busy: true, error: "" });
    try {
      await onSave({ name: form.name.trim(), phone: form.phone.trim() || undefined, company: form.company.trim(),
        address: form.address.trim() || undefined, district: form.district || undefined });
      setState({ busy: false, error: "" });
      toast.success("Details saved");
    } catch (e) {
      setState({ busy: false, error: e instanceof Error ? e.message : "Saving your details failed." });
    }
  }

  return (
    <div className="max-w-2xl space-y-5">
      <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-6 space-y-4">
        <h3 className="font-bold text-gray-900 flex items-center gap-2"><Building2 size={18} />Your details</h3>
        <div className="grid sm:grid-cols-2 gap-4">
          <div><label htmlFor="cp-name" className={label}>Name</label><input id="cp-name" value={form.name} maxLength={100} onChange={upd("name")} className={input} /></div>
          <div><label htmlFor="cp-phone" className={label}>Phone</label><input id="cp-phone" type="tel" value={form.phone} maxLength={30} onChange={upd("phone")} className={input} /></div>
          <div><label htmlFor="cp-company" className={label}>Company name</label><input id="cp-company" value={form.company} maxLength={100} onChange={upd("company")} className={input} /></div>
          <div>
            <label htmlFor="cp-district" className={label}>District</label>
            <select id="cp-district" value={form.district} onChange={upd("district")} className={input}>
              <option value="">Select district</option>
              {SABAH_DISTRICTS.map(d => <option key={d}>{d}</option>)}
            </select>
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="cp-address" className={label}>Office address</label>
            <textarea id="cp-address" value={form.address} maxLength={500} rows={2} onChange={upd("address")} className={`${input} resize-none`} />
            <p className="text-[11px] text-gray-400 mt-1">Offered as the delivery address when you check out.</p>
          </div>
          <div>
            <label htmlFor="cp-email" className={label}>Email</label>
            <input id="cp-email" value={me.email} readOnly className={`${input} text-gray-500 cursor-not-allowed`} />
            <p className="text-[11px] text-gray-400 mt-1">This is your sign-in address.</p>
          </div>
          <div><p className={label}>Role</p><p className="text-sm font-semibold text-gray-800 py-2.5">Contractor</p></div>
        </div>
        {state.error && <div className="flex items-center gap-2 text-red-600 text-sm bg-red-50 px-3 py-2 rounded-xl border border-red-100"><AlertTriangle size={14} />{state.error}</div>}
        <button onClick={save} disabled={state.busy} className="px-5 py-2.5 bg-[#2C3E50] text-white text-sm font-bold rounded-xl disabled:opacity-50">{state.busy ? "Saving..." : "Save details"}</button>
      </div>
      <PasswordSection onChangePassword={onChangePassword} />
    </div>
  );
}
