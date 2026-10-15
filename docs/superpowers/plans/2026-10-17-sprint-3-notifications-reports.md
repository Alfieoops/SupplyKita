# Sprint 3: Notifications and Reports (Implementation Plan)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:**
- **Notifications (Notification Module, report Table 1.2):** a live notification bell for every order, payment, stock and SSM event.
- **Reports (Reporting Module, report Table 1.2):** real reports for admin, supplier and contractor, with a date range, CSV export and print-to-PDF.
- **No invented figures left:** the hardcoded dashboard and login-page numbers are replaced by calculated ones.
- **Checkpoint:** *the numbers match what you just did.*

**Architecture:**
- **Notifications:**
  - Database triggers write rows into `notifications`, so no screen can forget to send one.
  - The client reads its own rows (RLS) and subscribes to inserts through Supabase Realtime, which respects RLS.
- **Reports:**
  - Figures come from `security definer` SQL functions that return one `jsonb` document per report. Each checks the caller's role.
  - The browser draws charts (recharts, already installed), builds the CSV, and prints with a print stylesheet.

**Tech Stack:** as Sprints 1–2. Toasts use `sonner` (already installed). **Load the `dataviz` skill before writing any chart code (Tasks 5–6).**

**Spec:** `docs/superpowers/specs/2026-10-15-supplykita-design.md`: §4 Notifications, §5 Reports, §8 days 11–13.

## Global Constraints
- **Notification `type` values (exact):**
  - `order_placed`, `order_accepted`, `order_shipped`, `order_delivered`, `order_cancelled`
  - `slip_uploaded`, `payment_verified`, `slip_rejected`
  - `rating_received`, `stock_low`
  - `ssm_submitted`, `ssm_verified`, `ssm_rejected`
  - Sprint 4 adds the quote and message types.
- **Who is notified:**

| Event | Recipient | Title (exact) |
|---|---|---|
| order inserted | supplier | `New order ORD-<id>` |
| status → Processing | contractor | `Order ORD-<id> accepted` |
| status → Shipped | contractor | `Order ORD-<id> is on the way` |
| status → Delivered | supplier | `Order ORD-<id> delivered` |
| status → Cancelled | the other party | `Order ORD-<id> cancelled` |
| payment → Pending verification | supplier | `Payment slip for ORD-<id>` |
| payment Pending verification → Paid | contractor | `Payment for ORD-<id> verified` |
| payment Pending verification → Unpaid | contractor | `Payment slip for ORD-<id> rejected` |
| rating inserted | supplier | `New <score>★ review` |
| stock crosses to ≤ min_stock | supplier | `Low stock: <material name>` |
| verify_status → Pending | every active admin | `SSM submitted: <company>` |
| verify_status → Verified / Rejected | supplier | `SSM verified` / `SSM rejected` |

- **`body`:** one human sentence (e.g. the driver and vehicle when shipped, the reason when cancelled or rejected).
- **`link`:** an app path. Order links carry `?order=ORD-<id>`, and the Fulfillment Hub and My Orders open that order.
- **Counted revenue/spend** = orders in `Processing`, `Shipped` or `Delivered` (same rule as the Sprint 2 dashboard). Months and date ranges use Asia/Kuching.
- **Hours to accept / deliver:** from `order_status_history` (Pending → Processing; Pending → Delivered), averaged in hours to 1 decimal place. `null` when there is no data, never `0`.
- **On-time delivery rate:** Delivered orders whose Delivered timestamp (Malaysia date) ≤ `delivery_date`, divided by Delivered orders that have a `delivery_date`. `null` when the denominator is 0.
- **Login-page statistics** come from `public_stats()`, the only report callable without signing in. It returns counts only, no names.
- **CSV:** UTF-8 with BOM (so Excel opens Malay/Chinese names correctly), comma-separated, RFC 4180 quoting, filename `supplykita-<report>-<from>-to-<to>.csv`.
- **Print:** `@media print` hides the sidebar, top bar and buttons. Reports print on A4 portrait.
- **Test data:** test orders use `E2E-` PO numbers; tests restore the seed (`npm run db:seed`) when they change demo data.
- Commit after every task.

## Review Focus
1. **Notification privacy:** a user can only read and mark their own notifications. Realtime never delivers another user's row. *(Task 1 test `others cannot read my notifications`; Task 4 e2e uses two users.)*
2. **No notification storms:**
   - Low stock fires only when stock *crosses* the threshold, not on every later update while it stays low.
   - Re-running `db:seed` must not spam notifications. *(Task 1 tests `low stock fires once` and `seeding is silent`: count notifications, run the seed SQL, count again.)*
