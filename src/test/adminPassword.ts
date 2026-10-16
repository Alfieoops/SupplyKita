import { existsSync } from "node:fs";

// The demo admin's password: ADMIN_PASSWORD from .env.local (git-ignored), or "demo123" on a fresh clone.
// Shared by the seed script, the database tests and the browser tests (all run in Node).
export function adminPassword(): string {
  if (!process.env.ADMIN_PASSWORD && existsSync(".env.local")) process.loadEnvFile(".env.local");
  return process.env.ADMIN_PASSWORD || "demo123";
}
