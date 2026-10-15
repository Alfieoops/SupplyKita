# SupplyKita: Project 2 Design Spec

**Date:** 15 Oct 2026 · **Target:** 1 Nov 2026, full scope, as fast as possible (status reported honestly at each checkpoint) · **Author:** Mohammad Alfian Padasian (BI23110268)

## 1. Context

SupplyKita (FYP, UMS FCI) replaces WhatsApp/phone material ordering between construction suppliers and contractors in Sabah. Project 1 (report, viva 29 Apr 2026) produced the proposal and a Figma Make prototype (React + TS + Tailwind, single 2,146-line `App.tsx`, all data in memory, plaintext passwords, several hardcoded figures).

Project 2 turns that prototype into a working system, **building on the existing screens and visual style** (navy `#2C3E50` / `#1a252f`, yellow `#F1C40F`, industrial feel).

**Success means:** three roles can sign up, log in, and run the full procurement loop on real, persisted data; every module in report Table 1.2 works; there is measurable evidence for Objective 3.

### Decisions made

| Topic | Decision | Report impact |
|---|---|---|
| Stack | React (existing) + Supabase | Report says HTML/CSS/PHP/MySQL → add a "technology change" justification in Project 2; MySQL → PostgreSQL |
| Code approach | Refactor the prototype step by step (no rewrite) | none |
| Payments | Simulated: method + uploaded slip, supplier verifies | none |
| Maps | OpenStreetMap + Leaflet, Nominatim search (no key, no billing) | new feature |
| Scope additions | Messaging, supplier location + working hours, delivery fee | new features |

### Open item
- **Chapter 4 of the report** (requirements tables, data dictionary 4.5, ERD) was not in the supplied text, which ends at §3.2.3. The data model below must be reconciled against the data dictionary **before tables are created (day 3)**.

## 2. Architecture

```
React (Vite + TS + Tailwind, existing look), deployed on Vercel
 ├─ src/app/routes/      /login /signup /supplier/* /contractor/* /admin/*   (react-router, already a dependency)
 ├─ src/features/<f>/    auth, inventory, catalog, cart, orders, quotes, messages,
 │                       notifications, invoices, ssm, profile, reports, admin
 ├─ src/components/      shared badges, KPICard, modals, layout (moved out of App.tsx)
 ├─ src/lib/supabase.ts  the single client
 └─ src/lib/api/<f>.ts   data access per feature; screens never call Supabase directly
Supabase (free tier)
 ├─ Auth       email + password; role on profiles
 ├─ Postgres   tables in §3; Row-Level Security on every table
 ├─ Storage    buckets: ssm-docs (private), payment-slips (private), material-images (public)
 ├─ Realtime   messages, notifications, order status
 └─ SQL functions (RPC) for multi-step writes: checkout, accept_order, accept_quote, report aggregates
```

**Rules**
- Row-Level Security: suppliers see only their own materials/orders/conversations; contractors see only theirs plus the public catalogue; admins see everything. Enforced in the database, not only the UI.
- Only materials from **SSM-verified, active** suppliers appear in the catalogue.
- Values that can be computed are never stored: stock status, project spend, order totals (except price snapshots on `order_items`).
- Stock is deducted when an order is **accepted** (supplier accepts, or a quote is accepted), inside one database function that locks the row and rejects the change if there isn't enough stock.
- Cart is held in the browser (localStorage, one per user), not in the database.
- Demo quick-login buttons stay, pointing at seeded Supabase accounts.

## 3. Data model

Names follow the report (User, Admin, Supplier, Contractor, Project, Material, Order, OrderItem); **(new)** marks additions.

| Table | Columns (key ones) | Notes |
|---|---|---|
| `profiles` (User) | id → auth.users, email, full_name, phone, role, status (active/suspended), created_at | |
| `admins` | profile_id | 1:1 |
| `suppliers` | profile_id, company, address, district, category, **lat, lng, formatted_address**, flat_delivery_fee, ssm_reg_no, ssm_status (not_submitted/pending/verified/rejected), ssm_doc_path, ssm_submitted_at, ssm_reviewed_by, ssm_reject_reason | |
| `supplier_hours` (new) | supplier_id, weekday 0–6, opens_at, closes_at, is_closed | open-now computed in Asia/Kuching (UTC+8) |
| `contractors` | profile_id, company, address, district | |
| `projects` | id, contractor_id, name, location, district, **lat, lng**, status, budget | spent = computed |
| `materials` | id, supplier_id, name, category, description, grade, weight, unit, price, qty, min_stock, image_path, is_active | status = computed |
| `procurements` (new) | id, contractor_id, project_id, delivery_address, payment_method, created_at | one checkout → n orders (one per supplier) |
| `orders` | id, procurement_id, contractor_id, supplier_id, project_id, quote_id, status, po_no, invoice_no, delivery_fee, payment_status, payment_method, due_date, delivery_address, cancel_reason, created_at | |
| `order_items` | order_id, material_id, name, unit, qty, unit_price | price snapshot |
| `order_status_history` (new) | order_id, status, changed_by, changed_at | tracking timeline + Objective 3 timings |
| `payments` (new) | order_id, method, amount, slip_path, status, verified_by, created_at | |
| `conversations` (new) | id, supplier_id, contractor_id (unique pair), last_message_at | |
| `messages` (new) | conversation_id, sender_id, kind (text/quote/order_event), body, quote_id, order_id, read_at, created_at | |
| `quotes` (new) | id, conversation_id, contractor_id, supplier_id, project_id, status, needed_by, valid_until | |
| `quote_revisions` (new) | quote_id, round, proposed_by, items jsonb, delivery_fee, lead_time_days, note, created_at | |
| `ratings` (new) | order_id (unique), contractor_id, supplier_id, score 1–5, comment | |
| `notifications` (new) | user_id, type, title, body, link, read_at, created_at | created by DB triggers |

