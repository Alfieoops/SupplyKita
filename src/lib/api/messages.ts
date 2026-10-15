import type { Conversation, Message } from "@/types/domain";
import { supabase } from "@/lib/supabase";
import { ApiError, check } from "./errors";
import { toConversation, toMessage } from "./messaging-mappers";

const MAX_FILE_BYTES = 5 * 1024 * 1024;
const FILE_TYPES = ["application/pdf", "image/jpeg", "image/png"];

async function rpc<T>(fn: string, args: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.rpc(fn as never, args as never);
  if (error) throw new ApiError(error.message);
  return data as T;
}
async function me(): Promise<string> {
  const { data } = await supabase.auth.getUser();
  if (!data.user) throw new ApiError("You are signed out. Please sign in again.");
  return data.user.id;
}

export async function listConversations(): Promise<Conversation[]> {
  const [rows, uid] = await Promise.all([rpc<unknown[]>("list_conversations", {}), me()]);
  return (rows as never[]).map(r => toConversation(r, uid));
}

export async function startConversation(supplierId: string): Promise<string> {
  return String(await rpc<number>("start_conversation", { p_supplier_id: supplierId }));
}

export async function listMessages(conversationId: string): Promise<Message[]> {
  const rows = check(await supabase.from("messages").select("*").eq("conversation_id", Number(conversationId)).order("message_id"), "Loading messages");
  return (rows ?? []).map(toMessage);
}

// Uploads an optional photo/PDF into this conversation's folder, then sends the message.
export async function sendMessage(conversationId: string, body: string, opts: { file?: File; orderId?: string } = {}): Promise<void> {
  let attachment: string | null = null;
  if (opts.file) {
    if (!FILE_TYPES.includes(opts.file.type)) throw new ApiError("Attachments must be a PDF, JPG or PNG.");
    if (opts.file.size > MAX_FILE_BYTES) throw new ApiError("Attachments must be 5 MB or smaller.");
    attachment = `${conversationId}/${await me()}/${Date.now()}-${opts.file.name.replace(/[^\w.-]+/g, "_")}`;
    check(await supabase.storage.from("message-attachments").upload(attachment, opts.file, { contentType: opts.file.type }), "Uploading the attachment");
  }
  await rpc("send_message", {
    p_conversation_id: Number(conversationId), p_body: body, p_attachment_path: attachment,
    p_order_id: opts.orderId ? Number(opts.orderId.replace(/^ORD-/, "")) : null,
  });
}

export const markConversationRead = (conversationId: string) =>
  rpc("mark_conversation_read", { p_conversation_id: Number(conversationId) }).then(() => {});

export async function getAttachmentUrl(path: string): Promise<string> {
  const data = check(await supabase.storage.from("message-attachments").createSignedUrl(path, 600), "Opening the attachment");
  if (!data) throw new ApiError("The attachment could not be opened.");
  return data.signedUrl;
}

// Calls onChange for new messages (and read receipts) or quote changes in one conversation.
export function subscribeToConversation(conversationId: string, onChange: () => void): () => void {
  const id = Number(conversationId);
  const channel = supabase.channel(`conversation:${id}:${crypto.randomUUID()}`)
    .on("postgres_changes", { event: "*", schema: "public", table: "messages", filter: `conversation_id=eq.${id}` }, onChange)
    .on("postgres_changes", { event: "*", schema: "public", table: "quotes", filter: `conversation_id=eq.${id}` }, onChange)
    .on("postgres_changes", { event: "INSERT", schema: "public", table: "quote_revisions" }, onChange)
    .subscribe();
  return () => { supabase.removeChannel(channel); };
}
