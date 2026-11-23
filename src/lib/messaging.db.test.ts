import { beforeAll, describe, expect, it } from "vitest";
import { signInAs, signUpFresh } from "@/test/dbClients";
import { addMaterial, connect, placeOrder, verifiedSupplier, type Client, type Party } from "@/test/orderFixtures";

let admin: Client, S: Party, C: Party, O: Party, conv: number;
const notes = async (p: Party, type: string) =>
  ((await p.client.from("notifications").select("type").eq("type", type)).data ?? []).length;

beforeAll(async () => {
  admin = await signInAs("admin@supplykita.com");
  S = await verifiedSupplier(admin);
  C = await signUpFresh("contractor");
  O = await signUpFresh("contractor");
  await connect(C, S); await connect(O, S);
});

describe("messaging", () => {
  it("a contractor starts one conversation per supplier", async () => {
    const a = await C.client.rpc("start_conversation", { p_supplier_id: S.userId });
    const b = await C.client.rpc("start_conversation", { p_supplier_id: S.userId });
    expect(a.error).toBeNull();
    expect(b.data).toBe(a.data);
    conv = a.data as number;
  });

  it("a supplier cannot start a conversation", async () => {
    const { error } = await S.client.rpc("start_conversation", { p_supplier_id: S.userId });
    expect(error).not.toBeNull();
  });

  it("both sides can write and read; an outsider can do neither", async () => {
    expect((await C.client.rpc("send_message", { p_conversation_id: conv, p_body: "Do you deliver to Tuaran?" })).error).toBeNull();
    expect((await S.client.rpc("send_message", { p_conversation_id: conv, p_body: "Yes, every Tuesday." })).error).toBeNull();
    expect((await O.client.rpc("send_message", { p_conversation_id: conv, p_body: "hello" })).error).not.toBeNull();
    const { data } = await O.client.from("messages").select("message_id").eq("conversation_id", conv);
    expect(data).toEqual([]);
    const mine = await C.client.from("messages").select("body").eq("conversation_id", conv);
    expect(mine.data!.map(m => m.body)).toEqual(["Do you deliver to Tuaran?", "Yes, every Tuesday."]);
  });

  it("refuses empty and over-long messages", async () => {
    expect((await C.client.rpc("send_message", { p_conversation_id: conv, p_body: "   " })).error).not.toBeNull();
    expect((await C.client.rpc("send_message", { p_conversation_id: conv, p_body: "x".repeat(2001) })).error).not.toBeNull();
  });

  it("refuses an attachment stored outside the sender's folder in this conversation", async () => {
    const { error } = await C.client.rpc("send_message", { p_conversation_id: conv, p_body: "see file", p_attachment_path: `${conv}/${S.userId}/x.pdf` });
    expect(error).not.toBeNull();
  });

  it("three quick messages send one notification", async () => {
    const before = await notes(S, "message_received");
    await S.client.rpc("mark_conversation_read", { p_conversation_id: conv });
    for (const body of ["One", "Two", "Three"]) await C.client.rpc("send_message", { p_conversation_id: conv, p_body: body });
    expect(await notes(S, "message_received")).toBe(before + 1);
  });

  it("marking read only affects the other side's messages", async () => {
    await S.client.rpc("mark_conversation_read", { p_conversation_id: conv });
    const { data } = await C.client.from("messages").select("sender_id, read_at").eq("conversation_id", conv).eq("kind", "text");
    expect(data!.filter(m => m.sender_id === C.userId).every(m => m.read_at)).toBe(true);
    expect(data!.filter(m => m.sender_id === S.userId).every(m => !m.read_at)).toBe(true);
  });

  it("lists conversations with both company names, the last message and unread count", async () => {
    await C.client.rpc("send_message", { p_conversation_id: conv, p_body: "Latest from contractor" });
    const { data, error } = await S.client.rpc("list_conversations");
    expect(error).toBeNull();
    const row = (data as { conversation_id: number; contractor_company: string; supplier_company: string; unread: number; last_body: string }[])
      .find(r => r.conversation_id === conv)!;
    expect(row).toMatchObject({ contractor_company: "Test contractor Co", supplier_company: "Test supplier Co", last_body: "Latest from contractor" });
    expect(row.unread).toBeGreaterThan(0);
    expect(((await O.client.rpc("list_conversations")).data as unknown[]).length).toBe(0);
  });

  it("placing an order opens the conversation and posts order events", async () => {
    const S2 = await verifiedSupplier(admin);
    await connect(C, S2);
    const mat = await addMaterial(S2);
    const id = await placeOrder(C, [{ material_id: mat, quantity: 1 }]);
    await S2.client.rpc("accept_order", { p_order_id: id });
    const { data: c } = await S2.client.from("conversations").select("conversation_id").eq("contractor_id", C.userId).single();
    const { data: events } = await S2.client.from("messages").select("body, order_id, kind").eq("conversation_id", c!.conversation_id).order("message_id");
    expect(events!.map(e => e.body)).toEqual([`ORD-${id} placed`, `ORD-${id} accepted`]);
    expect(events!.every(e => e.kind === "order_event" && e.order_id === id)).toBe(true);
    // The supplier may now write in this conversation about the order.
    expect((await S2.client.rpc("send_message", { p_conversation_id: c!.conversation_id, p_body: "On it", p_order_id: id })).error).toBeNull();
  });
});
