import { useState } from "react";
import type { User } from "@/types/domain";
import { AppStateProvider, useAppState } from "@/app/state/AppState";
import { RatingModal } from "@/features/orders/RatingModal";
import { Layout } from "@/components/layout/Layout";
import { LoginPage } from "@/features/auth/LoginPage";
import { SignupPage } from "@/features/auth/SignupPage";
import { SupplierDashboard } from "@/features/dashboard/SupplierDashboard";
import { ContractorDashboard } from "@/features/dashboard/ContractorDashboard";
import { AdminDashboard } from "@/features/dashboard/AdminDashboard";
import { SupplierInventory } from "@/features/inventory/SupplierInventory";
import { SupplierFulfillment } from "@/features/orders/SupplierFulfillment";
import { ContractorOrders } from "@/features/orders/ContractorOrders";
import { ContractorCatalog } from "@/features/catalog/ContractorCatalog";
import { ContractorCompare } from "@/features/catalog/ContractorCompare";
import { ContractorCart } from "@/features/cart/ContractorCart";
import { InvoicesPage } from "@/features/invoices/InvoicesPage";
import { SupplierSSM } from "@/features/ssm/SupplierSSM";
import { AdminVerification } from "@/features/ssm/AdminVerification";
import { SupplierProfile } from "@/features/profile/SupplierProfile";
import { AdminUsers } from "@/features/admin/AdminUsers";
import { AdminReports } from "@/features/reports/AdminReports";


// ─── PAGE TITLES ──────────────────────────────────────────────────────────────

const PAGE_TITLES: Record<string, string> = {
  "s-dashboard": "Dashboard", "s-inventory": "Inventory Command Center",
  "s-fulfillment": "Fulfillment Hub", "s-invoices": "Invoices & Payments", "s-ssm": "SSM Verification", "s-profile": "Business Profile",
  "c-dashboard": "Dashboard", "c-catalog": "Material Catalog",
  "c-compare": "Compare Materials", "c-cart": "Procurement Checkout", "c-orders": "My Orders", "c-invoices": "Invoices & Payments",
  "a-dashboard": "Platform Dashboard", "a-verification": "Verification Queue",
  "a-users": "User Management", "a-reports": "Reports",
};

// ─── MAIN APP ─────────────────────────────────────────────────────────────────

export default function App() {
  return <AppStateProvider><AppShell /></AppStateProvider>;
}

function AppShell() {
  const {
    users, setUsers, materials, setMaterials, orders, setOrders, projects, setProjects,
    cart, setCart, compareList, setCompareList, currentUser, login, logout, register, rateOrder,
  } = useAppState();
  const [page, setPage] = useState("login");
  const [ratingOrderId, setRatingOrderId] = useState<string | null>(null);

  function handleLogin(email: string, pass: string): string | null {
    const err = login(email, pass);
    if (err) return err;
    const u = users.find(u => u.email === email)!;
    setPage(u.role === "supplier" ? "s-dashboard" : u.role === "contractor" ? "c-dashboard" : "a-dashboard");
    return null;
  }

  function handleLogout() { logout(); setPage("login"); }

  function handleRegister(data: Omit<User, "id" | "status">) {
    register(data);
    setPage(data.role === "supplier" ? "s-dashboard" : "c-dashboard");
  }

  function handleRate(orderId: string, rating: number, comment: string) {
    rateOrder(orderId, rating, comment);
    setRatingOrderId(null);
  }

  if (!currentUser || page === "login") return <LoginPage onLogin={handleLogin} onSignup={() => setPage("signup")} />;
  if (page === "signup") return <SignupPage onBack={() => setPage("login")} onRegister={handleRegister} />;

  const liveUser = currentUser;

  function renderPage() {
    switch (page) {
      case "s-dashboard": return <SupplierDashboard orders={orders} materials={materials} user={liveUser} setPage={setPage} />;
      case "s-inventory": return <SupplierInventory materials={materials} setMaterials={setMaterials} user={liveUser} />;
      case "s-fulfillment": return <SupplierFulfillment orders={orders} materials={materials} setOrders={setOrders} currentUser={liveUser} />;
      case "s-invoices": return <InvoicesPage orders={orders} materials={materials} users={users} user={liveUser} setOrders={setOrders} />;
      case "s-ssm": return <SupplierSSM user={liveUser} users={users} setUsers={setUsers} />;
      case "s-profile": return <SupplierProfile user={liveUser} users={users} setUsers={setUsers} />;
      case "c-dashboard": return <ContractorDashboard orders={orders} user={liveUser} projects={projects} setProjects={setProjects} setPage={setPage} />;
      case "c-catalog": return <ContractorCatalog materials={materials} cart={cart} setCart={setCart} compareList={compareList} setCompareList={setCompareList} setPage={setPage} />;
      case "c-compare": return <ContractorCompare materials={materials} compareList={compareList} setCompareList={setCompareList} cart={cart} setCart={setCart} setPage={setPage} />;
      case "c-cart": return <ContractorCart cart={cart} setCart={setCart} user={liveUser} users={users} materials={materials} setMaterials={setMaterials} orders={orders} setOrders={setOrders} projects={projects} setProjects={setProjects} setPage={setPage} />;
      case "c-orders": return <ContractorOrders orders={orders} user={liveUser} materials={materials} setMaterials={setMaterials} projects={projects} setProjects={setProjects} setOrders={setOrders} onRate={(id) => setRatingOrderId(id)} />;
      case "c-invoices": return <InvoicesPage orders={orders} materials={materials} users={users} user={liveUser} setOrders={setOrders} />;
      case "a-dashboard": return <AdminDashboard users={users} orders={orders} />;
      case "a-verification": return <AdminVerification users={users} setUsers={setUsers} />;
      case "a-users": return <AdminUsers users={users} setUsers={setUsers} />;
      case "a-reports": return <AdminReports orders={orders} />;
      default: return null;
    }
  }

  return (
    <>
      <Layout user={liveUser} page={page} setPage={setPage} onLogout={handleLogout} cartCount={cart.length} compareCount={compareList.length} title={PAGE_TITLES[page] || "SupplyKita"}>
        {renderPage()}
      </Layout>
      {ratingOrderId && (
        <RatingModal orderId={ratingOrderId} onClose={() => setRatingOrderId(null)} onSubmit={(r, c) => handleRate(ratingOrderId, r, c)} />
      )}
    </>
  );
}
