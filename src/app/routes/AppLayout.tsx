import { Outlet, useLocation, useNavigate } from "react-router";
import { Layout } from "@/components/layout/Layout";
import { useAppState } from "@/app/state/AppState";
import { PAGE_TITLES, pageIdForPath } from "./paths";
import { usePageNav } from "./usePageNav";

export function AppLayout() {
  const { currentUser, cart, compareList, logout } = useAppState();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const setPage = usePageNav();
  const page = pageIdForPath(pathname);
  if (!currentUser) return null;

  function handleLogout() {
    navigate("/login", { replace: true });
    logout();
  }

  return (
    <Layout user={currentUser} page={page ?? ""} setPage={setPage} onLogout={handleLogout}
      cartCount={cart.length} compareCount={compareList.length} title={page ? PAGE_TITLES[page] : "SupplyKita"}>
      <Outlet />
    </Layout>
  );
}
