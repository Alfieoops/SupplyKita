import { beforeAll, describe, expect, it } from "vitest";
import { signInAs, signUpFresh } from "@/test/dbClients";
import { verifiedSupplier, connect, type Client, type Party } from "@/test/orderFixtures";

let admin: Client, S: Party, C: Party, O: Party;

beforeAll(async () => {
  admin = await signInAs("admin@supplykita.com");
  S = await verifiedSupplier(admin);
  C = await signUpFresh("contractor");
  O = await signUpFresh("contractor");
  await connect(C, S); await connect(O, S);
});

describe("messaging tables", () => {
  it("nobody can insert conversations or messages directly", async () => {
    const conv = await C.client.from("conversations").insert({ supplier_id: S.userId, contractor_id: C.userId } as never);
    expect(conv.error).not.toBeNull();
    const msg = await C.client.from("messages").insert({ conversation_id: 1, kind: "text", body: "hi" } as never);
    expect(msg.error).not.toBeNull();
  });

  it("outsider sees no conversations, messages or quotes", async () => {
    const id = (await C.client.rpc("start_conversation", { p_supplier_id: S.userId })).data as number;
    await C.client.rpc("send_message", { p_conversation_id: id, p_body: "private" });
    for (const table of ["conversations", "messages", "quotes"] as const) {
      const { data } = await O.client.from(table).select("*");
      expect(data).toEqual([]);
    }
  });
});
