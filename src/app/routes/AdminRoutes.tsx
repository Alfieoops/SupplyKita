import type { RouteObject } from "react-router";
import { useAppState } from "@/app/state/AppState";
import { AdminDashboard } from "@/features/dashboard/AdminDashboard";
import { AdminVerification } from "@/features/ssm/AdminVerification";
import { AdminUsers } from "@/features/admin/AdminUsers";
import { AdminReports } from "@/features/reports/AdminReports";

function Dashboard() {
  const { users, orders } = useAppState();
  return <AdminDashboard users={users} orders={orders} />;
}
function Verification() {
  const { users, setUsers } = useAppState();
  return <AdminVerification users={users} setUsers={setUsers} />;
}
function Users() {
  const { users, setUsers } = useAppState();
  return <AdminUsers users={users} setUsers={setUsers} />;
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
