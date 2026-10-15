import { describe, expect, it } from "vitest";
import { distanceKm, formatKm } from "./geo";

describe("distanceKm", () => {
  it("measures Kota Kinabalu to Sandakan", () => {
    expect(distanceKm({ lat: 5.9804, lng: 116.0735 }, { lat: 5.8394, lng: 118.1172 })).toBeCloseTo(226, -1);
  });
  it("is zero for the same point", () => {
    expect(distanceKm({ lat: 5.98, lng: 116.07 }, { lat: 5.98, lng: 116.07 })).toBe(0);
  });
});

describe("formatKm", () => {
  it("shows one decimal place", () => expect(formatKm(12.345)).toBe("12.3 km"));
  it("shows metres under 1 km", () => expect(formatKm(0.42)).toBe("420 m"));
});
