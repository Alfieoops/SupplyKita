# Admin Dashboard Customisation and Profile (Implementation Plan)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** the admin chooses, hides and reorders 10 dashboard widgets, with the layout saved to their account. The dashboard greets them by name. A Profile page edits name and phone and changes the password, and the demo reset no longer overwrites a changed admin password.

**Architecture:**
- **Layout storage:** one new table, `dashboard_layouts`, with read-only RLS and a security-definer `save_dashboard_layout`, the project's usual pattern.
- **Widget logic:** the registry, layout merging and widget data are pure functions in `src/features/dashboard/`.
- **Dashboard:** the admin dashboard renders widgets from the merged layout, and a Customise panel edits a draft copy.
- **Profile:** a new admin page reuses the own-row `users` update. The password changes through Supabase Auth after re-checking the current password.

**Tech Stack:** as Sprints 1–5 (React, TypeScript, Vite, Tailwind, Supabase, Vitest, Playwright).

**Spec:** `docs/superpowers/specs/2026-10-21-admin-dashboard-customisation-design.md`

## Global Constraints
- **Widget ids** (exact, in default order): `total-users`, `suppliers`, `contractors`, `total-orders`, `sales-month`, `ssm-queue`, `demand-chart`, `regional-gaps`, `order-trend`, `recent-signups`. All are visible by default.
- **Widget sizes:**
  - small: the first six;
  - chart: `demand-chart`, `regional-gaps`;
  - wide: `order-trend`, `recent-signups`.
- **Layout JSON:** an ordered array of `{ "id": string, "visible": boolean }` with 1–50 entries; each id has 1–50 characters and appears once.
- **Copy, verbatim:**
  - Greetings: "Good morning, <first name>", "Good afternoon, …" and "Good evening, …". The cut-offs are 12:00 and 18:00 in Asia/Kuching.
  - Toasts: "Dashboard saved", "Password changed".
  - Customise notices: "Couldn't load your saved layout; showing the default." and "Your dashboard is empty".
  - SSM queue at zero: "All caught up". Sales with no previous month: "New this month".
  - Database errors: "Each widget can appear only once"; "Your account cannot make changes right now".
  - Password checks: "At least 8 characters", "The new passwords don't match", "Current password is incorrect".
  - Email note: "This is your sign-in address."
  - Password success note: "Update ADMIN_PASSWORD in .env.local so the automated tests can still sign in."
- **Admin identity:**
  - Name **Mohammad Alfian**, company **SupplyKita**.
  - The sign-in email stays `admin@supplykita.com` and is never editable.
- **Profile limits:** name 1–100 characters (trimmed); phone optional, at most 30 characters.
- **Never print `ADMIN_PASSWORD`.** It reaches the database only through the temp-file path in `scripts/set-admin-password.ts`.
- **Malaysian time** (`Asia/Kuching`) for every month and greeting calculation.

## Review Focus
1. **A layout saved before a widget existed.** Expected: the new widget appears at the end, visible, with nothing lost. (Task 2 test `appends widgets the saved layout doesn't know`.)
2. **Network failure while saving or loading the layout.** Expected: Save keeps the panel open with the error; a failed load shows the default plus the notice. (Task 4 tests.)
3. **The admin changes the password, then runs `npm run db:seed`.** Expected: the password is unchanged, and `npm run admin:reset-password` restores the `.env.local` one. (Task 5 db test.)
4. **A browser test fails midway through the password change.** Expected: the admin password is still restored, so later runs can sign in. (Task 6 uses `finally` plus `admin:reset-password`.)
5. **Every widget hidden, then saved.** Expected: "Your dashboard is empty" with a Customise button, which reopens the panel. (Task 4 test.)

---

### Task 1: Layout storage and admin name (database)

**Files:**
- Create: `supabase/migrations/20261021000002_dashboard_layouts.sql`
- Modify: `src/types/database.ts` (regenerate with `npm run db:types`)
- Test: `src/lib/dashboard.db.test.ts` (new)

**Interfaces:**
- Produces:
  - table `public.dashboard_layouts(user_id uuid pk → users on delete cascade, layout jsonb not null, updated_at timestamptz not null default now())`;
  - RPC `save_dashboard_layout(p_layout jsonb) returns void`, granted to `authenticated` only.

