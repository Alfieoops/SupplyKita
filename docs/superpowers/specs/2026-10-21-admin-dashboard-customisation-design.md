# Admin Dashboard Customisation and Profile (Design)

**Status:** agreed in conversation with the user (all four sections approved). This document is written for the user to review.
**Builds on:** `2026-10-15-supplykita-design.md` (admin dashboard §5; security pattern §2–3).

## 1. Purpose

The admin side should feel like the owner's own:
- the admin chooses what the dashboard shows, and in what order;
- it shows the owner's name;
- it offers more useful widgets;
- the owner can edit their details and password inside the app.

**Who uses it:** one admin, the project owner (Mohammad Alfian).

**Success:**
- A layout saved on one computer appears on any other, including the live site.
- Nothing the owner sets is undone by a demo reset.
- No existing test or the evaluation flow breaks.

**Out of scope:**
- customising the supplier and contractor dashboards (the storage allows it later);
- drag and drop;
- changing the sign-in email.

## 2. Widgets and the Customise panel

There are ten widgets, each identified by a fixed id:

| Id | Title | Size | Content |
|---|---|---|---|
| `total-users` | Total users | small | count of all users |
| `suppliers` | Suppliers | small | count of suppliers |
| `contractors` | Contractors | small | count of contractors |
| `total-orders` | Total orders | small | `report_admin().total_orders` (as now) |
| `sales-month` | Sales this month | small | accepted orders this month vs last month (see §5) |
| `ssm-queue` | SSM queue | small | suppliers with SSM status Pending; "Review" button to `/admin/verification`; "All caught up" at zero |
| `demand-chart` | Most demanded materials | chart | as now |
| `regional-gaps` | Regional supply gaps | chart | as now |
| `order-trend` | Order volume trend | wide | as now |
| `recent-signups` | Recent sign-ups | list | 5 newest supplier/contractor accounts: name, role, date joined, status (admins excluded) |

**Default layout:** all ten widgets visible, in the order above.

**Layout on screen:**
- Small cards sit four per row on desktop and two on a phone.
- Charts take half a row on desktop.
- The wide chart and the list take a full row.
- On a phone, every chart and list takes a full row.

**Greeting:**
- Above the widgets: "Good morning / afternoon / evening, <first name>", followed by today's date.
- The time of day is in Malaysian time (Asia/Kuching): morning before 12:00, afternoon before 18:00, evening after that.

**Customise panel.** A **Customise** button at the top right opens a side panel.
- **Rows:** one row per widget in the current order, each with a show/hide switch and ↑ / ↓ buttons. ↑ on the first row and ↓ on the last are disabled.
- **Preview:** the dashboard previews changes while the panel is open.
- **Save:** saves the layout, closes the panel and shows the toast "Dashboard saved".
- **Cancel:** discards the changes.
- **Reset to default:** puts back the default layout as unsaved changes; Save is still needed.
- **Empty dashboard:** if every widget is hidden, the dashboard shows "Your dashboard is empty", with a button that opens Customise.

## 3. Storing the layout

**Table `public.dashboard_layouts`:**
- `user_id uuid primary key references public.users on delete cascade`
- `layout jsonb not null`: an ordered array of `{ "id": text, "visible": boolean }`
- `updated_at timestamptz not null default now()`

**Access:**
- **Read:** RLS allows each user to select only their own row.
- **Write:** only through `save_dashboard_layout(p_layout jsonb) returns void`, a security-definer function. It refuses with a readable message when:
  - the caller is not signed in, or not active ("Your account cannot make changes right now");
  - the layout is not an array of 1–50 entries, each with a text `id` (at most 50 characters) and a boolean `visible`;
  - an id appears twice ("Each widget can appear only once").
- **Unknown ids:** the database does not keep a list of widget ids. The client ignores unknown ids on load, so adding widgets later needs no migration.
- **Saving:** the function upserts the caller's row.

