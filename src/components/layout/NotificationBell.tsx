import { useEffect, useRef, useState } from "react";
import { Bell } from "lucide-react";
import type { AppNotification } from "@/lib/api/notifications";

// How long ago something happened: "just now", "5 min ago", "3 h ago", or the date.
const ago = (ts: string) => {
  const mins = Math.round((Date.now() - new Date(ts).getTime()) / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins} min ago`;
  if (mins < 1440) return `${Math.round(mins / 60)} h ago`;
  return new Date(ts).toLocaleDateString("en-MY", { timeZone: "Asia/Kuching", day: "numeric", month: "short" });
};

// Notification bell: unread count, drop-down list, "Mark all read", and clicking one opens its page.
export function NotificationBell({ notifications, onMarkRead, onOpen }: {
  notifications: AppNotification[]; onMarkRead: (ids?: string[]) => void; onOpen: (n: AppNotification) => void;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const unread = notifications.filter(n => !n.readAt).length;

  useEffect(() => {
    if (!open) return;
    // Closes the drop-down when the user clicks anywhere outside it.
    const close = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);

  return (
    <div className="relative" ref={ref}>
      <button aria-label="Notifications" aria-expanded={open} onClick={() => setOpen(o => !o)} className="relative p-2 text-gray-500 hover:text-gray-700 hover:bg-gray-50 rounded-lg">
        <Bell size={19} />
        {unread > 0 && (
          <span className="absolute -top-0.5 -right-0.5 min-w-4 h-4 px-1 bg-[#E67E22] text-white text-[10px] rounded-full flex items-center justify-center font-bold">
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </button>
      {open && (
        <div className="absolute right-0 mt-2 w-80 max-h-[28rem] overflow-y-auto bg-white rounded-xl border border-gray-100 shadow-xl z-40">
          <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100 sticky top-0 bg-white">
            <span className="text-sm font-bold text-gray-900">Notifications</span>
            {unread > 0 && <button onClick={() => onMarkRead()} className="text-xs font-bold text-[#2C3E50] hover:underline">Mark all as read</button>}
          </div>
          {notifications.length === 0 ? (
            <p className="px-4 py-10 text-center text-sm text-gray-400">You're all caught up</p>
          ) : (
            <ul className="divide-y divide-gray-50">
              {notifications.map(n => (
                <li key={n.id}>
                  <button onClick={() => { setOpen(false); onOpen(n); }} className={`w-full text-left px-4 py-3 hover:bg-gray-50 ${n.readAt ? "" : "bg-amber-50/40"}`}>
                    <div className="flex items-start gap-2">
                      {!n.readAt && <span className="mt-1.5 w-2 h-2 rounded-full bg-[#E67E22] flex-shrink-0" aria-label="unread" />}
                      <div className="min-w-0">
                        <p className={`text-sm ${n.readAt ? "text-gray-700" : "font-bold text-gray-900"}`}>{n.title}</p>
                        {n.body && <p className="text-xs text-gray-500 mt-0.5 line-clamp-2">{n.body}</p>}
                        <p className="text-[11px] text-gray-400 mt-1">{ago(n.createdAt)}</p>
                      </div>
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
