import { Package, ShoppingCart, LayoutDashboard, Users, LogOut, X, Truck, BarChart2, Building2, Box, Menu, Shield, Scale, Receipt, ClipboardList, Home, MessageSquare, UserCircle, HardHat } from "lucide-react";
import type { User } from "@/types/domain";
import { useAppState } from "@/app/state/AppState";

// Left menu with the pages for the user's role (cart and compare counts shown) and Sign Out.
export function Sidebar({ user, page, setPage, onLogout, cartCount, compareCount, open, setOpen }: {
  user: User; page: string; setPage: (p: string) => void; onLogout: () => void;
  cartCount: number; compareCount: number; open: boolean; setOpen: (v: boolean) => void;
}) {
  const { users, conversations, links } = useAppState();
  const unreadMessages = conversations.reduce((sum, c) => sum + c.unread, 0) || null;
  const supplierNav = [
    { id: "s-dashboard", label: "Dashboard", icon: <LayoutDashboard size={16} /> },
    { id: "s-inventory", label: "Inventory", icon: <Package size={16} /> },
    { id: "s-fulfillment", label: "Fulfillment Hub", icon: <Truck size={16} /> },
    { id: "s-contractors", label: "My Contractors", icon: <HardHat size={16} />, badge: links.filter(l => l.status === "pending").length || null },
    { id: "s-messages", label: "Messages", icon: <MessageSquare size={16} />, badge: unreadMessages },
    { id: "s-invoices", label: "Invoices", icon: <Receipt size={16} /> },
    { id: "s-reports", label: "Reports", icon: <BarChart2 size={16} /> },
    { id: "s-ssm", label: "SSM Verification", icon: <Shield size={16} /> },
    { id: "s-profile", label: "Profile", icon: <Building2 size={16} /> },
  ];
  const contractorNav = [
    { id: "c-dashboard", label: "Dashboard", icon: <Home size={16} /> },
    { id: "c-suppliers", label: "My Suppliers", icon: <Users size={16} /> },
    { id: "c-catalog", label: "Browse Catalog", icon: <Package size={16} /> },
    { id: "c-compare", label: "Compare Materials", icon: <Scale size={16} />, badge: compareCount > 0 ? compareCount : null },
    { id: "c-cart", label: "Cart", icon: <ShoppingCart size={16} />, badge: cartCount > 0 ? cartCount : null },
    { id: "c-orders", label: "My Orders", icon: <ClipboardList size={16} /> },
    { id: "c-messages", label: "Messages", icon: <MessageSquare size={16} />, badge: unreadMessages },
    { id: "c-invoices", label: "Invoices & Payments", icon: <Receipt size={16} /> },
    { id: "c-reports", label: "Reports", icon: <BarChart2 size={16} /> },
    { id: "c-profile", label: "Profile", icon: <UserCircle size={16} /> },
  ];
  const adminNav = [
    { id: "a-dashboard", label: "Dashboard", icon: <LayoutDashboard size={16} /> },
    { id: "a-verification", label: "Verification Queue", icon: <Shield size={16} />, badge: users.filter(u => u.ssmStatus === "Pending").length },
    { id: "a-users", label: "User Management", icon: <Users size={16} /> },
    { id: "a-reports", label: "Reports", icon: <BarChart2 size={16} /> },
    { id: "a-profile", label: "Profile", icon: <UserCircle size={16} /> },
  ];
  const nav = user.role === "supplier" ? supplierNav : user.role === "contractor" ? contractorNav : adminNav;
  const roleLabel = user.role === "supplier" ? "Supplier" : user.role === "contractor" ? "Contractor" : "Administrator";
  const rolePill = user.role === "supplier" ? "text-yellow-400 bg-yellow-400/15" : user.role === "contractor" ? "text-orange-400 bg-orange-400/15" : "text-purple-400 bg-purple-400/15";

  return (
    <>
      {open && <div className="fixed inset-0 bg-black/60 z-20 lg:hidden" onClick={() => setOpen(false)} />}
      <aside className={`fixed left-0 top-0 h-full w-64 bg-[#1a252f] text-white flex flex-col z-30 transition-transform duration-200 ${open ? "translate-x-0" : "-translate-x-full lg:translate-x-0"}`}>
        <div className="flex items-center gap-3 px-5 py-5 border-b border-white/8">
          <div className="w-9 h-9 bg-[#F1C40F] rounded-xl flex items-center justify-center flex-shrink-0">
            <Box size={17} className="text-[#1a252f]" />
          </div>
          <div>
            <span className="text-[16px] font-extrabold tracking-tight">SupplyKita</span>
            <p className="text-[10px] text-white/40 leading-none mt-0.5">Industrial Supply Platform</p>
          </div>
          <button className="ml-auto lg:hidden text-white/40 hover:text-white" onClick={() => setOpen(false)}><X size={17} /></button>
        </div>
        <div className="px-4 py-4 border-b border-white/8">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-[#2C3E50] border border-white/15 flex items-center justify-center text-sm font-extrabold flex-shrink-0">{user.name.charAt(0)}</div>
            <div className="min-w-0">
              <p className="text-sm font-semibold truncate">{user.name}</p>
              <p className="text-xs text-white/45 truncate">{user.company}</p>
            </div>
          </div>
          <span className={`inline-block mt-2 text-[11px] px-2.5 py-0.5 rounded-full font-semibold ${rolePill}`}>{roleLabel}</span>
        </div>
        <nav className="flex-1 px-3 py-3 space-y-0.5 overflow-y-auto">
          <p className="text-[10px] text-white/30 font-bold uppercase tracking-widest px-3 py-1.5">Menu</p>
          {nav.map((item) => {
            const active = page === item.id;
            const badge = "badge" in item ? (item as any).badge : null;
            return (
              <button key={item.id} onClick={() => { setPage(item.id); setOpen(false); }}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all group ${active ? "bg-[#F1C40F] text-[#1a252f]" : "text-white/55 hover:text-white hover:bg-white/6"}`}>
                <span className={active ? "text-[#1a252f]" : "text-white/40 group-hover:text-white"}>{item.icon}</span>
                {item.label}
                {badge ? <span className={`ml-auto text-[10px] rounded-full w-5 h-5 flex items-center justify-center font-bold ${active ? "bg-[#1a252f]/20 text-[#1a252f]" : "bg-[#F1C40F] text-[#1a252f]"}`}>{badge}</span> : null}
              </button>
            );
          })}
        </nav>
        <div className="px-3 pb-5 border-t border-white/8 pt-3">
          <button onClick={onLogout} className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-white/40 hover:text-white hover:bg-white/6 transition-all">
            <LogOut size={16} />Sign Out
          </button>
        </div>
      </aside>
    </>
  );
}
