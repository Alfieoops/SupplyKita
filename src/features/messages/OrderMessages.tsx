import { useEffect, useState } from "react";
import { Send } from "lucide-react";
import type { Conversation, Message, Order, User } from "@/types/domain";
import { listMessages, sendMessage, subscribeToConversation } from "@/lib/api/messages";
import { MessageBubble } from "./MessageBubble";

// FR-A1: the conversation filtered to one order, with a composer that tags messages to it.
export function OrderMessages({ order, me, conversation }: { order: Order; me: User; conversation?: Conversation }) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const convId = conversation?.id;

  // Loads only the chat messages that are about this order.
  async function reload() {
    if (!convId) return;
    const all = await listMessages(convId).catch(() => null);
    if (all) setMessages(all.filter(m => m.kind === "text" && m.orderId === order.id));
  }
  useEffect(() => {
    setMessages([]);
    if (!convId) return;
    reload();
    return subscribeToConversation(convId, () => { reload(); });
  }, [convId, order.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // "Send" button: sends a message tagged with this order, then refreshes the list.
  async function send() {
    if (!convId || !text.trim() || busy) return;
    setBusy(true); setError("");
    try { await sendMessage(convId, text, { orderId: order.id }); setText(""); await reload(); }
    catch (e) { setError(e instanceof Error ? e.message : "The message could not be sent."); }
    finally { setBusy(false); }
  }

  if (!convId) return null;
  return (
    <div data-testid="order-messages" className="border-t border-gray-100 pt-4">
      <div className="flex items-center justify-between mb-2">
        <p className="text-xs font-bold text-gray-400 uppercase tracking-wide">Messages about this order</p>
        <a href={`/${me.role}/messages?c=${convId}`} className="text-xs font-bold text-[#2C3E50] hover:underline">Open full conversation</a>
      </div>
      <div className="space-y-2 max-h-56 overflow-y-auto">
        {messages.length === 0 && <p className="text-xs text-gray-400">No messages about this order yet.</p>}
        {messages.map(m => <MessageBubble key={m.id} message={{ ...m, orderId: undefined }} mine={m.senderId === me.id} showSeen={false} />)}
      </div>
      <div className="flex gap-2 mt-2">
        <input aria-label="Message about this order" value={text} onChange={e => setText(e.target.value)} maxLength={2000}
          onKeyDown={e => { if (e.key === "Enter") send(); }} placeholder={`Ask about ${order.id}...`}
          className="flex-1 px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none bg-[#F4F7F6]" />
        <button onClick={send} disabled={busy || !text.trim()} aria-label="Send" className="p-2.5 bg-[#2C3E50] text-white rounded-xl disabled:opacity-40"><Send size={15} /></button>
      </div>
      {error && <p className="text-xs text-red-600 mt-1">{error}</p>}
    </div>
  );
}
