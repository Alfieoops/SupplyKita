# Sprint 2: Catalogue, Checkout, Order Lifecycle, Payments, Invoices and Ratings (Implementation Plan)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The full procurement loop on real data. A contractor finds materials by distance and opening hours, checks out (split per supplier), pays (simulated), and tracks the order. The supplier verifies payment, accepts (stock deducted), and ships with driver details. The contractor confirms delivery and rates. Invoices and Delivery Orders come from real orders, and project spend is computed.
**Checkpoint:** *one full order from start to finish.*

**Architecture:**
- All order state changes go through `security definer` SQL functions (RPCs) that check the caller, the current status and the payment rule. The browser never writes order rows or prices directly.
- Orders store a **snapshot** of both parties' names and phone numbers and of each item's name, unit and price. Invoices therefore show the facts at the time of ordering, and nobody needs read access to the other party's profile.
- A `supplier_directory` view exposes only the catalogue-safe fields of listable suppliers. `suppliers` reads are narrowed to own/admin.
- **This sprint removes the in-memory orders, projects and seed-fallback users** from `AppState`.

**Tech Stack:** as Sprint 1 (React 18.3, Supabase, Vitest, Playwright, Leaflet).

**Spec:** `docs/superpowers/specs/2026-10-15-supplykita-design.md`: §1 Reconciliation 1–4 and 8, §3 (procurements, orders, order_items, order_status_history, payments, ratings), §4 Order lifecycle / Checkout / Location and hours, §8 days 7–10.

## Global Constraints
- **Exact values:**
  - `order_status`: `Pending | Processing | Shipped | Delivered | Cancelled`
  - `payment_status`: `Unpaid | Pending verification | Paid`
  - `payment_method`: `Online Banking | Bank Transfer | Credit Terms (30 days)`
  - `payments.status`: `Submitted | Verified | Rejected`
- **Payment rule** (spec §1.4, report Fig. 4.17–4.18):
  - **Online Banking** is simulated FPX: Paid at checkout, with a `payments` row `Verified`.
  - **Bank Transfer:** the contractor uploads a slip, which sets `Pending verification`; the supplier verifies (→ Paid) or rejects (→ Unpaid, with a reason).
  - **Credit Terms (30 days):** stays Unpaid, `due_date = order_date + 30 days`; the supplier records payment when it is received.
  - **A supplier can accept an order (→ Processing) only when it is Paid or on Credit Terms.**
- **Lifecycle permissions:**
  - Supplier: Pending → Processing (deducts stock under `FOR UPDATE` row locks; fails cleanly if short).
  - Supplier: Processing → Shipped (requires `delivery_date`, `driver_name`, `driver_phone`, `vehicle_no`; `eta` optional).
  - Contractor: Shipped → Delivered.
  - Cancel: the contractor while Pending; the supplier while Pending or Processing, with a required reason. Stock is restored if the order was Processing.
  - Every change appends to `order_status_history`.
- **Prices and fees come from the database at checkout, never from the client.** `delivery_fee` = the supplier's `flat_delivery_fee`. `total_amount` = Σ subtotal + delivery_fee.
- **Display formats:** `ORD-<order_id>`, `PR-<procurement_id>`, `INV-<YYYY>-<order_id>`, `DO-<order_id>`. The PO number is typed by the contractor.
- **Every order has a project** (ERD). Checkout preselects the contractor's default project.
- **Distance:** haversine in km, shown to 1 decimal place. When no project has a pin, distance is hidden; there is never a fake value.
- **Reviewer deferred items closed in this sprint:**
  - #7: supplier columns exposure → handled by `supplier_directory`;
  - #6: `review_ssm` only on Pending;
  - #5: revoke from `public`.
- Visual style unchanged; new UI reuses the existing card, badge and modal patterns.
- Tests:
  - Database tests sign up `@test.supplykita.dev` accounts or use the demo accounts and restore state.
  - Browser tests that place orders use PO numbers starting `E2E-`.
  - `npm run db:seed` restores demo stock and orders; `npm run db:clean-tests` removes test accounts and `E2E-` orders.
