import { createContext, useContext, useState, type ReactNode } from "react";
import type { CartItem, Material, Order, Project, User } from "@/types/domain";
import { INITIAL_MATERIALS, INITIAL_ORDERS, INITIAL_PROJECTS, INITIAL_USERS } from "./seed";

// In-memory mock store. Sprint 1 replaces this with Supabase.
export interface AppState {
  users: User[]; setUsers(u: User[]): void;
  materials: Material[]; setMaterials(m: Material[]): void;
  orders: Order[]; setOrders(o: Order[]): void;
  projects: Project[]; setProjects(p: Project[]): void;
  cart: CartItem[]; setCart(c: CartItem[]): void;
  compareList: string[]; setCompareList(ids: string[]): void;
  currentUser: User | null;
  login(email: string, password: string): string | null;
  logout(): void;
  register(data: Omit<User, "id" | "status">): User;
  rateOrder(orderId: string, rating: number, comment: string): void;
}

const AppStateContext = createContext<AppState | null>(null);

export function AppStateProvider({ children }: { children: ReactNode }) {
  const [users, setUsers] = useState<User[]>(INITIAL_USERS);
  const [materials, setMaterials] = useState<Material[]>(INITIAL_MATERIALS);
  const [orders, setOrders] = useState<Order[]>(INITIAL_ORDERS);
  const [projects, setProjects] = useState<Project[]>(INITIAL_PROJECTS);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [compareList, setCompareList] = useState<string[]>([]);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);

  const currentUser = users.find(u => u.id === currentUserId) ?? null;

  function login(email: string, password: string): string | null {
    const u = users.find(u => u.email === email && u.password === password);
    if (!u) return "Invalid email or password.";
    if (u.status === "Suspended") return "This account has been suspended. Contact support.";
    if (u.id !== currentUserId) { setCart([]); setCompareList([]); }
    setCurrentUserId(u.id);
    return null;
  }

  function logout() { setCurrentUserId(null); setCart([]); setCompareList([]); }

  function register(data: Omit<User, "id" | "status">): User {
    const newUser: User = { ...data, id: "u" + Date.now(), status: "Active" };
    setUsers(prev => [...prev, newUser]);
    setCurrentUserId(newUser.id);
    return newUser;
  }

  function rateOrder(orderId: string, _rating: number, _comment: string) {
    setOrders(prev => prev.map(o => o.id === orderId ? { ...o, rated: true } : o));
  }

  const value: AppState = {
    users, setUsers, materials, setMaterials, orders, setOrders, projects, setProjects,
    cart, setCart, compareList, setCompareList, currentUser, login, logout, register, rateOrder,
  };
  return <AppStateContext.Provider value={value}>{children}</AppStateContext.Provider>;
}

export function useAppState(): AppState {
  const ctx = useContext(AppStateContext);
  if (!ctx) throw new Error("useAppState must be used inside AppStateProvider");
  return ctx;
}
