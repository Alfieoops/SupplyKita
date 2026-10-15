import { describe, expect, it } from "vitest";
import { getSupplierOrderView } from "./supplierOrderView";
import { INITIAL_MATERIALS, INITIAL_ORDERS, INITIAL_USERS } from "@/app/state/seed";

describe("getSupplierOrderView", () => {
  const u1 = INITIAL_USERS.find(u => u.id === "00000000-0000-0000-0000-000000000001")!;

  it("returns only the supplier's own orders", () => {
    const view = getSupplierOrderView(INITIAL_ORDERS, INITIAL_MATERIALS, u1);
    expect(view.map(o => o.id)).toEqual(["ORD-1042", "ORD-1033"]);
  });

  it("recomputes the total from the supplier's items", () => {
    const view = getSupplierOrderView(INITIAL_ORDERS, INITIAL_MATERIALS, u1);
    expect(view[0].total).toBeCloseTo(100 * 19.5 + 200 * 0.55);
  });
});
