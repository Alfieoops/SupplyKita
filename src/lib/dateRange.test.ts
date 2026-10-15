import { describe, expect, it } from "vitest";
import { rangeFor } from "./dateRange";

const now = new Date("2026-10-31T17:00:00Z"); // 1 Nov 2026, 01:00 in Malaysia

describe("rangeFor", () => {
  it("uses the Malaysian month", () => expect(rangeFor("This month", now)).toEqual({ from: "2026-11-01", to: "2026-11-30" }));
  it("covers 30 days including today", () => expect(rangeFor("Last 30 days", now)).toEqual({ from: "2026-10-03", to: "2026-11-01" }));
  it("covers the calendar year", () => expect(rangeFor("This year", now)).toEqual({ from: "2026-01-01", to: "2026-12-31" }));
  it("is unbounded for all time", () => expect(rangeFor("All time", now)).toEqual({ from: null, to: null }));
  it("swaps a custom range given backwards", () =>
    expect(rangeFor("Custom", now, { from: "2026-10-20", to: "2026-10-01" })).toEqual({ from: "2026-10-01", to: "2026-10-20" }));
  it("handles February in a leap year", () =>
    expect(rangeFor("This month", new Date("2028-02-10T00:00:00Z"))).toEqual({ from: "2028-02-01", to: "2028-02-29" }));
});
