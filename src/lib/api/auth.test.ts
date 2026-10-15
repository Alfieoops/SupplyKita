import { describe, expect, it } from "vitest";
import { friendlyAuthError } from "./auth";

describe("friendlyAuthError", () => {
  it("maps bad credentials to the prototype's message", () => {
    expect(friendlyAuthError("Invalid login credentials")).toBe("Invalid email or password.");
  });
  it("explains an address that is already registered", () => {
    expect(friendlyAuthError("User already registered")).toBe("An account with this email already exists.");
  });
  it("passes other messages through", () => {
    expect(friendlyAuthError("Password should be at least 6 characters.")).toBe("Password should be at least 6 characters.");
  });
});
