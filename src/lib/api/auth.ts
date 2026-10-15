import { supabase } from "@/lib/supabase";

export function friendlyAuthError(message: string): string {
  if (/invalid login credentials/i.test(message)) return "Invalid email or password.";
  if (/already registered/i.test(message)) return "An account with this email already exists.";
  return message;
}

// Returns an error message, or null on success.
export async function signIn(email: string, password: string): Promise<string | null> {
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  return error ? friendlyAuthError(error.message) : null;
}

export interface SignUpData {
  role: "supplier" | "contractor"; name: string; company: string; email: string; password: string; phone?: string;
}

export async function signUp(d: SignUpData): Promise<string | null> {
  const { data, error } = await supabase.auth.signUp({
    email: d.email,
    password: d.password,
    options: { data: { role: d.role, username: d.name, company_name: d.company, phone_number: d.phone ?? "" } },
  });
  if (error) return friendlyAuthError(error.message);
  if (!data.session) return "Check your email to confirm your account, then sign in.";
  return null;
}

// Signs out this browser only. Supabase's default ("global") would also end the account's
// sessions on every other device.
export async function signOut(): Promise<void> {
  await supabase.auth.signOut({ scope: "local" });
}

export async function getSessionUserId(): Promise<string | null> {
  const { data } = await supabase.auth.getSession();
  return data.session?.user.id ?? null;
}

// Calls back with the signed-in user id (or null) whenever the session changes elsewhere,
// e.g. sign-out in another tab or an expired session. Returns an unsubscribe function.
export function onAuthChange(callback: (userId: string | null) => void): () => void {
  const { data } = supabase.auth.onAuthStateChange((_event, session) => callback(session?.user.id ?? null));
  return () => data.subscription.unsubscribe();
}
