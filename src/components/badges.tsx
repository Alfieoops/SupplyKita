import { CheckCircle, MapPin, XCircle } from "lucide-react";
import type { OrderStatus, StockStatus, SSMStatus, PaymentStatus } from "@/types/domain";

// Coloured badge for an order's status (Pending, Processing, Shipped, Delivered, Cancelled).
// A self-pickup order (V2) says "Ready for pickup" instead of "Shipped" and "Collected" instead of "Delivered".
export function OrderStatusBadge({ status, pickup }: { status: OrderStatus; pickup?: boolean }) {
  const cfg: Record<OrderStatus, string> = {
    Pending: "bg-orange-100 text-orange-700 border border-orange-200",
    Processing: "bg-blue-100 text-blue-700 border border-blue-200",
    Shipped: "bg-purple-100 text-purple-700 border border-purple-200",
    Delivered: "bg-green-100 text-green-700 border border-green-200",
    Cancelled: "bg-red-100 text-red-700 border border-red-200",
  };
  const label = pickup && status === "Shipped" ? "Ready for pickup" : pickup && status === "Delivered" ? "Collected" : status;
  return <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${cfg[status]}`}>{label}</span>;
}

// Coloured badge for stock: In stock, Low or Out of stock.
export function StockBadge({ status }: { status: StockStatus }) {
  const cfg: Record<StockStatus, string> = { "In stock": "bg-green-100 text-green-700", "Low": "bg-amber-100 text-amber-700", "Out of stock": "bg-red-100 text-red-700" };
  return <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${cfg[status]}`}>{status}</span>;
}

// Coloured badge for payment: Unpaid, Pending verification or Paid.
export function PaymentStatusBadge({ status = "Unpaid" }: { status?: PaymentStatus }) {
  const cfg: Record<PaymentStatus, string> = {
    Unpaid: "bg-red-100 text-red-700",
    "Pending verification": "bg-amber-100 text-amber-700",
    Paid: "bg-green-100 text-green-700",
  };
  return <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${cfg[status]}`}>{status}</span>;
}

// Coloured badge for a supplier's SSM verification status.
export function SSMBadge({ status }: { status?: SSMStatus }) {
  if (!status || status === "Not Submitted") return <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-gray-100 text-gray-500">Not Submitted</span>;
  const cfg: Record<string, string> = { "Pending": "bg-amber-100 text-amber-700", "Verified": "bg-green-100 text-green-700", "Rejected": "bg-red-100 text-red-700" };
  return <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold ${cfg[status]}`}>{status === "Verified" && <CheckCircle size={11} />}{status === "Rejected" && <XCircle size={11} />}{status}</span>;
}

// Small badge showing a district name.
export function DistrictBadge({ district }: { district: string }) {
  return <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-medium bg-slate-100 text-slate-600"><MapPin size={10} />{district}</span>;
}