- Commit after every task.

## Review Focus
1. **Price tampering:** `place_order` accepts only material ids and quantities; editing prices in the browser changes nothing. *(Task 2 test `checkout uses database prices`.)*
2. **The last bags of cement:** two Pending orders together exceed stock. The first acceptance succeeds; the second fails with a readable message; stock never goes negative. *(Task 2 test `second acceptance fails when stock ran out`.)*
3. **Skipping steps:**
   - Shipping a Pending order, or confirming delivery of a Processing order, is refused.
   - Accepting an unpaid Bank Transfer order is refused.
   - *(Task 2 tests.)*
4. **Cancelling after acceptance** returns the stock. *(Task 2 test `supplier cancels a processing order and stock returns`.)*
5. **Ratings:**
   - Rating twice, or rating before delivery, is refused.
   - `avg_rating` updates.
   - Materials of a supplier who was suspended after the cart was filled are refused at checkout.
   - *(Task 2 tests.)*

---

### Task 1: Order tables, security rules and the supplier directory

**Files:**
- Create: `supabase/migrations/20261017000001_orders_schema.sql`.
- Test: `src/lib/orders-schema.db.test.ts`.

**Tables (exact; ids `bigint generated by default as identity`):**

`procurements`:
- `procurement_id`
- `contractor_id uuid not null → contractors`
- `project_id bigint not null → projects`
- `delivery_address text not null`
- `payment_method text not null` (check: 3 values)
- `created_at timestamptz default now()`

`orders`:
- Keys and links:
  - `order_id`
  - `procurement_id → procurements`
  - `contractor_id uuid not null → contractors`
  - `supplier_id uuid not null → suppliers`
  - `project_id bigint not null → projects`
  - `quote_id bigint` (nullable, no FK until Sprint 4)
- Report fields:
  - `order_date timestamptz not null default now()`
  - `total_amount numeric(15,2) not null default 0`
  - `order_status text not null default 'Pending'` (check)
  - `payment_status text not null default 'Unpaid'` (check)
- Payment and billing:
  - `payment_method text not null` (check)
  - `po_number text not null`
  - `invoice_number text`
  - `due_date date`
  - `delivery_address text not null`
  - `delivery_fee numeric(10,2) not null default 0 check (>= 0)`
- Delivery (FR-S5):
  - `delivery_date date`
  - `driver_name text`
  - `driver_phone text`
  - `vehicle_no text`
  - `eta text`
- `cancel_reason text`
- Snapshots:
  - `contractor_company text not null`
  - `contractor_phone text`
  - `supplier_company text not null`
  - `supplier_phone text`
  - `supplier_ssm_number text`
- `project_name text not null`

`order_items`:
- `order_item_id`
- `order_id → orders on delete cascade`
- `material_id → materials` (nullable, `on delete set null`, so history survives deletes)
- `quantity int not null check (> 0)`
- `price_at_purchase numeric(10,2) not null check (> 0)`
- `subtotal numeric(15,2) generated always as (quantity * price_at_purchase) stored`
- `material_name text not null`
- `uom text not null`

`order_status_history`:
- `history_id`
- `order_id → orders on delete cascade`
- `status text not null`
- `changed_by uuid → users`
- `changed_at timestamptz not null default now()`

`payments`:
- `payment_id`
- `order_id → orders on delete cascade`
- `method text not null`
- `amount numeric(15,2) not null`
- `slip_path text`
- `status text not null` (check: 3 values)
- `reject_reason text`
- `verified_by uuid → users`
- `created_at timestamptz default now()`

`ratings`:
- `rating_id`
- `order_id unique → orders`
- `contractor_id uuid not null`
- `supplier_id uuid not null`
- `score smallint not null check (1..5)`
- `comment text`
- `created_at timestamptz default now()`

**View `supplier_directory`** (owner-defined, `security_invoker = false`), one row per listable supplier:
- `supplier_id`, `company_name`, `district`, `lat`, `lng`, `avg_rating`, `rating_count`, `phone_number`, `ssm_number`, `category`, `flat_delivery_fee`
- Grant `select` to `authenticated` only.

