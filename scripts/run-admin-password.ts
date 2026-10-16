// Runs the admin-password statement through a private temporary file (never a command-line
// argument, so other programs can't read it from the process list). Returns rows changed.
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { adminPassword } from "../src/test/adminPassword";
import { adminPasswordSql } from "./admin-password-sql";

export function runAdminPassword(onlyIfDemo: boolean): number {
  const dir = mkdtempSync(join(tmpdir(), "admin-password-"));
  const file = join(dir, "set.sql");
  try {
    writeFileSync(file, adminPasswordSql(adminPassword(), { onlyIfDemo }).replace(/;$/, " returning 1 as changed;"), { mode: 0o600 });
    const out = execFileSync("npx", ["supabase", "db", "query", "--linked", "-f", file], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
    return (JSON.parse(out).rows as unknown[]).length;
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}
