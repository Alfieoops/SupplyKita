import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import type { User } from "@/types/domain";

const SUPPLIER: User = { id: "00000000-0000-0000-0000-000000000001", email: "supplier@supplykita.com", name: "Ahmad Razali", company: "Borneo Building Supplies", role: "supplier", status: "Active" };
const CONTRACTOR: User = { id: "00000000-0000-0000-0000-000000000002", email: "contractor@supplykita.com", name: "Lim Wei Jian", company: "Maju Bina Construction", role: "contractor", status: "Active" };
const SUSPENDED: User = { ...SUPPLIER, id: "00000000-0000-0000-0000-000000000006", email: "supplier4@supplykita.com", status: "Suspended" };
const byEmail: Record<string, User> = { [SUPPLIER.email]: SUPPLIER, [CONTRACTOR.email]: CONTRACTOR, [SUSPENDED.email]: SUSPENDED };

let sessionUserId: string | null = null;
vi.mock("@/lib/api/auth", () => ({
  signIn: vi.fn(async (email: string, password: string) => {
    if (!byEmail[email] || password !== "demo123") return "Invalid email or password.";
    sessionUserId = byEmail[email].id; return null;
  }),
  signUp: vi.fn(async () => null),
  signOut: vi.fn(async () => { sessionUserId = null; }),
  getSessionUserId: vi.fn(async () => sessionUserId),
  onAuthChange: vi.fn(() => () => {}),
}));
vi.mock("@/lib/api/users", () => ({
  getCurrentUser: vi.fn(async () => Object.values(byEmail).find(u => u.id === sessionUserId) ?? null),
  listUsers: vi.fn(async () => Object.values(byEmail).filter(u => u.id === sessionUserId)),
}));
vi.mock("@/lib/api/materials", () => ({ listMaterials: vi.fn(async () => []) }));
const SEEDED_ORDER = { id: "ORD-1033", projectId: "102", total: 1260, status: "Delivered", contractorId: CONTRACTOR.id } as never;
vi.mock("@/lib/api/orders", () => ({ listOrders: vi.fn(async () => (sessionUserId ? [SEEDED_ORDER] : [])), rateOrder: vi.fn(async () => {}) }));
const conversationsLoaded = vi.fn(async () => []);
let onNotification: ((n: { id: string; type: string; title: string; createdAt: string }) => void) | null = null;
vi.mock("@/lib/api/messages", () => ({ listConversations: () => conversationsLoaded() }));
vi.mock("@/lib/api/notifications", () => ({ listNotifications: vi.fn(async () => []), markNotificationsRead: vi.fn(async () => {}), subscribeToNotifications: vi.fn((_u: string, cb: typeof onNotification) => { onNotification = cb; return () => {}; }) }));
vi.mock("@/lib/api/projects", () => ({ listProjects: vi.fn(async () => (sessionUserId ? [{ id: "102", name: "KK Hospital" }] : [])) }));

import { signOut } from "@/lib/api/auth";
import { rateOrder as rateOrderApi } from "@/lib/api/orders";
import { AppStateProvider, useAppState } from "./AppState";

const wrapper = ({ children }: { children: ReactNode }) => <AppStateProvider>{children}</AppStateProvider>;
async function setup() {
  const hook = renderHook(() => useAppState(), { wrapper });
  await waitFor(() => expect(hook.result.current.authReady).toBe(true));
  return hook;
}

beforeEach(() => { sessionUserId = null; vi.mocked(signOut).mockClear(); });

describe("AppState", () => {
  it("becomes ready with nobody signed in", async () => {
    const { result } = await setup();
    expect(result.current.currentUser).toBeNull();
  });

  it("logs in a demo supplier", async () => {
    const { result } = await setup();
    let res: Awaited<ReturnType<typeof result.current.login>> = { error: "unset" };
    await act(async () => { res = await result.current.login("supplier@supplykita.com", "demo123"); });
    expect(res).toEqual({ user: SUPPLIER });
    expect(result.current.currentUser?.id).toBe(SUPPLIER.id);
  });

  it("rejects a wrong password", async () => {
    const { result } = await setup();
    let res: Awaited<ReturnType<typeof result.current.login>> = {};
    await act(async () => { res = await result.current.login("supplier@supplykita.com", "nope"); });
    expect(res).toEqual({ error: "Invalid email or password." });
    expect(result.current.currentUser).toBeNull();
  });

  it("signs a suspended account straight back out", async () => {
    const { result } = await setup();
    let res: Awaited<ReturnType<typeof result.current.login>> = {};
    await act(async () => { res = await result.current.login("supplier4@supplykita.com", "demo123"); });
    expect(res).toEqual({ error: "This account has been suspended. Contact support." });
    expect(signOut).toHaveBeenCalled();
    expect(result.current.currentUser).toBeNull();
  });

  it("reports a profile that fails to load instead of hanging", async () => {
    const { getCurrentUser } = await import("@/lib/api/users");
    vi.mocked(getCurrentUser).mockRejectedValueOnce(new Error("Loading your profile failed: boom"));
    const { result } = await setup();
    let res: Awaited<ReturnType<typeof result.current.login>> = {};
    await act(async () => { res = await result.current.login("supplier@supplykita.com", "demo123"); });
    expect(res).toEqual({ error: "Loading your profile failed: boom" });
    expect(result.current.currentUser).toBeNull();
  });

  it("returns the live user after the users list changes", async () => {
    const { result } = await setup();
    await act(async () => { await result.current.login("supplier@supplykita.com", "demo123"); });
    act(() => { result.current.setUsers(result.current.users.map(u => u.id === SUPPLIER.id ? { ...u, name: "Renamed" } : u)); });
    expect(result.current.currentUser?.name).toBe("Renamed");
  });

  it("clears the cart and compare list on logout", async () => {
    const { result } = await setup();
    await act(async () => { await result.current.login("contractor@supplykita.com", "demo123"); });
    act(() => { result.current.setCart([{ material: { id: "1" } as never, qty: 1 }]); result.current.setCompareList(["1"]); });
    await act(async () => { await result.current.logout(); });
    expect(result.current.cart).toEqual([]);
    expect(result.current.compareList).toEqual([]);
    expect(result.current.currentUser).toBeNull();
  });

  it("loads the signed-in user's orders and projects", async () => {
    const { result } = await setup();
    await act(async () => { await result.current.login("contractor@supplykita.com", "demo123"); });
    expect(result.current.orders.map(o => o.id)).toEqual(["ORD-1033"]);
    expect(result.current.projects.map(p => p.id)).toEqual(["102"]);
  });

  it("saves a rating through the API", async () => {
    const { result } = await setup();
    await act(async () => { await result.current.login("contractor@supplykita.com", "demo123"); });
    await act(async () => { await result.current.rateOrder("ORD-1033", 5, "Great"); });
    expect(rateOrderApi).toHaveBeenCalledWith("ORD-1033", 5, "Great");
  });

  it("reloads conversations when a new order arrives", async () => {
    const { result } = await setup();
    await act(async () => { await result.current.login("supplier@supplykita.com", "demo123"); });
    const before = conversationsLoaded.mock.calls.length;
    await act(async () => { onNotification!({ id: "n1", type: "order_placed", title: "New order ORD-9", createdAt: "2026-10-18T00:00:00Z" }); });
    expect(conversationsLoaded.mock.calls.length).toBeGreaterThan(before);
  });

  it("throws outside the provider", () => {
    expect(() => renderHook(() => useAppState())).toThrow();
  });
});
