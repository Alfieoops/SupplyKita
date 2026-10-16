// Sets the demo admin's password from ADMIN_PASSWORD (.env.local) after seeding. Kept out of
// supabase/seed.sql, which is committed: the password is never written to a tracked file.
// The statement goes through a private temporary file (removed straight after), not a command-line
// argument, so other programs can't read it from the process list.
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { adminPassword } from "../src/test/adminPassword";
import { adminPasswordSql } from "./admin-password-sql";

const dir = mkdtempSync(join(tmpdir(), "admin-password-"));
const file = join(dir, "set.sql");
try {
  writeFileSync(file, adminPasswordSql(adminPassword()), { mode: 0o600 });
  execFileSync("npx", ["supabase", "db", "query", "--linked", "-f", file], { stdio: "ignore" });
} finally {
  rmSync(dir, { recursive: true, force: true });
}
console.log(process.env.ADMIN_PASSWORD ? "Admin password set from .env.local" : "Admin password set to the demo default (ADMIN_PASSWORD is not set)");
