import { describe, expect, it } from "vitest";
import { supabase } from "./supabase";

describe("supabase client", () => {
  it("reaches the project with the anon key", async () => {
    expect(import.meta.env.VITE_SUPABASE_URL).toMatch(/^https:\/\/.+\.supabase\.co$/);
    const { error } = await supabase.auth.getSession();
    expect(error).toBeNull();
  });
});
