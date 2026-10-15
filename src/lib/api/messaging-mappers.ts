import type { Conversation, Message, PaymentMethod, Quote, QuoteLine, QuoteStatus } from "@/types/domain";
import type { Database, Tables } from "@/types/database";

type ConversationRow = Database["public"]["Functions"]["list_conversations"]["Returns"][number];
export type QuoteRow = Tables<"quotes"> & { quote_revisions: Tables<"quote_revisions">[] };

const malaysiaToday = (now: Date) => now.toLocaleDateString("en-CA", { timeZone: "Asia/Kuching" });

export function toConversation(r: ConversationRow, viewerId: string): Conversation {
  return {
    id: String(r.conversation_id), supplierId: r.supplier_id, contractorId: r.contractor_id,
    otherParty: viewerId === r.supplier_id ? r.contractor_company : r.supplier_company,
    lastMessageAt: r.last_message_at ?? undefined, lastBody: r.last_body ?? undefined, unread: r.unread ?? 0,
  };
}

export function toMessage(r: Tables<"messages">): Message {
  return {
    id: String(r.message_id), conversationId: String(r.conversation_id), senderId: r.sender_id ?? undefined,
    kind: r.kind as Message["kind"], body: r.body ?? undefined, attachmentPath: r.attachment_path ?? undefined,
    quoteId: r.quote_id != null ? String(r.quote_id) : undefined, orderId: r.order_id != null ? `ORD-${r.order_id}` : undefined,
    readAt: r.read_at ?? undefined, createdAt: r.created_at,
  };
}

type RawLine = { material_id: number; name: string; uom: string; quantity: number; unit_price?: number | null; target_price?: number | null };
const toLine = (l: RawLine): QuoteLine => ({
  materialId: String(l.material_id), name: l.name, uom: l.uom, quantity: Number(l.quantity),
  unitPrice: l.unit_price != null ? Number(l.unit_price) : undefined,
  targetPrice: l.target_price != null ? Number(l.target_price) : undefined,
});

// An open offer whose valid-until date has passed (in Malaysia) is shown and treated as expired.
export function toQuote(r: QuoteRow, now = new Date()): Quote {
  const revisions = [...(r.quote_revisions ?? [])].sort((a, b) => a.round - b.round).map(v => ({
    round: v.round, proposedBy: v.proposed_by ?? "", items: (v.items as unknown as RawLine[]).map(toLine),
    deliveryFee: v.delivery_fee != null ? Number(v.delivery_fee) : undefined, leadTimeDays: v.lead_time_days ?? undefined,
    note: v.note ?? undefined, createdAt: v.created_at,
  }));
  const priced = [...revisions].reverse().find(v => v.round > 0);
  const expired = (r.status === "offered" || r.status === "countered") && !!r.valid_until && r.valid_until < malaysiaToday(now);
  return {
    id: String(r.quote_id), conversationId: String(r.conversation_id), supplierId: r.supplier_id, contractorId: r.contractor_id,
    projectId: String(r.project_id), deliveryAddress: r.delivery_address, paymentMethod: r.payment_method as PaymentMethod,
    status: (expired ? "expired" : r.status) as QuoteStatus, neededBy: r.needed_by ?? undefined,
    validUntil: r.valid_until ?? undefined, orderId: r.order_id != null ? `ORD-${r.order_id}` : undefined, revisions,
    total: priced ? priced.items.reduce((s, l) => s + l.quantity * (l.unitPrice ?? 0), 0) + (priced.deliveryFee ?? 0) : undefined,
  };
}
