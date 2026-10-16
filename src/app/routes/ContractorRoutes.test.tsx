import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import type { Material, User } from "@/types/domain";

const user: User = { id: "c1", email: "c@x.com", name: "Lim", company: "Maju Bina", role: "contractor", status: "Active", address: "Site office" };
const cement: Material = { id: "1", name: "Portland Cement 50kg", category: "Cement", qty: 10, unit: "bag", price: 20, status: "In stock", supplier: "Borneo", supplierId: "s1" };
const setCart = vi.fn();
const refreshConversations = vi.fn(async () => {});
vi.mock("@/app/state/AppState", () => ({
  useAppState: () => ({
    cart: [{ material: cement, qty: 1 }], setCart, currentUser: user, materials: [cement],
    projects: [{ id: "3", name: "General / Head Office", contractorId: "c1", status: "Active", isDefault: true }],
    refreshOrders: vi.fn(async () => { throw new Error("network down"); }), refreshMaterials: vi.fn(async () => {}),
    refreshConversations,
  }),
}));
const placeOrder = vi.fn(async () => ["ORD-77"]);
vi.mock("@/lib/api/orders", () => ({ placeOrder: (...a: unknown[]) => placeOrder(...(a as [])), cancelOrder: vi.fn(), confirmDelivery: vi.fn(), uploadPaymentSlip: vi.fn() }));
vi.mock("@/lib/api/projects", () => ({ createProject: vi.fn() }));
vi.mock("@/lib/api/hours", () => ({ listDirectoryHours: vi.fn(async () => new Map()) }));
vi.mock("@/features/profile/LocationPicker", () => ({ LocationPicker: () => null }));
vi.mock("@/lib/api/messages", () => ({ startConversation: vi.fn(async () => { throw new Error("offline"); }) }));
const toastError = vi.fn();
vi.mock("sonner", () => ({ toast: { error: (...a: unknown[]) => toastError(...a), success: vi.fn() } }));

import { contractorRoutes } from "./ContractorRoutes";

afterEach(cleanup);

describe("contractor cart route", () => {
  it("treats a placed order as placed even if reloading the lists fails", async () => {
    render(<MemoryRouter>{contractorRoutes.find(r => r.path === "cart")!.element as React.ReactElement}</MemoryRouter>);
    fireEvent.change(screen.getByLabelText("Purchase order reference"), { target: { value: "PO-1" } });
    fireEvent.click(screen.getByRole("button", { name: /Confirm Purchase/ }));
    await waitFor(() => expect(setCart).toHaveBeenCalledWith([]));
    expect(placeOrder).toHaveBeenCalledTimes(1);
    expect(screen.queryByText(/Order not placed/)).toBeNull();
    // A first order opens a conversation, so the list (and the order's message panel) must refresh.
    expect(refreshConversations).toHaveBeenCalled();
  });

  it("says so when the chat for a quote can't be opened", async () => {
    render(<MemoryRouter>{contractorRoutes.find(r => r.path === "cart")!.element as React.ReactElement}</MemoryRouter>);
    fireEvent.click(screen.getByRole("button", { name: "Request a quote instead" }));
    await waitFor(() => expect(toastError).toHaveBeenCalledWith(expect.stringMatching(/Couldn't open the chat with Borneo/)));
  });
});
