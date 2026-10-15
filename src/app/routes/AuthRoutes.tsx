import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router";
import type { SignUpData } from "@/lib/api/auth";
import { useAppState } from "@/app/state/AppState";
import { LoginPage } from "@/features/auth/LoginPage";
import { SignupPage } from "@/features/auth/SignupPage";
import { belongsToRole, homePath } from "./paths";

export function LoginRoute() {
  const { currentUser, login, logout } = useAppState();
  const navigate = useNavigate();
  const from = (useLocation().state as { from?: string } | null)?.from;

  // Arriving at the login page ends any current session (Sign Out lands here). The form
  // stays hidden until sign-out finishes, so a quick re-login can't be undone by it.
  const [signingOut, setSigningOut] = useState(currentUser !== null);
  useEffect(() => {
    if (currentUser) logout().finally(() => setSigningOut(false));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  async function handleLogin(email: string, password: string): Promise<string | null> {
    const { error, user } = await login(email, password);
    if (error || !user) return error ?? "Sign-in failed.";
    navigate(from && belongsToRole(from, user.role) ? from : homePath(user.role), { replace: true });
    return null;
  }

  if (signingOut) return null;
  return <LoginPage onLogin={handleLogin} onSignup={() => navigate("/signup")} />;
}

export function SignupRoute() {
  const { register } = useAppState();
  const navigate = useNavigate();

  async function handleRegister(data: SignUpData): Promise<string | null> {
    const { error, user } = await register(data);
    if (error || !user) return error ?? "Sign-up failed.";
    navigate(homePath(user.role), { replace: true });
    return null;
  }

  return <SignupPage onBack={() => navigate("/login")} onRegister={handleRegister} />;
}
