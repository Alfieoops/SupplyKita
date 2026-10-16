import { beforeAll, describe, expect, it } from "vitest";
import type { Json } from "@/types/database";
import { signInAs, signUpFresh } from "@/test/dbClients";
import type { Client } from "@/test/orderFixtures";
import { supabase } from "@/lib/supabase";
import { getDashboardLayout, saveDashboardLayout } from "@/lib/api/dashboard";
import { DEFAULT_LAYOUT } from "@/features/dashboard/widgets";

// Dashboard layouts: each user reads only their own, and writes only through save_dashboard_layout.
type Party = { client: Client; userId: string };
let admin: Client, A: Party, B: Party;
const save = (p: Party, layout: unknown) => p.client.rpc("save_dashboard_layout", { p_layout: layout as Json });

beforeAll(async () => {
  admin = await signInAs("admin@supplykita.com");
  A = await signUpFresh("contractor");
  B = await signUpFresh("contractor");
});

describe("dashboard layouts", () => {
  it("saves and reads back the caller's own layout", async () => {
    const layout = [{ id: "a", visible: true }, { id: "b", visible: false }];
    expect((await save(A, layout)).error).toBeNull();
    const { data } = await A.client.from("dashboard_layouts").select("layout").eq("user_id", A.userId).single();
    expect(data!.layout).toEqual(layout);
  });

  it("hides other users' layouts", async () => {
    const { data } = await B.client.from("dashboard_layouts").select("user_id").eq("user_id", A.userId);
    expect(data).toEqual([]);
  });

  it("refuses a layout that is not a list of widgets", async () => {
    expect((await save(A, {})).error).not.toBeNull();
    expect((await save(A, [])).error).not.toBeNull();
    expect((await save(A, [{ id: 1, visible: true }])).error).not.toBeNull();
    expect((await save(A, [{ id: "x", visible: "yes" }])).error).not.toBeNull();
    expect((await save(A, Array.from({ length: 51 }, (_, i) => ({ id: `w${i}`, visible: true })))).error).not.toBeNull();
  });

  it("refuses a widget listed twice", async () => {
    expect((await save(A, [{ id: "a", visible: true }, { id: "a", visible: false }])).error?.message).toMatch(/only once/);
  });

  it("refuses a suspended account", async () => {
    await admin.from("users").update({ status: "Suspended" }).eq("user_id", B.userId);
    expect((await save(B, [{ id: "a", visible: true }])).error?.message).toMatch(/cannot make changes/);
  });

  it("names the admin Mohammad Alfian", async () => {
    const { data: u } = await admin.from("users").select("user_id, username").eq("email", "admin@supplykita.com").single();
    expect(u!.username).toBe("Mohammad Alfian");
    const { data: a } = await admin.from("admins").select("full_name").eq("admin_id", u!.user_id).single();
    expect(a!.full_name).toBe("Mohammad Alfian");
  });

  it("loads the default before any save, then the saved order (through the API)", async () => {
    const C = await signUpFresh("contractor");
    expect((await supabase.auth.signInWithPassword({ email: C.email, password: "test-pass-123" })).error).toBeNull();
    expect(await getDashboardLayout()).toEqual(DEFAULT_LAYOUT);
    const moved = [DEFAULT_LAYOUT[9], ...DEFAULT_LAYOUT.slice(0, 9).map(e => ({ ...e, visible: e.id !== "suppliers" }))];
    await saveDashboardLayout(moved);
    expect(await getDashboardLayout()).toEqual(moved);
    await supabase.auth.signOut({ scope: "local" });
  });
});
