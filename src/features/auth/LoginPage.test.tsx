import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { LoginPage } from "./LoginPage";

afterEach(() => { cleanup(); vi.unstubAllEnvs(); });

describe("LoginPage", () => {
  it("says the server can't be reached when sign-in fails on the network", async () => {
    const onLogin = vi.fn(async () => { throw new TypeError("Failed to fetch"); });
    render(<LoginPage onLogin={onLogin} onSignup={vi.fn()} />);
    fireEvent.change(screen.getByLabelText("Email address"), { target: { value: "a@b.com" } });
    fireEvent.change(screen.getByLabelText("Password"), { target: { value: "x" } });
    fireEvent.click(screen.getByRole("button", { name: "Sign In" }));
    expect(await screen.findByText("Can't reach the server. Try again in a minute.")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Sign In" })).toBeTruthy(); // not stuck on "Signing in..."
  });

  it("shows no demo logins outside development", () => {
    vi.stubEnv("DEV", false);
    render(<LoginPage onLogin={vi.fn(async () => null)} onSignup={vi.fn()} />);
    expect(screen.queryByText("Demo Quick Login")).toBeNull();
    expect(screen.queryByText(/demo123|@supplykita\.com/)).toBeNull();
    for (const name of ["Supplier", "Contractor", "Admin"]) expect(screen.queryByRole("button", { name })).toBeNull();
  });

  it("offers the admin quick login in development", () => {
    vi.stubEnv("DEV", true);
    render(<LoginPage onLogin={vi.fn(async () => null)} onSignup={vi.fn()} />);
    expect(screen.getByRole("button", { name: "Admin" })).toBeTruthy();
  });
});
