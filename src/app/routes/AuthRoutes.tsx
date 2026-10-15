import { useEffect } from "react";
import { useLocation, useNavigate } from "react-router";
import type { User } from "@/types/domain";
import { useAppState } from "@/app/state/AppState";
import { LoginPage } from "@/features/auth/LoginPage";
import { SignupPage } from "@/features/auth/SignupPage";
import { belongsToRole, homePath } from "./paths";

export function LoginRoute() {
  const { users, currentUser, login, logout } = useAppState();
  const navigate = useNavigate();
  const from = (useLocation().state as { from?: string } | null)?.from;

  // Arriving at the login page ends any current session (Sign Out lands here).
  useEffect(() => { if (currentUser) logout(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  function handleLogin(email: string, password: string): string | null {
    const err = login(email, password);
    if (err) return err;
    const role = users.find(u => u.email === email)!.role;
    navigate(from && belongsToRole(from, role) ? from : homePath(role), { replace: true });
    return null;
  }

  return <LoginPage onLogin={handleLogin} onSignup={() => navigate("/signup")} />;
}

export function SignupRoute() {
  const { register } = useAppState();
  const navigate = useNavigate();

  function handleRegister(data: Omit<User, "id" | "status">) {
    const user = register(data);
    navigate(homePath(user.role), { replace: true });
  }

  return <SignupPage onBack={() => navigate("/login")} onRegister={handleRegister} />;
}
