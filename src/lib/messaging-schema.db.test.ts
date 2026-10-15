import { beforeAll, describe, expect, it } from "vitest";
import { signInAs, signUpFresh } from "@/test/dbClients";
import { verifiedSupplier, type Client, type Party } from "@/test/orderFixtures";

let admin: Client, S: Party, C: Party, O: Party;

beforeAll(async () => {
  admin = await signInAs("admin@supplykita.com");
  S = await verifiedSupplier(admin);
  C = await signUpFresh("contractor");
  O = await signUpFresh("contractor");
});

describe("messaging tables", () => {
  it("nobody can insert conversations or messages directly", async () => {
    const conv = await C.client.from("conversations").insert({ supplier_id: S.userId, contractor_id: C.userId } as never);
    expect(conv.error).not.toBeNull();
    const msg = await C.client.from("messages").insert({ conversation_id: 1, kind: "text", body: "hi" } as never);
    expect(msg.error).not.toBeNull();
  });

  it.todo("outsider sees no conversations, messages or quotes (enabled in Task 2)");
});
