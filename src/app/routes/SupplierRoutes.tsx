import { MyProfilePhoto } from "@/components/profile/ProfilePhotoCard";
import { removeLink, respondToLink } from "@/lib/api/network";
import { SupplierContractors } from "@/features/network/SupplierContractors";
import { useEffect, useState } from "react";
import { useSearchParams, type RouteObject } from "react-router";
import type { WeeklyHours } from "@/lib/hours";
import { getHours, saveHours } from "@/lib/api/hours";
import { changePassword, updateSupplierProfile } from "@/lib/api/users";
import { useAppState } from "@/app/state/AppState";
import { SupplierDashboard } from "@/features/dashboard/SupplierDashboard";
import { SupplierInventory, type InventoryActions } from "@/features/inventory/SupplierInventory";
import { createMaterial, deleteMaterial, updateMaterial, uploadMaterialImage } from "@/lib/api/materials";
import { SupplierFulfillment, type FulfilmentActions } from "@/features/orders/SupplierFulfillment";
import { acceptOrder, cancelOrder, getPaymentSlipUrl, recordPayment, reviewPayment, shipOrder, readyForPickup } from "@/lib/api/orders";
import { InvoicesPage } from "@/features/invoices/InvoicesPage";
import { SupplierSSM } from "@/features/ssm/SupplierSSM";
import { SupplierProfile } from "@/features/profile/SupplierProfile";
import { usePageNav } from "./usePageNav";
import { MessagesPage } from "@/features/messages/MessagesPage";
import { OrderMessages } from "@/features/messages/OrderMessages";
import { QuoteCard } from "@/features/quotes/QuoteCard";
import { acceptQuote, declineQuote, respondQuote } from "@/lib/api/quotes";
import { getSupplierReport } from "@/lib/api/reports";
import { useReport } from "@/features/reports/useReport";
import { SupplierReports } from "@/features/reports/SupplierReports";
import { submitSsm } from "@/lib/api/ssm";

// /supplier: supplier dashboard.
function Dashboard() {
  const { orders, materials, currentUser } = useAppState();
  return <SupplierDashboard orders={orders} materials={materials} user={currentUser!} setPage={usePageNav()} />;
}
// /supplier/inventory: add, edit and delete materials (photo uploaded first).
function Inventory() {
  const { materials, currentUser, refreshMaterials } = useAppState();
  // Upload a new photo first so the material row only ever points at a stored file.
  const withPhoto = async (photo?: File) => (photo ? { imagePath: await uploadMaterialImage(photo) } : {});
  const actions: InventoryActions = {
    create: async (input, photo) => { await createMaterial({ ...input, ...(await withPhoto(photo)) }); await refreshMaterials(); },
    update: async (id, patch, photo) => { await updateMaterial(id, { ...patch, ...(await withPhoto(photo)) }); await refreshMaterials(); },
    remove: async id => { await deleteMaterial(id); await refreshMaterials(); },
  };
  return <SupplierInventory materials={materials} user={currentUser!} actions={actions} initialSearch={useSearchParams()[0].get("q") ?? ""} />;
}
// /supplier/fulfillment: Fulfillment Hub (accept, ship, cancel, check payment slips, record payments).
function Fulfillment() {
  const { orders, currentUser, refreshOrders, refreshMaterials, conversations } = useAppState();
  // After an order action, reload orders (and stock too when it changed, e.g. on accept or cancel).
  const then = (p: Promise<void>, stockChanged = false) => p.then(() => Promise.all([refreshOrders(), stockChanged ? refreshMaterials() : null])).then(() => {});
  const actions: FulfilmentActions = {
    accept: id => then(acceptOrder(id), true),
    ship: (id, d) => then(shipOrder(id, d)),
    readyForPickup: id => then(readyForPickup(id)),
    cancel: (id, reason) => then(cancelOrder(id, reason), true),
    reviewPayment: (id, approve, reason) => then(reviewPayment(id, approve, reason)),
    recordPayment: id => then(recordPayment(id)),
    openSlip: getPaymentSlipUrl,
  };
  return <SupplierFulfillment orders={orders} currentUser={currentUser!} actions={actions} initialOrderId={useSearchParams()[0].get("order") ?? undefined}
    renderThread={o => <OrderMessages order={o} me={currentUser!} conversation={conversations.find(c => c.contractorId === o.contractorId)} />} />;
}
// /supplier/invoices: the supplier's sales invoices.
function Invoices() {
  const { orders, currentUser } = useAppState();
  return <InvoicesPage orders={orders} user={currentUser!} setPage={usePageNav()} />;
}
// /supplier/ssm: submit SSM registration for verification.
function SSM() {
  const { currentUser, refreshUsers } = useAppState();
  return <SupplierSSM user={currentUser!} onSubmit={async (regNo, file) => { await submitSsm(regNo, file); await refreshUsers(); }} />;
}
// /supplier/profile: business details, location, opening hours and password.
function Profile() {
  const { currentUser, refreshUsers } = useAppState();
  const [hours, setHours] = useState<WeeklyHours | null>(null);
  const userId = currentUser!.id;
  useEffect(() => { getHours(userId).then(setHours); }, [userId]);
  return (<>
    <MyProfilePhoto />
    <SupplierProfile user={currentUser!} hours={hours}
      onSave={async patch => { await updateSupplierProfile(userId, patch); await refreshUsers(); }}
      onSaveHours={async week => { await saveHours(week); setHours(week); }}
      onChangePassword={(current, next) => changePassword(currentUser!.email, current, next)} />
  </>);
}

