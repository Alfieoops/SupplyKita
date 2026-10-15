# Sprint 0: Standalone App and Refactor (Implementation Plan)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Run the SupplyKita prototype outside Figma and split the 2,146-line `App.tsx` into feature files with real URLs, **with no visible change to any screen**.

**Architecture:**
- The Figma-specific build is replaced by plain Vite.
- In-memory state moves from `App()` into an `AppStateProvider` React context. This is a temporary mock store that Sprint 1 replaces with Supabase.
- Pages move into `src/features/<feature>/` and are mounted by `react-router` routes in `src/app/routes/`. Page components keep their current props, so the move is mechanical.

**Tech Stack:** React 18.3, TypeScript, Vite 6.3, Tailwind 4.1, react-router 7.13, Vitest, Playwright, npm (pnpm is not installed).

**Spec:** `docs/superpowers/specs/2026-10-15-supplykita-design.md` (§2 Architecture, §8 Days 1–2)

**Source:** the prototype zip has been unpacked at `$PROTO` (the session scratchpad `proto/` folder). Copy it from there; do not edit it in place.

## Global Constraints
- Nothing visible changes: same colours (`#2C3E50`, `#1a252f`, `#F1C40F`), same copy, same layout, same demo logins (`supplier@` / `contractor@` / `admin@supplykita.com`, `demo123`).
- Tailwind class strings are moved verbatim, never rewritten.
- `src/app/components/ui/*` (shadcn) stays where it is, unmodified.
- One component per file. No file over ~400 lines.
- Remove unused dependencies: `@mui/*`, `@emotion/*`, `react-slick`, `react-dnd`, `react-dnd-html5-backend`, `react-responsive-masonry`, `canvas-confetti`, `react-popper`, `@popperjs/core`. Keep `motion`, `embla-carousel-react` and `next-themes` (the ui folder imports them).
- Commit after every task.

## Review Focus
1. A contractor typing `/admin/users` into the address bar is redirected to `/contractor`, not shown the admin page (Task 6, guard test).
2. Refreshing on a deep link such as `/supplier/inventory` goes to `/login`, and after logging in returns to `/supplier/inventory` (Task 6).
3. Browser Back and Forward move between pages. This was impossible before, because the page lived only in React state (Task 6, smoke test).
4. Cart and compare badge counts in the sidebar and top bar still update after state moves into context (Task 6, smoke test adds to cart from the catalogue).
5. An unknown URL (`/nope`) redirects to the user's home page, or to `/login` when logged out (Task 6).

---

### Task 1: Standalone project

**Files:**
- Create the project root from `$PROTO`, excluding `node_modules`, `.figma/`, `vite.figma.config.ts`, `pnpm-lock.yaml`, `pnpm-workspace.yaml`, `.mise.toml`, `guidelines/`, `AGENTS.md` and `CLAUDE.md`.
- Modify: `package.json` (name `supplykita`; scripts `dev`/`build`/`preview` use plain `vite`; add `test: vitest run`, `e2e: playwright test`, `typecheck: tsc --noEmit`; remove the deps listed in Global Constraints; add devDeps `vitest`, `@playwright/test`).
- Modify: `index.html`: replace the `<!-- figma:* -->` placeholders; lang `en`, title `SupplyKita`; remove the `color-scheme` meta (the app has no dark theme yet).
- Modify: `tsconfig.json`: drop `vite.figma.config.ts` from `include`.
- Modify: `vite.config.ts`: remove the "required for Make" comment.
- Create: `CLAUDE.md` with one paragraph describing the project, plus the commands `npm run dev`, `npm test` and `npm run e2e`.

- [ ] **Step 1:** Copy the files, apply the edits, run `npm install`, then `git init`.
- [ ] **Step 2:** Run `npm run build`. Expected: build succeeds with no errors.
- [ ] **Step 3:** Run `npm run dev` and open `http://localhost:5173`. Expected: the existing login page appears. Quick-login as each role and the dashboard shows.
- [ ] **Step 4:** Commit: `chore: run SupplyKita outside Figma Make`

### Task 2: Domain types, seed data and helpers, with tests

**Files:**
- Create: `src/types/domain.ts`: every type and interface from `App.tsx` lines 24–69, exported unchanged.
- Create: `src/app/state/seed.ts`: `INITIAL_USERS`, `INITIAL_MATERIALS`, `INITIAL_ORDERS`, `INITIAL_PROJECTS`.
- Create: `src/lib/format.ts`: `fmt(n: number): string`.
- Create: `src/lib/stock.ts`: `getStockStatus(qty: number, minStock?: number): StockStatus`.
- Create: `src/features/orders/supplierOrderView.ts`: `getSupplierOrderView(orders: Order[], materials: Material[], supplier: User): Order[]`.
- Test: `src/lib/format.test.ts`, `src/lib/stock.test.ts`, `src/features/orders/supplierOrderView.test.ts`.
- Modify: `src/app/App.tsx`: import from the new files and delete the moved code.

**Interfaces (Produces):** the exact names above. Every later task imports types from `@/types/domain`.

