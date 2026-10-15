# Sprint 1: Supabase, Auth, SSM, Supplier Profile and Inventory (Implementation Plan)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Real accounts and data for users, suppliers, contractors, projects and materials on Supabase, with security rules, SSM verification, the supplier profile (map + hours) and inventory with photos. Checkpoint: *a new supplier signs up, gets approved by the admin, adds stock, and a contractor sees it in the catalogue.*

**Architecture:**
- **Schema changes:** SQL migrations in `supabase/migrations/`, pushed to the linked remote project with `npx supabase db push` (no Docker, so no local stack).
- **Data access:** the front end talks to Supabase only through `src/lib/api/*.ts`. These modules map database rows onto the existing `User`/`Material` domain types, so pages change as little as possible.
- **State:** `AppState` loads users and materials from Supabase and exposes command-style actions for them.
- **Still in memory this sprint:** orders, projects and cart remain in the mock store until Sprint 2. The mock seed uses the same fixed ids as the database seed, so dashboards still line up.

**Tech Stack:** React 18.3, Vite 6.4, TypeScript, `@supabase/supabase-js` v2, Supabase CLI (via `npx supabase`), `leaflet@1.9.4` + `react-leaflet@4.2.1` (v4 is the line for React 18), Vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-10-15-supplykita-design.md`: §1 Reconciliation, §2, §3 (users, admins, suppliers, supplier_hours, contractors, projects, materials), §4 SSM verification and Location and hours, §8 days 3–6.

## Global Constraints
- **Column names follow the report's tables exactly** (spec §3 / Tables 4.5–4.12). Postgres table `users` is in `public`, keyed by `user_id uuid references auth.users`.
- **Allowed values are exact:**
  - `verify_status`: `Not Submitted | Pending | Verified | Rejected`
  - user `status`: `Active | Suspended`
  - `role`: `supplier | contractor | admin`
  - project `status`: `Active | On Hold | Completed`
- **Every public table has Row-Level Security enabled.** No table is readable by `anon` except through the catalogue policy below.
- **Keys:** the front end only ever holds the **anon** key, read from `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in `.env.local` (git-ignored by `.env*`). Never commit or ask for the service_role key.
- **Visual design is unchanged** (Sprint 0 rule). New UI (map, hours editor, photo upload) reuses existing Tailwind patterns from the same page.
- **Seed (one source):**
  - Demo accounts keep the prototype emails with password `demo123`.
  - User ids are fixed UUIDs `00000000-0000-0000-0000-0000000000NN`, where NN = the prototype number (u1 → `…01`, u10 → `…10`).
  - Material ids are `1`–`10` (m1 → 1).
- **Uploads:**
  - SSM documents: ≤ 5 MB, `application/pdf`, `image/jpeg`, `image/png`.
  - Material photos: ≤ 2 MB, `image/jpeg`, `image/png`, `image/webp`.
- **Location and time:**
  - Times are evaluated in `Asia/Kuching` (UTC+8).
  - Map default centre is Kota Kinabalu (5.9804, 116.0735).
  - Nominatim is called only on explicit search (no autocomplete), at most 1 request per second.
- **Test commands:**
  - `npm test`: offline unit tests.
  - `npm run test:db`: hits the linked Supabase project using `.env.local`.
  - `npm run e2e`: Playwright tests.
- **Commit after every task.**

## Review Focus
1. **Suspended user with a live session:** a supplier suspended while logged in can no longer change their materials. RLS write policies require `status = 'Active'`. *(Task 3 db test `suspended supplier cannot update material`.)*
2. **Rejected supplier re-uploads SSM:** status returns to Pending, and `ssm_reject_reason` and `ssm_reviewed_by` are cleared. *(Task 6 db test.)*
3. **Bad input reaching the database:**
   - A negative stock level or a zero/negative price is refused by a CHECK constraint, not just the form. *(Task 2 db test.)*
   - An oversize or wrong-type upload is refused by the bucket. *(Task 2 db test.)*
