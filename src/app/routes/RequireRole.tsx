import { Navigate, Outlet, useLocation } from "react-router";
import type { Role } from "@/types/domain";
import { useAppState } from "@/app/state/AppState";
import { homePath } from "./paths";

// Page guard: sends signed-out visitors to the login page, and users of another role to their own dashboard.
export function RequireRole({ role }: { role: Role }) {
  const { authReady, currentUser } = useAppState();
  const location = useLocation();
  if (!authReady) return null;
  if (!currentUser) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  if (currentUser.role !== role) return <Navigate to={homePath(currentUser.role)} replace />;
  return <Outlet />;
}

// The "/" address: opens the user's dashboard, or the login page if not signed in.
export function HomeRedirect() {
  const { authReady, currentUser } = useAppState();
  if (!authReady) return null;
  return <Navigate to={currentUser ? homePath(currentUser.role) : "/login"} replace />;
}
