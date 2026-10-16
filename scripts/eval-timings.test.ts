import { describe, expect, it } from "vitest";
import { isCalendarDate, toCsv, type TimingRow } from "./eval-timings-csv";

const HEADER = "kind,ref,contractor,supplier,started,accepted,delivered,minutes_to_accept,rounds";
const row: TimingRow = {
  kind: "quote", ref: "QT-7", contractor: "Maju Bina, Sdn Bhd", supplier: "Borneo", started: "2026-11-03T01:00:00Z",
  accepted: "2026-11-03T01:25:00Z", delivered: null, minutesToAccept: 25, rounds: 2,
};

describe("toCsv", () => {
  it("writes only the header for no rows", () => {
    expect(toCsv([])).toBe(HEADER + "\n");
  });
  it("quotes values with commas and leaves nulls empty", () => {
    expect(toCsv([row]).split("\n")[1]).toBe('quote,QT-7,"Maju Bina, Sdn Bhd",Borneo,2026-11-03 09:00,2026-11-03 09:25,,25,2');
  });
  it("formats times in Malaysian time", () => {
    expect(toCsv([{ ...row, started: "2026-11-03T16:30:00Z" }]).split("\n")[1]).toContain(",2026-11-04 00:30,");
  });
});

describe("isCalendarDate", () => {
  it("accepts real dates and refuses impossible or malformed ones", () => {
    expect(isCalendarDate("2026-11-03")).toBe(true);
    expect(isCalendarDate("2028-02-29")).toBe(true);
    expect(isCalendarDate("2026-02-30")).toBe(false);
    expect(isCalendarDate("2026-13-01")).toBe(false);
    expect(isCalendarDate("3/11/2026")).toBe(false);
    expect(isCalendarDate(undefined)).toBe(false);
  });
});
