import { useState } from "react";
import type { User } from "@/types/domain";
import { Sidebar } from "@/components/layout/Sidebar";
import { TopBar } from "@/components/layout/TopBar";

// Page frame: the sidebar on the left and the top bar above the page content.
export function Layout({ children, user, page, setPage, onLogout, cartCount, compareCount, title }: {
  children: React.ReactNode; user: User; page: string;
  setPage: (p: string) => void; onLogout: () => void;
  cartCount: number; compareCount: number; title: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <div className="min-h-screen bg-[#F4F7F6] flex">
      <Sidebar user={user} page={page} setPage={setPage} onLogout={onLogout} cartCount={cartCount} compareCount={compareCount} open={open} setOpen={setOpen} />
      <div className="flex-1 lg:ml-64 flex flex-col min-h-screen">
        <TopBar title={title} user={user} cartCount={cartCount} setPage={setPage} onMenu={() => setOpen(true)} onLogout={onLogout} />
        <main className="flex-1 p-5 lg:p-6">{children}</main>
      </div>
    </div>
  );
}
