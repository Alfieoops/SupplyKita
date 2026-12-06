import { afterEach, describe, expect, it } from "vitest";
import { signInAs } from "@/test/dbClients";

const U = (n: number) => `00000000-0000-0000-0000-${String(n).padStart(12, "0")}`;
const ADMIN = "admin@supplykita.com";

async function asAdmin() { return signInAs(ADMIN); }

afterEach(async () => {
  const admin = await asAdmin();
  await admin.from("users").update({ status: "Active" }).eq("user_id", U(1));
  await admin.from("suppliers").update({ verify_status: "Pending" }).eq("supplier_id", U(4));
  await admin.from("suppliers").update({ company_name: "Borneo Building Supplies", ssm_number: "198901012345", verify_status: "Verified" }).eq("supplier_id", U(1));
});

describe("cross-account security", () => {
  it("contractor sees only connected suppliers' active materials", async () => {
    // V2: SSM is optional; the demo contractor is connected to Borneo, Premier Timber and KK Hardware (SSM pending).
    const c = await signInAs("contractor@supplykita.com");
    // Ids below 1000 are the seed; other test runs may add approved suppliers' stock above that.
    const { data, error } = await c.from("materials").select("material_id").lt("material_id", 1000).order("material_id");
    expect(error).toBeNull();
    expect(data!.map(m => m.material_id)).toEqual([1, 3, 4, 5, 6, 7, 9]);
  });

  it("supplier cannot update another supplier's material", async () => {
    const s = await signInAs("supplier@supplykita.com");
    const { data } = await s.from("materials").update({ stock_level: 1 }).eq("material_id", 2).select();
    expect(data).toEqual([]);
  });

  it("admin can verify a supplier", async () => {
    const admin = await asAdmin();
    const { data, error } = await admin.from("suppliers").update({ verify_status: "Verified" }).eq("supplier_id", U(4)).select("verify_status");
    expect(error).toBeNull();
    expect(data).toEqual([{ verify_status: "Verified" }]);
  });

  it("contractor cannot read another contractor's projects", async () => {
    const c = await signInAs("contractor2@supplykita.com");
    const { data } = await c.from("projects").select("project_id").eq("contractor_id", U(2));
    expect(data).toEqual([]);
  });

  it("verified supplier cannot change their SSM number", async () => {
    const s = await signInAs("supplier@supplykita.com");
    const { error } = await s.from("suppliers").update({ ssm_number: "999999999999" }).eq("supplier_id", U(1));
    expect(error).not.toBeNull();
  });

  it("renaming a verified company sends it back to review", async () => {
    const s = await signInAs("supplier@supplykita.com");
    const { data, error } = await s.from("suppliers").update({ company_name: "Totally Different Sdn Bhd" }).eq("supplier_id", U(1)).select("verify_status");
    expect(error).toBeNull();
    expect(data).toEqual([{ verify_status: "Pending" }]);
  });

  it("contractor sees only their own seeded orders", async () => {
    const c = await signInAs("contractor@supplykita.com");
    const { data, error } = await c.from("orders").select("order_id").lte("order_id", 1042).order("order_id"); // seeded ids
    expect(error).toBeNull();
    expect(data!.map(o => o.order_id)).toEqual([1033, 1042]);
  });

  it("supplier sees seeded history, payment and rating for their orders", async () => {
    const s = await signInAs("supplier2@supplykita.com");
    const { data } = await s.from("orders").select("order_status, order_status_history(status), payments(status), ratings(score)").eq("order_id", 1036).single();
    expect(data!.order_status).toBe("Delivered");
    expect(data!.order_status_history.map(h => h.status)).toEqual(["Pending", "Processing", "Shipped", "Delivered"]);
    expect(data!.payments.map(p => p.status)).toEqual(["Verified"]);
    expect(data!.ratings).toMatchObject({ score: 5 });
  });

  it("suspended supplier cannot update material", async () => {
    const admin = await asAdmin();
    await admin.from("users").update({ status: "Suspended" }).eq("user_id", U(1));
    const s = await signInAs("supplier@supplykita.com");
    const { data } = await s.from("materials").update({ stock_level: 999 }).eq("material_id", 1).select();
    expect(data).toEqual([]);
  });
});