// /supplier/reports: sales report for the chosen date range.
function Reports() {
  const r = useReport(getSupplierReport);
  return <SupplierReports report={r.data} error={r.error} range={r.range} preset={r.preset} onPreset={r.setPreset} custom={r.custom} onCustom={r.setCustom} />;
}

// /supplier/messages: chats with contractors, including quotes.
function Messages() {
  const { currentUser, conversations, refreshConversations, refreshOrders, refreshMaterials } = useAppState();
  const [params, setParams] = useSearchParams();
  useEffect(() => { refreshConversations().catch(() => {}); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const me = currentUser!;
  return <MessagesPage me={me} conversations={conversations} initialConversationId={params.get("c") ?? undefined}
    onSelect={id => setParams({ c: id }, { replace: true })} onRead={() => { refreshConversations().catch(() => {}); }}
    renderQuote={(quote, conversation, reload) => (
      <QuoteCard quote={quote} me={me} otherParty={conversation.otherParty} orderLink={id => `/supplier/fulfillment?order=${id}`}
        actions={{
          respond: async (id, input) => { await respondQuote(id, input); reload(); },
          accept: async id => { const order = await acceptQuote(id); reload(); await Promise.all([refreshOrders(), refreshMaterials()]).catch(() => {}); return order; },
          decline: async (id, reason) => { await declineQuote(id, reason); reload(); },
        }} />
    )} />;
}

// /supplier/contractors: connection requests and connected contractors.
function Contractors() {
  const { links, refreshLinks } = useAppState();
  return <SupplierContractors links={links}
    onRespond={async (id, accept) => { await respondToLink(id, accept); await refreshLinks(); }}
    onRemove={async id => { await removeLink(id); await refreshLinks(); }} />;
}

export const supplierRoutes: RouteObject[] = [
  { index: true, element: <Dashboard /> },
  { path: "inventory", element: <Inventory /> },
  { path: "fulfillment", element: <Fulfillment /> },
  { path: "contractors", element: <Contractors /> },
  { path: "invoices", element: <Invoices /> },
  { path: "reports", element: <Reports /> },
  { path: "messages", element: <Messages /> },
  { path: "ssm", element: <SSM /> },
  { path: "profile", element: <Profile /> },
];