3. **Report access:** a supplier calling `report_admin`, or a contractor calling `report_supplier`, is refused. Supplier figures include only their own orders. *(Task 2 tests.)*
4. **Empty and tiny data:** a new supplier with no orders sees zeros and "—", not NaN or crashes; charts render with no data. *(Task 2 test `new supplier report is empty but valid`; Task 6 e2e with a fresh supplier.)*
5. **CSV injection:** a material or company name starting with `=`, `+`, `-` or `@` is prefixed with `'` so spreadsheet apps don't run it as a formula. *(Task 3 unit test.)*

---

### Task 1: Notifications table, triggers and realtime

**Files:**
- Create: `supabase/migrations/20261018000001_notifications.sql`.
- Modify: `scripts/gen-seed.ts`: add `select set_config('supplykita.seeding', 'on', true);` after the trusted flag.
- Test: `src/lib/notifications.db.test.ts`.

**Schema:**
`notifications`:
- `notification_id bigint identity pk`
- `user_id uuid not null → users on delete cascade`
- `type text not null` (check: exact list)
- `title text not null`
- `body text`
- `link text`
- `read_at timestamptz`
- `created_at timestamptz not null default now()`
- index `(user_id, created_at desc)`

**Access:**
- RLS: select own only. No insert/update/delete policies.
- `mark_notifications_read(p_ids bigint[] default null)` (security definer): marks the caller's unread rows (all rows when `p_ids` is null); returns void.
- `alter publication supabase_realtime add table notifications;`

**Triggers** (`security definer`). They skip only when the transaction-local setting `supplykita.seeding = 'on'`, which `scripts/gen-seed.ts` sets next to the trusted flag. They **must not** skip on `is_trusted_write()`, because `submit_ssm`, `review_ssm` and `refresh_avg_rating` set that flag and their events need notifications.
- `orders` after insert;
- `orders` after update of `order_status`, `payment_status`;
- `ratings` after insert;
- `materials` after update of `stock_level` (only when `old.stock_level > old.min_stock and new.stock_level <= new.min_stock`);
- `suppliers` after update of `verify_status`.

