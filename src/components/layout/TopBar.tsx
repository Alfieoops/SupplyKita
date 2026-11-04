import { useNavigate } from "react-router";
import { ShoppingCart, Search, Menu } from "lucide-react";
import { useAppState } from "@/app/state/AppState";
import { NotificationBell } from "./NotificationBell";
import type { User } from "@/types/domain";

// Where the top-bar search sends each role.
const SEARCH = {
  contractor: { path: "/contractor/catalog", placeholder: "Search materials..." },
  supplier: { path: "/supplier/inventory", placeholder: "Search your inventory..." },
  admin: { path: "/admin/users", placeholder: "Search users..." },
} as const;

// Top bar: page title, notification bell, cart button (contractors) and the user's name.
export function TopBar({ title, user, cartCount, setPage, onMenu }: { title: string; user: User; cartCount: number; setPage: (p: string) => void; onMenu: () => void }) {
  const { notifications, markRead } = useAppState();
  const navigate = useNavigate();
  return (
    <header className="h-16 bg-white border-b border-gray-100 flex items-center px-5 gap-4 sticky top-0 z-10 shadow-sm">
      <button className="lg:hidden text-gray-500 hover:text-gray-700" onClick={onMenu}><Menu size={20} /></button>
      <h1 className="text-base font-bold text-[#2C3E50] hidden sm:block">{title}</h1>
      <div className="flex-1" />
      <div className="relative hidden md:flex items-center">
        <Search size={14} className="absolute left-3 text-gray-400" />
        <input type="search" aria-label="Search" placeholder={SEARCH[user.role].placeholder}
          onKeyDown={e => {
            const q = e.currentTarget.value.trim();
            if (e.key === "Enter" && q) navigate(`${SEARCH[user.role].path}?q=${encodeURIComponent(q)}`);
          }}
          className="pl-8 pr-3 py-1.5 text-sm bg-[#F4F7F6] border border-gray-200 rounded-lg w-52 focus:outline-none" />
      </div>
      <NotificationBell notifications={notifications} onMarkRead={ids => { markRead(ids).catch(() => {}); }}
        onOpen={n => { if (!n.readAt) markRead([n.id]).catch(() => {}); if (n.link) navigate(n.link); }} />
      {user.role === "contractor" && (
        <button onClick={() => setPage("c-cart")} className="relative p-2 text-gray-500 hover:text-gray-700 hover:bg-gray-50 rounded-lg">
          <ShoppingCart size={19} />
          {cartCount > 0 && <span className="absolute -top-0.5 -right-0.5 w-4 h-4 bg-[#E67E22] text-white text-[10px] rounded-full flex items-center justify-center font-bold">{cartCount}</span>}
        </button>
      )}
      <div className="w-8 h-8 rounded-xl bg-[#2C3E50] flex items-center justify-center text-white text-sm font-bold">{user.name.charAt(0)}</div>
    </header>
  );
}