**Policies:**
- `orders`, `procurements`, `order_items`, `order_status_history`, `payments`: readable by the contractor, by the supplier of the order (procurements: the contractor only), and by admin.
- **No insert, update or delete policies:** writes happen only through Task 2's RPCs.
- `ratings`: readable by its contractor, its supplier, and admin.
- Replace `suppliers_select` with own-or-admin; the catalogue uses the directory instead.
- Storage bucket `payment-slips`: private, 5 MB, pdf/jpeg/png. Path `{contractor uid}/{order_id}/…`. The contractor can insert into their own folder; the order's supplier and admin can read.
- Also in this migration:
  - `review_ssm` raises unless the supplier's `verify_status = 'Pending'`;
  - `revoke execute … from public, anon` on `submit_ssm`, `review_ssm`, `is_listable_supplier`.

- [ ] **Step 1: Write `orders-schema.db.test.ts`.**
  - `contractor cannot insert an order directly` → error.
  - `directory shows verified suppliers' phone but no document path`: u2 reads the directory → contains Borneo with `phone_number` set; no `ssm_doc_path` key; no row for u4 (Pending).
  - `contractor can no longer read supplier rows directly`: u2 selects `suppliers` where `supplier_id` = u1 → 0 rows.
  - `admin cannot approve a supplier that never submitted`: a fresh supplier, `review_ssm(true)` → error.
- [ ] **Step 2:** Run `npm run test:db`. Expected: FAIL.
- [ ] **Step 3:** Write the migration. Run `npm run db:push && npm run db:types`.
- [ ] **Step 4:** Update `listMaterials` to join the directory client-side: fetch materials and the directory in parallel, and map by `supplier_id`. Own materials (supplier view) fall back to the caller's own company name. Then run `npm test && npm run test:db && npm run e2e`. Expected: PASS (the Sprint 1 checkpoint still green).
- [ ] **Step 5:** Commit: `feat(db): order tables, supplier directory and narrowed supplier reads`

### Task 2: Order lifecycle functions

**Files:**
- Create: `supabase/migrations/20261017000002_order_rpcs.sql`.
- Test: `src/lib/orders-rpc.db.test.ts`.

**Functions** (all `security definer`; each checks `auth.uid()`, role, `is_active_user()` and the current status, and writes one `order_status_history` row per status change; exceptions use readable messages):
```sql
place_order(p_project_id bigint, p_delivery_address text, p_payment_method text, p_po_number text, p_items jsonb)
  returns table(procurement_id bigint, order_ids bigint[])
-- p_items = [{"material_id": 1, "quantity": 10}, …]. Quantity must be a whole number > 0.
-- Every material must be visible as listable (is_active + is_listable_supplier) and have
-- stock_level >= quantity right now, else raise "<name>: only N <uom> available".
-- Groups by supplier → one order each. Snapshots names, phones and prices from the DB.
-- invoice_number 'INV-'||year||'-'||order_id; po_number gets '-1', '-2'… suffixes when more than one order.
-- Online Banking → payment_status Paid plus a payments row (Verified). Credit Terms → due_date +30 days.
accept_order(p_order_id bigint)      -- supplier; Pending → Processing; payment rule; locks and deducts stock
ship_order(p_order_id bigint, p_delivery_date date, p_driver_name text, p_driver_phone text, p_vehicle_no text, p_eta text default null)
confirm_delivery(p_order_id bigint)  -- contractor; Shipped → Delivered
cancel_order(p_order_id bigint, p_reason text default null)  -- rules in Global Constraints; restores stock if Processing
submit_payment_slip(p_order_id bigint, p_slip_path text)     -- contractor; Bank Transfer and Unpaid only; path in own folder
review_payment(p_order_id bigint, p_approve boolean, p_reason text default null)  -- supplier; Pending verification → Paid | Unpaid
record_payment(p_order_id bigint)    -- supplier; Credit Terms and Unpaid → Paid (payments row Verified)
rate_order(p_order_id bigint, p_score int, p_comment text default null)  -- contractor; Delivered; once
```
A trigger on `ratings` insert recomputes `suppliers.avg_rating` (sets the trusted flag).

