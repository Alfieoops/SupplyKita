import { Navigate, Outlet, useLocation } from "react-router";
import type { Role } from "@/types/domain";
import { useAppState } from "@/app/state/AppState";
import { homePath } from "./paths";

export function RequireRole({ role }: { role: Role }) {
  const { currentUser } = useAppState();
  const location = useLocation();
  if (!currentUser) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (currentUser.role !== role) return <Navigate to={homePath(currentUser.role)} replace />;
  return <Outlet />;
}

export function HomeRedirect() {
  const { currentUser } = useAppState();
  return <Navigate to={currentUser ? homePath(currentUser.role) : "/login"} replace />;
}
