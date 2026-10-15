import { describe, expect, it } from "vitest";
import { toMaterial, toUser } from "./mappers";

const baseUser = { user_id: "u-4", username: "Rozita Hassan", email: "s2@x.com", phone_number: "+6088", status: "Active", created_at: "2024-01-01T00:00:00Z" };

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
    expect(u.company).toBe("SupplyKita Sdn Bhd");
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
      supplierRatingCount: 2, supplierPhone: "+6089", supplierSsm: "2001" });
  });

  it("keeps external image URLs and resolves storage paths", () => {
    expect(toMaterial(row as never).image).toBe("https://images.example/rebar.jpg");
    expect(toMaterial({ ...row, image_path: "u-6/a.png" } as never).image).toMatch(/\/storage\/v1\/object\/public\/material-images\/u-6\/a\.png$/);
  });
});
