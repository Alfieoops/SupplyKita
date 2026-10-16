// Sets the demo admin's password from ADMIN_PASSWORD (.env.local) after seeding. Kept out of
// supabase/seed.sql, which is committed: the password is never written to a file.
import { execFileSync } from "node:child_process";
import { adminPassword } from "../src/test/adminPassword";

const literal = `'${adminPassword().replace(/'/g, "''")}'`;
execFileSync("npx", ["supabase", "db", "query", "--linked",
  `update auth.users set encrypted_password = extensions.crypt(${literal}, extensions.gen_salt('bf')) where email = 'admin@supplykita.com'`],
  { stdio: "ignore" });
console.log(process.env.ADMIN_PASSWORD ? "Admin password set from .env.local" : "Admin password set to the demo default (ADMIN_PASSWORD is not set)");
