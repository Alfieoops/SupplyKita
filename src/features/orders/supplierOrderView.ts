import type { Material, Order, OrderItem, User } from "@/types/domain";

// The orders a supplier should see, with only their own items and a total for those items
// (older demo orders may not have a supplier id, so items are matched by material id or name).
export function getSupplierOrderView(orders: Order[], materials: Material[], supplier: User) {
  const ownedMaterials = materials.filter(material =>
    material.supplierId === supplier.id || (!material.supplierId && material.supplier === supplier.company)
  );
  const ownedIds = new Set(ownedMaterials.map(material => material.id));
  const ownedNames = new Set(ownedMaterials.map(material => material.name));
  // True when this order line is one of the supplier's own materials.
  const ownsItem = (item: OrderItem) =>
    item.supplierId === supplier.id ||
    (!item.supplierId && ((item.materialId && ownedIds.has(item.materialId)) || ownedNames.has(item.name)));

  return orders
    .filter(order => order.supplierId === supplier.id || (!order.supplierId && order.items.some(ownsItem)))
    .map(order => {
      const items = order.supplierId === supplier.id ? order.items : order.items.filter(ownsItem);
      return { ...order, items, total: items.reduce((sum, item) => sum + item.qty * item.price, 0) };
    });
}
