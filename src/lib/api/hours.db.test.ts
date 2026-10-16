import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { supabase } from "@/lib/supabase";
import { DEFAULT_HOURS } from "@/lib/hours";
import { getHours, saveHours } from "./hours";
import { SUPPLIER_HOURS } from "@/app/state/seed";

const U1 = "00000000-0000-0000-0000-000000000001";
beforeAll(async () => {
  const { error } = await supabase.auth.signInWithPassword({ email: "supplier@supplykita.com", password: "demo123" });
  if (error) throw error;
});
// Put back the seeded week (the evaluation relies on Borneo opening until 5pm on Saturday).
afterAll(async () => { await saveHours(SUPPLIER_HOURS[U1]); await supabase.auth.signOut(); });

describe("hours API", () => {
  it("returns the default week when nothing is saved", async () => {
    await supabase.from("supplier_hours").delete().eq("supplier_id", U1);
    expect(await getHours(U1)).toEqual(DEFAULT_HOURS);
  });

  it("saves and reloads a week", async () => {
    const week = DEFAULT_HOURS.map(h => h.weekday === 6 ? { ...h, isClosed: true, opensAt: null, closesAt: null } : h);
    await saveHours(week);
    expect(await getHours(U1)).toEqual(week);
  });

  it("refuses a day that closes before it opens", async () => {
    const bad = DEFAULT_HOURS.map(h => h.weekday === 1 ? { ...h, opensAt: "17:00", closesAt: "08:00" } : h);
    await expect(saveHours(bad)).rejects.toThrow();
  });
});
