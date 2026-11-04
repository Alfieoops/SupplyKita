import { useState } from "react";
import { AlertTriangle, Box, ChevronRight } from "lucide-react";
import type { SignUpData } from "@/lib/api/auth";

// Sign-up page: a new supplier or contractor creates an account.
export function SignupPage({ onBack, onRegister }: { onBack: () => void; onRegister: (u: SignUpData) => Promise<string | null> }) {
  const [form, setForm] = useState({ name: "", company: "", email: "", phone: "", password: "", role: "contractor" as SignUpData["role"] });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  // Updates one field of the sign-up form as the user types.
  const upd = (k: string, v: string) => setForm(f => ({ ...f, [k]: v }));
  // "Create Account" button: name, company, email and password are required.
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.name || !form.email || !form.password || !form.company) { setError("Please fill in name, company, email and password."); return; }
    setBusy(true); setError("");
    const err = await onRegister({ ...form, phone: form.phone || undefined });
    setBusy(false);
    if (err) setError(err);
  }
  return (
    <div className="min-h-screen bg-[#1a252f] flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="flex items-center gap-2 mb-6 justify-center">
          <div className="w-9 h-9 bg-[#F1C40F] rounded-xl flex items-center justify-center"><Box size={17} className="text-[#1a252f]" /></div>
          <span className="text-xl font-extrabold text-white">SupplyKita</span>
        </div>
        <div className="bg-white rounded-2xl shadow-2xl p-8">
          <div className="flex items-center gap-3 mb-6">
            <button onClick={onBack} className="text-gray-400 hover:text-gray-600"><ChevronRight size={18} className="rotate-180" /></button>
            <h2 className="text-xl font-bold text-gray-900">Create Account</h2>
          </div>
          <form onSubmit={submit} className="space-y-4">
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-1">I am a...</label>
              <div className="grid grid-cols-2 gap-2">
                {(["supplier", "contractor"] as const).map(r => (
                  <button key={r} type="button" onClick={() => upd("role", r)}
                    className={`py-2.5 text-sm font-bold rounded-xl border-2 transition-all capitalize ${form.role === r ? "border-[#F1C40F] bg-[#F1C40F]/10 text-[#1a252f]" : "border-gray-200 text-gray-600 hover:border-gray-300"}`}>
                    {r}
                  </button>
                ))}
              </div>
            </div>
            {[["name", "Full Name", "text"], ["company", "Company Name", "text"], ["email", "Email", "email"], ["phone", "Phone (optional)", "tel"], ["password", "Password", "password"]].map(([k, lbl, t]) => (
              <div key={k}>
                <label htmlFor={`signup-${k}`} className="block text-sm font-semibold text-gray-700 mb-1">{lbl}</label>
                <input id={`signup-${k}`} type={t} value={(form as any)[k]} onChange={e => upd(k, e.target.value)}
                  className="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none bg-[#F4F7F6]" />
              </div>
            ))}
            {error && <div className="flex items-center gap-2 text-red-600 text-sm bg-red-50 px-3 py-2 rounded-xl border border-red-100"><AlertTriangle size={14} />{error}</div>}
            <button type="submit" disabled={busy} className="w-full bg-[#2C3E50] hover:bg-[#243342] text-white font-bold py-3 rounded-xl transition-colors disabled:opacity-60">{busy ? "Creating account..." : "Create Account"}</button>
          </form>
        </div>
      </div>
    </div>
  );
}
