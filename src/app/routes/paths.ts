import type { Role } from "@/types/domain";

export type PageId =
  | "s-dashboard" | "s-inventory" | "s-fulfillment" | "s-invoices" | "s-reports" | "s-ssm" | "s-profile"
  | "c-dashboard" | "c-catalog" | "c-compare" | "c-cart" | "c-orders" | "c-invoices" | "c-reports"
  | "a-dashboard" | "a-verification" | "a-users" | "a-reports";

export const PAGE_PATHS: Record<PageId, string> = {
  "s-dashboard": "/supplier", "s-inventory": "/supplier/inventory", "s-fulfillment": "/supplier/fulfillment",
  "s-invoices": "/supplier/invoices", "s-reports": "/supplier/reports", "s-ssm": "/supplier/ssm", "s-profile": "/supplier/profile",
  "c-dashboard": "/contractor", "c-catalog": "/contractor/catalog", "c-compare": "/contractor/compare",
  "c-cart": "/contractor/cart", "c-orders": "/contractor/orders", "c-invoices": "/contractor/invoices", "c-reports": "/contractor/reports",
  "a-dashboard": "/admin", "a-verification": "/admin/verification", "a-users": "/admin/users", "a-reports": "/admin/reports",
};

export const PAGE_TITLES: Record<PageId, string> = {
  "s-dashboard": "Dashboard", "s-inventory": "Inventory Command Center",
  "s-fulfillment": "Fulfillment Hub", "s-invoices": "Invoices & Payments", "s-reports": "Reports", "s-ssm": "SSM Verification", "s-profile": "Business Profile",
  "c-dashboard": "Dashboard", "c-catalog": "Material Catalog",
  "c-compare": "Compare Materials", "c-cart": "Procurement Checkout", "c-orders": "My Orders", "c-invoices": "Invoices & Payments", "c-reports": "Reports",
  "a-dashboard": "Platform Dashboard", "a-verification": "Verification Queue",
  "a-users": "User Management", "a-reports": "Reports",
};

export function homePath(role: Role): "/supplier" | "/contractor" | "/admin" {
  return role === "supplier" ? "/supplier" : role === "contractor" ? "/contractor" : "/admin";
}

export function pageIdForPath(pathname: string): PageId | undefined {
  return (Object.keys(PAGE_PATHS) as PageId[]).find(id => PAGE_PATHS[id] === pathname);
}

export function belongsToRole(pathname: string, role: Role): boolean {
  const home = homePath(role);
  return pathname === home || pathname.startsWith(home + "/");
}
