import { describe, expect, it } from "vitest";
import type { User } from "@/types/domain";
import { DEFAULT_LAYOUT, greeting, groupRuns, mergeLayout, moveWidget, recentSignups, ssmQueueCount, toggleWidget } from "./widgets";

const IDS = ["total-users", "suppliers", "contractors", "total-orders", "sales-month", "ssm-queue", "demand-chart", "regional-gaps", "order-trend", "recent-signups"];
const ids = (l: { id: string }[]) => l.map(e => e.id);

describe("layout", () => {
  it("shows all ten widgets in the agreed order by default", () => {
    expect(ids(DEFAULT_LAYOUT)).toEqual(IDS);
    expect(DEFAULT_LAYOUT.every(e => e.visible)).toBe(true);
  });

  it("falls back to the default for a missing or broken saved layout", () => {
    expect(mergeLayout(null)).toEqual(DEFAULT_LAYOUT);
    expect(mergeLayout("junk")).toEqual(DEFAULT_LAYOUT);
  });

  it("appends widgets the saved layout doesn't know", () => {
    const merged = mergeLayout([{ id: "order-trend", visible: true }, { id: "total-users", visible: false }]);
    expect(merged.slice(0, 2)).toEqual([{ id: "order-trend", visible: true }, { id: "total-users", visible: false }]);
    expect(ids(merged.slice(2))).toEqual(IDS.filter(i => i !== "order-trend" && i !== "total-users"));
    expect(merged.slice(2).every(e => e.visible)).toBe(true);
  });

  it("drops widgets that no longer exist, and bad or repeated entries", () => {
    const merged = mergeLayout([{ id: "gone", visible: true }, { id: "suppliers", visible: false }, { id: "suppliers", visible: true }, { id: 3 }]);
    expect(merged[0]).toEqual({ id: "suppliers", visible: false });
    expect(ids(merged)).not.toContain("gone");
    expect(merged).toHaveLength(10);
  });

  it("moves a widget, and does nothing at the edges", () => {
    expect(moveWidget(DEFAULT_LAYOUT, "total-users", -1)).toEqual(DEFAULT_LAYOUT);
    expect(moveWidget(DEFAULT_LAYOUT, "recent-signups", 1)).toEqual(DEFAULT_LAYOUT);
    expect(ids(moveWidget(DEFAULT_LAYOUT, "suppliers", -1)).slice(0, 2)).toEqual(["suppliers", "total-users"]);
  });

  it("toggles only the chosen widget", () => {
    const t = toggleWidget(DEFAULT_LAYOUT, "ssm-queue");
    expect(t.find(e => e.id === "ssm-queue")!.visible).toBe(false);
    expect(t.filter(e => !e.visible)).toHaveLength(1);
  });
});

describe("groupRuns", () => {
  it("puts consecutive small cards in one row group and charts in another, so hiding a card leaves no gap", () => {
    const shown = DEFAULT_LAYOUT.filter(e => e.id !== "suppliers");
    const runs = groupRuns(shown);
    expect(runs.map(r => [r.kind, r.ids.length])).toEqual([["small", 5], ["large", 4]]);
    const mixed = groupRuns([{ id: "order-trend", visible: true }, { id: "total-users", visible: true }, { id: "demand-chart", visible: true }]);
    expect(mixed.map(r => [r.kind, r.ids])).toEqual([["large", ["order-trend"]], ["small", ["total-users"]], ["large", ["demand-chart"]]]);
  });
});

describe("greeting", () => {
  it("uses Malaysian time and the first name", () => {
    expect(greeting("Mohammad Alfian", new Date("2026-10-21T03:59:00Z"))).toBe("Good morning, Mohammad");
    expect(greeting("Mohammad Alfian", new Date("2026-10-21T04:00:00Z"))).toBe("Good afternoon, Mohammad");
    expect(greeting("Mohammad Alfian", new Date("2026-10-21T10:00:00Z"))).toBe("Good evening, Mohammad");
  });
});

describe("widget data", () => {
  const u = (id: string, role: User["role"], joinedAt?: string, ssmStatus?: User["ssmStatus"]) =>
    ({ id, name: id, role, joinedAt, ssmStatus, email: "", company: "", status: "Active" }) as User;

  it("counts only suppliers waiting for SSM review", () => {
    expect(ssmQueueCount([u("a", "supplier", undefined, "Pending"), u("b", "supplier", undefined, "Verified"), u("c", "contractor")])).toBe(1);
  });

  it("lists the five newest non-admin accounts, newest first", () => {
    const users = [
      u("old", "supplier", "2026-01-01T00:00:00Z"), u("admin", "admin", "2026-10-20T00:00:00Z"), u("n1", "contractor", "2026-10-19T00:00:00Z"),
      u("n2", "supplier", "2026-10-18T00:00:00Z"), u("n3", "contractor", "2026-10-17T00:00:00Z"), u("n4", "supplier", "2026-10-16T00:00:00Z"),
      u("n5", "contractor", "2026-10-15T00:00:00Z"), u("none", "supplier"),
    ];
    expect(recentSignups(users).map(x => x.id)).toEqual(["n1", "n2", "n3", "n4", "n5"]);
  });
});
