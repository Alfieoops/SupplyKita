import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";
import { adminPassword } from "./adminPassword";

// Each test identity gets its own client so sessions never leak between them.
export function newClient(): SupabaseClient<Database> {
  return createClient<Database>(import.meta.env.VITE_SUPABASE_URL, import.meta.env.VITE_SUPABASE_ANON_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

let counter = 0;
export async function signUpFresh(role: "supplier" | "contractor") {
  const client = newClient();
  const email = `test+${role}-${Date.now()}-${counter++}@test.supplykita.dev`;
  const { data, error } = await client.auth.signUp({
    email,
    password: "test-pass-123",
    options: { data: { role, username: `Test ${role}`, company_name: `Test ${role} Co` } },
  });
  if (error) throw error;
  if (!data.session) throw new Error("No session after sign-up: is 'Confirm email' turned off?");
  return { client, userId: data.user!.id, email };
}

// Supabase rate-limits sign-ins, so each demo account signs in once per test file.
const signedIn = new Map<string, Promise<SupabaseClient<Database>>>();
export function signInAs(email: string, password = email === "admin@supplykita.com" ? adminPassword() : "demo123"): Promise<SupabaseClient<Database>> {
  if (!signedIn.has(email)) {
    signedIn.set(email, (async () => {
      const client = newClient();
      const { error } = await client.auth.signInWithPassword({ email, password });
      if (error) { signedIn.delete(email); throw error; }
      return client;
    })());
  }
  return signedIn.get(email)!;
}
