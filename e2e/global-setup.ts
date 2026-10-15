import { execSync } from "node:child_process";

// Every run starts and ends from the same demo data. Whole-database resets happen only here,
// never inside a test, because the tests share one live Supabase project.
export default function globalSetup() {
  execSync("npm run db:clean-tests && npm run db:seed", { stdio: "inherit" });
  return () => { execSync("npm run db:clean-tests && npm run db:seed", { stdio: "inherit" }); };
}
