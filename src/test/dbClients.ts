import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";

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

export async function signInAs(email: string, password = "demo123") {
  const client = newClient();
  const { error } = await client.auth.signInWithPassword({ email, password });
  if (error) throw error;
  return client;
}
