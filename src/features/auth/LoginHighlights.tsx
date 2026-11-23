import { MessageSquare, ShieldCheck, Truck } from "lucide-react";

// What SupplyKita does, for the login page. Shown instead of live platform numbers, which look
// thin while the platform is new (lecturer feedback).
const HIGHLIGHTS = [
  { icon: ShieldCheck, title: "Your own supplier network", text: "Invite the suppliers you already trust. Only they see your requests, and SSM-verified ones carry a badge." },
  { icon: MessageSquare, title: "Negotiate prices in chat", text: "Request a quote, counter-offer and agree a price, all in one thread." },
  { icon: Truck, title: "Track every order live", text: "From accepted to delivered, with driver details and digital invoices." },
];

// The three feature cards on the login page.
export function LoginHighlights() {
  return (
    <div className="relative grid grid-cols-3 gap-4">
      {HIGHLIGHTS.map(({ icon: Icon, title, text }) => (
        <div key={title} className="bg-white/8 rounded-xl p-4 border border-white/10">
          <div className="w-9 h-9 rounded-lg bg-[#F1C40F]/15 flex items-center justify-center mb-3"><Icon size={18} className="text-[#F1C40F]" /></div>
          <p className="text-sm font-bold text-white leading-snug">{title}</p>
          <p className="text-xs text-white/50 mt-1 leading-relaxed">{text}</p>
        </div>
      ))}
    </div>
  );
}