4. **Refresh on a deep link keeps you logged in** (the Sprint 0 limitation is gone). *(Task 5 e2e `session survives reload`.)*
5. **Catalogue visibility:**
   - Materials from Pending, Rejected or Suspended suppliers, or with `is_active = false`, never reach a contractor.
   - They do appear immediately once the supplier is approved.
   - *(Task 2 and Task 3 db tests + Task 9 checkpoint e2e.)*

---

### Task 1: Supabase client, CLI project and env

**Files:**
- Create: `supabase/config.toml` (via `npx supabase init`; then `npx supabase link --project-ref <ref>`, which the **user** runs because it asks for their DB password).
- Create: `.env.example` (both keys, no values).
- Create: `.env.local` (values from the user).
- Create: `src/lib/supabase.ts` exporting `supabase: SupabaseClient<Database>`. It throws a clear error if either env var is missing.
- Create: `src/types/database.ts` (generated: `npx supabase gen types typescript --linked > src/types/database.ts`, re-run after each migration).
- Modify: `package.json`:
  - add dependency `@supabase/supabase-js` and devDependency `supabase`;
  - add scripts `db:push` (`supabase db push`), `db:types`, `test:db` (`vitest run --project db`).
- Modify: `vite.config.ts`: two Vitest projects:
  - `unit`: jsdom, `src/**/*.test.{ts,tsx}`, excluding `*.db.test.ts`;
  - `db`: node, `src/**/*.db.test.ts`, `fileParallelism: false`.
- Test: `src/lib/supabase.db.test.ts`.

- [ ] **Step 1:** Test `reaches the project with the anon key`: `const { error } = await supabase.auth.getSession()`; expect `error` to be null, and expect `import.meta.env.VITE_SUPABASE_URL` to match `/^https:\/\/.+\.supabase\.co$/`.
- [ ] **Step 2:** Run `npm run test:db`. Expected: FAIL (module `@/lib/supabase` not found).
- [ ] **Step 3:** Install the packages; write the client, config and scripts.
- [ ] **Step 4:** Run `npm run test:db && npm test && npm run typecheck`. Expected: PASS.
- [ ] **Step 5:** Commit: `chore: add Supabase client and CLI project`

### Task 2: Core schema, Row-Level Security and storage

**Files:**
- Create: `supabase/migrations/20261016000001_core_schema.sql`.
- Create: `supabase/migrations/20261016000002_rls_storage.sql`.
- Test: `src/lib/schema.db.test.ts` (uses only brand-new sign-ups with `test+<timestamp>@supplykita.test` emails; needs "Confirm email" off, as set up by the user).

**Schema (exact):**

`users`:
- `user_id uuid pk references auth.users on delete cascade`
- `username text not null`
- `email text not null unique`
- `phone_number text`
- `role text not null check (role in ('supplier','contractor','admin'))`
- `status text not null default 'Active' check (status in ('Active','Suspended'))`
- `created_at timestamptz not null default now()`

`admins`:
- `admin_id uuid pk references users`
- `full_name text not null`
- `employee_id text`
- `department text`

`suppliers`:
- `supplier_id uuid pk references users`
- `company_name text not null`
- `ssm_number text`
- `business_address text`
- `verify_status text not null default 'Not Submitted'` (check: the 4 values)
- `ssm_doc_path text`
- `avg_rating numeric(3,2)`
- `district text`
- `category text`
- `lat double precision`
- `lng double precision`
- `flat_delivery_fee numeric(10,2) not null default 0 check (>= 0)`
- `ssm_submitted_at timestamptz`
- `ssm_reviewed_by uuid references users`
- `ssm_reject_reason text`

`supplier_hours`:
- `supplier_id uuid references suppliers on delete cascade`
- `weekday smallint check (0..6)`
- `opens_at time`
- `closes_at time`
- `is_closed boolean not null default false`
- `pk(supplier_id, weekday)`
- `check (is_closed or (opens_at < closes_at))`

