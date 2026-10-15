import { describe, expect, it } from "vitest";
import type { Order } from "@/types/domain";
import { monthlyRevenue } from "./revenue";

const o = (date: string, status: Order["status"], total: number) => ({ date, status, total }) as Order;

describe("monthlyRevenue", () => {
  const now = new Date("2026-10-31T17:00:00Z"); // 1 Nov 2026, 01:00 in Malaysia

  it("counts accepted orders in the current Malaysian month", () => {
    const orders = [o("2026-11-01", "Processing", 100), o("2026-11-01", "Shipped", 50), o("2026-11-01", "Delivered", 25)];
    expect(monthlyRevenue(orders, now)).toEqual({ thisMonth: 175, lastMonth: 0, changePct: null });
  });

  it("ignores pending and cancelled orders", () => {
    expect(monthlyRevenue([o("2026-11-01", "Pending", 100), o("2026-11-01", "Cancelled", 100)], now).thisMonth).toBe(0);
  });

  it("puts 31 October in last month and reports the change", () => {
    const orders = [o("2026-10-31", "Delivered", 200), o("2026-11-01", "Delivered", 300)];
    expect(monthlyRevenue(orders, now)).toEqual({ thisMonth: 300, lastMonth: 200, changePct: 50 });
  });

  it("handles January against December", () => {
    const jan = new Date("2027-01-10T00:00:00Z");
    expect(monthlyRevenue([o("2026-12-20", "Delivered", 80), o("2027-01-05", "Delivered", 40)], jan))
      .toEqual({ thisMonth: 40, lastMonth: 80, changePct: -50 });
  });
});
