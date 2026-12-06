import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router";
import { ChevronDown, LogOut, UserCircle } from "lucide-react";
import type { User } from "@/types/domain";
import { Avatar } from "@/components/profile/Avatar";

const PROFILE = { contractor: "/contractor/profile", supplier: "/supplier/profile", admin: "/admin/profile" } as const;

// V2 Stage 5 (evaluation feedback): pressing the photo at the top right opens My Profile and Sign out.
export function UserMenu({ user, onLogout }: { user: User; onLogout: () => void }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();

  useEffect(() => {
    if (!open) return;
    // Closes the menu on a click outside it or on Escape.
    const click = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", click);
    document.addEventListener("keydown", key);
    return () => { document.removeEventListener("mousedown", click); document.removeEventListener("keydown", key); };
  }, [open]);

  // "My Profile": the Profile page (details, photo and password).
  function go() {
    setOpen(false);
    navigate(PROFILE[user.role]);
  }
  const item = "w-full flex items-center gap-2.5 px-4 py-2.5 text-sm text-gray-700 hover:bg-gray-50";

  return (
    <div className="relative" ref={ref}>
      <button aria-label="Account menu" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(o => !o)}
        className="flex items-center gap-1 p-0.5 rounded-xl hover:ring-2 hover:ring-gray-200">
        <Avatar user={user} size={32} />
        <ChevronDown size={14} className="text-gray-400 hidden sm:block" />
      </button>
      {open && (
        <div role="menu" className="absolute right-0 mt-2 w-60 bg-white rounded-xl border border-gray-100 shadow-xl z-40 overflow-hidden">
          <div className="flex items-center gap-3 px-4 py-3 border-b border-gray-100">
            <Avatar user={user} size={36} />
            <div className="min-w-0">
              <p className="text-sm font-bold text-gray-900 truncate">{user.name}</p>
              <p className="text-xs text-gray-500 truncate">{user.email}</p>
            </div>
          </div>
          <button role="menuitem" onClick={() => go()} className={item}><UserCircle size={16} className="text-gray-400" />My Profile</button>
          <button role="menuitem" onClick={() => { setOpen(false); onLogout(); }} className={`${item} border-t border-gray-100 text-red-600`}>
            <LogOut size={16} />Sign out
          </button>
        </div>
      )}
    </div>
  );
}