- [ ] **Step 1: Write `orders-rpc.db.test.ts`.** Use a fresh supplier pair, verified by admin in `beforeAll`, each with one material (stock 10, price 20, delivery fee 15), plus a fresh contractor.
  - `checkout splits per supplier and snapshots prices`: two suppliers → 2 orders; totals = 20×qty + 15; `price_at_purchase` 20; history row Pending.
  - `checkout uses database prices`: no price is accepted; `p_items` with an extra `"unit_price": 0.01` key → `price_at_purchase` still 20.
  - `checkout refuses more than the stock` → error mentioning "only 10".
  - `checkout refuses a suspended supplier's material`.
  - `bank transfer cannot be accepted before payment` → error.
  - `slip, verification, then acceptance deducts stock`: stock 10 → 7 after accepting quantity 3.
  - `credit terms can be accepted straight away` (and `due_date` = today + 30).
  - `second acceptance fails when stock ran out`: two Credit Terms orders of 6 each; accept #1 OK, accept #2 → error; stock = 4.
  - `shipping needs driver details` → error without them; OK with them.
  - `cannot confirm delivery before shipping` → error.
  - `supplier cancels a processing order and stock returns`, with a reason required.
  - `contractor cannot cancel after acceptance` → error.
  - `rating: only after delivery, only once, updates avg_rating` (5 then 3 on another order → 4.00).
- [ ] **Step 2:** Run `npm run test:db`. Expected: FAIL.
- [ ] **Step 3:** Write the migration. Push it and regenerate types.
- [ ] **Step 4:** Run `npm run test:db`. Expected: PASS.
- [ ] **Step 5:** Commit: `feat(db): order lifecycle functions with payment rule and stock locking`

### Task 3: Seed projects and order history; remove the mock store

**Files:**
- Modify: `src/app/state/seed.ts`:
  - `INITIAL_PROJECTS` get `lat`/`lng` (Tuaran Km16 6.1300,116.2200 · KK Hospital 5.9632,116.0927 · Mile 8 6.0285,116.1180) and become DB-seeded with ids 1–3.
  - Order ids become numeric (1042, 1041, 1039, 1040, 1036, 1033; the old 1039-2 becomes 1040).
- Modify: `scripts/gen-seed.ts`:
  - projects with explicit ids (contractor u2, not default);
  - orders, items and history (one row per status reached, dated from the seed order date);
  - payments matching each payment status;
  - rating for 1036 (score 5);
  - identity `setval` floors at 999.
  - **`db:seed` resets the demo data:**
    - materials 1–10, projects 1–3 and the seeded orders are *upserted* (`on conflict … do update`), restoring stock, statuses, payments and driver fields;
    - history, payments and ratings of seeded orders are deleted and re-inserted.
- Modify: `supabase/scripts/clean-test-data.sql`: also delete orders whose `po_number` starts with `E2E-` (with their procurements). **All browser tests that place orders use `E2E-` PO numbers.**
- Modify: `src/app/state/AppState.tsx`:
  - delete `orders`/`projects` state, `INITIAL_*` imports and `withSeedFallback`;
  - expose `orders`, `projects`, `refreshOrders()`, `refreshProjects()` loaded from the API (Task 4) in `enterSession`.
- Modify: `src/app/state/AppState.test.tsx` (mock the new API modules).
- Test: `src/lib/rls.db.test.ts`: add `contractor sees only own seeded orders` (u2 → ids {1033, 1042}).

- [ ] **Step 1:** Write the db test. Run it. Expected: FAIL.
- [ ] **Step 2:** Update the seed and generator, then run `npm run db:seed`.
- [ ] **Step 3:** Run `npm run test:db`. Expected: PASS.
- [ ] **Step 4:** Commit: `feat(db): seed projects and order history from seed.ts`

