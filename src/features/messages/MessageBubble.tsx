import { useEffect, useState } from "react";
import { FileText } from "lucide-react";
import type { Message } from "@/types/domain";
import { getAttachmentUrl } from "@/lib/api/messages";

// Formats a message time as e.g. "4 Nov, 2:30 pm" in Malaysian time.
const time = (ts: string) => new Date(ts).toLocaleString("en-MY", { timeZone: "Asia/Kuching", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
// True for photo attachments (PNG/JPG); anything else is shown as a PDF link.
const isImage = (path: string) => /\.(png|jpe?g)$/i.test(path);

// A message's attachment: shows the photo, or an "Open PDF" link.
function Attachment({ path, mine }: { path: string; mine: boolean }) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => { getAttachmentUrl(path).then(setUrl).catch(() => setUrl(null)); }, [path]);
  if (isImage(path)) {
    return url ? <a href={url} target="_blank" rel="noreferrer"><img src={url} alt="Attachment" className="mt-1 max-h-48 rounded-lg" /></a>
      : <div className="mt-1 h-24 w-32 rounded-lg bg-black/10" aria-label="Loading attachment" />;
  }
  return (
    <a href={url ?? undefined} target="_blank" rel="noreferrer"
      className={`mt-1 inline-flex items-center gap-1.5 text-xs font-semibold underline ${mine ? "text-white" : "text-[#2C3E50]"}`}>
      <FileText size={13} />Open PDF
    </a>
  );
}

// One chat message bubble: my messages on the right, theirs on the left, with time and "Seen".
export function MessageBubble({ message, mine, showSeen }: { message: Message; mine: boolean; showSeen: boolean }) {
  return (
    <div className={`flex flex-col ${mine ? "items-end" : "items-start"}`}>
      <div className={`max-w-[75%] rounded-2xl px-3.5 py-2 text-sm ${mine ? "bg-[#2C3E50] text-white rounded-br-sm" : "bg-gray-100 text-gray-800 rounded-bl-sm"}`}>
        {message.orderId && <span className={`inline-block mb-1 text-[10px] font-bold px-1.5 py-0.5 rounded ${mine ? "bg-white/15" : "bg-white text-gray-500"}`}>{message.orderId}</span>}
        {message.body && <p className="whitespace-pre-wrap break-words">{message.body}</p>}
        {message.attachmentPath && <Attachment path={message.attachmentPath} mine={mine} />}
      </div>
      <span className="text-[10px] text-gray-400 mt-0.5">{time(message.createdAt)}{showSeen && <> · <span>Seen</span></>}</span>
    </div>
  );
}

// A small centred note in the chat for events (e.g. "Order shipped"); clicking it opens the order.
export function EventPill({ message, link }: { message: Message; link?: string }) {
  return (
    <div className="flex justify-center">
      <a href={link} className="text-[11px] font-semibold text-gray-500 bg-gray-50 border border-gray-100 rounded-full px-3 py-1 hover:text-[#2C3E50]">
        {message.body} · {time(message.createdAt)}
      </a>
    </div>
  );
}