`contractors`:
- `contractor_id uuid pk references users`
- `company_name text not null`
- `pic_name text`
- `office_address text`
- `district text`

`projects`:
- `project_id bigint identity pk`
- `contractor_id uuid not null references contractors`
- `project_name text not null`
- `site_location text`
- `start_date date`
- `end_date date`
- `district text`
- `lat double precision`
- `lng double precision`
- `status text not null default 'Active'` (check: 3 values)
- `budget numeric(15,2) not null default 0 check (>= 0)`
- `is_default boolean not null default false`
- unique partial index `(contractor_id) where is_default`

`materials`:
- `material_id bigint identity pk`
- `supplier_id uuid not null references suppliers`
- `name text not null`
- `category text not null`
- `unit_price numeric(10,2) not null check (> 0)`
- `stock_level int not null default 0 check (>= 0)`
- `uom text not null`
- `description text`
- `grade text`
- `weight text`
- `min_stock int not null default 0 check (>= 0)`
- `district text`
- `image_path text`
- `is_active boolean not null default true`
- `created_at timestamptz default now()`

**Trigger `handle_new_user()`** (security definer, `after insert on auth.users`):
- Reads `raw_user_meta_data`: `role`, `username`, `company_name`, `phone_number`.
- Inserts `users`.
- Then inserts by role:
  - `supplier` → `suppliers(company_name)`;
  - `contractor` → `contractors(company_name)` plus `projects(project_name 'General / Head Office', is_default true)`;
  - `admin` → `admins(full_name = username)`.
- A missing or invalid role raises an exception, which aborts the sign-up.

**Helper functions** (security definer, stable):
- `auth_role() returns text`
- `is_active_user() returns boolean`
- `is_admin() returns boolean`

