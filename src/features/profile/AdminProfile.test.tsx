import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { User } from "@/types/domain";

const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock("sonner", () => ({ toast }));
import { AdminProfile } from "./AdminProfile";

afterEach(() => { cleanup(); vi.clearAllMocks(); });
const me = { id: "a", name: "Mohammad Alfian", role: "admin", email: "admin@supplykita.com", company: "SupplyKita", status: "Active", phone: "+6088-111 222" } as User;

function show(over: Partial<React.ComponentProps<typeof AdminProfile>> = {}) {
  const props = { onSaveDetails: vi.fn(async () => {}), onChangePassword: vi.fn(async () => {}), ...over };
  render(<AdminProfile me={me} {...props} />);
  return props;
}
const pw = (label: string, v: string) => fireEvent.change(screen.getByLabelText(label), { target: { value: v } });

describe("AdminProfile", () => {
  it("shows the sign-in email read-only and the role", () => {
    show();
    const email = screen.getByLabelText("Email") as HTMLInputElement;
    expect(email.value).toBe("admin@supplykita.com");
    expect(email.readOnly).toBe(true);
    expect(screen.getByText("This is your sign-in address.")).toBeTruthy();
    expect(screen.getByText("Administrator")).toBeTruthy();
  });

  it("saves the trimmed name and phone", async () => {
    const p = show();
    fireEvent.change(screen.getByLabelText("Name"), { target: { value: "  Alfian  " } });
    fireEvent.change(screen.getByLabelText("Phone"), { target: { value: "+6088-000 111" } });
    fireEvent.click(screen.getByRole("button", { name: "Save details" }));
    await waitFor(() => expect(p.onSaveDetails).toHaveBeenCalledWith({ name: "Alfian", phone: "+6088-000 111" }));
  });

  it("refuses a short new password without asking the server", () => {
    const p = show();
    pw("Current password", "old-pass-1"); pw("New password", "short"); pw("Confirm new password", "short");
    fireEvent.click(screen.getByRole("button", { name: "Change password" }));
    expect(screen.getByText("At least 8 characters")).toBeTruthy();
    expect(p.onChangePassword).not.toHaveBeenCalled();
  });

  it("refuses new passwords that don't match", () => {
    const p = show();
    pw("Current password", "old-pass-1"); pw("New password", "new-pass-123"); pw("Confirm new password", "new-pass-124");
    fireEvent.click(screen.getByRole("button", { name: "Change password" }));
    expect(screen.getByText("The new passwords don't match")).toBeTruthy();
    expect(p.onChangePassword).not.toHaveBeenCalled();
  });

  it("shows the server's reason when the current password is wrong", async () => {
    show({ onChangePassword: vi.fn(async () => { throw new Error("Current password is incorrect"); }) });
    pw("Current password", "nope-nope"); pw("New password", "new-pass-123"); pw("Confirm new password", "new-pass-123");
    fireEvent.click(screen.getByRole("button", { name: "Change password" }));
    expect(await screen.findByText("Current password is incorrect")).toBeTruthy();
  });

  it("confirms a changed password and reminds about .env.local", async () => {
    const p = show();
    pw("Current password", "old-pass-1"); pw("New password", "new-pass-123"); pw("Confirm new password", "new-pass-123");
    fireEvent.click(screen.getByRole("button", { name: "Change password" }));
    await waitFor(() => expect(p.onChangePassword).toHaveBeenCalledWith("old-pass-1", "new-pass-123"));
    expect(toast.success).toHaveBeenCalledWith("Password changed");
    expect(await screen.findByText("Update ADMIN_PASSWORD in .env.local so the automated tests can still sign in.")).toBeTruthy();
  });
});
