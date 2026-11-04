import { useEffect, useRef, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { MessageSquare, Paperclip, Send, X } from "lucide-react";
import type { Conversation, Message, Quote, User } from "@/types/domain";
import { listQuotes } from "@/lib/api/quotes";
import { listMessages, markConversationRead, sendMessage, subscribeToConversation } from "@/lib/api/messages";
import { MessageBubble, EventPill } from "./MessageBubble";

// Conversations on the left, the selected thread on the right. Live via Supabase Realtime.
export function MessagesPage({ me, conversations, initialConversationId, onSelect, onRead, renderQuote, headerAction }: {
  me: User; conversations: Conversation[]; initialConversationId?: string;
  onSelect: (id: string) => void; onRead: () => void;
  renderQuote?: (quote: Quote, conversation: Conversation, reload: () => void) => ReactNode;
  headerAction?: (conversation: Conversation, reload: () => void) => ReactNode;
}) {
  const [selId, setSelId] = useState<string | undefined>(initialConversationId);
  useEffect(() => { if (initialConversationId) setSelId(initialConversationId); }, [initialConversationId]);
  const sel = conversations.find(c => c.id === selId);
  const [messages, setMessages] = useState<Message[]>([]);
  const [quotes, setQuotes] = useState<Quote[]>([]);
  const [text, setText] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const bottom = useRef<HTMLDivElement>(null);
  // Link to an order's page (Fulfillment Hub for suppliers, My Orders for contractors).
  const orderLink = (orderId?: string) => orderId ? `/${me.role}/${me.role === "supplier" ? "fulfillment" : "orders"}?order=${orderId}` : undefined;

  // The conversation on screen right now; answers for any other one are ignored.
  const showing = useRef<string | undefined>(selId);
  showing.current = selId;
  // Loads the open conversation's messages and quotes, and marks the other person's messages as read.
  async function reload() {
    const id = selId;
    if (!id) return;
    const [list, qs] = await Promise.all([listMessages(id).catch(() => null), listQuotes(id).catch(() => null)]);
    if (showing.current !== id) return;
    if (!list) toast.error("Couldn't load messages");
    if (list) setMessages(list);
    if (qs) setQuotes(qs);
    if (list?.some(m => m.kind === "text" && m.senderId !== me.id && !m.readAt)) {
      await markConversationRead(id).catch(() => {});
      onRead();
    }
  }

  useEffect(() => {
    setMessages([]); setQuotes([]); setError("");
    if (!selId) return;
    reload();
    return subscribeToConversation(selId, () => { reload(); });
  }, [selId]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { bottom.current?.scrollIntoView({ block: "end" }); }, [messages.length]);

  // "Send" button: sends the typed text and/or attached file, then refreshes the chat.
  async function send() {
    if (!selId || busy || (!text.trim() && !file)) return;
    setBusy(true); setError("");
    try {
      await sendMessage(selId, text, { file: file ?? undefined });
      setText(""); setFile(null);
      await reload();
    } catch (e) {
      setError(e instanceof Error ? e.message : "The message could not be sent.");
    } finally {
      setBusy(false);
    }
  }

  const lastMine = [...messages].reverse().find(m => m.kind === "text" && m.senderId === me.id);
  // A quote's latest chat event shows the live card; its earlier events stay as one-line notes.
  const latestEventOf = new Map(messages.filter(m => m.kind === "quote" && m.quoteId).map(m => [m.quoteId!, m.id]));
  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 h-[calc(100vh-9rem)] min-h-[28rem]">
      <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-y-auto">
        <div className="px-5 py-4 border-b border-gray-100"><h3 className="font-bold text-gray-900">Conversations</h3></div>
        {conversations.length === 0 ? (
          <p className="px-5 py-10 text-center text-sm text-gray-400">
            {me.role === "contractor" ? "No conversations yet. Use \"Message supplier\" in the catalogue to start one." : "No conversations yet. Contractors start conversations, and every order opens one."}
          </p>
        ) : (
          <ul className="divide-y divide-gray-50">
            {conversations.map(c => (
              <li key={c.id}>
                <button onClick={() => { setSelId(c.id); onSelect(c.id); }}
                  className={`w-full text-left px-5 py-3.5 hover:bg-gray-50 ${c.id === selId ? "bg-yellow-50/60 border-l-2 border-[#F1C40F]" : ""}`}>
                  <div className="flex items-center justify-between gap-2">
                    <span className={`text-sm truncate ${c.unread ? "font-bold text-gray-900" : "font-semibold text-gray-700"}`}>{c.otherParty}</span>
                    {c.unread > 0 && <span className="text-[10px] font-bold bg-[#E67E22] text-white rounded-full min-w-5 h-5 px-1.5 flex items-center justify-center">{c.unread}</span>}
                  </div>
                  {c.lastBody && <p className="text-xs text-gray-400 truncate mt-0.5">{c.lastBody}</p>}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
      <div className="lg:col-span-2 bg-white rounded-xl border border-gray-100 shadow-sm flex flex-col min-h-0">
        {!sel ? (
          <div className="flex-1 flex items-center justify-center text-gray-400 text-sm"><MessageSquare size={20} className="mr-2 opacity-50" />Select a conversation</div>
        ) : (
          <>
            <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between gap-3">
              <h3 className="font-bold text-gray-900">{sel.otherParty}</h3>
              {headerAction?.(sel, reload)}
            </div>
            <div data-testid="thread" className="flex-1 overflow-y-auto px-5 py-4 space-y-3">
              {messages.length === 0 && <p className="text-center text-sm text-gray-400 py-8">No messages yet. Say hello.</p>}
              {messages.map(m =>
                m.kind === "order_event" ? <EventPill key={m.id} message={m} link={orderLink(m.orderId)} />
                : m.kind === "quote" ? (() => {
                    const quote = quotes.find(q => q.id === m.quoteId);
                    return latestEventOf.get(m.quoteId ?? "") === m.id && quote && renderQuote
                      ? <div key={m.id}>{renderQuote(quote, sel, reload)}</div> : <EventPill key={m.id} message={m} />;
                  })()
                : <MessageBubble key={m.id} message={m} mine={m.senderId === me.id} showSeen={m.id === lastMine?.id && !!m.readAt} />)}
              <div ref={bottom} />
            </div>
            <div className="border-t border-gray-100 p-3 space-y-2">
              {file && (
                <div className="flex items-center gap-2 text-xs text-gray-600">
                  <Paperclip size={12} />{file.name}
                  <button onClick={() => setFile(null)} aria-label="Remove attachment" className="text-gray-400 hover:text-gray-600"><X size={12} /></button>
                </div>
              )}
              {error && <p className="text-xs text-red-600">{error}</p>}
              <div className="flex items-end gap-2">
                <label className="p-2 text-gray-400 hover:text-[#2C3E50] cursor-pointer" title="Attach a photo or PDF">
                  <input type="file" className="sr-only" aria-label="Attach a photo or PDF" accept="application/pdf,image/jpeg,image/png"
                    onChange={e => { setFile(e.target.files?.[0] ?? null); e.target.value = ""; }} />
                  <Paperclip size={18} />
                </label>
                <textarea aria-label="Message" value={text} onChange={e => setText(e.target.value)} rows={1} maxLength={2000}
                  onKeyDown={e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } }}
                  placeholder="Write a message..." className="flex-1 px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none resize-none bg-[#F4F7F6]" />
                <button onClick={send} disabled={busy || (!text.trim() && !file)} aria-label="Send"
                  className="p-2.5 bg-[#2C3E50] hover:bg-[#243342] text-white rounded-xl disabled:opacity-40"><Send size={16} /></button>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
