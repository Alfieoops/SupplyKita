import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import type { User } from "@/types/domain";

const supplier: User = { id: "s1", email: "s@x.com", name: "Sam Supplier", company: "Sam Co", role: "supplier", status: "Active" };
let users: User[] = [supplier];
const refreshUsers = vi.fn(async () => { users = [supplier]; });
vi.mock("@/app/state/AppState", () => ({
  useAppState: () => ({ users, setUsers: (u: User[]) => { users = u; }, refreshUsers }),
}));
vi.mock("@/lib/api/users", () => ({ setUserStatus: vi.fn(async () => { throw new Error("Updating account status failed: not allowed"); }) }));
vi.mock("@/lib/api/ssm", () => ({ getSsmDocUrl: vi.fn(), reviewSsm: vi.fn() }));

import { adminRoutes } from "./AdminRoutes";

describe("admin Users page", () => {
  it("shows the error and reloads the real status when suspending fails", async () => {
    render(<MemoryRouter>{adminRoutes.find(r => r.path === "users")!.element as React.ReactElement}</MemoryRouter>);
    fireEvent.click(screen.getByRole("button", { name: /suspend/i }));
    expect(await screen.findByText(/not allowed/)).toBeTruthy();
    await waitFor(() => expect(refreshUsers).toHaveBeenCalled());
  });
});
