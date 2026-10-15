import { describe, expect, it } from "vitest";
import { act, renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { AppStateProvider, useAppState } from "./AppState";

const wrapper = ({ children }: { children: ReactNode }) => <AppStateProvider>{children}</AppStateProvider>;
const setup = () => renderHook(() => useAppState(), { wrapper });

describe("AppState", () => {
  it("logs in a demo supplier", () => {
    const { result } = setup();
    let err: string | null = "unset";
    act(() => { err = result.current.login("supplier@supplykita.com", "demo123"); });
    expect(err).toBeNull();
    expect(result.current.currentUser?.id).toBe("00000000-0000-0000-0000-000000000001");
  });

  it("rejects a wrong password", () => {
    const { result } = setup();
    expect(result.current.login("supplier@supplykita.com", "nope")).toBe("Invalid email or password.");
    expect(result.current.currentUser).toBeNull();
  });

  it("rejects a suspended account", () => {
    const { result } = setup();
    expect(result.current.login("supplier4@supplykita.com", "demo123")).toBe("This account has been suspended. Contact support.");
  });

  it("returns the live user after the users list changes", () => {
    const { result } = setup();
    act(() => { result.current.login("supplier@supplykita.com", "demo123"); });
    act(() => { result.current.setUsers(result.current.users.map(u => u.id === "00000000-0000-0000-0000-000000000001" ? { ...u, name: "Renamed" } : u)); });
    expect(result.current.currentUser?.name).toBe("Renamed");
  });

  it("clears the cart and compare list on logout", () => {
    const { result } = setup();
    act(() => { result.current.login("contractor@supplykita.com", "demo123"); });
    act(() => { result.current.setCart([{ material: result.current.materials[0], qty: 1 }]); result.current.setCompareList(["1"]); });
    act(() => { result.current.logout(); });
    expect(result.current.cart).toEqual([]);
    expect(result.current.compareList).toEqual([]);
    expect(result.current.currentUser).toBeNull();
  });

  it("marks an order rated", () => {
    const { result } = setup();
    act(() => { result.current.rateOrder("ORD-1033", 5, "Great"); });
    expect(result.current.orders.find(o => o.id === "ORD-1033")?.rated).toBe(true);
  });

  it("throws outside the provider", () => {
    expect(() => renderHook(() => useAppState())).toThrow();
  });
});
