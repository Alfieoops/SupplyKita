import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { supabase } from "@/lib/supabase";
import { createMaterial, deleteMaterial, listMaterials, uploadMaterialImage } from "./materials";
import { ApiError } from "./errors";
import { setUserStatus, updateSupplierProfile } from "./users";

beforeAll(async () => {
  const { error } = await supabase.auth.signInWithPassword({ email: "supplier@supplykita.com", password: "demo123" });
  if (error) throw error;
});
afterAll(() => supabase.auth.signOut());

describe("materials API", () => {
  it("lists the supplier's materials with domain fields", async () => {
    const cement = (await listMaterials()).find(m => m.name === "Portland Cement 50kg");
    expect(cement).toMatchObject({ id: "1", price: 19.5, supplier: "Borneo Building Supplies" });
  });

  it("creates and deletes a material", async () => {
    const m = await createMaterial({ name: "API Test Sand", category: "Aggregate", price: 12.5, qty: 3, unit: "tonne", minStock: 5 });
    expect(m).toMatchObject({ name: "API Test Sand", status: "Low", price: 12.5 });
    await deleteMaterial(m.id);
    expect((await listMaterials()).some(x => x.id === m.id)).toBe(false);
  });

  it("reports a delete that the security rules blocked", async () => {
    await expect(deleteMaterial("2")).rejects.toBeInstanceOf(ApiError); // material 2 belongs to another supplier
  });

  it("reports a status change the caller isn't allowed to make", async () => {
    await expect(setUserStatus("00000000-0000-0000-0000-000000000002", "Suspended")).rejects.toBeInstanceOf(ApiError);
  });

  it("reports a profile save for someone else", async () => {
    await expect(updateSupplierProfile("00000000-0000-0000-0000-000000000007", { company: "Hijacked" })).rejects.toBeInstanceOf(ApiError);
  });

  it("rejects an oversize photo before uploading", async () => {
    const big = new File([new Uint8Array(3 * 1024 * 1024)], "big.png", { type: "image/png" });
    await expect(uploadMaterialImage(big)).rejects.toBeInstanceOf(ApiError);
  });
});
