import { beforeAll, describe, expect, it } from "vitest";
import { supabase } from "@/lib/supabase";
import { signUpFresh } from "@/test/dbClients";
import { getCurrentUser, updateContractorProfile } from "./users";

// A contractor edits their own details; another contractor's row is out of reach.
let me: { userId: string; email: string }, other: { userId: string };
beforeAll(async () => {
  me = await signUpFresh("contractor");
  other = await signUpFresh("contractor");
  const { error } = await supabase.auth.signInWithPassword({ email: me.email, password: "test-pass-123" });
  if (error) throw error;
});

describe("contractor profile API", () => {
  it("saves trimmed details to the user and contractor records", async () => {
    await updateContractorProfile(me.userId, {
      name: " Lim Wei Jian ", phone: "+6088-345 678", company: " Maju Bina Test ", address: " No. 5, Jalan Tun Fuad ", district: "Kota Kinabalu",
    });
    expect(await getCurrentUser()).toMatchObject({
      name: "Lim Wei Jian", phone: "+6088-345 678", company: "Maju Bina Test", address: "No. 5, Jalan Tun Fuad", district: "Kota Kinabalu",
    });
  });

  it("refuses an empty company before asking the database", async () => {
    await expect(updateContractorProfile(me.userId, { name: "Lim", company: "  " })).rejects.toThrow(/company/i);
  });

  it("cannot change another contractor's details", async () => {
    await expect(updateContractorProfile(other.userId, { name: "Hacked", company: "Hacked Co" })).rejects.toThrow();
  });
});
