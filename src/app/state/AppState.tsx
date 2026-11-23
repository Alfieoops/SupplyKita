import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import type { CartItem, Conversation, Material, Order, Project, User } from "@/types/domain";
import { listConversations } from "@/lib/api/messages";
import { getSessionUserId, onAuthChange, signIn, signOut, signUp, type SignUpData } from "@/lib/api/auth";
import { getCurrentUser, listUsers } from "@/lib/api/users";
import { listMaterials } from "@/lib/api/materials";
import { listOrders, rateOrder as rateOrderApi } from "@/lib/api/orders";
import { listProjects } from "@/lib/api/projects";
import { listNotifications, markNotificationsRead, subscribeToNotifications, type AppNotification } from "@/lib/api/notifications";
import { listLinks, type SupplierLink } from "@/lib/api/network";
import { toast } from "sonner";

const SUSPENDED_MESSAGE = "This account has been suspended. Contact support.";

export type LoginResult = { error?: string; user?: User };

// Everything except the cart and compare list comes from Supabase, scoped by Row-Level Security.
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
  refreshOrders(): Promise<void>;   // also recomputes project spend
  rateOrder(orderId: string, rating: number, comment: string): Promise<void>;
  notifications: AppNotification[];
  markRead(ids?: string[]): Promise<void>;
  conversations: Conversation[];
  refreshConversations(): Promise<void>;
  links: SupplierLink[];            // V2 supplier network (contractors and suppliers)
  refreshLinks(): Promise<void>;
}

const AppStateContext = createContext<AppState | null>(null);

// Holds the data shared by every page (signed-in user, users, materials, orders, projects, cart,
// compare list, notifications, chats) and the sign-in / sign-out actions.
export function AppStateProvider({ children }: { children: ReactNode }) {
  const [authReady, setAuthReady] = useState(false);
  const [users, setUsers] = useState<User[]>([]);
  const [materials, setMaterials] = useState<Material[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [compareList, setCompareList] = useState<string[]>([]);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [links, setLinks] = useState<SupplierLink[]>([]);
  const lastUserId = useRef<string | null>(null);

  const currentUser = users.find(u => u.id === currentUserId) ?? null;

  // Reload helpers: fetch the latest copy from the database after a change.
  async function refreshUsers() { setUsers(await listUsers()); }
  async function refreshConversations() { setConversations(await listConversations()); }
  async function refreshMaterials() { setMaterials(await listMaterials()); }
  async function refreshLinks() { setLinks(await listLinks()); }
  async function refreshOrders() {
    const fresh = await listOrders();
    setOrders(fresh);
    setProjects(await listProjects(fresh));
  }

  // Forgets everything about the signed-in user (used on sign-out and on errors).
  function clearSessionState() {
    setCurrentUserId(null); setCart([]); setCompareList([]); setUsers([]); setMaterials([]); setOrders([]); setProjects([]); setNotifications([]); setConversations([]); setLinks([]);
  }

  // Loads everything for a signed-in user. Returns the user, or an error for suspended accounts.
  async function enterSession(): Promise<LoginResult> {
    const me = await getCurrentUser();
    if (!me) return { error: "Your account profile could not be loaded." };
    if (me.status === "Suspended") { await signOut(); clearSessionState(); return { error: SUSPENDED_MESSAGE }; }
    if (lastUserId.current && lastUserId.current !== me.id) { setCart([]); setCompareList([]); }
    lastUserId.current = me.id;
    const [dbUsers, mats, freshOrders] = await Promise.all([listUsers(), listMaterials(), listOrders()]);
    setUsers(dbUsers.some(u => u.id === me.id) ? dbUsers : [me, ...dbUsers]);
    setMaterials(mats);
    setOrders(freshOrders);
    setProjects(await listProjects(freshOrders));
    setNotifications(await listNotifications().catch(() => [])); // the bell is not worth failing sign-in over
    setConversations(me.role === "admin" ? [] : await listConversations().catch(() => []));
    setLinks(me.role === "admin" ? [] : await listLinks().catch(() => []));
    setCurrentUserId(me.id);
    return { user: me };
  }

  // Same as enterSession, but any failure is returned as an error message instead of crashing the page.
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

  // Live notifications: show a toast and reload whatever the event changed.
  useEffect(() => {
    if (!currentUserId) return;
    return subscribeToNotifications(currentUserId, n => {
      setNotifications(prev => (prev.some(p => p.id === n.id) ? prev : [n, ...prev]));
      toast(n.title, { description: n.body });
      const reload = n.type === "stock_low" ? refreshMaterials : n.type.startsWith("ssm_") ? refreshUsers
        : n.type.startsWith("link_") ? () => Promise.all([refreshLinks(), refreshMaterials()]).then(() => {}) : refreshOrders;
      reload().catch(() => {});
      if (n.type === "message_received" || n.type === "order_placed" || n.type.startsWith("quote_")) refreshConversations().catch(() => {});
    });
  }, [currentUserId]); // eslint-disable-line react-hooks/exhaustive-deps

  // Marks notifications as read (all of them, or only the given ones).
  async function markRead(ids?: string[]) {
    const now = new Date().toISOString();
    setNotifications(prev => prev.map(n => (!n.readAt && (!ids || ids.includes(n.id)) ? { ...n, readAt: now } : n)));
    await markNotificationsRead(ids);
  }

  // Sign in, then load the user's data.
  async function login(email: string, password: string): Promise<LoginResult> {
    const error = await signIn(email, password);
    if (error) return { error };
    return enterSessionSafely();
  }

  // Create an account, then load the new user's data.
  async function register(data: SignUpData): Promise<LoginResult> {
    const error = await signUp(data);
    if (error) return { error };
    return enterSessionSafely();
  }

  // Sign out and clear everything.
  async function logout() {
    await signOut();
    clearSessionState();
  }

  // Saves the contractor's star rating for an order, then reloads orders.
  async function rateOrder(orderId: string, rating: number, comment: string) {
    await rateOrderApi(orderId, rating, comment);
    await refreshOrders();
  }

  const value: AppState = {
    authReady, users, setUsers, materials, setMaterials, orders, setOrders, projects, setProjects,
    cart, setCart, compareList, setCompareList, currentUser, login, register, logout,
    refreshUsers, refreshMaterials, refreshOrders, rateOrder, notifications, markRead, conversations, refreshConversations, links, refreshLinks,
  };
  return <AppStateContext.Provider value={value}>{children}</AppStateContext.Provider>;
}

// Lets any page read the shared data and actions.
export function useAppState(): AppState {
  const ctx = useContext(AppStateContext);
  if (!ctx) throw new Error("useAppState must be used inside AppStateProvider");
  return ctx;
}
