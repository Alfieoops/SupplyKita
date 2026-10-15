import type { Tables } from "@/types/database";
import { supabase } from "@/lib/supabase";
import { ApiError, check } from "./errors";

export interface AppNotification { id: string; type: string; title: string; body?: string; link?: string; readAt?: string; createdAt: string }

const toNotification = (r: Tables<"notifications">): AppNotification => ({
  id: String(r.notification_id), type: r.type, title: r.title, body: r.body ?? undefined,
  link: r.link ?? undefined, readAt: r.read_at ?? undefined, createdAt: r.created_at,
});

export async function listNotifications(limit = 30): Promise<AppNotification[]> {
  const rows = check(await supabase.from("notifications").select("*").order("created_at", { ascending: false }).limit(limit), "Loading notifications");
  return (rows ?? []).map(toNotification);
}

// Marks the given notifications read, or all of the caller's unread ones when ids is omitted.
export async function markNotificationsRead(ids?: string[]): Promise<void> {
  const { error } = await supabase.rpc("mark_notifications_read", ids ? { p_ids: ids.map(Number) } : {});
  if (error) throw new ApiError(`Marking notifications read failed: ${error.message}`);
}

// Live inserts for this user. Realtime applies Row-Level Security, so only their rows arrive.
export function subscribeToNotifications(userId: string, onInsert: (n: AppNotification) => void): () => void {
  // A unique channel name per subscription: re-subscribing (e.g. React's dev double-mount) while
  // the previous channel is still closing would otherwise reuse the closing channel.
  const channel = supabase
    .channel(`notifications:${userId}:${crypto.randomUUID()}`)
    .on("postgres_changes", { event: "INSERT", schema: "public", table: "notifications", filter: `user_id=eq.${userId}` },
      payload => onInsert(toNotification(payload.new as Tables<"notifications">)))
    .subscribe();
  return () => { supabase.removeChannel(channel); };
}