- [ ] **Step 1: Write `notifications.db.test.ts`.** Fresh verified supplier + contractor as in `orders-rpc.db.test.ts`; reuse its helpers by moving them into `src/test/orderFixtures.ts`. Tests:
  - `supplier is told about a new order` (type, title `New order ORD-<id>`, link contains `?order=ORD-<id>`).
  - `contractor is told the order was accepted and shipped` (shipped body contains the vehicle no.).
  - `slip uploaded, then rejected with reason, reaches the right people`.
  - `low stock fires once` (stock 10, min 5: accept 6 → one `stock_low`; accept another 1 → still one).
  - `admins are told about an SSM submission`, and `the supplier is told the SSM decision` (both go through trusted RPCs).
  - `seeding is silent`: the notification count is unchanged after `npm run db:seed` (`execSync`).
  - `others cannot read my notifications` (another fresh contractor sees 0 of the supplier's rows).
  - `mark_notifications_read marks only mine`.
- [ ] **Step 2:** Run `npm run test:db`. Expected: FAIL.
- [ ] **Step 3:** Write the migration. Run `npm run db:push && npm run db:types`.
- [ ] **Step 4:** Run `npm run test:db`. Expected: PASS (whole suite).
- [ ] **Step 5:** Commit: `feat(db): notifications written by triggers, readable only by their owner`

### Task 2: Report functions

**Files:**
- Create: `supabase/migrations/20261018000002_reports.sql`.
- Test: `src/lib/reports.db.test.ts`.

**Functions** (`security definer`, `stable`; `p_from`/`p_to` are inclusive Malaysian dates; null means unbounded):
```sql
report_admin(p_from date, p_to date) returns jsonb       -- admin only
-- { sales_by_month:[{month,value,orders}], orders_by_status:[{status,count}],
--   top_materials:[{name,quantity,revenue}] (top 5 by revenue), top_suppliers:[{company,revenue,orders,avg_rating}] (top 5),
--   demand_by_category:[{category,quantity,value}], regional:[{district,demand_value,listed_materials}],
--   avg_hours_to_accept, avg_hours_to_deliver, on_time_rate,
--   ssm:{not_submitted,pending,verified,rejected}, users:{active,suspended,suppliers,contractors}, total_orders }
report_supplier(p_from date, p_to date) returns jsonb    -- the calling supplier only
-- { revenue_by_month, top_materials, orders_by_status, low_stock:[{name,stock,min_stock,uom}],
--   avg_rating, rating_count, avg_hours_to_accept, total_revenue, total_orders }
report_contractor(p_from date, p_to date) returns jsonb  -- the calling contractor only
-- { spend_by_project:[{project,budget,spent}], spend_by_category:[{category,value}], spend_by_month, orders_by_status, total_spend }
public_stats() returns jsonb                              -- callable by anon
-- { verified_suppliers, delivered_value, on_time_rate }
```
- `regional.demand_value` = counted order value by the project's district.
- `listed_materials` = listable materials by the supplier's district.
- Districts with neither are omitted.

- [ ] **Step 1: Write `reports.db.test.ts`** against the seed (all-time range):
  - Admin `orders_by_status`: Pending 1, Processing 1, Shipped 2, Delivered 2, Cancelled absent or 0.
  - Admin `total_orders` ≥ 6.
  - `ssm` counts include verified ≥ 2 and pending ≥ 2.
  - `supplier cannot call report_admin` → error.
  - u1 `report_supplier`: `orders_by_status` covers only u1's orders (1042, 1033).
  - u1 `report_supplier`: `low_stock` contains "PVC Pipe 4 inch".
  - u2 `report_contractor`: `spend_by_project` includes "KK City Hospital Renovation" with `spent` = 1260 (Delivered ORD-1033).
  - u2 `report_contractor`: "Taman Sri Perdana Housing Phase 2" has `spent` = 0 (ORD-1042 is still Pending).
  - `contractor cannot call report_supplier` → error.
  - `new supplier report is empty but valid` (fresh supplier: `total_revenue` 0, `avg_rating` null, arrays empty).
  - `public_stats works without signing in` (anon client; `verified_suppliers` ≥ 2).
  - `date range excludes older orders` (admin, `p_from` = today + 1 → `total_orders` 0).
- [ ] **Step 2:** Run `npm run test:db`. Expected: FAIL.
- [ ] **Step 3:** Write the migration. Push it and regenerate types.
- [ ] **Step 4:** Run `npm run test:db`. Expected: PASS.
- [ ] **Step 5:** Commit: `feat(db): report functions for admin, supplier, contractor and public stats`

### Task 3: API, CSV and date ranges

**Files:**
- Create:
  - `src/lib/api/notifications.ts`;
  - `src/lib/api/reports.ts` (typed wrappers returning the jsonb as TS interfaces `AdminReport`, `SupplierReport`, `ContractorReport`, `PublicStats`);
  - `src/lib/csv.ts`;
  - `src/lib/dateRange.ts`.
- Test: `src/lib/csv.test.ts`, `src/lib/dateRange.test.ts`.

**Interfaces (Produces):**
```ts
// notifications.ts
interface AppNotification { id: string; type: string; title: string; body?: string; link?: string; readAt?: string; createdAt: string }
listNotifications(limit = 30): Promise<AppNotification[]>
markNotificationsRead(ids?: string[]): Promise<void>
subscribeToNotifications(userId: string, onInsert: (n: AppNotification) => void): () => void  // returns unsubscribe
// csv.ts
toCsv(rows: Record<string, string | number | null | undefined>[], columns: { key: string; label: string }[]): string
downloadCsv(filename: string, csv: string): void
// dateRange.ts
type RangePreset = "This month" | "Last 30 days" | "This year" | "All time" | "Custom";
rangeFor(preset: RangePreset, now: Date, custom?: { from?: string; to?: string }): { from: string | null; to: string | null } // YYYY-MM-DD, Asia/Kuching
```

- [ ] **Step 1: Write the unit tests.**
  - `toCsv` starts with the BOM `﻿`.
  - Quotes a field containing a comma, quote or newline (`"a ""b"""`).
  - `=SUM(A1)` becomes `'=SUM(A1)`; `-5` stays a number `-5` (only strings are guarded).
  - `null` becomes an empty field.
  - `rangeFor("This month", 2026-10-31T17:00Z)` → `{ from: "2026-11-01", to: "2026-11-30" }`.
  - `rangeFor("Last 30 days", …)` → 30 days inclusive.
  - `rangeFor("All time")` → both null.
  - Custom with from > to → swapped.
- [ ] **Step 2:** Run `npm test`. Expected: FAIL.
- [ ] **Step 3:** Implement, including the API modules.
- [ ] **Step 4:** Run `npm test && npm run typecheck`. Expected: PASS.
- [ ] **Step 5:** Commit: `feat: notification and report APIs, CSV export and date ranges`

### Task 4: Notification bell, toasts and deep links

**Files:**
- Create: `src/components/layout/NotificationBell.tsx` (dropdown).
  - Unread badge count (the prototype's dot was always on).
  - Latest 30 notifications; unread ones in bold.
  - "Mark all as read".
  - Clicking an item marks it read and navigates to its `link`.
  - Empty state: "You're all caught up".
- Modify:
  - `src/components/layout/TopBar.tsx` (replace the static bell);
  - `src/app/state/AppState.tsx` (load on session start; subscribe; `notifications`, `markRead`; refresh orders/materials/users on relevant types so screens stay current);
  - `src/app/App.tsx` (mount `<Toaster />` from `@/app/components/ui/sonner`).
- Modify:
  - `src/features/orders/SupplierFulfillment.tsx` and `ContractorOrders.tsx`: preselect the order from `?order=`;
  - `src/app/routes/SupplierRoutes.tsx`, `ContractorRoutes.tsx` (pass `useSearchParams`).
- Test: `e2e/notifications.spec.ts`.
  - Supplier u1 is on the dashboard.
  - Via `e2e/db.ts`, contractor u2 places an `E2E-NTF-…` Credit Terms order for material 1.
  - **Without reloading**, the supplier's bell badge increases by 1 and a toast "New order ORD-<id>" appears.
  - Clicking the notification opens `/supplier/fulfillment?order=ORD-<id>` with that order selected.
  - Cleanup: contractor cancels the order.
- Test: unit `NotificationBell.test.tsx`: badge hidden at 0 unread; "Mark all as read" calls `markRead()` with no ids.

- [ ] **Step 1:** Write the tests. Run them. Expected: FAIL.
- [ ] **Step 2:** Implement.
- [ ] **Step 3:** Run `npm test && npm run e2e && npm run typecheck`. Expected: PASS.
- [ ] **Step 4:** Commit: `feat: live notification bell with toasts and deep links`

### Task 5: Admin dashboard and Reports on real data

**Files:**
- Create: `src/features/reports/ReportToolbar.tsx`:
  - range preset select + custom from/to;
  - "Download CSV" (one CSV per report section, chosen from a small menu);
  - "Print / Save as PDF" (`window.print()`).
- Create: `src/styles/print.css` (imported in `index.css`).
- Modify: `src/features/dashboard/AdminDashboard.tsx`:
  - delete `ORDER_TREND`, `DEMAND_DATA`, `REGIONAL_DATA` and the hardcoded `142`;
  - use `report_admin(null, null)`: Total Orders, Most Demanded Materials (by category), Regional Supply Gaps (demand value vs listed materials), Order Volume Trend (last 6 months).
- Modify: `src/features/reports/AdminReports.tsx`:
  - delete the hardcoded `topMaterials`;
  - toolbar plus sections: sales by month; orders by status; top materials; top suppliers; delivery performance (avg hours to accept/deliver, on-time %); SSM queue; users.
- Modify: `src/app/routes/AdminRoutes.tsx` (load the report for the selected range).
- Test: `e2e/admin-reports.spec.ts`.
  - The admin dashboard "Total Orders" equals the order count from `report_admin` via `e2e/db.ts`.
  - The Reports page shows "Delivery performance".
  - Choosing "All time" then "Download CSV → Orders by status" triggers a download named `supplykita-orders-by-status-all-to-all.csv` whose text contains `Delivered`.
  - A "Print / Save as PDF" button is present.

- [ ] **Step 1:** Load the `dataviz` skill.
- [ ] **Step 2:** Write the e2e test. Run it. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run `npm run e2e -- admin-reports && npm run typecheck`. Expected: PASS.
- [ ] **Step 5:** Commit: `feat: admin dashboard and reports from real data with CSV and print`

### Task 6: Supplier and contractor reports

**Files:**
- Create: `src/features/reports/SupplierReports.tsx`:
  - revenue by month;
  - top materials;
  - orders by status;
  - low stock;
  - rating;
  - average hours to accept;
  - quote response time shows "Available once quotations are live" until Sprint 4.
- Create: `src/features/reports/ContractorReports.tsx`:
  - spend per project against budget (bar with budget marker; flagged red when over budget);
  - spend by category;
  - spend by month;
  - orders by status.
- Modify:
  - `src/components/layout/Sidebar.tsx`: add a "Reports" item for suppliers and contractors;
  - `src/app/routes/paths.ts`: `s-reports` → `/supplier/reports`, `c-reports` → `/contractor/reports`, both titled "Reports";
  - the route files.
- Test: `e2e/role-reports.spec.ts`.
  - u2 Reports shows "KK City Hospital Renovation" with RM 1,260.00 spent.
  - A fresh supplier (signed up in the test) opens Reports and sees "No orders in this period" with no "NaN" anywhere on the page.
- Modify: `e2e/smoke.spec.ts` `NAV` lists (the new items).

- [ ] **Step 1:** Write the e2e test and update the smoke nav. Run them. Expected: FAIL.
- [ ] **Step 2:** Implement.
- [ ] **Step 3:** Run `npm run e2e && npm run typecheck`. Expected: PASS.
- [ ] **Step 4:** Commit: `feat: supplier and contractor reports`

### Task 7: Honest login-page statistics

**Files:**
- Modify: `src/features/auth/LoginPage.tsx`:
  - the three tiles use `public_stats()`: "Verified Suppliers" (count), "Delivered Value" (RM, compact form e.g. RM 4.6k), "On-Time Delivery" (% or "—");
  - while loading or on error, the tiles show "—" (never the old invented numbers).
- Modify: `src/app/routes/AuthRoutes.tsx` (fetch on mount).
- Test: unit `LoginStats.test.tsx`: renders "—" before data arrives; formats 4630 as "RM 4.6k"; shows "—" for a null on-time rate.

- [ ] **Step 1:** Write the test. Run it. Expected: FAIL.
- [ ] **Step 2:** Implement (extract the tiles into `src/features/auth/LoginStats.tsx`).
- [ ] **Step 3:** Run `npm test`. Expected: PASS.
- [ ] **Step 4:** Commit: `feat: login page shows real platform statistics`

### Task 8: Working top-bar search (addition, not in spec; drop if the user declines)

**Files:**
- Modify: `src/components/layout/TopBar.tsx`. On Enter, navigate with `?q=`:
  - contractor → `/contractor/catalog?q=`;
  - supplier → `/supplier/inventory?q=`;
  - admin → `/admin/users?q=`.
- Modify: `ContractorCatalog.tsx`, `SupplierInventory.tsx`, `AdminUsers.tsx`: initialise their search box from `?q=`.
- Test: e2e `search.spec.ts`: contractor types "plywood" + Enter → the catalogue shows only Marine Plywood 18mm.

- [ ] **Step 1:** Write the test. Run it. Expected: FAIL.
- [ ] **Step 2:** Implement.
- [ ] **Step 3:** Run it. Expected: PASS.
- [ ] **Step 4:** Commit: `feat: top-bar search jumps to the right list`

### Task 9: Checkpoint test, numbers match activity

**Files:**
- Create: `e2e/checkpoint-sprint3.spec.ts`. In one test:
  1. Read `report_supplier` (all time) for u1.
  2. Contractor u2 places a Credit Terms order (`E2E-CP3-…`) for 3 bags of material 1 via the API.
  3. Supplier u1 sees the notification live and accepts it in the UI.
  4. The supplier's Reports page now shows `total_revenue` increased by exactly 3 × 19.50 + Borneo's delivery fee.
  5. Contractor u2's bell shows "Order ORD-<id> accepted".
  6. `afterAll`: `npm run db:clean-tests && npm run db:seed`.

- [ ] **Step 1:** Write and run. A first-run PASS is acceptable because Tasks 1–8 implement the behaviour; ledger it.
- [ ] **Step 2:** Commit: `test: Sprint 3 end-to-end checkpoint`

### Task 10: Checkpoint with user
- [ ] Walk through with the user:
  - place an order as a contractor and watch the supplier's bell update live;
  - open a notification;
  - change report ranges;
  - download a CSV and open it;
  - print a report to PDF;
  - check the login-page statistics.
- [ ] **Wait for approval before Sprint 4.**
