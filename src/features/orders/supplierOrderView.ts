import type { Material, Order, OrderItem, User } from "@/types/domain";

export function getSupplierOrderView(orders: Order[], materials: Material[], supplier: User) {
  const ownedMaterials = materials.filter(material =>
    material.supplierId === supplier.id || (!material.supplierId && material.supplier === supplier.company)
  );
  const ownedIds = new Set(ownedMaterials.map(material => material.id));
  const ownedNames = new Set(ownedMaterials.map(material => material.name));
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
