import { describe, expect, it } from "vitest";
import { getStockStatus } from "./stock";

describe("getStockStatus", () => {
  it("is Out of stock at zero", () => expect(getStockStatus(0, 50)).toBe("Out of stock"));
  it("is Low when qty equals the minimum", () => expect(getStockStatus(50, 50)).toBe("Low"));
  it("is In stock above the minimum", () => expect(getStockStatus(51, 50)).toBe("In stock"));
});
