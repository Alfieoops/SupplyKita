import { describe, expect, it } from "vitest";
import type { Milestone, Order, Project } from "@/types/domain";
import { completionLabel, daysUntil, milestoneProgress, milestoneWarning } from "./timeline";

const now = new Date("2026-11-26T04:00:00Z"); // 26 Nov, noon in Malaysia
const project = (p: Partial<Project>): Project => ({ id: "1", name: "Site", location: "", district: "", status: "Active", budget: 1, spent: 0, ordersCount: 0, contractorId: "c", ...p });
const order = (status: Order["status"], milestoneId = "m1") => ({ id: "ORD-1", status, milestoneId }) as Order;
const m: Milestone = { id: "m1", projectId: "1", name: "Structure", dueDate: "2026-12-01" };

describe("project timeline", () => {
  it("counts days in Malaysian time", () => {
    expect(daysUntil("2026-11-26", now)).toBe(0);
    expect(daysUntil("2026-12-01", now)).toBe(5);
    expect(daysUntil("2026-11-20", now)).toBe(-6);
  });

  it("labels the expected completion date", () => {
    expect(completionLabel(project({}), now)).toBeNull();
    expect(completionLabel(project({ endDate: "2026-11-27" }), now)).toEqual({ text: "1 day left", overdue: false });
    expect(completionLabel(project({ endDate: "2026-11-23" }), now)).toEqual({ text: "Overdue by 3 days", overdue: true });
    expect(completionLabel(project({ endDate: "2026-11-23", status: "Completed" }), now)?.text).toBe("Completed");
  });

  it("warns only when a milestone is close and materials haven't arrived", () => {
    expect(milestoneWarning(m, [order("Pending")], now)).toBe("Structure is due in 5 days: 1 order not delivered yet");
    expect(milestoneWarning(m, [order("Delivered"), order("Cancelled")], now)).toBeNull();
    expect(milestoneWarning({ ...m, dueDate: "2026-12-20" }, [order("Pending")], now)).toBeNull();
    expect(milestoneWarning({ ...m, doneAt: "2026-11-25" }, [order("Pending")], now)).toBeNull();
    expect(milestoneWarning({ ...m, dueDate: "2026-11-24" }, [order("Shipped"), order("Processing")], now)).toBe("Structure is overdue by 2 days: 2 orders not delivered yet");
  });

  it("counts finished milestones", () => {
    expect(milestoneProgress(project({ milestones: [m, { ...m, id: "m2", doneAt: "x" }] }))).toEqual({ done: 1, total: 2 });
  });
});