- [ ] **Step 1: Write characterisation tests** that pin the current behaviour:
```ts
expect(fmt(2060)).toBe("RM 2,060.00");
expect(getStockStatus(0, 50)).toBe("Out of stock");
expect(getStockStatus(50, 50)).toBe("Low");     // equal to min counts as Low
expect(getStockStatus(51, 50)).toBe("In stock");
// supplierOrderView, using the seed data:
const u1 = INITIAL_USERS.find(u => u.id === "u1")!;
const v = getSupplierOrderView(INITIAL_ORDERS, INITIAL_MATERIALS, u1);
expect(v.map(o => o.id)).toEqual(["ORD-1042", "ORD-1033"]);
expect(v[0].total).toBeCloseTo(100 * 19.5 + 200 * 0.55);
```
- [ ] **Step 2:** Run `npm test`. Expected: FAIL (modules not found).
- [ ] **Step 3:** Move the code into the new files without changing it.
- [ ] **Step 4:** Run `npm test && npm run typecheck`. Expected: PASS.
- [ ] **Step 5:** Commit: `refactor: extract domain types, seed data and helpers`

### Task 3: Shared components and layout

**Files (each a verbatim move from `App.tsx`):**
- Create: `src/components/badges.tsx`: `OrderStatusBadge`, `StockBadge`, `PaymentStatusBadge`, `SSMBadge`, `DistrictBadge`.
- Create: `src/components/KPICard.tsx`.
- Create: `src/features/orders/RatingModal.tsx`.
- Create: `src/features/invoices/InvoiceModal.tsx`.
- Create: `src/components/layout/Sidebar.tsx`, `TopBar.tsx`, `Layout.tsx`.

- [ ] **Step 1:** Move the components and update the imports in `App.tsx`.
- [ ] **Step 2:** Run `npm run typecheck && npm test && npm run build`. Expected: PASS.
- [ ] **Step 3:** Commit: `refactor: extract shared components and layout`

### Task 4: Feature pages

**Files (each a verbatim move; props unchanged):**

| New file | Component |
|---|---|
| `src/features/auth/LoginPage.tsx` | LoginPage |
| `src/features/auth/SignupPage.tsx` | SignupPage |
| `src/features/dashboard/SupplierDashboard.tsx` | SupplierDashboard |
| `src/features/dashboard/ContractorDashboard.tsx` | ContractorDashboard |
| `src/features/dashboard/AdminDashboard.tsx` | AdminDashboard |
| `src/features/inventory/SupplierInventory.tsx` | SupplierInventory |
| `src/features/orders/SupplierFulfillment.tsx` | SupplierFulfillment |
| `src/features/orders/ContractorOrders.tsx` | ContractorOrders |
| `src/features/catalog/ContractorCatalog.tsx` | ContractorCatalog |
| `src/features/catalog/ContractorCompare.tsx` | ContractorCompare |
| `src/features/cart/ContractorCart.tsx` | ContractorCart |
| `src/features/invoices/InvoicesPage.tsx` | InvoicesPage |
| `src/features/ssm/SupplierSSM.tsx` | SupplierSSM |
| `src/features/ssm/AdminVerification.tsx` | AdminVerification |
| `src/features/profile/SupplierProfile.tsx` | SupplierProfile |
| `src/features/admin/AdminUsers.tsx` | AdminUsers |
| `src/features/reports/AdminReports.tsx` | AdminReports |

Any helper constant that only one page uses moves with that page.

- [ ] **Step 1:** Move the pages. `App.tsx` should now hold only the `App` function and `PAGE_TITLES`.
- [ ] **Step 2:** Run `npm run typecheck && npm test && npm run build`. Expected: PASS. Check with `npm run dev`: every sidebar item still renders for all three roles.
- [ ] **Step 3:** Commit: `refactor: split pages into feature folders`

### Task 5: Mock store context

**Files:**
- Create: `src/app/state/AppState.tsx`.
- Modify: `src/app/App.tsx` (state removed).

**Interfaces (Produces):**
```ts
interface AppState {
  users: User[]; setUsers(u: User[]): void;
  materials: Material[]; setMaterials(m: Material[]): void;
  orders: Order[]; setOrders(o: Order[]): void;
  projects: Project[]; setProjects(p: Project[]): void;
  cart: CartItem[]; setCart(c: CartItem[]): void;
  compareList: string[]; setCompareList(ids: string[]): void;
  currentUser: User | null;              // the "live" user, looked up from users by id
  login(email: string, password: string): string | null;   // returns the error text or null; same messages as today
  logout(): void;                         // also clears cart and compareList
  register(data: Omit<User, "id" | "status">): User;
  rateOrder(orderId: string, rating: number, comment: string): void;
}
export function AppStateProvider(props: { children: React.ReactNode }): JSX.Element;
export function useAppState(): AppState;   // throws if used outside the provider
```

