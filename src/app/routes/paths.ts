import type { Role } from "@/types/domain";

export type PageId =
  | "s-dashboard" | "s-inventory" | "s-fulfillment" | "s-invoices" | "s-messages" | "s-reports" | "s-ssm" | "s-profile" | "s-contractors"
  | "c-dashboard" | "c-catalog" | "c-compare" | "c-cart" | "c-orders" | "c-messages" | "c-invoices" | "c-reports" | "c-profile" | "c-suppliers"
  | "a-dashboard" | "a-verification" | "a-users" | "a-reports" | "a-profile";

export const PAGE_PATHS: Record<PageId, string> = {
  "s-dashboard": "/supplier", "s-inventory": "/supplier/inventory", "s-fulfillment": "/supplier/fulfillment",
  "s-invoices": "/supplier/invoices", "s-messages": "/supplier/messages", "s-reports": "/supplier/reports", "s-ssm": "/supplier/ssm", "s-profile": "/supplier/profile", "s-contractors": "/supplier/contractors",
  "c-dashboard": "/contractor", "c-catalog": "/contractor/catalog", "c-compare": "/contractor/compare",
  "c-cart": "/contractor/cart", "c-orders": "/contractor/orders", "c-invoices": "/contractor/invoices", "c-messages": "/contractor/messages", "c-reports": "/contractor/reports", "c-profile": "/contractor/profile", "c-suppliers": "/contractor/suppliers",
  "a-dashboard": "/admin", "a-verification": "/admin/verification", "a-users": "/admin/users", "a-reports": "/admin/reports", "a-profile": "/admin/profile",
};

export const PAGE_TITLES: Record<PageId, string> = {
  "s-dashboard": "Dashboard", "s-inventory": "Inventory Command Center",
  "s-fulfillment": "Fulfillment Hub", "s-invoices": "Invoices & Payments", "s-messages": "Messages", "s-reports": "Reports", "s-ssm": "SSM Verification", "s-profile": "Business Profile", "s-contractors": "My Contractors",
  "c-dashboard": "Dashboard", "c-catalog": "Material Catalog",
  "c-compare": "Compare Materials", "c-cart": "Procurement Checkout", "c-orders": "My Orders", "c-invoices": "Invoices & Payments", "c-messages": "Messages", "c-reports": "Reports", "c-profile": "Profile", "c-suppliers": "My Suppliers",
  "a-dashboard": "Platform Dashboard", "a-verification": "Verification Queue",
  "a-users": "User Management", "a-reports": "Reports", "a-profile": "Profile",
};

// The dashboard address for each role.
export function homePath(role: Role): "/supplier" | "/contractor" | "/admin" {
  return role === "supplier" ? "/supplier" : role === "contractor" ? "/contractor" : "/admin";
}

// Which sidebar page an address belongs to (to highlight it and show its title).
export function pageIdForPath(pathname: string): PageId | undefined {
  return (Object.keys(PAGE_PATHS) as PageId[]).find(id => PAGE_PATHS[id] === pathname);
}

// True when an address is inside that role's part of the site (e.g. /supplier/...).
export function belongsToRole(pathname: string, role: Role): boolean {
  const home = homePath(role);
  return pathname === home || pathname.startsWith(home + "/");
}
