import { useState } from "react";
import { AlertTriangle, Box } from "lucide-react";
import { LoginHighlights } from "./LoginHighlights";

// Login page: email and password form, demo login buttons, and a link to sign up.
export function LoginPage({ onLogin, onSignup }: { onLogin: (e: string, p: string) => Promise<string | null>; onSignup: () => void }) {
  const [email, setEmail] = useState("");
  const [pass, setPass] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  // Signs in with the given email and password; shows a friendly message if it fails or the server is unreachable.
  async function attempt(e: string, p: string) {
    setBusy(true); setError("");
    let err: string | null;
    try { err = await onLogin(e, p); } catch (x) { err = x instanceof Error ? x.message : "Sign-in failed."; }
    setBusy(false);
    if (err) setError(/fetch|network/i.test(err) ? "Can't reach the server. Try again in a minute." : err);
  }
  // "Sign In" button.
  function submit(e: React.FormEvent) { e.preventDefault(); attempt(email, pass); }
  // Demo login buttons (Supplier / Contractor / Admin): fill in that demo account and sign in.
  function quick(role: "supplier" | "contractor" | "admin") {
    const m = { supplier: "supplier@supplykita.com", contractor: "contractor@supplykita.com", admin: "admin@supplykita.com" };
    // The admin password is only built into the local development server (vite.config.ts), never a deployed build.
    const p = role === "admin" ? __DEV_ADMIN_PASSWORD__ ?? "" : "demo123";
    const e = m[role]; setEmail(e); setPass(p);
    attempt(e, p);
  }
  // The demo quick-login box is a development convenience; the deployed site shows a plain sign-in form.
  const showDemo = import.meta.env.DEV;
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
        <LoginHighlights />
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
              <input id="login-password" type="password" value={pass} onChange={e => setPass(e.target.value)} placeholder="••••••••"
                className="w-full px-3.5 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-yellow-400/30 bg-[#F4F7F6]" />
            </div>
            {error && <div className="flex items-center gap-2 text-red-600 text-sm bg-red-50 px-3 py-2 rounded-xl border border-red-100"><AlertTriangle size={14} />{error}</div>}
            <button type="submit" disabled={busy} className="w-full bg-[#2C3E50] hover:bg-[#243342] text-white font-bold py-3 rounded-xl transition-colors text-sm shadow-md disabled:opacity-60">{busy ? "Signing in..." : "Sign In"}</button>
          </form>
          <p className="text-center text-sm text-gray-500 mt-4">{"Don't have an account? "}<button onClick={onSignup} className="text-[#2C3E50] font-bold hover:underline">Register now</button></p>
          {showDemo && <div className="mt-6 pt-6 border-t border-gray-100">
            <p className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-3">Demo Quick Login</p>
            <div className="bg-[#F4F7F6] rounded-xl p-3.5 mb-3 space-y-1.5 text-xs font-mono text-gray-500 border border-gray-100">
              <div className="flex justify-between gap-2"><span className="text-gray-400 font-sans flex-shrink-0">Supplier</span><span className="text-right">supplier@supplykita.com / demo123</span></div>
              <div className="flex justify-between gap-2"><span className="text-gray-400 font-sans flex-shrink-0">Contractor</span><span className="text-right">contractor@supplykita.com / demo123</span></div>
              <div className="flex justify-between gap-2"><span className="text-gray-400 font-sans flex-shrink-0">Admin</span><span className="text-right">admin@supplykita.com</span></div>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <button onClick={() => quick("supplier")} className="py-2 text-xs font-bold rounded-xl bg-[#2C3E50] text-white hover:bg-[#243342] transition-colors">Supplier</button>
              <button onClick={() => quick("contractor")} className="py-2 text-xs font-bold rounded-xl bg-[#E67E22] text-white hover:bg-[#ca6f1e] transition-colors">Contractor</button>
              <button onClick={() => quick("admin")} className="py-2 text-xs font-bold rounded-xl bg-[#8E44AD] text-white hover:bg-[#7d3c98] transition-colors">Admin</button>
            </div>
          </div>}
        </div>
      </div>
    </div>
  );
}