- [ ] **Step 1: Write `src/app/state/AppState.test.tsx`** (render the hook with `@testing-library/react`; add it, plus `jsdom`, as devDeps and set `test.environment = "jsdom"` in `vite.config.ts`):
  - `login("supplier@supplykita.com", "demo123")` returns null and `currentUser.id === "u1"`.
  - A wrong password returns `"Invalid email or password."`.
  - `supplier4@…` returns `"This account has been suspended. Contact support."`.
  - After `setUsers` renames u1, `currentUser.name` reflects the change.
  - `logout()` empties `cart`.
- [ ] **Step 2:** Run `npm test`. Expected: FAIL.
- [ ] **Step 3:** Implement the context by moving `App()`'s `useState` calls and handlers into it. Navigation is not part of the store.
- [ ] **Step 4:** Run `npm test`. Expected: PASS.
- [ ] **Step 5:** Commit: `refactor: move app state into AppStateProvider`

### Task 6: Routing, guards and end-to-end smoke test

**Files:**
- Create: `src/app/routes/paths.ts`.
- Create: `src/app/routes/RequireRole.tsx`.
- Create: `src/app/routes/SupplierRoutes.tsx`, `ContractorRoutes.tsx`, `AdminRoutes.tsx`. These are small wrappers that read `useAppState()` and render the existing page with its existing props.
- Create: `src/app/router.tsx`.
- Modify: `src/app/App.tsx`: becomes `<AppStateProvider><RouterProvider/></AppStateProvider>` plus the rating modal.
- Modify: `Sidebar.tsx`: active item comes from the current URL; the verification badge counts `users` from context instead of the static `INITIAL_USERS` (a bug fix; the only intended change).
- Modify: `TopBar.tsx`, `LoginPage.tsx`, `SignupPage.tsx` to navigate via routes.
- Create: `playwright.config.ts` (webServer `npm run dev`, Chromium only), `e2e/smoke.spec.ts`.

**Interfaces (Produces):**
```ts
type PageId = "s-dashboard" | "s-inventory" | "s-fulfillment" | "s-invoices" | "s-ssm" | "s-profile"
  | "c-dashboard" | "c-catalog" | "c-compare" | "c-cart" | "c-orders" | "c-invoices"
  | "a-dashboard" | "a-verification" | "a-users" | "a-reports";
const PAGE_PATHS: Record<PageId, string>;   // values below
function usePageNav(): (id: PageId) => void; // pages keep calling setPage(id) unchanged
function homePath(role: Role): "/supplier" | "/contractor" | "/admin";
```

**`PAGE_PATHS` values:**
- **Supplier:**
  - `s-dashboard` → `/supplier`
  - `s-inventory` → `/supplier/inventory`
  - `s-fulfillment` → `/supplier/fulfillment`
  - `s-invoices` → `/supplier/invoices`
  - `s-ssm` → `/supplier/ssm`
  - `s-profile` → `/supplier/profile`
- **Contractor:**
  - `c-dashboard` → `/contractor`
  - `c-catalog` → `/contractor/catalog`
  - `c-compare` → `/contractor/compare`
  - `c-cart` → `/contractor/cart`
  - `c-orders` → `/contractor/orders`
  - `c-invoices` → `/contractor/invoices`
- **Admin:**
  - `a-dashboard` → `/admin`
  - `a-verification` → `/admin/verification`
  - `a-users` → `/admin/users`
  - `a-reports` → `/admin/reports`
- **Other routes:** `/login`, `/signup`. Use `PAGE_TITLES` for the page title.

**Guard rules (`RequireRole role=…`):**
- Not logged in → `/login`, passing the original path in `state.from`. After login, go to `from` if it belongs to that role, otherwise to `homePath(role)`.
- Wrong role → `homePath(currentUser.role)`.
- `*` → home or `/login`.

- [ ] **Step 1: Write `e2e/smoke.spec.ts`** with these tests:
  - `each role can open every page`: quick-login as each role, click every sidebar item, assert the `h1` text equals `PAGE_TITLES[id]` and the URL equals `PAGE_PATHS[id]`.
  - `contractor cannot open admin pages`: go to `/admin/users`, expect the URL to be `/contractor`.
  - `deep link survives login`: go to `/supplier/inventory` → expect `/login`, log in as supplier → expect `/supplier/inventory`.
  - `back button works`: contractor visits catalog then cart, `page.goBack()` → `/contractor/catalog`.
  - `cart badge updates`: add a material to the cart in the catalogue, expect the sidebar Cart badge to show `1`.
  - `unknown route`: logged out, `/nope` → `/login`.
- [ ] **Step 2:** Run `npx playwright install chromium && npm run e2e`. Expected: FAIL.
- [ ] **Step 3:** Implement the routes, guard, `usePageNav`, and the Sidebar, TopBar and auth changes.
- [ ] **Step 4:** Run `npm run typecheck && npm test && npm run e2e`. Expected: all PASS.
- [ ] **Step 5:** Commit: `feat: real URLs with role guards`

### Task 7: Checkpoint with user
- [ ] Start the dev server in the Browser pane, walk through each role, and send screenshots. **Wait for the user to confirm the screens look identical before Sprint 1.**
