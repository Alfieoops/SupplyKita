import type { StockStatus } from "@/types/domain";

// Stock label: Out of stock at 0, Low at or below the minimum stock level, otherwise In stock.
export function getStockStatus(qty: number, minStock = 0): StockStatus {
  if (qty <= 0) return "Out of stock";
  if (qty <= minStock) return "Low";
  return "In stock";
}
