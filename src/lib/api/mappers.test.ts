import { describe, expect, it } from "vitest";
import { toMaterial, toOrder, toProject, toUser } from "./mappers";

const baseUser = { user_id: "u-4", username: "Rozita Hassan", email: "s2@x.com", phone_number: "+6088", status: "Active", created_at: "2024-01-01T00:00:00Z", avatar_path: null };

describe("toUser", () => {
  it("maps a pending supplier", () => {
    const u = toUser({
      ...baseUser, role: "supplier",
      suppliers: { supplier_id: "u-4", company_name: "Sabah Cement Trading", ssm_number: "2005", business_address: "Kota Belud",
        verify_status: "Pending", ssm_submitted_at: "2024-01-10T00:00:00+00:00", category: null,
        ssm_doc_path: "u-4/cert.pdf", ssm_reject_reason: "Blurry", district: "Kota Belud", lat: 6.35, lng: 116.43, flat_delivery_fee: 50 } as never,
    });
    expect(u).toMatchObject({ id: "u-4", name: "Rozita Hassan", company: "Sabah Cement Trading", role: "supplier",
      ssmStatus: "Pending", ssmRegNo: "2005", ssmUploadDate: "2024-01-10", address: "Kota Belud", phone: "+6088",
      ssmDocPath: "u-4/cert.pdf", ssmRejectReason: "Blurry", district: "Kota Belud", lat: 6.35, lng: 116.43, flatDeliveryFee: 50 });
  });

  it("gives admins the platform company name", () => {
    const u = toUser({ ...baseUser, role: "admin", admins: { admin_id: "u-4", full_name: "Nurul" } as never });
    expect(u.company).toBe("SupplyKita");
  });

  it("records when the account was created", () => {
    expect(toUser({ ...baseUser, role: "contractor", contractors: [] as never }).joinedAt).toBe("2024-01-01T00:00:00Z");
  });

  it("reads a contractor's office address", () => {
    const u = toUser({ ...baseUser, role: "contractor", contractors: [{ company_name: "Maju Bina", office_address: "KK" }] as never });
    expect(u).toMatchObject({ company: "Maju Bina", address: "KK" });
  });
});

describe("toMaterial", () => {
  const row = { material_id: 2, supplier_id: "u-6", name: "Steel Rebar 12mm", category: "Steel", unit_price: 28, stock_level: 45,
    uom: "length", min_stock: 100, district: "Sandakan", image_path: "https://images.example/rebar.jpg", is_active: true,
    description: null, grade: null, weight: null, created_at: "", suppliers: { company_name: "Sandakan Steel" } };

  it("computes status and string id", () => {
    expect(toMaterial(row as never)).toMatchObject({ id: "2", qty: 45, unit: "length", price: 28, status: "Low",
      supplier: "Sandakan Steel", supplierId: "u-6", minStock: 100 });
  });

  it("takes supplier details from the directory when the supplier row is hidden", () => {
    const m = toMaterial({ ...row, suppliers: null } as never, {
      supplier_id: "u-6", company_name: "Sandakan Steel (dir)", lat: 5.83, lng: 118.11, avg_rating: 4.5, rating_count: 2,
      phone_number: "+6089", ssm_number: "2001", district: "Sandakan", category: null, flat_delivery_fee: 15,
    } as never);
    expect(m).toMatchObject({ supplier: "Sandakan Steel (dir)", supplierLat: 5.83, supplierLng: 118.11, supplierRating: 4.5,
      supplierRatingCount: 2, supplierPhone: "+6089", supplierSsm: "2001", supplierDeliveryFee: 15 });
  });

  it("keeps external image URLs and resolves storage paths", () => {
    expect(toMaterial(row as never).image).toBe("https://images.example/rebar.jpg");
    expect(toMaterial({ ...row, image_path: "u-6/a.png" } as never).image).toMatch(/\/storage\/v1\/object\/public\/material-images\/u-6\/a\.png$/);
  });
});

describe("toOrder", () => {
  const row = {
    order_id: 1042, procurement_id: 1042, contractor_id: "c", supplier_id: "s", project_id: 101, quote_id: null,
    order_date: "2026-10-15T17:30:00+00:00", total_amount: 2075, order_status: "Shipped", payment_status: "Unpaid",
    payment_method: "Bank Transfer", po_number: "PO-1", invoice_number: "INV-2026-1042", due_date: "2026-10-16",
    delivery_address: "Site", delivery_fee: 15, delivery_date: "2026-10-19", driver_name: "Ali", driver_phone: "012",
    vehicle_no: "SAB 1", eta: null, cancel_reason: null, contractor_company: "Maju Bina", contractor_phone: "088",
    supplier_company: "Borneo", supplier_phone: "089", supplier_ssm_number: "1989", project_name: "Taman",
    order_items: [{ order_item_id: 1, order_id: 1042, material_id: 1, quantity: 100, price_at_purchase: 19.5, subtotal: 1950, material_name: "Cement", uom: "bag" }],
    order_status_history: [
      { status: "Shipped", changed_at: "2026-10-17T00:00:00Z" }, { status: "Pending", changed_at: "2026-10-15T17:30:00Z" },
      { status: "Processing", changed_at: "2026-10-16T00:00:00Z" },
    ],
    payments: [
      { payment_id: 1, status: "Rejected", slip_path: "c/1042/a.pdf", reject_reason: "Wrong amount", created_at: "2026-10-16T00:00:00Z" },
    ],
    ratings: null,
  };

  it("maps an order with its history and payment state", () => {
    const o = toOrder(row as never);
    expect(o).toMatchObject({
      id: "ORD-1042", procurementId: "PR-1042", projectId: "101", contractor: "Maju Bina", supplierName: "Borneo",
      total: 2075, deliveryFee: 15, status: "Shipped", date: "2026-10-16", driverName: "Ali", supplierSsm: "1989",
      paymentSlipPath: "c/1042/a.pdf", paymentRejectReason: "Wrong amount", rated: false,
    });
    expect(o.items[0]).toMatchObject({ name: "Cement", qty: 100, price: 19.5, unit: "bag", materialId: "1" });
    expect(o.history!.map(h => h.status)).toEqual(["Pending", "Processing", "Shipped"]);
  });

  it("maps a rating", () => {
    const o = toOrder({ ...row, ratings: { score: 4, comment: "Good", created_at: "2026-10-18T00:00:00Z" } } as never);
    expect(o).toMatchObject({ rated: true, rating: { score: 4, comment: "Good" } });
  });
});

describe("toProject", () => {
  it("computes spend and order count from non-cancelled orders", () => {
    const orders = [
      { projectId: "101", total: 100, status: "Delivered" }, { projectId: "101", total: 50, status: "Cancelled" },
      { projectId: "102", total: 70, status: "Pending" },
    ] as never;
    const p = toProject({ project_id: 101, contractor_id: "c", project_name: "Taman", site_location: "Km 16", district: "Tuaran",
      lat: 6.1, lng: 116.2, status: "Active", budget: 1000, is_default: false, start_date: null, end_date: null } as never, orders);
    expect(p).toMatchObject({ id: "101", name: "Taman", location: "Km 16", spent: 100, ordersCount: 1, budget: 1000, lat: 6.1, isDefault: false });
  });
});