- [ ] **Step 1: Write the failing db tests** in `src/lib/dashboard.db.test.ts`. Use `signUpFresh("contractor")` twice, plus `signInAs("admin@supplykita.com")`.
  - `it("saves and reads back the caller's own layout")`: save `[{id:"a",visible:true},{id:"b",visible:false}]`, then select it back as the same user, equal.
  - `it("hides other users' layouts")`: user B selecting `user_id = A` gets 0 rows.
  - `it("refuses a layout that is not a list of widgets")`: `{}` → error; `[]` → error; `[{id:1,visible:true}]` → error; 51 entries → error.
  - `it("refuses a widget listed twice")`: error matches `/only once/`.
  - `it("refuses a suspended account")`: the admin suspends user B; B's save errors with `/cannot make changes/`.
  - `it("names the admin Mohammad Alfian")`: the admin's `users.username` is `"Mohammad Alfian"`, and `admins.full_name` is the same.
- [ ] **Step 2: Run** `npm run test:db -- dashboard`. **Expected:** FAIL. The function and table don't exist yet, and the name is "Nurul Huda".
- [ ] **Step 3: Write the migration.**
  - **Table:** create it, enable RLS, and add the policy `dashboard_layouts_select` (`user_id = auth.uid()`).
  - **`save_dashboard_layout`:** security definer.
    - Raise "Your account cannot make changes right now" unless `auth.uid()` is set and `is_active_user()`.
    - Validate: `jsonb_typeof = 'array'`, length 1–50, and every element an object with a string `id` of length 1–50 and a boolean `visible`. Otherwise raise "The layout must list each widget with whether it is shown".
    - Raise "Each widget can appear only once" if `count(distinct id) <> length`.
    - Upsert on `user_id` with `updated_at = now()`.
  - **Grants:** revoke from `public` and `anon`; grant to `authenticated`.
  - **Admin name:** `update public.users set username = 'Mohammad Alfian' where email = 'admin@supplykita.com'` and `update public.admins set full_name = 'Mohammad Alfian' where admin_id = (select user_id from public.users where email = 'admin@supplykita.com')`. Wrap them in `set_config('supplykita.trusted','on',true)` only if the users guard trigger refuses them; username isn't guarded, so it should not be needed.
- [ ] **Step 4: Run** `npm run db:push && npm run db:types && npm run test:db -- dashboard`. **Expected:** PASS (6/6).
- [ ] **Step 5: Commit** `feat(db): dashboard_layouts with save_dashboard_layout; admin is Mohammad Alfian`

### Task 2: Widget registry, layout logic and widget data (pure)

**Files:**
- Create: `src/features/dashboard/widgets.ts`, `src/features/dashboard/widgets.test.ts`
- Modify:
  - `src/types/domain.ts` (`User.joinedAt?: string`);
  - `src/lib/api/mappers.ts` (`joinedAt: row.created_at`; admin company `"SupplyKita"`);
  - `src/lib/api/mappers.test.ts`.

**Interfaces:**
- Consumes: `monthlyRevenue(orders, now)` from `src/features/dashboard/revenue.ts`, unchanged. This is the spec's `salesThisMonth`: it already counts Processing/Shipped/Delivered by Malaysian month and returns `changePct: null` when last month is 0, so no new function is written.
- Produces, from `widgets.ts`:
  - `type WidgetId` (the 10 ids), `type WidgetSize = "small" | "chart" | "wide"`, `type LayoutEntry = { id: WidgetId; visible: boolean }`;
  - `WIDGETS: { id: WidgetId; title: string; size: WidgetSize }[]` (default order); `DEFAULT_LAYOUT: LayoutEntry[]`;
  - `mergeLayout(saved: unknown): LayoutEntry[]`;
  - `moveWidget(layout: LayoutEntry[], id: WidgetId, dir: -1 | 1): LayoutEntry[]`;
  - `toggleWidget(layout: LayoutEntry[], id: WidgetId): LayoutEntry[]`;
  - `greeting(name: string, now: Date): string`;
  - `ssmQueueCount(users: User[]): number`;
  - `recentSignups(users: User[], n = 5): User[]`.

- [ ] **Step 1: Write the failing unit tests** in `widgets.test.ts`:
  - `DEFAULT_LAYOUT` has the 10 ids in Global Constraints order, all visible.
  - `mergeLayout(null)` and `mergeLayout("junk")` equal `DEFAULT_LAYOUT`.
  - `mergeLayout([{id:"order-trend",visible:true},{id:"total-users",visible:false}])` starts `order-trend`, `total-users` (hidden), then the other 8 in default order, visible. This is the test `appends widgets the saved layout doesn't know`.
  - `mergeLayout([{id:"gone",visible:true},{id:"suppliers",visible:false}])` drops `gone`.
  - `moveWidget` of the first entry by −1, and of the last by +1, returns an equal layout. Moving `suppliers` by −1 swaps it with `total-users`.
  - `toggleWidget` flips only that entry.
  - `greeting("Mohammad Alfian", …)`:
    - `2026-10-21T03:59:00Z` (11:59 MYT) → "Good morning, Mohammad";
    - `04:00Z` (12:00) → "Good afternoon, Mohammad";
    - `10:00Z` (18:00) → "Good evening, Mohammad".
  - `ssmQueueCount` counts only suppliers with `ssmStatus "Pending"`.
  - `recentSignups`: from 7 users including an admin, it returns the 5 newest non-admins by `joinedAt`, newest first; users without `joinedAt` sort last.
  - In `mappers.test.ts`: `toUser` maps `created_at` to `joinedAt`, and an admin's company is `"SupplyKita"`.
