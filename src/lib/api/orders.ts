import { setMilestone } from "./projects";
import type { Fulfilment, Order, PaymentMethod } from "@/types/domain";
import { supabase } from "@/lib/supabase";
import { ApiError, check } from "./errors";
import { toOrder, type OrderRow } from "./mappers";

const ORDER_SELECT = "*, order_items(*), order_status_history(status, changed_at), payments(*), ratings(*)";
const MAX_SLIP_BYTES = 5 * 1024 * 1024;
const SLIP_TYPES = ["application/pdf", "image/jpeg", "image/png"];

const orderNumber = (id: string) => Number(id.replace(/^ORD-/, ""));

// Database errors from the order functions are already written for people; show them as-is.
async function rpc(fn: string, args: Record<string, unknown>, action: string): Promise<unknown> {
  const { data, error } = await supabase.rpc(fn as never, args as never);
  if (error) throw new ApiError(error.message || `${action} failed.`);
  return data;
}

// RLS decides the rows: contractors see their orders, suppliers theirs, admins all.
export async function listOrders(): Promise<Order[]> {
  const rows = check(await supabase.from("orders").select(ORDER_SELECT).order("order_date", { ascending: false }), "Loading orders");
  return (rows as unknown as OrderRow[]).map(toOrder);
}

export interface PlaceOrderInput {
  projectId: string; deliveryAddress: string; paymentMethod: PaymentMethod; poNumber: string;
  items: { materialId: string; qty: number }[];
  milestoneId?: string;  // V2: tag the new orders to a milestone of the project
  fulfilment?: Fulfilment;  // V2: "Pickup" means no delivery fee and no driver
  pickupSuppliers?: string[];  // V2 Stage 5: collect from these suppliers; the rest deliver (overrides fulfilment)
}

// Only ids and quantities are sent; the database sets prices, fees and party details.
export async function placeOrder(input: PlaceOrderInput): Promise<string[]> {
  const data = await rpc("place_order", {
    p_project_id: Number(input.projectId), p_delivery_address: input.deliveryAddress, p_payment_method: input.paymentMethod,
    p_po_number: input.poNumber, p_items: input.items.map(i => ({ material_id: Number(i.materialId), quantity: i.qty })),
    p_fulfilment: input.fulfilment ?? "Delivery",
    ...(input.pickupSuppliers ? { p_pickup_suppliers: input.pickupSuppliers } : {}),
  }, "Placing the order") as { order_ids: number[] }[];
  const ids = (data?.[0]?.order_ids ?? []).map(id => `ORD-${id}`);
  // The orders exist now; a failed tag is not a failed order, so it can't make the contractor order twice.
  if (input.milestoneId) await setMilestone(input.milestoneId, ids).catch(() => {});
  return ids;
}

// V2 self-pickup: the supplier says the order can be collected (no driver details).
export const readyForPickup = (id: string) => rpc("ready_for_pickup", { p_order_id: orderNumber(id) }, "Marking the order ready").then(() => {});

// V2 material reviews: stars (and an optional comment) for each material in a delivered order.
export const reviewMaterials = (orderId: string, items: { materialId: string; score: number; comment?: string }[]) =>
  rpc("review_materials", { p_order_id: orderNumber(orderId),
    p_items: items.map(i => ({ material_id: Number(i.materialId), score: i.score, ...(i.comment ? { comment: i.comment } : {}) })) },
    "Saving the material reviews").then(() => {});

export const acceptOrder = (id: string) => rpc("accept_order", { p_order_id: orderNumber(id) }, "Accepting the order").then(() => {});

export interface ShipDetails { deliveryDate: string; driverName: string; driverPhone: string; vehicleNo: string; eta?: string }
export const shipOrder = (id: string, d: ShipDetails) => rpc("ship_order", {
  p_order_id: orderNumber(id), p_delivery_date: d.deliveryDate, p_driver_name: d.driverName,
  p_driver_phone: d.driverPhone, p_vehicle_no: d.vehicleNo, p_eta: d.eta || null,
}, "Marking the order shipped").then(() => {});

export const confirmDelivery = (id: string) => rpc("confirm_delivery", { p_order_id: orderNumber(id) }, "Confirming delivery").then(() => {});
export const cancelOrder = (id: string, reason?: string) =>
  rpc("cancel_order", { p_order_id: orderNumber(id), p_reason: reason || null }, "Cancelling the order").then(() => {});
export const reviewPayment = (id: string, approve: boolean, reason?: string) =>
  rpc("review_payment", { p_order_id: orderNumber(id), p_approve: approve, p_reason: reason || null }, "Reviewing the payment").then(() => {});
export const recordPayment = (id: string) => rpc("record_payment", { p_order_id: orderNumber(id) }, "Recording the payment").then(() => {});
export const rateOrder = (id: string, score: number, comment?: string) =>
  rpc("rate_order", { p_order_id: orderNumber(id), p_score: score, p_comment: comment || null }, "Saving your rating").then(() => {});

// Stores the slip under the contractor's folder for this order, then flags the payment for review.
export async function uploadPaymentSlip(id: string, file: File): Promise<void> {
  if (!SLIP_TYPES.includes(file.type)) throw new ApiError("The transfer slip must be a PDF, JPG or PNG.");
  if (file.size > MAX_SLIP_BYTES) throw new ApiError("The transfer slip must be 5 MB or smaller.");
  const { data } = await supabase.auth.getUser();
  if (!data.user) throw new ApiError("You are signed out. Please sign in again.");
  const path = `${data.user.id}/${orderNumber(id)}/${Date.now()}-${file.name.replace(/[^\w.-]+/g, "_")}`;
  check(await supabase.storage.from("payment-slips").upload(path, file, { contentType: file.type }), "Uploading the slip");
  await rpc("submit_payment_slip", { p_order_id: orderNumber(id), p_slip_path: path }, "Submitting the slip");
}

export async function getPaymentSlipUrl(path: string): Promise<string> {
  const data = check(await supabase.storage.from("payment-slips").createSignedUrl(path, 600), "Opening the slip");
  if (!data) throw new ApiError("The slip could not be opened.");
  return data.signedUrl;
}
