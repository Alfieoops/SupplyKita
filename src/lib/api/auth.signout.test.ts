import { describe, expect, it, vi } from "vitest";

const { signOutSpy } = vi.hoisted(() => ({ signOutSpy: vi.fn(async (_opts?: unknown) => ({ error: null })) }));
vi.mock("@/lib/supabase", () => ({ supabase: { auth: { signOut: signOutSpy } } }));

import { signOut } from "./auth";

describe("signOut", () => {
  it("ends only this device's session, not the account's other sessions", async () => {
    await signOut();
    expect(signOutSpy).toHaveBeenCalledWith({ scope: "local" });
  });
});
