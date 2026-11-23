import { describe, expect, it } from "vitest";
import type { Material, Order } from "@/types/domain";
import { reorder } from "./reorder";

const mat = (id: string, qty: number) => ({ id, name: `M${id}`, qty, price: 10, unit: "bag", category: "Cement", status: "In stock", supplier: "S" }) as Material;
const order = { items: [{ materialId: "1", name: "M1", qty: 5 }, { materialId: "2", name: "M2", qty: 50 }, { materialId: "3", name: "M3", qty: 1 }, { materialId: "9", name: "Gone", qty: 1 }] } as Order;

describe("order again", () => {
  it("copies items at the same quantity, capped at stock, and names what it skipped", () => {
    const { cart, skipped } = reorder(order, [mat("1", 100), mat("2", 20), { ...mat("3", 10), price: undefined }], []);
    expect(cart.map(c => [c.material.id, c.qty])).toEqual([["1", 5], ["2", 20]]);
    expect(skipped).toEqual(["M3", "Gone"]);
  });

  it("adds to what is already in the cart without going over the stock", () => {
    const m1 = mat("1", 7);
    const { cart } = reorder({ items: [{ materialId: "1", name: "M1", qty: 5 }] } as Order, [m1], [{ material: m1, qty: 4 }]);
    expect(cart).toEqual([{ material: m1, qty: 7 }]);
  });
});
