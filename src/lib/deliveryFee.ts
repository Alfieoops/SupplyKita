import { distanceKm } from "./geo";

export type DeliveryFeeType = "Flat" | "PerKm";
export interface DeliveryFeeRule { type?: DeliveryFeeType; flat?: number; perKm?: number; min?: number }
type Point = { lat?: number; lng?: number };

// Checkout's estimate of a supplier's delivery fee (the database works out the real one the same way):
// a flat fee, or RM per km x straight-line distance to the site, never below the minimum.
export function estimateDeliveryFee(rule: DeliveryFeeRule, supplier: Point, site: Point): number {
  if (rule.type !== "PerKm") return rule.flat ?? 0;
  const min = rule.min ?? 0;
  if (supplier.lat == null || supplier.lng == null || site.lat == null || site.lng == null) return min;
  const km = distanceKm({ lat: supplier.lat, lng: supplier.lng }, { lat: site.lat, lng: site.lng });
  return Math.max(min, Math.round((rule.perKm ?? 0) * km * 100) / 100);
}

// How the fee is described to contractors, e.g. "RM 25.00" or "RM 2.00/km (min RM 30.00)".
export function describeDeliveryFee(rule: DeliveryFeeRule, fmt: (n: number) => string): string {
  if (rule.type !== "PerKm") return fmt(rule.flat ?? 0);
  return `${fmt(rule.perKm ?? 0)}/km${rule.min ? ` (min ${fmt(rule.min)})` : ""}`;
}

