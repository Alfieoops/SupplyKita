import { readFileSync } from "node:fs";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "../src/types/database";
import { adminPassword } from "../src/test/adminPassword";

// Browser tests use this to check and tidy the database directly, as a real user would via the API.
const env = Object.fromEntries(
  readFileSync(new URL("../.env.local", import.meta.url), "utf8").split("\n")
    .filter(l => l.includes("=")).map(l => [l.slice(0, l.indexOf("=")).trim(), l.slice(l.indexOf("=") + 1).trim()]),
);

// Supabase rate-limits sign-ins per address, so each worker signs in once per account.
const clients = new Map<string, Promise<SupabaseClient<Database>>>();
export function asUser(email: string, password = email === "admin@supplykita.com" ? adminPassword() : "demo123"): Promise<SupabaseClient<Database>> {
  if (!clients.has(email)) {
    clients.set(email, (async () => {
      const client = createClient<Database>(env.VITE_SUPABASE_URL, env.VITE_SUPABASE_ANON_KEY, { auth: { persistSession: false } });
      const { error } = await client.auth.signInWithPassword({ email, password });
      if (error) { clients.delete(email); throw error; }
      return client;
    })());
  }
  return clients.get(email)!;
}

// A fresh throwaway account (removed by npm run db:clean-tests), for tests that change a user's own details.
let fresh = 0;
export async function signUpTestUser(role: "supplier" | "contractor"): Promise<{ email: string; password: string }> {
  const email = `test+e2e-${role}-${Date.now()}-${fresh++}@test.supplykita.dev`;
  const password = "test-pass-123";
  const client = createClient<Database>(env.VITE_SUPABASE_URL, env.VITE_SUPABASE_ANON_KEY, { auth: { persistSession: false } });
  const { error } = await client.auth.signUp({ email, password, options: { data: { role, username: `E2E ${role}`, company_name: `E2E ${role} Co` } } });
  if (error) throw error;
  return { email, password };
}

// V2 supplier network: links a contractor to a demo supplier (invite, then the supplier accepts).
export async function connectToSupplier(contractorEmail: string, contractorPassword: string, supplierEmail = "supplier@supplykita.com") {
  const contractor = await asUser(contractorEmail, contractorPassword);
  const { data: linkId, error } = await contractor.rpc("invite_supplier", { p_email: supplierEmail });
  if (error) throw error;
  const accepted = await (await asUser(supplierEmail)).rpc("respond_supplier_link", { p_link_id: linkId!, p_accept: true });
  if (accepted.error) throw accepted.error;
}
