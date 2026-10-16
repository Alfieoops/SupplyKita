import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { DEFAULT_HOURS } from "@/lib/hours";
import type { User } from "@/types/domain";

vi.mock("./LocationPicker", () => ({ LocationPicker: () => null }));
import { SupplierProfile } from "./SupplierProfile";

afterEach(cleanup);
const user = { id: "s1", role: "supplier", name: "Ahmad", company: "Borneo", email: "s@x.com", status: "Active" } as User;
const fresh = () => DEFAULT_HOURS.map(h => ({ ...h }));

describe("SupplierProfile hours", () => {
  it("keeps the supplier's edits when the hours load a second time", () => {
    const props = { user, onSave: vi.fn(), onSaveHours: vi.fn(), onChangePassword: vi.fn(async () => {}) };
    const { rerender } = render(<SupplierProfile {...props} hours={fresh()} />);
    const saturday = screen.getByRole("checkbox", { name: "Saturday open" }) as HTMLInputElement;
    expect(saturday.checked).toBe(true);
    fireEvent.click(saturday);
    rerender(<SupplierProfile {...props} hours={fresh()} />); // a late duplicate load
    expect((screen.getByRole("checkbox", { name: "Saturday open" }) as HTMLInputElement).checked).toBe(false);
  });

  it("lets the supplier change their password", async () => {
    const onChangePassword = vi.fn(async () => {});
    render(<SupplierProfile user={user} onSave={vi.fn()} onSaveHours={vi.fn()} hours={fresh()} onChangePassword={onChangePassword} />);
    const type = (label: string, v: string) => fireEvent.change(screen.getByLabelText(label), { target: { value: v } });
    type("Current password", "test-pass-123"); type("New password", "new-pass-123"); type("Confirm new password", "new-pass-123");
    fireEvent.click(screen.getByRole("button", { name: "Change password" }));
    await waitFor(() => expect(onChangePassword).toHaveBeenCalledWith("test-pass-123", "new-pass-123"));
  });
});
