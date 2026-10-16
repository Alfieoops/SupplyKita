import { beforeAll, describe, expect, it } from "vitest";
import { supabase } from "@/lib/supabase";
import { signUpFresh } from "@/test/dbClients";
import { changePassword, updateMyProfile } from "./users";

// The profile API works on the signed-in user through the app's shared client.
let email: string, userId: string;
beforeAll(async () => {
  const fresh = await signUpFresh("contractor");
  email = fresh.email; userId = fresh.userId;
  const { error } = await supabase.auth.signInWithPassword({ email, password: "test-pass-123" });
  if (error) throw error;
});

describe("profile API", () => {
  it("saves a trimmed name and a phone", async () => {
    await updateMyProfile(userId, { name: "  New Name ", phone: "+6088-000 111" });
    const { data } = await supabase.from("users").select("username, phone_number").eq("user_id", userId).single();
    expect(data).toEqual({ username: "New Name", phone_number: "+6088-000 111" });
  });

  it("refuses an empty name before asking the database", async () => {
    await expect(updateMyProfile(userId, { name: "   " })).rejects.toThrow(/name/i);
  });

  it("cannot change the sign-in email", async () => {
    const { error } = await supabase.from("users").update({ email: "x@test.supplykita.dev" }).eq("user_id", userId);
    expect(error).not.toBeNull();
  });

  it("refuses a wrong current password", async () => {
    await expect(changePassword(email, "wrong-pass-000", "brand-new-pass-1")).rejects.toThrow(/Current password is incorrect/);
  });

  it("changes the password when the current one is right", async () => {
    await changePassword(email, "test-pass-123", "brand-new-pass-1");
    await supabase.auth.signOut({ scope: "local" });
    expect((await supabase.auth.signInWithPassword({ email, password: "brand-new-pass-1" })).error).toBeNull();
  });
});
