import { MyProfilePhoto } from "@/components/profile/ProfilePhotoCard";
import { useEffect, useState } from "react";
import { getAdminReport, type AdminReport } from "@/lib/api/reports";
import { useReport } from "@/features/reports/useReport";
import { useSearchParams, type RouteObject } from "react-router";
import { AlertTriangle } from "lucide-react";
import type { User } from "@/types/domain";
import { useAppState } from "@/app/state/AppState";
import { changePassword, setUserStatus, updateMyProfile } from "@/lib/api/users";
import { AdminProfile } from "@/features/profile/AdminProfile";
import { getSsmDocUrl, reviewSsm } from "@/lib/api/ssm";
import { AdminDashboard } from "@/features/dashboard/AdminDashboard";
import { DEFAULT_LAYOUT, type LayoutEntry } from "@/features/dashboard/widgets";
import { getDashboardLayout, saveDashboardLayout } from "@/lib/api/dashboard";
import { AdminVerification } from "@/features/ssm/AdminVerification";
import { AdminUsers } from "@/features/admin/AdminUsers";
import { AdminReports } from "@/features/reports/AdminReports";

// /admin: the admin dashboard, with its platform report and the admin's saved widget layout.
function Dashboard() {
  const { users, orders, currentUser } = useAppState();
  const [report, setReport] = useState<AdminReport | null>(null);
  const [layout, setLayout] = useState<LayoutEntry[] | null>(null);
  const [notice, setNotice] = useState("");
  useEffect(() => { getAdminReport({ from: null, to: null }).then(setReport).catch(() => setReport(null)); }, []);
  useEffect(() => {
    getDashboardLayout().then(setLayout)
      .catch(() => { setLayout(DEFAULT_LAYOUT); setNotice("Couldn't load your saved layout; showing the default."); });
  }, []);
  if (!layout) return null;
  return <AdminDashboard me={currentUser!} users={users} orders={orders} report={report} layout={layout} layoutNotice={notice}
    onSaveLayout={async l => { await saveDashboardLayout(l); setLayout(l); setNotice(""); }} />;
}
// /admin/verification: SSM review; after a decision the user list is reloaded.
function Verification() {
  const { users, refreshUsers } = useAppState();
  return <AdminVerification users={users} openDocument={getSsmDocUrl}
    onReview={async (id, approve, reason) => { await reviewSsm(id, approve, reason); await refreshUsers(); }} />;
}
// /admin/users: user management; suspending or activating is saved to the database.
function Users() {
  const { users, setUsers, refreshUsers } = useAppState();
  const [error, setError] = useState("");
  const q = useSearchParams()[0].get("q") ?? "";
  // AdminUsers hands back the whole list; persist the one account whose status changed.
  // On failure, show why and reload so the screen matches the database again.
  async function save(next: User[]) {
    const changed = next.find(n => users.find(u => u.id === n.id)?.status !== n.status);
    setUsers(next);
    if (!changed) return;
    setError("");
    try {
      await setUserStatus(changed.id, changed.status);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Updating account status failed.");
    }
    await refreshUsers();
  }
  return (
    <div className="space-y-4">
      {error && <div className="flex items-center gap-2 text-red-600 text-sm bg-red-50 px-3 py-2 rounded-xl border border-red-100"><AlertTriangle size={14} />{error}</div>}
      <AdminUsers users={users} setUsers={save} initialSearch={q} />
    </div>
  );
}
// /admin/profile: the admin's own details and password.
function Profile() {
  const { currentUser, refreshUsers } = useAppState();
  const me = currentUser!;
  return <><MyProfilePhoto /><AdminProfile me={me}
    onSaveDetails={async p => { await updateMyProfile(me.id, p); await refreshUsers(); }}
    onChangePassword={(current, next) => changePassword(me.email, current, next)} /></>;
}
// /admin/reports: platform report for the chosen date range.
function Reports() {
  const r = useReport(getAdminReport);
  return <AdminReports report={r.data} error={r.error} range={r.range} preset={r.preset} onPreset={r.setPreset} custom={r.custom} onCustom={r.setCustom} />;
}

export const adminRoutes: RouteObject[] = [
  { index: true, element: <Dashboard /> },
  { path: "verification", element: <Verification /> },
  { path: "users", element: <Users /> },
  { path: "reports", element: <Reports /> },
  { path: "profile", element: <Profile /> },
];
