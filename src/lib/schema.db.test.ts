import { beforeAll, describe, expect, it } from "vitest";
import { newClient, signUpFresh } from "@/test/dbClients";

const validMaterial = (supplierId: string) => ({
  supplier_id: supplierId, name: "Test Cement", category: "Cement", unit_price: 10, stock_level: 5, uom: "bag",
});

// Supabase rate-limits sign-ups, so the file shares one fresh supplier and contractor.
let supplier: Awaited<ReturnType<typeof signUpFresh>>;
let contractor: Awaited<ReturnType<typeof signUpFresh>>;
beforeAll(async () => {
  supplier = await signUpFresh("supplier");
  contractor = await signUpFresh("contractor");
});

describe("core schema and security", () => {
  it("nobody can make themselves an admin at sign-up", async () => {
    const { data, error } = await newClient().auth.signUp({
      email: `test+admin-${Date.now()}@test.supplykita.dev`, password: "test-pass-123",
      options: { data: { role: "admin", username: "Sneaky" } },
    });
    expect(error).not.toBeNull();
    expect(data.session).toBeNull();
  });

  it("anon cannot read users", async () => {
    const { data } = await newClient().from("users").select("user_id");
    expect(data ?? []).toHaveLength(0);
  });

  it("new contractor gets a default project", async () => {
    const { data, error } = await contractor.client.from("projects").select("project_name, is_default");
    expect(error).toBeNull();
    expect(data).toEqual([{ project_name: "General / Head Office", is_default: true }]);
  });

  it("new supplier starts Not Submitted", async () => {
    const { client, userId } = supplier;
    const { data } = await client.from("suppliers").select("verify_status").eq("supplier_id", userId).single();
    expect(data?.verify_status).toBe("Not Submitted");
  });

  it("supplier cannot verify itself", async () => {
    const { client, userId } = supplier;
    const { error } = await client.from("suppliers").update({ verify_status: "Verified" }).eq("supplier_id", userId);
    expect(error).not.toBeNull();
  });

  it("negative stock is refused", async () => {
    const { client, userId } = supplier;
    const { error } = await client.from("materials").insert({ ...validMaterial(userId), stock_level: -1 });
    expect(error?.code).toBe("23514");
  });

  it("zero price is refused", async () => {
    const { client, userId } = supplier;
    const { error } = await client.from("materials").insert({ ...validMaterial(userId), unit_price: 0 });
    expect(error?.code).toBe("23514");
  });

  it("unverified supplier's material is hidden from a new contractor", async () => {
    const { data: m, error } = await supplier.client.from("materials").insert(validMaterial(supplier.userId)).select("material_id").single();
    expect(error).toBeNull();
    const { data } = await contractor.client.from("materials").select("material_id").eq("material_id", m!.material_id);
    expect(data).toHaveLength(0);
  });

  it("ssm bucket rejects a 6 MB file", async () => {
    const { client, userId } = supplier;
    const big = new Blob([new Uint8Array(6 * 1024 * 1024)], { type: "application/pdf" });
    const { error } = await client.storage.from("ssm-docs").upload(`${userId}/big.pdf`, big, { contentType: "application/pdf" });
    expect(error).not.toBeNull();
  });

  it("ssm bucket rejects text/plain", async () => {
    const { client, userId } = supplier;
    const txt = new Blob(["hello"], { type: "text/plain" });
    const { error } = await client.storage.from("ssm-docs").upload(`${userId}/note.txt`, txt, { contentType: "text/plain" });
    expect(error).not.toBeNull();
  });
});
