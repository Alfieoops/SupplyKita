import { useEffect, useState } from "react";
import type { WeeklyHours } from "@/lib/hours";
import { listDirectoryHours } from "@/lib/api/hours";
import { cancelOrder, confirmDelivery, placeOrder, uploadPaymentSlip } from "@/lib/api/orders";
import { createProject } from "@/lib/api/projects";
import { useNavigate, useSearchParams, type RouteObject } from "react-router";
import { startConversation } from "@/lib/api/messages";
import { useAppState } from "@/app/state/AppState";
import { ContractorDashboard } from "@/features/dashboard/ContractorDashboard";
import { ContractorCatalog } from "@/features/catalog/ContractorCatalog";
import { ContractorCompare } from "@/features/catalog/ContractorCompare";
import { ContractorCart } from "@/features/cart/ContractorCart";
import { ContractorOrders, type ContractorOrderActions } from "@/features/orders/ContractorOrders";
import { RatingModal } from "@/features/orders/RatingModal";
import { InvoicesPage } from "@/features/invoices/InvoicesPage";
import { usePageNav } from "./usePageNav";
import { MessagesPage } from "@/features/messages/MessagesPage";
import { getContractorReport } from "@/lib/api/reports";
import { useReport } from "@/features/reports/useReport";
import { ContractorReports } from "@/features/reports/ContractorReports";

function Dashboard() {
  const { orders, currentUser, projects, refreshOrders } = useAppState();
  return <ContractorDashboard orders={orders} user={currentUser!} projects={projects} setPage={usePageNav()}
    onCreateProject={async input => { const p = await createProject(input); await refreshOrders(); return p; }} />;
}
// Opening hours of listable suppliers, loaded once per page visit.
function useDirectoryHours() {
  const [hours, setHours] = useState(new Map<string, WeeklyHours>());
  useEffect(() => { listDirectoryHours().then(setHours).catch(() => setHours(new Map())); }, []);
  return hours;
}

function Catalog() {
  const navigate = useNavigate();
  const { materials, cart, setCart, compareList, setCompareList, projects, currentUser } = useAppState();
  return <ContractorCatalog materials={materials} cart={cart} setCart={setCart} compareList={compareList} setCompareList={setCompareList}
    setPage={usePageNav()} projects={projects} hours={useDirectoryHours()} userId={currentUser!.id} initialSearch={useSearchParams()[0].get("q") ?? ""}
    onMessageSupplier={async supplierId => { const id = await startConversation(supplierId); navigate(`/contractor/messages?c=${id}`); }} />;
}
function Compare() {
  const { materials, compareList, setCompareList, cart, setCart, projects, currentUser } = useAppState();
  return <ContractorCompare materials={materials} compareList={compareList} setCompareList={setCompareList} cart={cart} setCart={setCart}
    setPage={usePageNav()} projects={projects} hours={useDirectoryHours()} userId={currentUser!.id} />;
}
function Cart() {
  const s = useAppState();
  return <ContractorCart cart={s.cart} setCart={s.setCart} user={s.currentUser!} materials={s.materials} projects={s.projects}
    onPlaceOrder={async input => {
      const ids = await placeOrder(input);
      // The order exists now; a failed reload must not look like a failed order (a retry would order twice).
      await Promise.all([s.refreshOrders(), s.refreshMaterials()]).catch(() => {});
      return ids;
    }}
    onCreateProject={async input => { const p = await createProject(input); await s.refreshOrders(); return p; }}
    setPage={usePageNav()} />;
}
function Orders() {
  const s = useAppState();
  const [ratingOrderId, setRatingOrderId] = useState<string | null>(null);
  const [params] = useSearchParams();
  const refresh = () => Promise.all([s.refreshOrders(), s.refreshMaterials()]).then(() => {});
  const actions: ContractorOrderActions = {
    cancel: id => cancelOrder(id).then(refresh),
    confirmDelivery: id => confirmDelivery(id).then(refresh),
    uploadSlip: (id, file) => uploadPaymentSlip(id, file).then(refresh),
  };
  return (
    <>
      <ContractorOrders orders={s.orders} user={s.currentUser!} actions={actions} onRate={setRatingOrderId} initialOrderId={params.get("order") ?? undefined} />
      {ratingOrderId && (
        <RatingModal orderId={ratingOrderId} onClose={() => setRatingOrderId(null)}
          onSubmit={async (r, c) => { await s.rateOrder(ratingOrderId, r, c); setRatingOrderId(null); }} />
      )}
    </>
  );
}
function Invoices() {
  const { orders, currentUser } = useAppState();
  return <InvoicesPage orders={orders} user={currentUser!} setPage={usePageNav()} />;
}

function Reports() {
  const r = useReport(getContractorReport);
  return <ContractorReports report={r.data} error={r.error} range={r.range} preset={r.preset} onPreset={r.setPreset} custom={r.custom} onCustom={r.setCustom} />;
}

function Messages() {
  const { currentUser, conversations, refreshConversations } = useAppState();
  const [params, setParams] = useSearchParams();
  useEffect(() => { refreshConversations().catch(() => {}); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return <MessagesPage me={currentUser!} conversations={conversations} initialConversationId={params.get("c") ?? undefined}
    onSelect={id => setParams({ c: id }, { replace: true })} onRead={() => { refreshConversations().catch(() => {}); }} />;
}

export const contractorRoutes: RouteObject[] = [
  { index: true, element: <Dashboard /> },
  { path: "catalog", element: <Catalog /> },
  { path: "compare", element: <Compare /> },
  { path: "cart", element: <Cart /> },
  { path: "orders", element: <Orders /> },
  { path: "invoices", element: <Invoices /> },
  { path: "reports", element: <Reports /> },
  { path: "messages", element: <Messages /> },
];