## 4. Key flows

### Order lifecycle
`Pending → Accepted → Shipped → Delivered`, or `Cancelled`.
- The supplier accepts (stock is deducted), then marks the order shipped.
- **The contractor marks it Delivered** by confirming receipt, which opens the rating prompt (report Fig. 4.20).
- Contractors can cancel while the order is Pending; suppliers can cancel with a required reason.
- Every change writes a row to `order_status_history`.

### Checkout
- The cart is grouped by supplier, with one `procurement` and one `order` per supplier.
- Each order's delivery fee is that supplier's flat fee.
- Payment method: Online Banking / Bank Transfer / Credit Terms (30 days).
- Contractor uploads a slip, and the supplier verifies it, which sets payment to Paid.

### Messaging
- One conversation per supplier–contractor pair.
- **Only contractors start conversations**; suppliers reply in existing threads or in threads attached to an order.
- Text messages, photo/PDF attachments (≤5 MB, private storage), and quote and order-event cards.
- Unread counts and read receipts, updated in real time.

### Quotation and negotiation (report Fig. 4.16)
```
Contractor: Request quote (items, qty, project, needed-by, optional target price)
  → Supplier: Offer (unit prices, delivery fee, lead time, valid until)  |  Decline
  → Contractor: Accept  |  Counter  |  Decline
  → Supplier:   Accept  |  Counter  |  Decline      … up to 5 rounds
Accept → order created with status Accepted at the agreed prices (stock deducted; fails cleanly if out of stock)
```
- Each round is a `quote_revision`, shown as a card in the chat with the actions available at that step.
- A quote expires once `valid_until` has passed; this is checked whenever the quote is read, so there is no cron job.

### SSM verification
- The supplier uploads the certificate PDF/image to private storage, and its status becomes pending.
- The admin views the document and approves, or rejects with a reason.
- The supplier is notified. Materials become visible in the catalogue only once the supplier is verified.

### Notifications (DB triggers + Realtime, bell dropdown, mark all read, click opens the link)
| Who | When |
|---|---|
| Supplier | new order, quote request, counter-offer, payment slip uploaded, stock ≤ min_stock, SSM approved/rejected, new message |
| Contractor | order accepted/shipped/cancelled, quote offered/countered/declined, payment verified, new message |
| Admin | new SSM submission |

### Location and hours
- **Supplier profile:**
  - Leaflet map with a draggable pin and Nominatim address search.
  - Weekly hours editor.
- **Projects:** have a pin on the map.
- **Catalogue and compare:**
  - Distance from the selected project.
  - Sort by nearest.
  - "Open now / Closes 5pm" badge.
- **Contractor dashboard:** a map of their sites with nearby suppliers.

## 5. Reports

All figures come from SQL functions. Every report has a date-range filter, CSV export and a print stylesheet for PDF.
- **Admin:** sales value by month, orders by status, top materials and suppliers, average order→accepted and order→delivered times, SSM queue numbers, active vs suspended users.
- **Supplier:** revenue by month (replaces hardcoded RM 18,420), top materials, low stock, average quote response time, average rating.
- **Contractor:** spend per project against budget, spend by category.
- The hardcoded login-page statistics (500+ suppliers, etc.) are replaced with live counts or removed.

## 6. Left out (each can be added later without restructuring)
Email/SMS notifications, real payment gateway, admin access to private chats, disputes, public-holiday closures, per-branch hours.

## 7. Testing and evaluation
- **Vitest** for pure logic: stock status, open-now, distance (haversine), totals.
- **Security (RLS) script:** logs in as each role and confirms another user's rows can't be read.
- **Playwright end-to-end tests:**
  - Main order path: supplier signs up → admin verifies → supplier lists a material → contractor orders → supplier accepts and ships → contractor confirms delivery and rates.
  - Quote negotiation into an order.
  - SSM rejection and re-upload.
  - Order cancellation.
- **Objective 3 kit:**
  - Timed tasks done on SupplyKita and then via WhatsApp.
  - SUS questionnaire.
  - Participant instructions and a results template.
  - Timings come from `order_status_history`.

## 8. Delivery plan (target 1 Nov, full scope)

| Days | Dates | Work | Checkpoint (user approves before moving on) |
|---|---|---|---|
| 1–2 | 16–17 Oct | Sprint 0: run outside Figma, git repo, split `App.tsx` into routes/features with no behaviour change; Supabase project linked | Every screen looks identical |
| 3–6 | 18–21 Oct | Schema + RLS + seed, auth, SSM upload/verification, supplier profile (map + hours), inventory with photos | Sign up as a supplier, get approved, add stock |
| 7–10 | 22–25 Oct | Catalogue (verified suppliers, distance, open-now), compare, cart, checkout split, order lifecycle, payment slips, invoices, ratings | A full order from start to finish |
| 11–13 | 26–28 Oct | Notifications, real reports and dashboards, CSV/PDF | Numbers match activity |
| 14–16 | 29–31 Oct | Messaging (with attachments) + multi-round quotes, Vercel deploy, tests, evaluation kit | Negotiate a quote into an order on the live URL |

**The order of work protects what the report requires:** Table 1.2 modules come first, and messaging and quotes come last.

**Needed from the user:**
- Supabase and Vercel accounts by day 2.
- Chapter 4 by day 3.
- Same-day checkpoint replies.

**Risk:** the free Supabase tier pauses after about 7 days without activity. Wake the project up before the viva and demo.
