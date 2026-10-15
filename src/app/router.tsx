import { createBrowserRouter } from "react-router";
import { LoginRoute, SignupRoute } from "./routes/AuthRoutes";
import { HomeRedirect, RequireRole } from "./routes/RequireRole";
import { AppLayout } from "./routes/AppLayout";
import { supplierRoutes } from "./routes/SupplierRoutes";
import { contractorRoutes } from "./routes/ContractorRoutes";
import { adminRoutes } from "./routes/AdminRoutes";

export const router = createBrowserRouter([
  { path: "/login", element: <LoginRoute /> },
  { path: "/signup", element: <SignupRoute /> },
  { path: "/supplier", element: <RequireRole role="supplier" />, children: [{ element: <AppLayout />, children: supplierRoutes }] },
  { path: "/contractor", element: <RequireRole role="contractor" />, children: [{ element: <AppLayout />, children: contractorRoutes }] },
  { path: "/admin", element: <RequireRole role="admin" />, children: [{ element: <AppLayout />, children: adminRoutes }] },
  { path: "*", element: <HomeRedirect /> },
]);
