export type Role = "supplier" | "contractor" | "admin";
export type OrderStatus = "Pending" | "Processing" | "Shipped" | "Delivered" | "Cancelled";
export type StockStatus = "In stock" | "Low" | "Out of stock";
export type UserStatus = "Active" | "Suspended";
export type ProjectStatus = "Active" | "On Hold" | "Completed";
export type SSMStatus = "Not Submitted" | "Pending" | "Verified" | "Rejected";
export type PaymentStatus = "Unpaid" | "Pending verification" | "Paid";
export type PaymentMethod = "Online Banking" | "Bank Transfer" | "Credit Terms (30 days)";

export interface User {
  id: string; email: string; password?: string; // only the in-memory mock uses password
  name: string; company: string; role: Role; status: UserStatus;
  phone?: string; address?: string; category?: string;
  ssmStatus?: SSMStatus; ssmRegNo?: string; ssmUploadDate?: string;
  ssmDocPath?: string; ssmRejectReason?: string;
  district?: string; lat?: number; lng?: number; flatDeliveryFee?: number;
  fulfilmentOptions?: FulfilmentOptions;  // V2: what a supplier offers (delivery, self-pickup or both)
  deliveryFeeType?: "Flat" | "PerKm"; deliveryFeePerKm?: number; deliveryFeeMin?: number;  // V2: fee by distance
  joinedAt?: string; // when the account was created (ISO time)
  avatarUrl?: string; avatarPath?: string; // V2 Stage 5: profile photo (public URL, storage path)
}

export type Fulfilment = "Delivery" | "Pickup";
export type FulfilmentOptions = "Both" | Fulfilment;

export interface Material {
  id: string; name: string; category: string; qty: number;
  unit: string; price?: number;  // undefined = "Price on request" (V2): quote only
  status: StockStatus; supplier: string;
  supplierId?: string;
  image?: string; district?: string; description?: string;
  grade?: string; weight?: string; minStock?: number;
  supplierLat?: number; supplierLng?: number; supplierRating?: number; supplierRatingCount?: number;
  supplierPhone?: string; supplierSsm?: string; supplierDeliveryFee?: number;
  supplierFulfilment?: FulfilmentOptions;
  supplierFeeType?: "Flat" | "PerKm"; supplierFeePerKm?: number; supplierFeeMin?: number;
  supplierVerified?: boolean;  // SSM checked by the admin (optional badge in V2)
  rating?: number; ratingCount?: number;  // V2 material reviews (average stars)
}

export interface OrderItem {
  name: string; qty: number; unit: string; price: number;
  materialId?: string; supplierId?: string;
}

export interface Order {
  id: string; contractor: string; contractorId: string;
  items: OrderItem[]; total: number; status: OrderStatus; date: string;
  supplierId?: string; supplierName?: string; procurementId?: string;
  projectId?: string; projectName?: string; milestoneId?: string;
  fulfilment?: Fulfilment;  // V2: Delivery (default) or self-Pickup
  rated?: boolean; invoiceNo?: string; purchaseOrderNo?: string;
  paymentStatus?: PaymentStatus; paymentMethod?: PaymentMethod;
  dueDate?: string; deliveryAddress?: string;
  deliveryFee?: number; deliveryDate?: string; driverName?: string; driverPhone?: string; vehicleNo?: string; eta?: string;
  cancelReason?: string; supplierPhone?: string; supplierSsm?: string; contractorPhone?: string;
  history?: { status: OrderStatus; at: string }[];
  paymentSlipPath?: string; paymentRejectReason?: string;
  rating?: { score: number; comment?: string; at?: string };
}

export interface CartItem { material: Material; qty: number; }

export interface Project {
  id: string; name: string; location: string; district: string;
  status: ProjectStatus; budget: number; spent: number;
  ordersCount: number; contractorId: string;
  lat?: number; lng?: number; isDefault?: boolean;
  startDate?: string; endDate?: string;  // V2 timeline: "YYYY-MM-DD", end = expected completion
  milestones?: Milestone[];  // due-date order
}

// V2: a stage of a project (e.g. Foundation) with its own due date; orders can be tagged to it.
export interface Milestone { id: string; projectId: string; name: string; dueDate?: string; doneAt?: string }

export interface Conversation {
  id: string; supplierId: string; contractorId: string; otherParty: string;
  lastMessageAt?: string; lastBody?: string; unread: number;
}
export interface Message {
  id: string; conversationId: string; senderId?: string; kind: "text" | "quote" | "order_event"; body?: string;
  attachmentPath?: string; quoteId?: string; orderId?: string; readAt?: string; createdAt: string;
}
export type QuoteStatus = "requested" | "offered" | "countered" | "accepted" | "declined" | "expired";
export interface QuoteLine { materialId: string; name: string; uom: string; quantity: number; unitPrice?: number; targetPrice?: number }
export interface QuoteRevision { round: number; proposedBy: string; items: QuoteLine[]; deliveryFee?: number; leadTimeDays?: number; note?: string; createdAt: string }
export interface Quote {
  id: string; conversationId: string; supplierId: string; contractorId: string; projectId: string; deliveryAddress: string;
  paymentMethod: PaymentMethod; status: QuoteStatus; neededBy?: string; validUntil?: string; orderId?: string;
  revisions: QuoteRevision[]; total?: number;
}
