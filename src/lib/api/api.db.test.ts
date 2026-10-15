import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { supabase } from "@/lib/supabase";
import { createMaterial, deleteMaterial, listMaterials, uploadMaterialImage } from "./materials";
import { ApiError } from "./errors";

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

  it("rejects an oversize photo before uploading", async () => {
    const big = new File([new Uint8Array(3 * 1024 * 1024)], "big.png", { type: "image/png" });
    await expect(uploadMaterialImage(big)).rejects.toBeInstanceOf(ApiError);
  });
});
