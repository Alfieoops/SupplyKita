import type { CartItem, Material, Order } from "@/types/domain";

// "Order again": puts a past order's materials back in the cart at the same quantities, using today's
// catalog. Materials that are gone, out of stock or now price on request are skipped (and named);
// quantities are capped at the stock left, including anything already in the cart.
export function reorder(order: Order, materials: Material[], cart: CartItem[]): { cart: CartItem[]; skipped: string[] } {
  const next = [...cart];
  const skipped: string[] = [];
  for (const item of order.items) {
    const m = materials.find(x => x.id === item.materialId);
    const already = next.find(c => c.material.id === m?.id);
    const room = m ? m.qty - (already?.qty ?? 0) : 0;
    if (!m || m.price == null || room <= 0) { skipped.push(item.name); continue; }
    const qty = Math.min(item.qty, room);
    if (already) already.qty += qty;
    else next.push({ material: m, qty });
  }
  return { cart: next.map(c => ({ ...c })), skipped };
}