### Task 4: API layer for orders, projects, payments, ratings and the directory

**Files:**
- Create: `src/lib/api/orders.ts`, `src/lib/api/projects.ts`.
- Modify: `src/lib/api/mappers.ts` (+ tests), `src/types/domain.ts`.
- Test: `src/lib/api/orders.db.test.ts`.

**Domain additions:**
- `Order` gains `deliveryFee`, `deliveryDate?`, `driverName?`, `driverPhone?`, `vehicleNo?`, `eta?`, `cancelReason?`, `supplierPhone?`, `supplierSsm?`, `contractorPhone?`, `history: { status: OrderStatus; at: string }[]`, `paymentSlipPath?`, `paymentRejectReason?`, `rating?: { score: number; comment?: string }`.
- `Order.id` = `"ORD-<order_id>"`.
- `Project` gains `lat?`, `lng?`, `isDefault: boolean`. `spent` and `ordersCount` are computed in `toProject(row, orders)` from non-cancelled orders.
- `Material` gains `supplierLat?`, `supplierLng?`, `supplierRating?`, `supplierRatingCount?`, `supplierPhone?`, `supplierSsm?`.

**Interfaces (Produces):**
```ts
// orders.ts — every RPC wrapper throws ApiError with the database's readable message
listOrders(): Promise<Order[]>        // RLS-scoped; embeds order_items, order_status_history, payments, ratings
placeOrder(input: { projectId: string; deliveryAddress: string; paymentMethod: PaymentMethod; poNumber: string;
  items: { materialId: string; qty: number }[] }): Promise<string[]>   // returns new order ids "ORD-…"
acceptOrder(id: string): Promise<void>
shipOrder(id: string, d: { deliveryDate: string; driverName: string; driverPhone: string; vehicleNo: string; eta?: string }): Promise<void>
confirmDelivery(id: string): Promise<void>
cancelOrder(id: string, reason?: string): Promise<void>
uploadPaymentSlip(id: string, file: File): Promise<void>   // ≤5 MB pdf/jpg/png → payment-slips/{uid}/{order_id}/…, then RPC
reviewPayment(id: string, approve: boolean, reason?: string): Promise<void>
recordPayment(id: string): Promise<void>
rateOrder(id: string, score: number, comment?: string): Promise<void>
getPaymentSlipUrl(path: string): Promise<string>           // signed, 10 min
// projects.ts
listProjects(orders: Order[]): Promise<Project[]>
createProject(input: { name: string; location: string; district: string; budget: number; lat?: number; lng?: number }): Promise<Project>
```

- [ ] **Step 1: Write the tests.**
  - Mapper unit tests: an order row → `id "ORD-1042"`; history sorted by time; `rating` mapped; `toProject` spent excludes Cancelled.
  - db tests:
    - as u2, `listOrders()` contains ORD-1042 with two items and `deliveryFee 0`;
    - `createProject` then `listProjects` includes it;
    - `placeOrder` on a seeded Online Banking path returns one id and the order is Paid.
- [ ] **Step 2:** Run `npm test && npm run test:db`. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run. Expected: PASS.
- [ ] **Step 5:** Commit: `feat: API layer for orders, projects, payments and ratings`

### Task 5: Distance and the location-aware catalogue (FR-C2, FR-C3, FR-C4)

**Files:**
- Create: `src/lib/geo.ts` (+ `geo.test.ts`): `distanceKm(a: {lat:number;lng:number}, b: {lat:number;lng:number}): number`.
- Create: `src/features/catalog/SupplierInfoPopover.tsx` (FR-C3): SSM Verified badge, ★ rating (count), phone (`tel:` link), district, `openStatus` label, distance.
- Modify: `src/features/catalog/ContractorCatalog.tsx`:
  - a "Distance from" project selector (default project preselected, saved in `localStorage` per user);
  - each card shows "x.x km" and the open/closed badge;
  - sort options: Relevance | Nearest | Price low→high;
  - the supplier name opens the popover.
