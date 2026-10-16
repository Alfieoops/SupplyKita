import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { User } from "@/types/domain";

const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock("sonner", () => ({ toast }));
import { ContractorProfile } from "./ContractorProfile";

afterEach(() => { cleanup(); vi.clearAllMocks(); });
const me = { id: "c1", role: "contractor", name: "Lim Wei Jian", email: "contractor@supplykita.com", company: "Maju Bina Construction",
  status: "Active", phone: "+6088-345 678", address: "No. 5, Jalan Tun Fuad", district: "Kota Kinabalu" } as User;

function show(over: Partial<React.ComponentProps<typeof ContractorProfile>> = {}) {
  const props = { onSave: vi.fn(async () => {}), onChangePassword: vi.fn(async () => {}), ...over };
  render(<ContractorProfile me={me} {...props} />);
  return props;
}
const type = (label: string, v: string) => fireEvent.change(screen.getByLabelText(label), { target: { value: v } });

describe("ContractorProfile", () => {
  it("shows the current details, the sign-in email read-only and the role", () => {
    show();
    expect((screen.getByLabelText("Company name") as HTMLInputElement).value).toBe("Maju Bina Construction");
    expect((screen.getByLabelText("Office address") as HTMLTextAreaElement).value).toBe("No. 5, Jalan Tun Fuad");
    expect((screen.getByLabelText("District") as HTMLSelectElement).value).toBe("Kota Kinabalu");
    expect((screen.getByLabelText("Email") as HTMLInputElement).readOnly).toBe(true);
    expect(screen.getByText("This is your sign-in address.")).toBeTruthy();
    expect(screen.getByText("Contractor")).toBeTruthy();
  });

  it("saves the trimmed details", async () => {
    const p = show();
    type("Name", " Lim ");
    type("Company name", " Maju Bina Sdn Bhd ");
    type("Office address", " Lot 9, Jalan Lintas ");
    fireEvent.change(screen.getByLabelText("District"), { target: { value: "Penampang" } });
    fireEvent.click(screen.getByRole("button", { name: "Save details" }));
    await waitFor(() => expect(p.onSave).toHaveBeenCalledWith({
      name: "Lim", phone: "+6088-345 678", company: "Maju Bina Sdn Bhd", address: "Lot 9, Jalan Lintas", district: "Penampang",
    }));
    expect(toast.success).toHaveBeenCalledWith("Details saved");
  });

  it("refuses an empty name or company without saving", () => {
    const p = show();
    type("Company name", "  ");
    fireEvent.click(screen.getByRole("button", { name: "Save details" }));
    expect(screen.getByText("Enter your name and company name.")).toBeTruthy();
    expect(p.onSave).not.toHaveBeenCalled();
  });

  it("shows why saving failed", async () => {
    show({ onSave: vi.fn(async () => { throw new Error("Saving your details failed: offline"); }) });
    fireEvent.click(screen.getByRole("button", { name: "Save details" }));
    expect(await screen.findByText("Saving your details failed: offline")).toBeTruthy();
  });

  it("has the shared Change password section", async () => {
    const p = show();
    type("Current password", "old-pass-1"); type("New password", "new-pass-123"); type("Confirm new password", "new-pass-123");
    fireEvent.click(screen.getByRole("button", { name: "Change password" }));
    await waitFor(() => expect(p.onChangePassword).toHaveBeenCalledWith("old-pass-1", "new-pass-123"));
  });
});
