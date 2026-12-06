import { MyProfilePhoto } from "@/components/profile/ProfilePhotoCard";
import { useEffect, useState } from "react";
import type { WeeklyHours } from "@/lib/hours";
import { listDirectoryHours } from "@/lib/api/hours";
import { cancelOrder, confirmDelivery, placeOrder, uploadPaymentSlip, reviewMaterials } from "@/lib/api/orders";
import { addMilestone, createProject, deleteMilestone, updateMilestone, updateProjectDates } from "@/lib/api/projects";
import { useNavigate, useSearchParams, type RouteObject } from "react-router";
import { startConversation } from "@/lib/api/messages";
import { toast } from "sonner";
import type { Material } from "@/types/domain";
import { useAppState } from "@/app/state/AppState";
import { ContractorDashboard } from "@/features/dashboard/ContractorDashboard";
import { ContractorCatalog } from "@/features/catalog/ContractorCatalog";
import { ContractorCompare } from "@/features/catalog/ContractorCompare";
import { ContractorCart } from "@/features/cart/ContractorCart";
import { ContractorOrders, type ContractorOrderActions } from "@/features/orders/ContractorOrders";
import { RatingModal } from "@/features/orders/RatingModal";
import { reorder } from "@/features/orders/reorder";
import { InvoicesPage } from "@/features/invoices/InvoicesPage";
import { usePageNav } from "./usePageNav";
import { MessagesPage } from "@/features/messages/MessagesPage";
import { OrderMessages } from "@/features/messages/OrderMessages";
import { QuoteCard } from "@/features/quotes/QuoteCard";
import { RequestQuoteDialog } from "@/features/quotes/RequestQuoteDialog";
import { acceptQuote, declineQuote, requestQuote, respondQuote } from "@/lib/api/quotes";
import { getContractorReport } from "@/lib/api/reports";
import { useReport } from "@/features/reports/useReport";
import { ContractorReports } from "@/features/reports/ContractorReports";
import { ContractorProfile } from "@/features/profile/ContractorProfile";
import { changePassword, updateContractorProfile } from "@/lib/api/users";
import { inviteSupplier, removeLink } from "@/lib/api/network";
import { ContractorSuppliers } from "@/features/network/ContractorSuppliers";

// /contractor: contractor dashboard; creating a project reloads orders and projects.
function Dashboard() {
  const { orders, currentUser, projects, refreshOrders } = useAppState();
  return <ContractorDashboard orders={orders} user={currentUser!} projects={projects} setPage={usePageNav()}
    onCreateProject={async input => { const p = await createProject(input); await refreshOrders(); return p; }}
    timeline={projectId => ({
      saveDates: async (start, end) => { await updateProjectDates(projectId, start, end); await refreshOrders(); },
      addMilestone: async (name, due) => { await addMilestone(projectId, name, due); await refreshOrders(); },
      updateMilestone: async (id, patch) => { await updateMilestone(id, patch); await refreshOrders(); },
      deleteMilestone: async id => { await deleteMilestone(id); await refreshOrders(); },
    })} />;
}
// Opening hours of listable suppliers, loaded once per page visit.
function useDirectoryHours() {
  const [hours, setHours] = useState(new Map<string, WeeklyHours>());
  useEffect(() => { listDirectoryHours().then(setHours).catch(() => setHours(new Map())); }, []);
  return hours;
}