**Merging a saved layout with the current widget list (client, a pure function):**
- Widgets are taken in their saved order with their saved visibility.
- Ids the client doesn't know are dropped.
- Known widgets missing from the saved layout are appended at the end, visible.
- With no saved row, or when loading fails, the client uses the default. A failed load also shows a small notice: "Couldn't load your saved layout; showing the default."

**When saving fails:** the panel stays open with the error, and the changes are kept.

**Demo reset and cleanup:**
- `db:seed` never writes `dashboard_layouts`.
- `db:clean-tests` removes test accounts, and their rows go with them by cascade.

## 4. Profile, name and password

**Name:**
- The seeded admin becomes **Mohammad Alfian**, company **SupplyKita**.
- `src/app/state/seed.ts` is updated, so a new database is created with these.
- A migration updates the existing admin row once, by email `admin@supplykita.com`.
- The seed still never overwrites an existing account's name or phone.

**Profile page.** A new admin page **Profile** at `/admin/profile` (page id `a-profile`), added to the admin menu.
- **Your details:**
  - Name: editable, 1–100 characters.
  - Phone: editable, optional, at most 30 characters.
  - Email: read-only, with the note "This is your sign-in address."
  - Role: read-only, "Administrator".
  - Save uses the existing own-row update on `public.users`: RLS already allows it, and the guard trigger already blocks email, role and status changes.
- **Change password:**
  - Fields: current password, new password, and confirm new password.
  - The client refuses a new password under 8 characters ("At least 8 characters") and a mismatch ("The new passwords don't match").
  - The current password is checked by signing in with it. A failure shows "Current password is incorrect", and nothing changes.
  - The password is then updated with `supabase.auth.updateUser`.
  - On success, the toast "Password changed" appears, with a note: "Update ADMIN_PASSWORD in .env.local so the automated tests can still sign in."

**Demo reset and the admin password:**
- **`npm run db:seed` (via `scripts/set-admin-password.ts`):** sets the admin password from `ADMIN_PASSWORD` **only if it is still `demo123`**, meaning a brand-new database. It checks this in SQL with `encrypted_password = extensions.crypt('demo123', encrypted_password)`. Otherwise it prints "Admin password left as it is (already set)".
- **New command `npm run admin:reset-password`:** always sets it from `ADMIN_PASSWORD`. This is the recovery path.
- **Docs:** `DEMO-LOGINS.md` and `docs/before-go-live.md` describe both commands.

## 5. Widget data

These widgets are computed client-side from data the admin already loads (`users` and `orders` in AppState), as pure, unit-tested functions:
- **`salesThisMonth(orders, now)`:**
  - returns `{ current, previous, change }`;
  - counts only orders with status Processing, Shipped or Delivered, which matches Reports;
  - assigns each order to a month by its order date in Asia/Kuching;
  - `change` is `(current − previous) / previous`, or `null` when `previous` is 0 (shown as "New this month").
- **`ssmQueueCount(users)`:** suppliers with `ssmStatus === "Pending"`.
- **`recentSignups(users, 5)`:** suppliers and contractors sorted by join date, newest first.
  - This needs a new `joinedAt` field on `User`, mapped from `users.created_at`.

## 6. Testing (test-first)

- **Unit tests:**
  - **Layout merge:** the default; saved order and visibility; a new widget appended; an unknown id dropped; move up/down at the edges.
  - **Data functions:** month boundary in Malaysian time, previous = 0, the SSM count, newest five.
  - **Greeting:** time-of-day boundaries.
  - **Customise panel:** hide + move + Save calls save with the right layout; Cancel restores; Reset gives the default; an empty dashboard shows its message.
  - **Profile page:** saving details; short or mismatched new password refused without a call; wrong current password shows the message.
- **Database tests:**
  - own row only: another user's layout is not readable;
  - invalid layouts refused (not an array, bad entry, duplicate id), and a suspended user refused;
  - the profile update can't change email;
  - `set-admin-password` leaves a non-demo password alone.
- **Browser test:**
  - admin hides a widget, moves another to the top, saves, reloads, and the layout persists;
  - on the profile page: changes the phone; changes the password and back again.
- **Done when:** all suites pass with no retries, the live site is redeployed, and the owner has seen it before merge.
