import type { RouteObject } from "react-router";
import type { User } from "@/types/domain";
import { useAppState } from "@/app/state/AppState";
import { setUserStatus } from "@/lib/api/users";
import { getSsmDocUrl, reviewSsm } from "@/lib/api/ssm";
import { AdminDashboard } from "@/features/dashboard/AdminDashboard";
import { AdminVerification } from "@/features/ssm/AdminVerification";
import { AdminUsers } from "@/features/admin/AdminUsers";
import { AdminReports } from "@/features/reports/AdminReports";

function Dashboard() {
  const { users, orders } = useAppState();
  return <AdminDashboard users={users} orders={orders} />;
}
function Verification() {
  const { users, refreshUsers } = useAppState();
  return <AdminVerification users={users} openDocument={getSsmDocUrl}
    onReview={async (id, approve, reason) => { await reviewSsm(id, approve, reason); await refreshUsers(); }} />;
}
function Users() {
  const { users, setUsers, refreshUsers } = useAppState();
  // AdminUsers hands back the whole list; persist the one account whose status changed.
  async function save(next: User[]) {
    const changed = next.find(n => users.find(u => u.id === n.id)?.status !== n.status);
    setUsers(next);
    if (changed) { await setUserStatus(changed.id, changed.status); await refreshUsers(); }
  }
  return <AdminUsers users={users} setUsers={save} />;
}
function Reports() {
  const { orders } = useAppState();
  return <AdminReports orders={orders} />;
}

export const adminRoutes: RouteObject[] = [
  { index: true, element: <Dashboard /> },
  { path: "verification", element: <Verification /> },
  { path: "users", element: <Users /> },
  { path: "reports", element: <Reports /> },
];
