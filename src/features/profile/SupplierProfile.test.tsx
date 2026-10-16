import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { DEFAULT_HOURS } from "@/lib/hours";
import type { User } from "@/types/domain";

vi.mock("./LocationPicker", () => ({ LocationPicker: () => null }));
import { SupplierProfile } from "./SupplierProfile";

afterEach(cleanup);
const user = { id: "s1", role: "supplier", name: "Ahmad", company: "Borneo", email: "s@x.com", status: "Active" } as User;
const fresh = () => DEFAULT_HOURS.map(h => ({ ...h }));

describe("SupplierProfile hours", () => {
  it("keeps the supplier's edits when the hours load a second time", () => {
    const props = { user, onSave: vi.fn(), onSaveHours: vi.fn() };
    const { rerender } = render(<SupplierProfile {...props} hours={fresh()} />);
    const saturday = screen.getByRole("checkbox", { name: "Saturday open" }) as HTMLInputElement;
    expect(saturday.checked).toBe(true);
    fireEvent.click(saturday);
    rerender(<SupplierProfile {...props} hours={fresh()} />); // a late duplicate load
    expect((screen.getByRole("checkbox", { name: "Saturday open" }) as HTMLInputElement).checked).toBe(false);
  });
});
