import { useState } from "react";
import { CheckCircle, Save } from "lucide-react";
import type { User } from "@/types/domain";
import { SSMBadge } from "@/components/badges";

export function SupplierProfile({ user, users, setUsers }: { user: User; users: User[]; setUsers: (u: User[]) => void }) {
  const [form, setForm] = useState({ name: user.name, company: user.company, email: user.email, phone: user.phone || "", address: user.address || "", category: user.category || "" });
  const [saved, setSaved] = useState(false);
  const upd = (k: string, v: string) => setForm(f => ({ ...f, [k]: v }));
  function save() { setUsers(users.map(u => u.id === user.id ? { ...u, ...form } : u)); setSaved(true); setTimeout(() => setSaved(false), 2000); }
  return (
    <div className="max-w-2xl space-y-5">
      <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-6">
        <div className="flex items-center gap-4 mb-6 pb-6 border-b border-gray-100">
          <div className="w-16 h-16 rounded-2xl bg-[#2C3E50] flex items-center justify-center text-white text-2xl font-extrabold">{user.name.charAt(0)}</div>
          <div>
            <h2 className="text-lg font-extrabold text-gray-900">{form.company}</h2>
            <p className="text-sm text-gray-500">Supplier Account</p>
            <div className="mt-1"><SSMBadge status={user.ssmStatus} /></div>
          </div>
        </div>
        <div className="space-y-4">
          {[["name","Full Name"],["company","Company Name"],["email","Email Address"],["phone","Phone Number"],["category","Business Category"]].map(([k, lbl]) => (
            <div key={k}>
              <label className="block text-sm font-semibold text-gray-700 mb-1">{lbl}</label>
              <input value={(form as any)[k]} onChange={e => upd(k, e.target.value)}
                className="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none bg-[#F4F7F6]" />
            </div>
          ))}
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-1">Address</label>
            <textarea value={form.address} onChange={e => upd("address", e.target.value)} rows={2}
              className="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none bg-[#F4F7F6] resize-none" />
          </div>
        </div>
        <button onClick={save} className={`mt-5 flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold transition-all ${saved ? "bg-green-500 text-white" : "bg-[#2C3E50] hover:bg-[#243342] text-white"}`}>
          {saved ? <><CheckCircle size={15} />Saved!</> : <><Save size={15} />Save Changes</>}
        </button>
      </div>
    </div>
  );
}
