import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { INITIAL_USERS } from "../src/app/state/seed";

// The evaluation script tells participants Borneo Building Supplies opens 8am–5pm, Monday to Saturday,
// so a demo reset (npm run db:seed) must put those hours back.
const seed = readFileSync("supabase/seed.sql", "utf8");
const BORNEO = "00000000-0000-0000-0000-000000000001";

describe("seeded opening hours", () => {
  it("gives Borneo Building Supplies 08:00–17:00 on Saturday and closes it on Sunday", () => {
    expect(seed).toContain(`insert into public.supplier_hours (supplier_id, weekday, opens_at, closes_at, is_closed) values ('${BORNEO}', 6, '08:00', '17:00', false)`);
    expect(seed).toContain(`('${BORNEO}', 0, null, null, true)`);
  });

  it("gives every demo supplier a full week of hours, replacing what is there", () => {
    for (const s of INITIAL_USERS.filter(u => u.role === "supplier")) {
      expect(seed.match(new RegExp(`values \\('${s.id}', [0-6],`, "g"))?.length, s.company).toBe(7);
    }
    expect(seed).toMatch(/on conflict \(supplier_id, weekday\) do update set opens_at = excluded\.opens_at/);
  });
});
