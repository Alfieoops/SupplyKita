import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import type { CartItem, Material, Order, Project, User } from "@/types/domain";
import { getSessionUserId, onAuthChange, signIn, signOut, signUp, type SignUpData } from "@/lib/api/auth";
import { getCurrentUser, listUsers } from "@/lib/api/users";
import { listMaterials } from "@/lib/api/materials";
import { INITIAL_ORDERS, INITIAL_PROJECTS, INITIAL_USERS } from "./seed";

const SUSPENDED_MESSAGE = "This account has been suspended. Contact support.";

export type LoginResult = { error?: string; user?: User };

// Users and materials come from Supabase. Orders, projects and cart are still in memory
// until Sprint 2; they reference the same fixed ids as the database seed.
export interface AppState {
  authReady: boolean;
  users: User[]; setUsers(u: User[]): void;
  materials: Material[]; setMaterials(m: Material[]): void;
  orders: Order[]; setOrders(o: Order[]): void;
  projects: Project[]; setProjects(p: Project[]): void;
  cart: CartItem[]; setCart(c: CartItem[]): void;
  compareList: string[]; setCompareList(ids: string[]): void;
  currentUser: User | null;
  login(email: string, password: string): Promise<LoginResult>;
  register(data: SignUpData): Promise<LoginResult>;
  logout(): Promise<void>;
  refreshUsers(): Promise<void>;
  refreshMaterials(): Promise<void>;
  rateOrder(orderId: string, rating: number, comment: string): void;
}

const AppStateContext = createContext<AppState | null>(null);

// Interim (Sprint 1): RLS hides other people's user rows, but the still-mock invoice and
// cart pages need supplier details. Seed rows fill only the ids the database didn't return.
function withSeedFallback(dbUsers: User[]): User[] {
  const known = new Set(dbUsers.map(u => u.id));
  return [...dbUsers, ...INITIAL_USERS.filter(u => !known.has(u.id))];
}

export function AppStateProvider({ children }: { children: ReactNode }) {
  const [authReady, setAuthReady] = useState(false);
  const [users, setUsers] = useState<User[]>([]);
  const [materials, setMaterials] = useState<Material[]>([]);
  const [orders, setOrders] = useState<Order[]>(INITIAL_ORDERS);
  const [projects, setProjects] = useState<Project[]>(INITIAL_PROJECTS);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [compareList, setCompareList] = useState<string[]>([]);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const lastUserId = useRef<string | null>(null);

  const currentUser = users.find(u => u.id === currentUserId) ?? null;

  async function refreshUsers() { setUsers(withSeedFallback(await listUsers())); }
  async function refreshMaterials() { setMaterials(await listMaterials()); }

  function clearSessionState() {
    setCurrentUserId(null); setCart([]); setCompareList([]); setUsers([]); setMaterials([]);
  }

  // Loads everything for a signed-in user. Returns the user, or an error for suspended accounts.
  async function enterSession(): Promise<LoginResult> {
    const me = await getCurrentUser();
    if (!me) return { error: "Your account profile could not be loaded." };
    if (me.status === "Suspended") { await signOut(); clearSessionState(); return { error: SUSPENDED_MESSAGE }; }
    if (lastUserId.current && lastUserId.current !== me.id) { setCart([]); setCompareList([]); }
    lastUserId.current = me.id;
    const [dbUsers, mats] = await Promise.all([listUsers(), listMaterials()]);
    setUsers(withSeedFallback(dbUsers.some(u => u.id === me.id) ? dbUsers : [me, ...dbUsers]));
    setMaterials(mats);
    setCurrentUserId(me.id);
    return { user: me };
  }

  async function enterSessionSafely(): Promise<LoginResult> {
    try {
      return await enterSession();
    } catch (e) {
      clearSessionState();
      return { error: e instanceof Error ? e.message : "Something went wrong while signing in." };
    }
  }

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        if (await getSessionUserId()) await enterSessionSafely();
      } finally {
        if (!cancelled) setAuthReady(true);
      }
    })();
    const unsubscribe = onAuthChange(userId => { if (!userId) clearSessionState(); });
    return () => { cancelled = true; unsubscribe(); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  async function login(email: string, password: string): Promise<LoginResult> {
    const error = await signIn(email, password);
    if (error) return { error };
    return enterSessionSafely();
  }

  async function register(data: SignUpData): Promise<LoginResult> {
    const error = await signUp(data);
    if (error) return { error };
    return enterSessionSafely();
  }

  async function logout() {
    await signOut();
    clearSessionState();
  }

  function rateOrder(orderId: string, _rating: number, _comment: string) {
    setOrders(prev => prev.map(o => o.id === orderId ? { ...o, rated: true } : o));
  }

  const value: AppState = {
    authReady, users, setUsers, materials, setMaterials, orders, setOrders, projects, setProjects,
    cart, setCart, compareList, setCompareList, currentUser, login, register, logout,
    refreshUsers, refreshMaterials, rateOrder,
  };
  return <AppStateContext.Provider value={value}>{children}</AppStateContext.Provider>;
}

export function useAppState(): AppState {
  const ctx = useContext(AppStateContext);
  if (!ctx) throw new Error("useAppState must be used inside AppStateProvider");
  return ctx;
}