- [ ] **Step 2: Run** `npm test -- widgets mappers`. **Expected:** FAIL (module missing; mapper assertions fail).
- [ ] **Step 3: Implement** `widgets.ts` and the mapper and domain changes. `mergeLayout` validates the shape of each saved entry, ignores bad entries, and treats duplicates as the first occurrence.
- [ ] **Step 4: Run** `npm test && npm run typecheck`. **Expected:** PASS. Fix any existing test that hard-codes "SupplyKita Sdn Bhd" by updating it to "SupplyKita", and note it in the ledger.
- [ ] **Step 5: Commit** `feat: dashboard widget registry, layout merge, greeting and widget data`

### Task 3: API for the layout and the profile

**Files:**
- Create: `src/lib/api/dashboard.ts`
- Modify: `src/lib/api/users.ts`
- Test: `src/lib/api/profile.db.test.ts` (new), plus Task 1's `src/lib/dashboard.db.test.ts` (add one API-level case)

**Interfaces:**
- Consumes: `mergeLayout`, `LayoutEntry` (Task 2); the `save_dashboard_layout` RPC (Task 1).
- Produces:
  - `getDashboardLayout(): Promise<LayoutEntry[]>`: the merged saved layout, or `DEFAULT_LAYOUT` when there is no row. It throws `ApiError` on failure.
  - `saveDashboardLayout(layout: LayoutEntry[]): Promise<void>`.
  - `updateMyProfile(userId: string, p: { name: string; phone?: string }): Promise<void>`: trims; refuses an empty or over-100 name and an over-30 phone with `ApiError` before any request; uses `checkChanged` on `users` `update({ username, phone_number })`.
  - `changePassword(email: string, current: string, next: string): Promise<void>`:
    1. Refuse `next.length < 8` with "At least 8 characters".
    2. `signInWithPassword({ email, password: current })`; on error throw `ApiError("Current password is incorrect")`.
    3. `supabase.auth.updateUser({ password: next })`; on error throw `ApiError` with its message.

- [ ] **Step 1: Write the failing db tests** in `profile.db.test.ts`, using the shared `supabase` client signed in as a `signUpFresh("contractor")` account:
  - `updateMyProfile` saves name `"  New Name "` as `"New Name"`, and phone.
  - A direct `users.update({ email: "x@y.z" })` on the own row errors (the guard), which pins that the email can't change.
  - `changePassword` with a wrong current password rejects with `/Current password is incorrect/`.
  - `changePassword` with the right one succeeds, and signing in with the new password works.

  In `dashboard.db.test.ts`: `getDashboardLayout()` returns `DEFAULT_LAYOUT` before any save, and after `saveDashboardLayout` it returns the saved order.
- [ ] **Step 2: Run** `npm run test:db -- profile dashboard`. **Expected:** FAIL (functions missing).
- [ ] **Step 3: Implement** `dashboard.ts` and the two `users.ts` functions.
- [ ] **Step 4: Run** `npm run test:db -- profile dashboard && npm run typecheck`. **Expected:** PASS.
- [ ] **Step 5: Commit** `feat: layout and profile API`

### Task 4: Customisable admin dashboard

**Files:**
- Create: `src/features/dashboard/CustomisePanel.tsx`
- Modify:
  - `src/features/dashboard/AdminDashboard.tsx` (render from layout; widget components inside it or in `AdminWidgets.tsx` if the file passes ~200 lines);
  - `src/app/routes/AdminRoutes.tsx` (load/save the layout; pass `orders`, `currentUser`).
- Test: `src/features/dashboard/AdminDashboard.test.tsx` (new)

