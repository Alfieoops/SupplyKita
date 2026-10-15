import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { Material, Project, User } from "@/types/domain";

vi.mock("@/features/profile/LocationPicker", () => ({ LocationPicker: () => null }));
import { ContractorCart } from "./ContractorCart";

const user: User = { id: "c1", email: "c@x.com", name: "Lim", company: "Maju Bina", role: "contractor", status: "Active", address: "Site office" };
const cement: Material = { id: "1", name: "Portland Cement 50kg", category: "Cement", qty: 10, unit: "bag", price: 20, status: "In stock", supplier: "Borneo", supplierId: "s1" };
const projects: Project[] = [{ id: "3", name: "General / Head Office", location: "", district: "", status: "Active", budget: 0, spent: 0, ordersCount: 0, contractorId: "c1", isDefault: true }];

function renderCart(onPlaceOrder: (i: unknown) => Promise<string[]>, onCreateProject = vi.fn(async () => ({ ...projects[0], id: "500", isDefault: false, name: "Likas" }))) {
  const setCart = vi.fn();
  render(<ContractorCart cart={[{ material: cement, qty: 2 }]} setCart={setCart} user={user} materials={[cement]} projects={projects}
    onPlaceOrder={onPlaceOrder as never} onCreateProject={onCreateProject} setPage={vi.fn()} />);
  return { setCart, onCreateProject };
}

describe("ContractorCart checkout", () => {
  it("does not create the new project again when the order is retried", async () => {
    const onPlaceOrder = vi.fn()
      .mockRejectedValueOnce(new Error("Portland Cement 50kg: only 1 bag available"))
      .mockResolvedValueOnce(["ORD-9"]);
    const { onCreateProject, setCart } = renderCart(onPlaceOrder);
    fireEvent.click(screen.getByRole("button", { name: /Create new project folder/ }));
    fireEvent.change(screen.getByPlaceholderText("Project name"), { target: { value: "Likas" } });
    fireEvent.change(screen.getByPlaceholderText("Site location"), { target: { value: "Likas Bay" } });
    fireEvent.change(screen.getByLabelText("Budget (RM)"), { target: { value: "1000" } });
    fireEvent.change(screen.getByLabelText("Purchase order reference"), { target: { value: "PO-1" } });

    fireEvent.click(screen.getByRole("button", { name: /Confirm Purchase/ }));
    expect(await screen.findByText(/only 1 bag available/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Confirm Purchase/ }));

    await waitFor(() => expect(setCart).toHaveBeenCalledWith([]));
    expect(onCreateProject).toHaveBeenCalledTimes(1);
    expect(onPlaceOrder.mock.calls[1][0]).toMatchObject({ projectId: "500" });
  });
});
