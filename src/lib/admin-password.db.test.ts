import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { newClient, signUpFresh } from "@/test/dbClients";
import { adminPasswordSql } from "../../scripts/admin-password-sql";

// The demo reset sets the admin password only while it is still demo123; a password changed
// in the app must survive npm run db:seed. Checked on a test account so the real admin is untouched.
function run(sql: string) {
  const dir = mkdtempSync(join(tmpdir(), "pw-test-"));
  try {
    writeFileSync(join(dir, "q.sql"), sql);
    execFileSync("npx", ["supabase", "db", "query", "--linked", "-f", join(dir, "q.sql")], { stdio: "ignore" });
  } finally { rmSync(dir, { recursive: true, force: true }); }
}
const signsIn = async (email: string, password: string) => !(await newClient().auth.signInWithPassword({ email, password })).error;

describe("demo reset and a changed password", () => {
  it("leaves a password that is no longer demo123 alone", async () => {
    const { email } = await signUpFresh("contractor"); // password test-pass-123
    run(adminPasswordSql("other-pass-999", { email, onlyIfDemo: true }));
    expect(await signsIn(email, "test-pass-123")).toBe(true);
    expect(await signsIn(email, "other-pass-999")).toBe(false);
  });

  it("does set it while it is still demo123", async () => {
    const { email } = await signUpFresh("contractor");
    run(adminPasswordSql("demo123", { email }));
    run(adminPasswordSql("other-pass-999", { email, onlyIfDemo: true }));
    expect(await signsIn(email, "other-pass-999")).toBe(true);
  });
});