- Modify: `src/features/catalog/ContractorCompare.tsx`: add rows Distance, Opening hours, Supplier rating.
- Modify: `src/lib/api/hours.ts`: `listDirectoryHours(): Promise<Map<string, WeeklyHours>>` (one query).

- [ ] **Step 1: Write the tests.**
  - `geo.test.ts`: KK (5.9804,116.0735) → Sandakan (5.8394,118.1172) is 226 ± 2 km; same point → 0.
  - e2e `catalog.spec.ts`:
    - contractor u2 sees "km" on the Portland Cement card;
    - choosing "Nearest" puts a Kota Kinabalu material before the Labuan plywood;
    - clicking "Borneo Building Supplies" shows a phone number and "Verified".
- [ ] **Step 2:** Run `npm test && npm run e2e -- catalog`. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run. Expected: PASS.
- [ ] **Step 5:** Commit: `feat: distance, opening hours and supplier info in the catalogue`

### Task 6: Checkout on `place_order` (FR-C1, FR-C5, FR-A2)

**Files:**
- Modify: `src/features/cart/ContractorCart.tsx`:
  - props become `{ cart, setCart, user, materials, projects, onPlaceOrder, onCreateProject, setPage }`;
  - the default project is preselected;
  - the "new project" form adds a `LocationPicker`;
  - the summary shows per-supplier subtotal + delivery fee;
  - payment method notes:
    - Online Banking: "Paid instantly (simulated FPX)";
    - Bank Transfer: "Upload your transfer slip from My Orders";
    - Credit Terms: "Due 30 days after ordering";
  - stock errors from the database are shown in the existing red banner;
  - `alert()` calls are replaced with inline messages.
- Modify: `src/app/routes/ContractorRoutes.tsx`.

- [ ] **Step 1: Write e2e `checkout.spec.ts`.** Contractor u2 adds Portland Cement (Borneo) and Marine Plywood (Premier Timber), keeps the default project, chooses Credit Terms, and places the order. Expect:
  - URL `/contractor/orders`;
  - two new orders listed;
  - each shows "Pending" and "Unpaid";
  - the cart badge is gone.
  
  Clean up in `afterEach` by cancelling the two orders (as contractor via API).
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run. Expected: PASS.
- [ ] **Step 5:** Commit: `feat: checkout places split orders through the database`

### Task 7: Supplier fulfilment and payment verification (FR-S3, FR-S5)

**Files:**
- Modify: `src/features/orders/SupplierFulfillment.tsx`:
  - replace the free status dropdown with the allowed next action:
    - "Accept order" (disabled with the reason when awaiting payment);
    - "Mark as shipped" opens a form with delivery date, driver name, driver phone, vehicle no., ETA;
    - "Cancel order" requires a reason;
  - show the payment status, plus "View slip" / "Verify" / "Reject" (with reason) / "Record payment" (Credit Terms);
  - show the status history.
- Modify: `src/app/routes/SupplierRoutes.tsx`.

- [ ] **Step 1: Write e2e `fulfilment.spec.ts`.**
  - Setup via API as u2: a Credit Terms order of 2 bags of Portland Cement.
  - As supplier u1: Accept → Processing and stock shows 2 fewer in Inventory.
  - Ship with driver "Ali" / "012-3456789" / "SAB 1234 A" → Shipped.
  - Clean up: cancel (as supplier, with reason "test cleanup"), restoring stock.
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run. Expected: PASS.
- [ ] **Step 5:** Commit: `feat: supplier fulfilment with payment checks and delivery details`

### Task 8: Contractor orders: tracking, slips, delivery and rating (FR-C6, FR-C7)

**Files:**
- Modify: `src/features/orders/ContractorOrders.tsx`:
  - the timeline uses `history` timestamps;
  - a delivery card (date, driver, phone as a `tel:` link, vehicle, ETA) shows once Shipped;
  - "Upload transfer slip" for Bank Transfer orders that are Unpaid, showing the rejection reason if there was one;
  - "Confirm delivery received" when Shipped opens the rating modal;
  - "Cancel" only while Pending.
