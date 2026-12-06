import { describe, expect, it } from "vitest";
import { describeDeliveryFee, estimateDeliveryFee } from "./deliveryFee";

const KK = { lat: 5.9804, lng: 116.0735 }, SANDAKAN = { lat: 5.8394, lng: 118.1172 };
const fmt = (n: number) => `RM ${n.toFixed(2)}`;

describe("delivery fee", () => {
  it("flat fee ignores distance", () => {
    expect(estimateDeliveryFee({ type: "Flat", flat: 25 }, KK, SANDAKAN)).toBe(25);
  });
  it("per km multiplies the straight-line distance", () => {
    const fee = estimateDeliveryFee({ type: "PerKm", perKm: 2, min: 0 }, KK, SANDAKAN);
    expect(fee).toBeGreaterThan(440); expect(fee).toBeLessThan(460);  // about 226 km
  });
  it("per km never goes below the minimum, and uses it when a location is missing", () => {
    expect(estimateDeliveryFee({ type: "PerKm", perKm: 2, min: 30 }, KK, KK)).toBe(30);
    expect(estimateDeliveryFee({ type: "PerKm", perKm: 2, min: 30 }, KK, {})).toBe(30);
  });
  it("describes the rule", () => {
    expect(describeDeliveryFee({ type: "Flat", flat: 25 }, fmt)).toBe("RM 25.00");
    expect(describeDeliveryFee({ type: "PerKm", perKm: 2, min: 30 }, fmt)).toBe("RM 2.00/km (min RM 30.00)");
  });
});

