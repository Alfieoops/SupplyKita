import { describe, expect, it } from "vitest";
import { DEFAULT_HOURS, openStatus } from "./hours";

// All instants are UTC; Malaysia (Asia/Kuching) is UTC+8. 2026-10-16 is a Friday.
const at = (iso: string) => openStatus(DEFAULT_HOURS, new Date(iso));

describe("openStatus", () => {
  it("is open during the day with the closing time", () => {
    expect(at("2026-10-16T01:00:00Z")).toEqual({ open: true, label: "Open · closes 5:00 pm" });
  });
  it("shows the next day's opening after closing", () => {
    expect(at("2026-10-16T10:00:00Z")).toEqual({ open: false, label: "Closed · opens Sat 8:00 am" });
  });
  it("skips a closed Sunday", () => {
    expect(at("2026-10-18T02:00:00Z")).toEqual({ open: false, label: "Closed · opens Mon 8:00 am" });
  });
  it("is closed exactly at closing time", () => {
    expect(at("2026-10-16T09:00:00Z").open).toBe(false);
  });
  it("shows a same-day opening time without the day", () => {
    expect(at("2026-10-15T22:00:00Z")).toEqual({ open: false, label: "Closed · opens 8:00 am" });
  });
  it("uses Saturday's shorter hours", () => {
    expect(at("2026-10-17T04:30:00Z")).toEqual({ open: true, label: "Open · closes 1:00 pm" });
  });
  it("handles a week with no opening days", () => {
    const allClosed = DEFAULT_HOURS.map(h => ({ ...h, isClosed: true }));
    expect(openStatus(allClosed, new Date("2026-10-16T01:00:00Z"))).toEqual({ open: false, label: "Closed" });
  });
  it("says when hours are not set", () => {
    expect(openStatus([], new Date())).toEqual({ open: false, label: "Hours not set" });
  });
});