// /contractor/catalog: browse materials, with supplier opening hours and "Message supplier".
function Catalog() {
  const navigate = useNavigate();
  const { materials, cart, setCart, compareList, setCompareList, projects, currentUser } = useAppState();
  return <ContractorCatalog materials={materials} cart={cart} setCart={setCart} compareList={compareList} setCompareList={setCompareList}
    setPage={usePageNav()} projects={projects} hours={useDirectoryHours()} userId={currentUser!.id} initialSearch={useSearchParams()[0].get("q") ?? ""}
    initialSupplier={useSearchParams()[0].get("supplier") ?? "All"}
    onMessageSupplier={supplierId => openChat(supplierId, materials, id => navigate(`/contractor/messages?c=${id}`))}
    onRequestQuote={m => openChat(m.supplierId!, materials, id => navigate(`/contractor/messages?c=${id}&quote=1&material=${m.id}`))} />;
}
// /contractor/suppliers: the contractor's supplier network (invite, remove, open chat, view materials).
function Suppliers() {
  const navigate = useNavigate();
  const { links, refreshLinks, materials, refreshMaterials } = useAppState();
  return <ContractorSuppliers links={links} materials={materials} actions={{
    invite: async email => { await inviteSupplier(email); await refreshLinks(); },
    remove: async id => { await removeLink(id); await Promise.all([refreshLinks(), refreshMaterials()]); },
    message: async supplierId => navigate(`/contractor/messages?c=${await startConversation(supplierId)}`),
    viewMaterials: company => navigate(`/contractor/catalog?supplier=${encodeURIComponent(company)}`),
  }} />;
}
// Opens (or creates) the chat with a supplier; a failure is shown instead of silently doing nothing.
async function openChat(supplierId: string, materials: Material[], go: (conversationId: string) => void) {
  try { go(await startConversation(supplierId)); }
  catch { toast.error(`Couldn't open the chat with ${materials.find(m => m.supplierId === supplierId)?.supplier ?? "this supplier"}. Try again.`); }
}
// /contractor/compare: side-by-side comparison of the chosen materials.
function Compare() {
  const { materials, compareList, setCompareList, cart, setCart, projects, currentUser } = useAppState();
  return <ContractorCompare materials={materials} compareList={compareList} setCompareList={setCompareList} cart={cart} setCart={setCart}
    setPage={usePageNav()} projects={projects} hours={useDirectoryHours()} userId={currentUser!.id} />;
}
// /contractor/cart: cart and checkout; placing the order reloads orders and stock.
function Cart() {
  const s = useAppState();
  const navigate = useNavigate();
  return <ContractorCart cart={s.cart} setCart={s.setCart} user={s.currentUser!} materials={s.materials} projects={s.projects}
    onPlaceOrder={async input => {
      const ids = await placeOrder(input);
      // The order exists now; a failed reload must not look like a failed order (a retry would order twice).
      await Promise.all([s.refreshOrders(), s.refreshMaterials(), s.refreshConversations()]).catch(() => {});
      return ids;
    }}
    onCreateProject={async input => { const p = await createProject(input); await s.refreshOrders(); return p; }}
    setPage={usePageNav()}
    onRequestQuote={supplierId => openChat(supplierId, s.materials, id => navigate(`/contractor/messages?c=${id}&quote=1`))} />;
}
// /contractor/orders: My Orders, with cancel, confirm delivery, payment slip upload and rating.
function Orders() {
  const s = useAppState();
  const navigate = useNavigate();
  const [ratingOrderId, setRatingOrderId] = useState<string | null>(null);
  const [params] = useSearchParams();
  // After any order action, reload orders and stock so the screen matches the database.
  const refresh = () => Promise.all([s.refreshOrders(), s.refreshMaterials()]).then(() => {});
  const actions: ContractorOrderActions = {
    cancel: id => cancelOrder(id).then(refresh),
    confirmDelivery: id => confirmDelivery(id).then(refresh),
    uploadSlip: (id, file) => uploadPaymentSlip(id, file).then(refresh),
  };
  return (
    <>
      <ContractorOrders orders={s.orders} user={s.currentUser!} actions={actions} onRate={setRatingOrderId} initialOrderId={params.get("order") ?? undefined}
        onOrderAgain={o => {
          const { cart, skipped } = reorder(o, s.materials, s.cart);
          s.setCart(cart);
          if (skipped.length) toast.warning(`Not added: ${skipped.join(", ")} (no longer available, out of stock or price on request).`);
          navigate("/contractor/cart");
        }}
        renderThread={o => <OrderMessages order={o} me={s.currentUser!} conversation={s.conversations.find(c => c.supplierId === o.supplierId)} />} />
      {ratingOrderId && (
        <RatingModal orderId={ratingOrderId} onClose={() => setRatingOrderId(null)}
          materials={(s.orders.find(o => o.id === ratingOrderId)?.items ?? []).filter(i => i.materialId).map(i => ({ id: i.materialId!, name: i.name }))}
          onSubmit={async (r, c, scores) => {
            await s.rateOrder(ratingOrderId, r, c);
            // The supplier rating is saved; a failed material review is reported but doesn't undo it.
            if (scores.length) await reviewMaterials(ratingOrderId, scores).then(s.refreshMaterials, e => toast.error(e instanceof Error ? e.message : "Material reviews were not saved."));
            setRatingOrderId(null);
          }} />
      )}
    </>
  );
}
// /contractor/invoices: the contractor's purchase invoices.
function Invoices() {
  const { orders, currentUser } = useAppState();
  return <InvoicesPage orders={orders} user={currentUser!} setPage={usePageNav()} />;
}