**Interfaces:**
- Consumes: Task 2 (`WIDGETS`, `mergeLayout`, `moveWidget`, `toggleWidget`, `greeting`, `ssmQueueCount`, `recentSignups`, `DEFAULT_LAYOUT`), `monthlyRevenue`, and Task 3 (`getDashboardLayout`, `saveDashboardLayout`).
- Produces: `AdminDashboard` props `{ me: User; users: User[]; orders: Order[]; report: AdminReport | null; layout: LayoutEntry[]; layoutNotice?: string; onSaveLayout(l: LayoutEntry[]): Promise<void>; now?: Date }`.
  - `data-testid="widget-<id>"` on each rendered widget.
  - Panel `role="dialog"`, `aria-label="Customise dashboard"`.
  - Switch `aria-label="Show <title>"`; buttons `aria-label="Move <title> up"` / `"Move <title> down"`.
  - Buttons "Customise", "Save", "Cancel", "Reset to default".

- [ ] **Step 1: Write the failing unit tests** in `AdminDashboard.test.tsx` (mock `sonner`):
  - **Default rendering:** renders the greeting "Good morning, Mohammad" (pass `now`) and the 10 widgets in default order (read the `data-testid`s in DOM order).
  - **Hide and move:** open Customise, untick "Show Suppliers", click "Move Recent sign-ups up" twice. The preview reflects it. Save calls `onSaveLayout` with that layout, the panel closes, and `toast.success("Dashboard saved")` fires.
  - **Cancel:** after a change, Cancel restores the previous widgets, and `onSaveLayout` is not called.
  - **Reset to default:** puts back `DEFAULT_LAYOUT` in the preview (unsaved until Save).
  - **Save fails:** `onSaveLayout` rejects with `Error("offline")`. The panel stays open, shows "offline", and the draft is kept.
  - **All hidden:** a layout with every widget hidden shows "Your dashboard is empty", and its Customise button opens the panel.
  - **Load notice:** `layoutNotice` text is shown.
  - **Widget data:**
    - `widget-ssm-queue` shows the pending count and a "Review" link to `/admin/verification`, or "All caught up" at zero;
    - `widget-sales-month` shows RM this month, with "New this month" when last month is 0;
    - `widget-recent-signups` lists the 5 names.
- [ ] **Step 2: Run** `npm test -- AdminDashboard`. **Expected:** FAIL.
- [ ] **Step 3: Implement.**
  - **Grid:** `grid-cols-2 lg:grid-cols-4`. small → `col-span-1`; chart → `col-span-2`; wide → `col-span-2 lg:col-span-4`.
  - **Customise panel:** a right-side drawer, editing a draft copy of the layout. The dashboard renders the draft while the panel is open.
  - **Route (`AdminRoutes` Dashboard):**
    - load with `getDashboardLayout()` (on failure: `DEFAULT_LAYOUT` plus the notice);
    - `onSaveLayout` calls `saveDashboardLayout`, then sets the layout.
  - **Existing content:** keep the amber pending-SSM banner and the existing chart contents unchanged.
- [ ] **Step 4: Run** `npm test && npm run typecheck`. **Expected:** PASS. Existing e2e `admin-reports.spec.ts` still finds `kpi-total-orders`: keep that testid on the total-orders card.
- [ ] **Step 5: Commit** `feat: customisable admin dashboard with saved layout`

### Task 5: Profile page and demo-reset password rules

**Files:**
- Create: `src/features/profile/AdminProfile.tsx`, `src/features/profile/AdminProfile.test.tsx`, `scripts/reset-admin-password.ts`
- Modify:
  - `src/app/routes/paths.ts` (`a-profile` → `/admin/profile`, title "Profile");
  - `src/components/layout/Sidebar.tsx` (admin nav item "Profile", `UserCircle` icon);
  - `src/app/routes/AdminRoutes.tsx` (`profile` route);
  - `scripts/admin-password-sql.ts`, `scripts/admin-password-sql.test.ts`, `scripts/set-admin-password.ts`;
  - `package.json` (`"admin:reset-password": "tsx scripts/reset-admin-password.ts"`);
  - `src/app/state/seed.ts` (admin name "Mohammad Alfian", company "SupplyKita");
  - `docs/before-go-live.md`; `DEMO-LOGINS.md` (git-ignored; edit in place).
- Test: also `src/lib/admin-password.db.test.ts` (new); `e2e/smoke.spec.ts` (the admin nav now has 5 items)

**Interfaces:**
- Consumes: `updateMyProfile`, `changePassword` (Task 3); `refreshUsers` (AppState; the sidebar name updates because `currentUser` is derived from `users`).
- Produces:
  - `AdminProfile` props `{ me: User; onSaveDetails(p: { name: string; phone?: string }): Promise<void>; onChangePassword(current: string, next: string): Promise<void> }`.
  - `adminPasswordSql(password: string, opts: { email?: string; onlyIfDemo?: boolean } = {})`. The email defaults to the admin's. With `onlyIfDemo`, it adds `and encrypted_password = extensions.crypt('demo123', encrypted_password)`.

