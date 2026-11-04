import { Outlet, useLocation, useNavigate } from "react-router";
import { Layout } from "@/components/layout/Layout";
import { useAppState } from "@/app/state/AppState";
import { PAGE_TITLES, pageIdForPath } from "./paths";
import { usePageNav } from "./usePageNav";

// The frame around every signed-in page: sidebar, top bar and the page title.
export function AppLayout() {
  const { currentUser, cart, compareList } = useAppState();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const setPage = usePageNav();
  const page = pageIdForPath(pathname);
  if (!currentUser) return null;

  // LoginRoute ends the session once /login is showing; clearing the user here
  // would let RequireRole redirect first and remember this page as "from".
  function handleLogout() {
    navigate("/login", { replace: true });
  }

  return (
    <Layout user={currentUser} page={page ?? ""} setPage={setPage} onLogout={handleLogout}
      cartCount={cart.length} compareCount={compareList.length} title={page ? PAGE_TITLES[page] : "SupplyKita"}>
      <Outlet />
    </Layout>
  );
}
