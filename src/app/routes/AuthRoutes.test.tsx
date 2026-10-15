import { StrictMode } from "react";
import { describe, expect, it, vi } from "vitest";
import { render, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router";

const logout = vi.fn(async () => {});
vi.mock("@/app/state/AppState", () => ({
  useAppState: () => ({ currentUser: { id: "u1", role: "supplier" }, login: vi.fn(), logout }),
}));
vi.mock("@/lib/api/reports", () => ({ getPublicStats: vi.fn(async () => ({ verified_suppliers: 1, delivered_value: 0, on_time_rate: null })) }));

import { LoginRoute } from "./AuthRoutes";

describe("LoginRoute", () => {
  it("signs the previous user out exactly once, even when React runs effects twice", async () => {
    render(<StrictMode><MemoryRouter><LoginRoute /></MemoryRouter></StrictMode>);
    await waitFor(() => expect(logout).toHaveBeenCalled());
    await new Promise(r => setTimeout(r, 50));
    expect(logout).toHaveBeenCalledTimes(1);
  });
});