- Modify: `src/features/orders/RatingModal.tsx` (calls `onSubmit` → `rateOrder`; "Skip" leaves the order unrated, and rating stays available).
- Modify: `src/app/routes/ContractorRoutes.tsx`.

- [ ] **Step 1: Write e2e `tracking.spec.ts`.** Using the seeded Shipped order 1039 (u9 Hill Top Renovation, contractor3), log in as contractor3:
  - the driver details card is visible;
  - Confirm delivery → rating modal → 4 stars → Delivered;
  - "Rated" is shown.
  
  Restore the seed with `npm run db:seed` in `afterAll`. *(Ruling allowed: restore via a db-test helper if the seed command is too slow.)*
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run. Expected: PASS.
- [ ] **Step 5:** Commit: `feat: contractor tracking, payment slips, delivery confirmation and ratings`

### Task 9: Invoices, Delivery Orders and dashboards on real data (FR-S4, FR-S6, FR-C1)

**Files:**
- Modify: `src/features/invoices/InvoicesPage.tsx` and `InvoiceModal.tsx`:
  - the supplier block uses the order snapshot (`supplierCompany`, `supplierPhone`, `supplierSsm`), not the `users` list;
  - the bill-to block shows contractor company and phone;
  - the delivery fee line;
  - the DO section shows driver and vehicle once Shipped;
  - "Mark paid" becomes the payment actions from Task 7 (supplier) or "Upload slip" (contractor).
- Modify: `src/features/dashboard/ContractorDashboard.tsx`:
  - projects from DB with computed spend;
  - "New Project" uses `createProject` (with `LocationPicker`);
  - KPIs computed from real orders.
- Modify: `src/features/dashboard/SupplierDashboard.tsx`:
  - **Monthly Revenue** = Σ `total_amount` of this calendar month's orders with status Processing/Shipped/Delivered (Malaysia time), with the trend vs last month only when last month > 0, otherwise no trend line;
  - add an **Average rating** KPI and a **Recent reviews** card (latest 3: stars, comment, contractor company, date), which covers FR-S6.
- Test: unit `src/features/dashboard/revenue.test.ts` for `monthlyRevenue(orders, now)` (status filter, month boundary in Asia/Kuching, cancelled excluded).

- [ ] **Step 1:** Write the unit test and an e2e `invoices.spec.ts`: u1 opens the invoice for ORD-1042 → shows "INV-2024-1042", the supplier SSM "198901012345", and bill-to "Maju Bina Construction".
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run `npm test && npm run test:db && npm run e2e && npm run typecheck && npm run build`. Expected: all PASS.
- [ ] **Step 5:** Commit: `feat: invoices, delivery orders and dashboards from real orders`

### Task 10: Checkpoint test, full order from start to finish

**Files:**
- Create: `e2e/checkpoint-sprint2.spec.ts`. One test:
  1. Contractor u2 orders Gypsum Board ×4 from Borneo by **Bank Transfer**.
  2. Uploads the slip (fixture `e2e/fixtures/ssm.pdf` reused as a slip).
  3. Supplier u1 verifies the payment, accepts (Gypsum stock −4), and ships with driver details.
  4. Contractor sees the driver, confirms delivery, and rates 5★.
  5. Supplier u1's dashboard shows the review.
  6. The invoice shows Paid.
  7. Cleanup: `npm run db:seed` resets stock and statuses afterwards (`globalTeardown`).

- [ ] **Step 1:** Write the test. Run it. Expected: PASS on the first run is acceptable *only* because Tasks 5–9 already implemented the behaviour. If it passes before Task 9 lands, ledger it.
- [ ] **Step 2:** Commit: `test: Sprint 2 end-to-end checkpoint`

### Task 11: Checkpoint with user
- [ ] In the browser pane, walk through one order with the user: catalogue (distance, hours, supplier info) → checkout → slip → verify → accept → ship → deliver → rate → invoice.
- [ ] **Wait for the user's approval before Sprint 3.**
