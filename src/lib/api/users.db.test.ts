import { adminPassword } from "@/test/adminPassword";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { supabase } from "@/lib/supabase";
import { getCurrentUser, listUsers } from "./users";

beforeAll(async () => {
  const { error } = await supabase.auth.signInWithPassword({ email: "admin@supplykita.com", password: adminPassword() });
  if (error) throw error;
});
afterAll(() => supabase.auth.signOut());

describe("users API", () => {
  it("loads the signed-in admin's profile", async () => {
    expect(await getCurrentUser()).toMatchObject({ email: "admin@supplykita.com", role: "admin", company: "SupplyKita Sdn Bhd" });
  });

  it("lists every user with role details for the admin", async () => {
    const users = await listUsers();
    expect(users.find(u => u.email === "supplier2@supplykita.com")).toMatchObject({ company: "Sabah Cement Trading", ssmStatus: "Pending" });
    expect(users.find(u => u.email === "contractor@supplykita.com")).toMatchObject({ company: "Maju Bina Construction" });
  });
});