// /contractor/reports: spending report for the chosen date range.
function Reports() {
  const r = useReport(getContractorReport);
  return <ContractorReports report={r.data} error={r.error} range={r.range} preset={r.preset} onPreset={r.setPreset} custom={r.custom} onCustom={r.setCustom} />;
}

// /contractor/messages: chats with suppliers, including quote requests and negotiation.
function Messages() {
  const { currentUser, conversations, refreshConversations, refreshOrders, refreshMaterials, materials, projects, cart } = useAppState();
  const [params, setParams] = useSearchParams();
  const [requestFor, setRequestFor] = useState<string | null>(null);
  useEffect(() => { refreshConversations().catch(() => {}); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const me = currentUser!;
  const conversation = conversations.find(c => c.id === params.get("c"));
  // ?quote=1 opens the request: with one material (?material=, a price-on-request item from the catalog)
  // or, from the cart, with that supplier's cart lines filled in.
  useEffect(() => { if (params.get("quote") === "1" && conversation) setRequestFor(conversation.supplierId); }, [params.get("quote"), conversation?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const [reloadThread, setReloadThread] = useState<() => void>(() => () => {});
  return (
    <>
      <MessagesPage me={me} conversations={conversations} initialConversationId={params.get("c") ?? undefined}
        onSelect={id => setParams({ c: id }, { replace: true })} onRead={() => { refreshConversations().catch(() => {}); }}
        headerAction={(c, reload) => (
          <button onClick={() => { setReloadThread(() => reload); setRequestFor(c.supplierId); }}
            className="px-3 py-1.5 text-xs font-bold bg-[#2C3E50] text-white rounded-lg hover:bg-[#243342]">Request a quote</button>
        )}
        renderQuote={(quote, c, reload) => (
          <QuoteCard quote={quote} me={me} otherParty={c.otherParty} orderLink={id => `/contractor/orders?order=${id}`}
            actions={{
              respond: async (id, input) => { await respondQuote(id, input); reload(); },
              accept: async id => { const order = await acceptQuote(id); reload(); await Promise.all([refreshOrders(), refreshMaterials()]).catch(() => {}); return order; },
              decline: async (id, reason) => { await declineQuote(id, reason); reload(); },
            }} />
        )} />
      {requestFor && (
        <RequestQuoteDialog supplierId={requestFor} materials={materials} projects={projects} defaultAddress={me.address ?? ""}
          initialRows={params.get("material") ? [{ materialId: params.get("material")!, quantity: 1 }]
            : params.get("quote") === "1" ? cart.filter(i => i.material.supplierId === requestFor).map(i => ({ materialId: i.material.id, quantity: i.qty })) : undefined}
          onClose={() => { setRequestFor(null); if (params.get("quote")) setParams({ c: params.get("c") ?? "" }, { replace: true }); }}
          onSubmit={async input => {
            await requestQuote(input);
            setRequestFor(null);
            if (params.get("quote")) setParams({ c: params.get("c") ?? "" }, { replace: true });
            reloadThread();
            await refreshConversations().catch(() => {});
          }} />
      )}
    </>
  );
}

// /contractor/profile: the contractor's details and password.
function Profile() {
  const { currentUser, refreshUsers } = useAppState();
  const me = currentUser!;
  return <><MyProfilePhoto /><ContractorProfile me={me}
    onSave={async p => { await updateContractorProfile(me.id, p); await refreshUsers(); }}
    onChangePassword={(current, next) => changePassword(me.email, current, next)} /></>;
}

export const contractorRoutes: RouteObject[] = [
  { index: true, element: <Dashboard /> },
  { path: "suppliers", element: <Suppliers /> },
  { path: "catalog", element: <Catalog /> },
  { path: "compare", element: <Compare /> },
  { path: "cart", element: <Cart /> },
  { path: "orders", element: <Orders /> },
  { path: "invoices", element: <Invoices /> },
  { path: "reports", element: <Reports /> },
  { path: "profile", element: <Profile /> },
  { path: "messages", element: <Messages /> },
];
