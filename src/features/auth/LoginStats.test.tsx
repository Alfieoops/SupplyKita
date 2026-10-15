import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { LoginStats, compactRinggit } from "./LoginStats";

afterEach(cleanup);

describe("LoginStats", () => {
  it("shows dashes until the figures arrive", () => {
    render(<LoginStats stats={null} />);
    expect(screen.getAllByText("—")).toHaveLength(3);
    expect(screen.queryByText("500+")).toBeNull();
  });

  it("shows the real figures", () => {
    render(<LoginStats stats={{ verified_suppliers: 5, delivered_value: 4630, on_time_rate: 0.333 }} />);
    expect(screen.getByText("5")).toBeTruthy();
    expect(screen.getByText("RM 4.6k")).toBeTruthy();
    expect(screen.getByText("33%")).toBeTruthy();
  });

  it("shows a dash when there is no on-time data yet", () => {
    render(<LoginStats stats={{ verified_suppliers: 2, delivered_value: 0, on_time_rate: null }} />);
    expect(screen.getByText("—")).toBeTruthy();
  });
});

describe("compactRinggit", () => {
  it("abbreviates thousands and millions", () => {
    expect(compactRinggit(950)).toBe("RM 950");
    expect(compactRinggit(4630)).toBe("RM 4.6k");
    expect(compactRinggit(12_400_000)).toBe("RM 12.4M");
  });
});