**Policies** ("own" = `auth.uid()` equals the row's user id; every write also requires `is_active_user()`):

| Table | Read | Write |
|---|---|---|
| `users` | own row, or admin | admin may update `status`; user may update own `username`, `phone_number` |
| `suppliers` | own, admin, **or anyone authenticated when `verify_status = 'Verified'`** (catalogue cards need company, rating, location) | own row except `verify_status`, `ssm_reviewed_by`, `ssm_reject_reason`, `avg_rating` (enforced by a `before update` trigger that rejects changes to those columns unless `is_admin()`); admin |
| `supplier_hours` | same as `suppliers` | own |
| `contractors` | own, admin | own |
| `admins` | own, admin | admin |
| `projects` | own, admin | own |
| `materials` | own (any state); admin; any authenticated user when `is_active` and the supplier is Verified and Active | own supplier only, insert/update/delete |

**Storage:**
- `ssm-docs`: private, 5 MB, pdf/jpeg/png. Path `{uid}/…`. The owner can insert and read their own folder; an admin can read everything.
- `material-images`: public read, 2 MB, jpeg/png/webp. Path `{uid}/…`. The owner can insert, update and delete.

- [ ] **Step 1: Write `schema.db.test.ts`.**
  - `anon cannot read users` → 0 rows.
  - `new contractor gets a default project`: sign up a contractor, then select own projects → exactly one, `is_default = true`, `project_name = 'General / Head Office'`.
  - `new supplier starts Not Submitted`: sign up a supplier → own `suppliers` row has `verify_status = 'Not Submitted'`.
  - `supplier cannot verify itself`: update own `verify_status = 'Verified'` → error.
  - `negative stock is refused`: insert own material with `stock_level = -1` → error code `23514`.
  - `zero price is refused`: insert own material with `unit_price = 0` → `23514`.
  - `unverified supplier's material is hidden from a new contractor`: the supplier inserts a valid material; a fresh contractor's `select` by that `material_id` → 0 rows.
  - `ssm bucket rejects a 6 MB file` → error.
  - `ssm bucket rejects text/plain` → error.
- [ ] **Step 2:** Run `npm run test:db`. Expected: FAIL (relation "users" does not exist).
- [ ] **Step 3:** Write both migrations. Run `npm run db:push`, then `npm run db:types`.
- [ ] **Step 4:** Run `npm run test:db`. Expected: PASS.
- [ ] **Step 5:** Commit: `feat(db): schema matching report tables 4.5–4.10 with row-level security`

### Task 3: Seed and cross-account security tests

**Files:**
- Modify: `src/app/state/seed.ts`:
  - user ids become the fixed UUIDs, material ids `"1"`–`"10"`;
  - every reference in `INITIAL_ORDERS` and `INITIAL_PROJECTS` is updated to match;
  - `INITIAL_PROJECTS` keep their `p1`–`p3` ids, because projects stay mock until Sprint 2.
- Modify: `src/features/orders/supplierOrderView.test.ts` (new ids, same assertions).
- Create: `scripts/gen-seed.ts` (run with `npx tsx`). It writes `supabase/seed.sql` from `seed.ts`:
  - `auth.users` rows with `crypt('demo123', gen_salt('bf'))`, `email_confirmed_at = now()`, `raw_user_meta_data` carrying role/username/company_name/phone_number (the Task 2 trigger builds the profile rows);
  - then `update suppliers` with `ssm_number`, `verify_status`, `business_address`, `district`, `category`, and default `lat`/`lng` per district (KK 5.9804,116.0735 · Sandakan 5.8394,118.1172 · Kota Belud 6.3510,116.4304 · Labuan 5.2831,115.2308 · Tuaran 6.1782,116.2348);
  - then `update users set status` (u6 Suspended);
  - then `insert materials` with explicit ids and `setval` on the identity;
  - plus an `auth.identities` row per user (required for email login).
  - Every statement is idempotent (`on conflict do nothing` / guarded updates), so re-running `npm run db:seed` is safe.
- Test: `src/lib/rls.db.test.ts` (signs in as seeded demo accounts; restores changed rows in `afterEach`).
- Modify: `package.json`: script `db:seed` (`tsx scripts/gen-seed.ts && supabase db push --include-seed`).

- [ ] **Step 1:** Update `supplierOrderView.test.ts` to the new ids. Run `npm test`. Expected: FAIL.
- [ ] **Step 2:** Update `seed.ts`. Run `npm test`. Expected: PASS.
- [ ] **Step 3: Write `rls.db.test.ts`.**
  - `contractor sees only verified suppliers' active materials`: u2's list contains materials of u1/u7 and none of u4/u5 (Pending) or u6 (Rejected + Suspended).
  - `supplier cannot update another supplier's material`: u1 updates material 2 (u6's) → 0 rows affected.
  - `admin can verify a supplier`: admin sets u4 to Verified → succeeds; restore Pending.
  - `contractor cannot read another contractor's projects`: u8 selects u2's default project → 0 rows.
  - `suspended supplier cannot update material`: admin suspends u1; u1 updates material 1 → 0 rows; restore.
  
  Run `npm run test:db`. Expected: FAIL (demo accounts don't exist).
- [ ] **Step 4:** Write the generator, then run `npm run db:seed`.
- [ ] **Step 5:** Run `npm run test:db && npm test`. Expected: PASS.
- [ ] **Step 6:** Commit: `feat(db): seed demo accounts and materials; cross-account security tests`

### Task 4: API layer with domain mapping

**Files:**
- Create: `src/lib/api/mappers.ts`.
- Create: `src/lib/api/users.ts`, `src/lib/api/materials.ts`.
- Test: `src/lib/api/mappers.test.ts` (unit).
- Test: `src/lib/api/api.db.test.ts`.

**Interfaces (Produces):**
```ts
// mappers.ts
toUser(row: UserRow & { suppliers?: SupplierRow | null; contractors?: ContractorRow | null; admins?: AdminRow | null }): User
//   name ← username; company ← company_name (admin: "SupplyKita Sdn Bhd"); address ← business_address | office_address;
//   phone ← phone_number; status ← status; category ← category; ssmStatus ← verify_status;
//   ssmRegNo ← ssm_number; ssmUploadDate ← ssm_submitted_at (YYYY-MM-DD)
toMaterial(row: MaterialRow & { suppliers: { company_name: string } }): Material
//   id ← String(material_id); qty ← stock_level; unit ← uom; price ← Number(unit_price);
//   supplier ← suppliers.company_name; supplierId ← supplier_id;
//   status ← getStockStatus(stock_level, min_stock); image ← public URL of image_path
// users.ts
listUsers(): Promise<User[]>                          // admin sees all; others see themselves
getCurrentUser(): Promise<User | null>
setUserStatus(userId: string, status: UserStatus): Promise<void>
updateSupplierProfile(userId: string, patch: SupplierProfilePatch): Promise<void>
// materials.ts
listMaterials(): Promise<Material[]>                   // RLS decides visibility
createMaterial(input: MaterialInput): Promise<Material>
updateMaterial(id: string, patch: Partial<MaterialInput>): Promise<Material>
deleteMaterial(id: string): Promise<void>
uploadMaterialImage(file: File): Promise<string>       // returns image_path; validates size/type before upload
```
`MaterialInput` = `{ name, category, price, qty, unit, minStock, district?, description?, grade?, weight?, imagePath?, isActive? }`.
`SupplierProfilePatch` = `{ name?, phone?, company?, address?, district?, category?, lat?, lng?, flatDeliveryFee? }`.
Every function throws an `ApiError(message)` with a human-readable message when Supabase returns an error.

- [ ] **Step 1: Write the mapper unit tests.**
  - Supplier row → User with `ssmStatus "Pending"`, `ssmUploadDate "2024-01-10"`.
  - Material row with `stock_level 45, min_stock 100` → `status "Low"`, `id "2"`.
  - Admin row → company `"SupplyKita Sdn Bhd"`.
- [ ] **Step 2: Write the db tests.**
  - As u1: `listMaterials()` contains `"Portland Cement 50kg"` with `price 19.5`.
  - `createMaterial` then `deleteMaterial` round-trip.
  - `uploadMaterialImage` with a 3 MB file throws `ApiError` before any network call.
- [ ] **Step 3:** Run both. Expected: FAIL.
- [ ] **Step 4:** Implement.
- [ ] **Step 5:** Run `npm test && npm run test:db`. Expected: PASS.
- [ ] **Step 6:** Commit: `feat: Supabase API layer for users and materials`

### Task 5: Real authentication in the app

**Files:**
- Modify: `src/app/state/AppState.tsx`.
- Modify: `src/app/routes/AuthRoutes.tsx`, `RequireRole.tsx`.
- Modify: `src/features/auth/SignupPage.tsx`: add Phone (optional), and labels unchanged.
- Modify: `e2e/smoke.spec.ts`: remove `pushPath` helpers where `goto` now works.
- Test: `src/app/state/AppState.test.tsx` (mock `@/lib/api/*` with `vi.mock`, because the store's job is orchestration).

**Interfaces (changes to `AppState`):**
```ts
authReady: boolean;                                   // false until the first getSession() resolves
login(email: string, password: string): Promise<string | null>;  // same error strings as Sprint 0
register(data: { role: "supplier" | "contractor"; name: string; company: string; email: string; password: string; phone?: string }): Promise<string | null>;
logout(): Promise<void>;
refreshUsers(): Promise<void>; refreshMaterials(): Promise<void>;
```
- `users` and `materials` come from the API. `setUsers` and `setMaterials` remain only as local overrides for the still-mock cart and orders pages.
- `login` on a Suspended user signs out again and returns `"This account has been suspended. Contact support."`.
- Supabase's "Invalid login credentials" maps to `"Invalid email or password."`.
- `RequireRole` and `HomeRedirect` render nothing until `authReady`.
- Session changes come from `supabase.auth.onAuthStateChange`.

- [ ] **Step 1: Update the unit tests** to the async API (same five behaviours as Sprint 0, plus `suspended user is signed out again`). Add e2e tests:
  - `session survives reload`: log in as supplier, `page.goto("/supplier/inventory")`, `page.reload()` → still on `/supplier/inventory` with h1 "Inventory Command Center".
  - `contractor cannot open admin pages` now uses `page.goto`.
- [ ] **Step 2:** Run `npm test && npm run e2e`. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run `npm test && npm run e2e && npm run typecheck`. Expected: PASS (all Sprint 0 e2e tests too).
- [ ] **Step 5:** Commit: `feat: Supabase authentication with persistent sessions`

### Task 6: SSM submission and admin verification

**Files:**
- Create: `supabase/migrations/20261016000003_ssm.sql`: RPCs (`security definer`, check the caller):
  - `submit_ssm(p_ssm_number text, p_doc_path text)`: caller must be a supplier; sets `ssm_number`, `ssm_doc_path`, `verify_status 'Pending'`, `ssm_submitted_at now()`, clears `ssm_reject_reason` and `ssm_reviewed_by`.
  - `review_ssm(p_supplier_id uuid, p_approve boolean, p_reason text default null)`: admin only; sets Verified or Rejected plus reason and `ssm_reviewed_by`. Rejecting without a reason raises an exception.
- Create: `src/lib/api/ssm.ts`:
  - `submitSsm(ssmNumber: string, file: File): Promise<void>` (uploads `ssm-docs/{uid}/{timestamp}-{filename}`, then RPC);
  - `reviewSsm(supplierId: string, approve: boolean, reason?: string): Promise<void>`;
  - `getSsmDocUrl(path: string): Promise<string>` (signed URL, 10 minutes).
- Modify: `src/features/ssm/SupplierSSM.tsx`:
  - the existing dropzone becomes a real `<input type="file">`;
  - shows `ssm_reject_reason` in the existing "Document Rejected" box.
- Modify: `src/features/ssm/AdminVerification.tsx`:
  - the review modal opens the signed URL ("View document");
  - Reject requires a reason textarea.
- Modify: `src/components/layout/Sidebar.tsx`: the pending badge comes from `users`.
- Test: `src/lib/api/ssm.db.test.ts`:
  - `rejected supplier re-submits and returns to Pending with reason cleared` (u6 is Rejected in seed; admin un-suspends first, then restore);
  - `reject without reason is refused`;
  - `contractor cannot call review_ssm`.

- [ ] **Step 1:** Write the tests. Run `npm run test:db`. Expected: FAIL.
- [ ] **Step 2:** Write the migration, push it, and regenerate types.
- [ ] **Step 3:** Implement the API and UI.
- [ ] **Step 4:** Run `npm run test:db && npm test && npm run typecheck`. Expected: PASS.
- [ ] **Step 5:** Commit: `feat: SSM document upload and admin review`

### Task 7: Opening hours logic and supplier hours data

**Files:**
- Create: `src/lib/hours.ts`.
- Create: `src/lib/api/hours.ts`.
- Test: `src/lib/hours.test.ts`.

**Interfaces (Produces):**
```ts
type WeeklyHours = { weekday: number; opensAt: string | null; closesAt: string | null; isClosed: boolean }[]; // "08:00"
openStatus(hours: WeeklyHours, now: Date): { open: boolean; label: string };
// label examples: "Open · closes 5:00 pm", "Closed · opens 8:00 am", "Closed · opens Mon 8:00 am", "Hours not set"
DEFAULT_HOURS: WeeklyHours;   // Mon–Fri 08:00–17:00, Sat 08:00–13:00, Sun closed
getHours(supplierId: string): Promise<WeeklyHours>;      // DEFAULT_HOURS shape if none saved
saveHours(hours: WeeklyHours): Promise<void>;           // upsert all 7 rows for the caller
```
`now` is converted to Asia/Kuching with `Intl.DateTimeFormat(…, { timeZone: "Asia/Kuching" })`. Never use local time.

- [ ] **Step 1: Write tests** (use UTC instants):
  - `2026-10-16T01:00:00Z` (Fri 09:00 MYT) → `open true`, `"Open · closes 5:00 pm"`.
  - `2026-10-16T10:00:00Z` (Fri 18:00) → `"Closed · opens Sat 8:00 am"`.
  - `2026-10-18T02:00:00Z` (Sun 10:00) → `"Closed · opens Mon 8:00 am"`.
  - Exactly at closing time (`2026-10-16T09:00:00Z`, 17:00) → closed.
  - Empty array → `"Hours not set"`.
- [ ] **Step 2:** Run `npm test`. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run `npm test`. Expected: PASS.
- [ ] **Step 5:** Commit: `feat: supplier opening-hours logic`

### Task 8: Supplier profile with map and hours

**Files:**
- Modify: `src/features/profile/SupplierProfile.tsx`:
  - the existing fields save via `updateSupplierProfile`;
  - add a "Location" card and an "Opening hours" card in the same card style.
- Create: `src/features/profile/LocationPicker.tsx`:
  - a Leaflet map with OSM tiles and attribution, plus a draggable marker;
  - a search box that queries `https://nominatim.openstreetmap.org/search?format=json&countrycodes=my&q=…` on submit only;
  - `onChange({ lat, lng, address })`.
- Create: `src/features/profile/HoursEditor.tsx`: seven rows (day, open toggle, two `<input type="time">`), validated `opens < closes`.
- Modify: `src/main.tsx`: import `leaflet/dist/leaflet.css`.
- Test: `e2e/supplier-profile.spec.ts`: as supplier u1, change Saturday to closed, save, reload → Saturday still closed. Then restore the defaults.

- [ ] **Step 1:** Write the e2e test. Run `npm run e2e -- supplier-profile`. Expected: FAIL.
- [ ] **Step 2:** Implement and install `leaflet@1.9.4`, `react-leaflet@4.2.1`, `@types/leaflet`.
- [ ] **Step 3:** Run `npm run e2e && npm run typecheck`. Expected: PASS. Manual check in the browser pane: drag the pin, save, reload → pin persists.
- [ ] **Step 4:** Commit: `feat: supplier location map and opening hours`

### Task 9: Inventory on Supabase and the sprint checkpoint test

**Files:**
- Modify: `src/features/inventory/SupplierInventory.tsx`:
  - the add/edit modal, inline price edit and delete call the `materials.ts` API and then `refreshMaterials()`;
  - the photo cell becomes a real upload (`uploadMaterialImage`);
  - errors show in the existing red alert style.
  - Props change to `{ user: User }`; the page reads materials from `useAppState()`.
- Modify: `src/app/routes/SupplierRoutes.tsx` (props).
- Test: `e2e/checkpoint-sprint1.spec.ts`. In one test, using a fresh email:
  1. Sign up as a supplier.
  2. Submit SSM with a fixture PDF (`e2e/fixtures/ssm.pdf`, 1 page).
  3. Add a material "Checkpoint Sand <timestamp>" with a fixture photo.
  4. Log in as a contractor; the material is **not** in the catalogue.
  5. Log in as admin; approve the supplier.
  6. Log in as a contractor; the material **is** in the catalogue with the photo.

- [ ] **Step 1:** Write the checkpoint test. Run `npm run e2e -- checkpoint`. Expected: FAIL.
- [ ] **Step 2:** Implement.
- [ ] **Step 3:** Run `npm test && npm run test:db && npm run e2e && npm run typecheck && npm run build`. Expected: all PASS.
- [ ] **Step 4:** Commit: `feat: inventory on Supabase with photo upload`

### Task 10: Checkpoint with user
- [ ] In the browser pane:
  1. Sign up a new supplier, upload SSM, set the map pin and hours, and add stock with a photo.
  2. As admin, approve the supplier.
  3. As a contractor, see the new stock in the catalogue.
- [ ] Send screenshots. **Wait for the user's approval before Sprint 2.**
