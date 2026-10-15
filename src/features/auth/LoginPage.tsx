import { useState } from "react";
import { AlertTriangle, Box } from "lucide-react";

export function LoginPage({ onLogin, onSignup }: { onLogin: (e: string, p: string) => Promise<string | null>; onSignup: () => void }) {
  const [email, setEmail] = useState("");
  const [pass, setPass] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function attempt(e: string, p: string) {
    setBusy(true); setError("");
    const err = await onLogin(e, p);
    setBusy(false);
    if (err) setError(err);
  }
  function submit(e: React.FormEvent) { e.preventDefault(); attempt(email, pass); }
  function quick(role: "supplier" | "contractor" | "admin") {
    const m = { supplier: "supplier@supplykita.com", contractor: "contractor@supplykita.com", admin: "admin@supplykita.com" };
    const e = m[role]; setEmail(e); setPass("demo123");
    attempt(e, "demo123");
  }
  return (
    <div className="min-h-screen flex">
      <div className="hidden lg:flex flex-1 bg-[#1a252f] flex-col justify-between p-12 relative overflow-hidden">
        <div className="absolute inset-0 opacity-5" style={{ backgroundImage: "repeating-linear-gradient(0deg, transparent, transparent 40px, rgba(255,255,255,0.5) 40px, rgba(255,255,255,0.5) 41px), repeating-linear-gradient(90deg, transparent, transparent 40px, rgba(255,255,255,0.5) 40px, rgba(255,255,255,0.5) 41px)" }} />
        <div className="relative">
          <div className="flex items-center gap-3 mb-12">
            <div className="w-10 h-10 bg-[#F1C40F] rounded-xl flex items-center justify-center"><Box size={20} className="text-[#1a252f]" /></div>
            <span className="text-2xl font-extrabold text-white">SupplyKita</span>
          </div>
          <h2 className="text-4xl font-extrabold text-white leading-tight mb-4">The Digital Backbone of<br />East Malaysia Construction</h2>
          <p className="text-white/50 text-lg">Replace WhatsApp orders with a professional procurement pipeline. Verified suppliers, real-time tracking, digital invoicing.</p>
        </div>
        <div className="relative grid grid-cols-3 gap-4">
          {[["500+", "Verified Suppliers"], ["RM 12M+", "Transactions"], ["98%", "On-Time Delivery"]].map(([v, l]) => (
            <div key={l} className="bg-white/8 rounded-xl p-4 border border-white/10">
              <p className="text-2xl font-extrabold text-[#F1C40F]">{v}</p>
              <p className="text-xs text-white/50 mt-1">{l}</p>
            </div>
          ))}
        </div>
      </div>
      <div className="w-full lg:w-[480px] bg-white flex items-center justify-center p-8">
        <div className="w-full max-w-sm">
          <div className="lg:hidden flex items-center gap-2 mb-8">
            <div className="w-9 h-9 bg-[#F1C40F] rounded-xl flex items-center justify-center"><Box size={17} className="text-[#1a252f]" /></div>
            <span className="text-xl font-extrabold text-[#1a252f]">SupplyKita</span>
          </div>
          <h2 className="text-2xl font-extrabold text-[#1a252f] mb-1">Welcome back</h2>
          <p className="text-sm text-gray-500 mb-7">Sign in to your procurement account</p>
          <form onSubmit={submit} className="space-y-4">
            <div>
              <label htmlFor="login-email" className="block text-sm font-semibold text-gray-700 mb-1.5">Email address</label>
              <input id="login-email" type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="your@email.com"
                className="w-full px-3.5 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-yellow-400/30 bg-[#F4F7F6]" />
            </div>
            <div>
              <label htmlFor="login-password" className="block text-sm font-semibold text-gray-700 mb-1.5">Password</label>
              <input id="login-password" type="password" value={pass} onChange={e => setPass(e.target.value)} placeholder="dotdotdotdotdotdotdotdot"
                className="w-full px-3.5 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-yellow-400/30 bg-[#F4F7F6]" />
            </div>
            {error && <div className="flex items-center gap-2 text-red-600 text-sm bg-red-50 px-3 py-2 rounded-xl border border-red-100"><AlertTriangle size={14} />{error}</div>}
            <button type="submit" disabled={busy} className="w-full bg-[#2C3E50] hover:bg-[#243342] text-white font-bold py-3 rounded-xl transition-colors text-sm shadow-md disabled:opacity-60">{busy ? "Signing in..." : "Sign In"}</button>
          </form>
          <p className="text-center text-sm text-gray-500 mt-4">{"Don't have an account? "}<button onClick={onSignup} className="text-[#2C3E50] font-bold hover:underline">Register now</button></p>
          <div className="mt-6 pt-6 border-t border-gray-100">
            <p className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-3">Demo Quick Login</p>
            <div className="bg-[#F4F7F6] rounded-xl p-3.5 mb-3 space-y-1.5 text-xs font-mono text-gray-500 border border-gray-100">
              <div className="flex justify-between gap-2"><span className="text-gray-400 font-sans flex-shrink-0">Supplier</span><span className="text-right">supplier@supplykita.com / demo123</span></div>
              <div className="flex justify-between gap-2"><span className="text-gray-400 font-sans flex-shrink-0">Contractor</span><span className="text-right">contractor@supplykita.com / demo123</span></div>
              <div className="flex justify-between gap-2"><span className="text-gray-400 font-sans flex-shrink-0">Admin</span><span className="text-right">admin@supplykita.com / demo123</span></div>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <button onClick={() => quick("supplier")} className="py-2 text-xs font-bold rounded-xl bg-[#2C3E50] text-white hover:bg-[#243342] transition-colors">Supplier</button>
              <button onClick={() => quick("contractor")} className="py-2 text-xs font-bold rounded-xl bg-[#E67E22] text-white hover:bg-[#ca6f1e] transition-colors">Contractor</button>
              <button onClick={() => quick("admin")} className="py-2 text-xs font-bold rounded-xl bg-[#8E44AD] text-white hover:bg-[#7d3c98] transition-colors">Admin</button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