- [ ] **Step 1: Write the failing tests.**
  - **`AdminProfile.test.tsx`:**
    - shows the email read-only, with "This is your sign-in address.", and the role "Administrator";
    - Save details calls `onSaveDetails` with the trimmed name and phone;
    - new password "short" shows "At least 8 characters" with no call;
    - a mismatched confirm shows "The new passwords don't match" with no call;
    - when `onChangePassword` rejects with "Current password is incorrect", that message shows;
    - success shows the toast "Password changed" and the `.env.local` note text.
  - **`admin-password-sql.test.ts`:** `onlyIfDemo` adds the `crypt('demo123', encrypted_password)` condition; the `email` option targets that address; the default stays as now.
  - **`admin-password.db.test.ts`:** sign up a fresh contractor with password `test-pass-123`. Run `adminPasswordSql("other-pass-999", { email, onlyIfDemo: true })` through `npx supabase db query --linked -f <tempfile>` (execSync, as `quotes.db.test.ts` does). The old password still signs in and the new one does not.
- [ ] **Step 2: Run** `npm test -- AdminProfile admin-password-sql && npm run test:db -- admin-password`. **Expected:** FAIL.
- [ ] **Step 3: Implement.**
  - **Page:** `AdminProfile`, plus the route `{ path: "profile" }`.
    - `onSaveDetails` calls `updateMyProfile`, then `refreshUsers`.
    - `onChangePassword` calls `changePassword(me.email, …)`.
  - **Navigation:** sidebar item and paths entry.
  - **`set-admin-password.ts`:** use `onlyIfDemo: true`. Print "Admin password set from .env.local" when a row changed (detect it with a `returning` count in the query output), otherwise "Admin password left as it is (already set)".
  - **`reset-admin-password.ts`:** the same temp-file path without `onlyIfDemo`, printing "Admin password reset from .env.local".
  - **Seed data:** update `seed.ts` and regenerate `supabase/seed.sql` (`npx tsx scripts/gen-seed.ts`).
  - **Docs:** add both commands to `before-go-live.md` and `DEMO-LOGINS.md`; change the admin's name in `DEMO-LOGINS.md`.
  - **Smoke test:** add `a-profile` to the e2e smoke NAV list for Admin.
- [ ] **Step 4: Run** `npm test && npm run typecheck && npm run test:db -- admin-password && npm run db:seed`. **Expected:** PASS, and the seed prints "Admin password left as it is (already set)".
- [ ] **Step 5: Commit** `feat: admin profile page; demo reset keeps a changed admin password`

### Task 6: Browser test, live deploy and wrap-up

**Files:**
- Create: `e2e/admin-dashboard.spec.ts`

**Interfaces:**
- Consumes: Tasks 4–5 (labels and testids above); `signIn` from `e2e/login.ts`; `adminPassword()`.

- [ ] **Step 1: Write the browser tests** in `e2e/admin-dashboard.spec.ts`. A `beforeEach` signs in as Admin through the form. An `afterAll` runs `npm run admin:reset-password` (execSync, stdio ignored) and saves `DEFAULT_LAYOUT` for the admin.
  - **Layout persists:** open Customise; untick "Show Suppliers"; click "Move Recent sign-ups up" until it's first; Save. Expect "Dashboard saved". Reload, and expect the first widget `widget-recent-signups` and no `widget-suppliers`.
  - **Phone change:** on Profile, change the phone to "+6088-000 111" and save; reload; the phone field shows it.
  - **Password change:**
    1. Change the password from `adminPassword()` to `"E2E-temp-pass-1"` and expect "Password changed".
    2. Change it back. Use try/finally, so the `afterAll` reset also covers failure.
    3. Sign out, then sign in with `adminPassword()` and expect `/admin`.
- [ ] **Step 2: Run** `npx playwright test admin-dashboard --retries 0`. **Expected:** PASS (3/3).
- [ ] **Step 3: Run every suite.** `npm run typecheck && npm test && npm run test:db && npm run build && npm run e2e`. **Expected:** all PASS with no retries or flaky tests.
- [ ] **Step 4: Final review.** One fresh reviewer on the most capable model checks the whole branch against the spec and the Review Focus. Fix the Important findings test-first; ledger the minors.
- [ ] **Step 5: Show the user.** Ask before redeploying (`npm run deploy`). After the deploy, run `E2E_BASE_URL=https://supplykita.vercel.app npx playwright test smoke admin-dashboard --retries 0` (expect PASS), then merge to `main` after the user's OK.
