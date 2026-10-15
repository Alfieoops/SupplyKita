import type { StockStatus } from "@/types/domain";

export function getStockStatus(qty: number, minStock = 0): StockStatus {
  if (qty <= 0) return "Out of stock";
  if (qty <= minStock) return "Low";
  return "In stock";
}
