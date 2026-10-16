# Sprint 5: Deployment and Evaluation Kit (Implementation Plan)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:**
- **Go live for the evaluation:** SupplyKita runs on a public Vercel URL against the existing Supabase project. It is safe enough to hand to evaluation participants and examiners.
- **Close the deferred data-integrity findings** from the Sprint 2–4 reviews that a participant could actually hit.
- **Objective 3 kit:** timed tasks done on SupplyKita and then via WhatsApp, the SUS questionnaire, participant instructions, a results template, and timings taken from `order_status_history`.
- **Checkpoint (spec §8):** *negotiate a quote into an order on the live URL.*

**Architecture:**
- **No new modules.**
- **Database fixes:** one migration that tightens existing functions and policies, using the same `security definer` pattern.
- **Deployment:** a static Vite build on Vercel. `vercel.json` rewrites every path to `index.html` so deep links such as `/contractor/messages` work.
- **Keys and accounts:**
  - The browser gets only the publishable (anon) key, as now.
  - The admin password comes from an environment variable, so it is no longer `demo123` on a public site.
- **Evaluation kit:** printable Markdown documents in `docs/evaluation/`, plus a results spreadsheet.
- **Timings:** a script exports the timings the database already records.

**Tech Stack:** as Sprints 1–4, plus the Vercel CLI (run through `npx`, no global install).

**Spec:** `docs/superpowers/specs/2026-10-15-supplykita-design.md`: §2 (deployed on Vercel), §7 (testing and evaluation, Objective 3 kit), §8 (Sprint 14–16 checkpoint and the free-tier pause risk). Also `docs/before-go-live.md`.

## Decisions taken in planning (confirm with the user)
1. **The live site is an evaluation and demo site, not an open marketplace.**
   - **One Supabase project:** it stays, with no separate production project. The trade-off is that tests and participants share data. Test data is always prefixed `E2E-`/`E2E:` or `@test.supplykita.dev` and cleaned afterwards. Do not run tests during an evaluation session.
   - **Email confirmation stays off.** Supabase's built-in sender allows about 2 emails an hour, which would block participants signing up on the spot.
   - **Login limit:** stays at 300 per 5 minutes.
   - **Admin password:** no longer `demo123`. You choose it and type it into `.env.local` yourself (`ADMIN_PASSWORD`), and it is never shown in the app. The demo supplier and contractor keep `demo123` so examiners can log in. If someone messes up the demo data, `npm run db:seed` restores it.
   - **Quick-login box on the live site:** shows only the Supplier and Contractor buttons. The Admin button appears only in local development.
2. **Vercel deploys from the CLI, not from GitHub.**
   - The repo has no GitHub remote, and the CLI needs none.
   - You run `npx vercel login` yourself in the terminal; signing in is yours to do.
   - I then link the project, set the two `VITE_` variables and deploy. The first production deploy waits for your yes.
   - **Cost:** without GitHub there are no automatic redeploys, so each update is one command (`npm run deploy`).
3. **The evaluation kit is printable, not in the app.**
   - The SUS questionnaire and task sheets are documents you print or paste into Google Forms.
   - Results go into a spreadsheet that scores SUS automatically.
   - An in-app survey would need a new table, screens and tests for something used by about 10–20 people once. The cost is that SUS answers are typed into the spreadsheet by hand.
4. **Supabase `site_url` points at the Vercel URL, with localhost kept as an allowed redirect.** This changes a setting on the live project (`npx supabase config push`), so it waits for your yes at that step.

## Global Constraints
- **No secret keys:** never use or ask for the Supabase service_role/secret key. Vercel gets only `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.
- **Admin password:** `ADMIN_PASSWORD` lives only in `.env.local` (git-ignored). When it is unset, everything falls back to `demo123`, so a fresh clone still runs its tests locally. `.env.example` lists the variable with an empty value.
- **Deep links:** every app path on the live URL returns the app (HTTP 200), never Vercel's 404 page.
- **Test-data conventions are unchanged:**
  - Accounts: `@test.supplykita.dev`.
  - PO numbers: `E2E-…`.
  - Chat and quote notes: `E2E:…`.
- **Dates:** Malaysian calendar dates (`Asia/Kuching`) everywhere, including evaluation timings.
- **Text limits:** every limit added in Task 1 gets a readable error message, never a raw constraint error.
  - Order PO number: ≤ 50 characters.
  - Delivery address: ≤ 500.
  - Cancel reason: ≤ 500.
  - Driver name and vehicle number: ≤ 100 each.
  - Driver phone: ≤ 30.
  - ETA: ≤ 100.
  - Quote note: ≤ 1000, now enforced in the function with a message.
- **Quote prices and fees:**
  - Unit prices and delivery fees are rounded to 2 decimal places before they are stored.
  - Delivery fee ≤ RM 100,000.
  - Unit price ≤ RM 1,000,000.

## Review Focus
1. **An examiner opens a bookmarked deep link** (`/supplier/fulfillment?order=ORD-1035`) on the live URL while signed out. Expected: the login page, then that page after sign-in, never a Vercel 404. (Task 4 live check.)
2. **The Supabase free project has paused** before a session. Expected: the runbook says how to wake it, and the login page shows a readable error instead of hanging. (Task 5 runbook. Task 2 test: a failed sign-in request shows "Can't reach the server".)
3. **A participant signs up with the same email twice, or a typo address.** Expected: the existing sign-up error is shown, and the participant sheet tells facilitators to use the pre-assigned participant emails. (Task 5 doc.)
4. **A contractor picks a past "Needed by" date in a quote request.** Expected: the form refuses it, and so does the database. (Task 1 db test and Task 2 unit test.)
5. **Timings export run for a day with no orders.** Expected: a CSV with just the header row, not a crash. (Task 5 unit test.)

---

### Task 1: Data-integrity fixes (database)

**Files:**
- Create: `supabase/migrations/20261020000001_integrity_fixes.sql`
- Modify: `src/types/database.ts` (regenerate with `npm run db:types`)
- Test: `src/lib/integrity.db.test.ts` (new); `src/lib/quotes.db.test.ts`

**Interfaces:**
- Produces: no new functions. These re-created functions keep their signatures: `submit_payment_slip`, `review_payment`, `ship_order`, `cancel_order`, `place_order`, `request_quote`, `respond_quote`, `report_admin`, `report_supplier`.

- [ ] **Step 1: Write the failing db tests** in `src/lib/integrity.db.test.ts`. Use the existing `signInAs`/test-account helpers from `src/test/dbClients.ts`.
  - `it("refuses a payment slip whose file was never uploaded")`: `submit_payment_slip(order, "<uid>/<order>/missing.png")` rejects with `/Upload the slip first/`.
  - `it("refuses to verify a slip on a cancelled order")`: the order is cancelled after the slip; `review_payment(..., approve)` rejects with `/cancelled/`. If this passes on the current code, keep it as a guard and note it in the ledger.
  - `it("refuses over-long order text with a readable message")`:
    - `place_order` with a 51-character PO rejects with `/PO number.*50/`.
    - `cancel_order` with a 501-character reason rejects with `/500/`.
    - `ship_order` with a 101-character driver name rejects with `/100/`.
  - `it("stops a suspended supplier changing material photos")`: an upload to `material-images/<uid>/x.png` by a suspended test supplier fails.
  - `it("excludes quote orders from time-to-accept")`: an order accepted from a quote doesn't change `report_supplier().avg_hours_to_accept`.

  In `src/lib/quotes.db.test.ts`:
  - `it("rounds offered prices to sen")`: an offer of `12.345` reads back as `12.35`.
  - `it("refuses a delivery fee over RM 100,000")`.
  - `it("refuses a needed-by date in the past")`: `request_quote` with yesterday's Malaysian date rejects with `/Needed by/`.
  - `it("refuses an over-long quote note with a message")`: 1001 characters rejects with `/1000/`.
  - `it("treats a malformed attachment path as no access")`: an upload to `message-attachments/abc/<uid>/x.png` is refused cleanly, not with a cast error.

- [ ] **Step 2: Run the tests and confirm they fail**
  - Run: `npm run test:db -- integrity quotes`
  - Expected: the new tests FAIL. The cancelled-slip guard may already pass.

- [ ] **Step 3: Write the migration.**
  - **`submit_payment_slip`:** add `exists (select 1 from storage.objects where bucket_id = 'payment-slips' and name = p_slip_path)`, else raise `Upload the slip first`.
  - **Order text:**
    - Add check constraints to `orders`: `po_number` ≤ 50, `delivery_address` ≤ 500, `cancel_reason` ≤ 500, `driver_name` ≤ 100, `vehicle_no` ≤ 100, `driver_phone` ≤ 30, `eta` ≤ 100. Add `delivery_address` ≤ 500 to `procurements` as well.
    - Add the matching `raise exception` messages to `place_order`, `cancel_order` and `ship_order` before the writes. The constraints are only the backstop.
  - **Material photos:** re-create the `material_images_insert`, `material_images_update` and `material_images_delete` policies with `and public.is_active_user()`.
  - **Attachment policies:** re-create both `message_attachments_*` policies. Guard the cast with `(storage.foldername(name))[1] ~ '^[0-9]+$' and …`.
  - **`request_quote`:**
    - Refuse `needed_by < (now() at time zone 'Asia/Kuching')::date` with `Needed by can't be in the past`.
    - Refuse a note over 1000 characters with `Notes can be at most 1000 characters`.
    - Round `target_price` to 2 decimal places.
  - **`respond_quote`:**
    - Round each price and the fee with `round(x, 2)`.
    - Refuse a fee over 100000 with `Delivery fee can be at most RM 100,000`, and a price over 1000000 with `Unit price can be at most RM 1,000,000`.
    - Apply the same note-length message.
  - **Reports:** `report_admin` and `report_supplier` pass only orders with `quote_id is null` to `avg_hours_to(…, 'Processing')`. Copy each function from migration `20261019000003` and change only that argument.

- [ ] **Step 4: Push, regenerate the types, and run the tests**
  - Run: `npm run db:push && npm run db:types && npm run test:db`
  - Expected: all db tests PASS.

- [ ] **Step 5: Commit** `fix(db): slip existence, text limits, suspended photos, quote rounding and dates`

### Task 2: Data-integrity fixes (screens)

**Files:**
- Modify:
  - `src/features/quotes/RequestQuoteDialog.tsx`
  - `src/features/quotes/QuoteCard.tsx`
  - `src/features/messages/MessagesPage.tsx`
  - `src/app/routes/ContractorRoutes.tsx` (Cart `onRequestQuote` / `startConversation` failure)
  - `src/features/auth/LoginPage.tsx`
  - the checkout and ship forms that take PO / driver fields (their existing components)
- Test:
  - `src/features/quotes/RequestQuoteDialog.test.tsx` (new or existing)
  - `src/features/messages/MessagesPage.test.tsx`
  - `src/features/auth/LoginPage.test.tsx` (new or existing)

**Interfaces:**
- Consumes: the Task 1 error messages, shown through the existing `toast.error(err.message)` pattern.

- [ ] **Step 1: Write the failing unit tests.**
  - `RequestQuoteDialog`: "Needed by" has `min` = today's Malaysian date. Submitting yesterday shows "Needed by can't be in the past" and does not call `requestQuote`.
  - `MessagesPage`: when `listMessages` rejects on reload, a toast "Couldn't load messages" is shown. Mock `sonner`.
  - `LoginPage`: when sign-in rejects with `TypeError("Failed to fetch")`, the page shows "Can't reach the server. Try again in a minute." and leaves loading.
- [ ] **Step 2: Run** `npm test`. **Expected:** those tests FAIL.
- [ ] **Step 3: Implement.**
  - Add `maxLength` attributes that match the Global Constraints limits: PO 50, address 500, driver 100, vehicle 100, phone 30, ETA 100, quote note 1000, cancel reason 500.
  - QuoteCard price and fee inputs: `step="0.01"`, `max` 1000000 for prices and 100000 for the fee.
  - Add the toasts. A failed cart `startConversation` shows "Couldn't open the chat with <supplier>".
  - Add the network-error message to the login page.
- [ ] **Step 4: Run** `npm test && npm run typecheck`. **Expected:** PASS.
- [ ] **Step 5: Commit** `fix(ui): field limits, past needed-by, and visible load errors`

### Task 3: Safe logins for a public URL

**Files:**
- Modify:
  - `scripts/gen-seed.ts`
  - `src/features/auth/LoginPage.tsx`
  - `src/test/dbClients.ts`
  - `e2e/db.ts`
  - every e2e spec that types the admin password (`grep -rn "admin@supplykita" e2e`)
  - `.env.example`
  - `docs/before-go-live.md`
- Create: `src/test/adminPassword.ts` (shared by the db and e2e helpers)
- Test: `src/features/auth/LoginPage.test.tsx`

**Interfaces:**
- Produces: `adminPassword(): string`, which returns `process.env.ADMIN_PASSWORD || "demo123"`. Used by `scripts/gen-seed.ts`, `src/test/dbClients.ts`, `e2e/db.ts` and the e2e specs.
- Produces: `showAdminQuickLogin: boolean`, equal to `import.meta.env.DEV`, used in LoginPage.

- [ ] **Step 1: Write the failing test.** In `LoginPage.test.tsx`:
  - With `import.meta.env.DEV` stubbed to `false` (`vi.stubEnv("DEV", false)`), the page has no "Admin" quick-login button and the text "admin@supplykita.com" is absent.
  - The Supplier and Contractor buttons remain.
  - With `DEV` set to `true`, the Admin button is present.
- [ ] **Step 2: Run** `npm test -- LoginPage`. **Expected:** FAIL.
- [ ] **Step 3: Implement.**
  - LoginPage hides the Admin button and its credentials row unless `showAdminQuickLogin`.
  - gen-seed reads `.env.local` (via `process.loadEnvFile?.(".env.local")` or the dotenv-free equivalent the script already uses) and seeds the admin with `adminPassword()`. Supplier and contractor seed accounts stay `demo123`.
  - The test helpers sign in as admin with `adminPassword()`.
  - Add `ADMIN_PASSWORD=` to `.env.example`.
- [ ] **Step 4: Ask the user** to add `ADMIN_PASSWORD=<their choice>` to `.env.local` themselves. Do not see, type or repeat it. Then run `npm run db:seed && npm test && npm run test:db && npm run e2e`.
  - **Expected:** all PASS, and the admin now signs in only with the new password.
  - **Check:** `asUser("admin@supplykita.com", "demo123")` rejects. Verify that once by hand, not as a committed test.
- [ ] **Step 5: Update `docs/before-go-live.md`.**
  - Mark item 1 "done for the evaluation site (admin password from env, admin quick login dev-only)".
  - Mark items 2–3 "kept off/raised on purpose for the evaluation (Decision 1)".
- [ ] **Step 6: Commit** `feat: admin password from env; admin quick login only in development`

### Task 4: Deploy to Vercel

**Files:**
- Create: `vercel.json`, `README.md`
- Modify:
  - `package.json` (add a `deploy` script)
  - `playwright.config.ts` (live mode)
  - `supabase/config.toml` (`site_url`, `additional_redirect_urls`)
  - `.gitignore` (`.vercel/`)

**Interfaces:**
- Produces:
  - **`npm run deploy`:** `vite build && npx vercel@<pinned> deploy --prod`.
  - **`E2E_BASE_URL` (live mode):** when set, Playwright uses it as `baseURL` and starts no `webServer`.
  - **`LIVE_URL`:** recorded in `README.md` and `docs/evaluation/facilitator-guide.md`.

- [ ] **Step 1: Write the config files.**
  - `vercel.json`:
    - `{"rewrites": [{"source": "/(.*)", "destination": "/index.html"}]}`.
    - A cache header `public, max-age=31536000, immutable` for `/assets/(.*)`.
  - Playwright: `baseURL: process.env.E2E_BASE_URL ?? "http://localhost:5173"`, and `webServer` only when `E2E_BASE_URL` is unset.
  - `README.md`, one screen covering:
    - what SupplyKita is (FYP, UMS FCI, BI23110268);
    - the live URL;
    - the demo accounts, supplier and contractor only;
    - how to run locally (the CLAUDE.md commands);
    - the free-tier pause warning.
- [ ] **Step 2: Verify locally.** Run `npm run build && npm run e2e`. **Expected:** PASS. Live mode must not break local runs.
- [ ] **Step 3: User step.** The user runs `npx vercel login` in the terminal.
- [ ] **Step 4: Link and set variables.**
  - `npx vercel link`.
  - `npx vercel env add VITE_SUPABASE_URL production` and `… VITE_SUPABASE_ANON_KEY production`, with values read from `.env.local` and piped in, never echoed.
- [ ] **Step 5: Ask the user** before the first production deploy. Then run `npm run deploy` and record the URL.
- [ ] **Step 6: Update Supabase auth settings (approval needed).**
  - Ask the user before changing live settings.
  - Set `site_url` to the live URL and `additional_redirect_urls = ["<live URL>", "http://localhost:5173"]`.
  - Run `npx supabase config push`.
  - **Expected:** `npx supabase config diff` shows no auth differences.
- [ ] **Step 7: Live checks.**
  - **Deep links:** `curl -s -o /dev/null -w "%{http_code}"` on `/`, `/login`, `/contractor/messages` and `/supplier/fulfillment?order=ORD-1035`. **Expected:** all `200`.
  - **End-to-end:** `E2E_BASE_URL=<live URL> npx playwright test smoke quotes`. **Expected:** PASS. This is the spec §8 checkpoint: negotiate a quote into an order on the live URL.
- [ ] **Step 8: Commit** `feat: Vercel deployment, live-mode e2e, README`

### Task 5: Evaluation kit (Objective 3)

**Files:**
- Create:
  - `docs/evaluation/facilitator-guide.md`
  - `docs/evaluation/participant-instructions.md`
  - `docs/evaluation/tasks.md`
  - `docs/evaluation/sus-questionnaire.md`
  - `docs/evaluation/results-template.xlsx`
  - `scripts/eval-timings.ts`
  - `supabase/scripts/eval-timings.sql`
- Modify: `package.json` (`eval:timings` script)
- Test: `scripts/eval-timings.test.ts` (unit project)

**Interfaces:**
- Produces:
  - `toCsv(rows: TimingRow[]): string`, where `TimingRow = { kind: "order" | "quote"; ref: string; contractor: string; supplier: string; started: string; accepted: string | null; delivered: string | null; minutesToAccept: number | null; rounds: number | null }`.
  - `npm run eval:timings -- --from YYYY-MM-DD --to YYYY-MM-DD` writes `evaluation-timings-<from>-<to>.csv` in the project folder (git-ignored).

- [ ] **Step 1: Write the failing unit tests** in `scripts/eval-timings.test.ts`.
  - `toCsv([])` returns only the header line `kind,ref,contractor,supplier,started,accepted,delivered,minutes_to_accept,rounds`.
  - A row with a comma in a company name is quoted.
  - Times are formatted in `Asia/Kuching` as `YYYY-MM-DD HH:mm`.
  - Nulls become empty cells.
- [ ] **Step 2: Run** `npm test -- eval-timings`. **Expected:** FAIL.
- [ ] **Step 3: Implement the timings export.**
  - **The SQL:** `eval-timings.sql` selects, for orders placed and quotes requested in the Malaysian date range:
    - placed/requested time;
    - Processing time (from `order_status_history`);
    - Delivered time;
    - quote accepted time and rounds (`max(round)` from `quote_revisions`).
    - **Excludes:** test data (`E2E-`, `E2E:`, `@test.supplykita.dev`) and seeded orders 1033–1042.
  - **The script:** substitutes `--from`/`--to` (validated as dates), runs the SQL with `supabase db query --linked -f`, parses the JSON and writes the CSV with `toCsv`.
- [ ] **Step 4: Run** `npm test -- eval-timings && npm run eval:timings -- --from 2026-10-01 --to 2026-10-31`. **Expected:** PASS, and a CSV is written. Run it again for a range with no data; expect a header-only CSV.
- [ ] **Step 5: Write the documents.** These are in plain language for participants who aren't IT people.
  - **`tasks.md`:** five timed tasks, each done once on SupplyKita and once via WhatsApp. Each task has a start cue, an end cue and a success criterion.
    1. Find in-stock 50 kg cement near Kota Kinabalu and compare two suppliers' prices.
    2. Ask for a quote on 200 bags and agree a price (two rounds).
    3. Place the order under a project.
    4. Find out when it will arrive.
    5. Supplier role: accept the order and give delivery details.
    - **WhatsApp version:** the facilitator plays the supplier from a script so every participant gets the same replies.
  - **`participant-instructions.md`:**
    - consent paragraph;
    - what will happen (about 30 minutes);
    - "we're testing the system, not you";
    - the pre-assigned account to use.
  - **`facilitator-guide.md`:**
    - **Before a session:** wake the Supabase project by opening the live URL a day before and on the morning; run `npm run db:seed` for clean demo data; don't run tests during sessions.
    - **During:** the stopwatch protocol; counterbalancing (half the participants start with WhatsApp); the supplier script for WhatsApp.
    - **After:** run `eval:timings` and enter SUS answers.
  - **`sus-questionnaire.md`:** the standard 10 SUS items on a 1–5 scale (Brooke, 1996), with the scoring rule.
- [ ] **Step 6: Build `results-template.xlsx`** with the xlsx skill. Three sheets:
  - **Participants:** ID, role, order of conditions.
  - **Task times:** per participant and task, SupplyKita seconds, WhatsApp seconds and success, with formulas for the means and the difference.
  - **SUS:** 10 answers per participant. The score formula is `(Σ(odd − 1) + Σ(5 − even)) × 2.5`, plus the mean and an adjective band.
  - **Check:** open it, enter one sample row (all 3s), and confirm the SUS score is 50. Remove the sample before committing.
- [ ] **Step 7: Commit** `docs: evaluation kit (tasks, SUS, instructions, results template) and timings export`

### Task 6: Sprint wrap-up
- [ ] Run every suite: `npm run typecheck && npm test && npm run test:db && npm run build && npm run e2e`. Then run the live e2e from Task 4, Step 7. **Expected:** all PASS with no retries.
- [ ] **Reset the data:** `npm run db:clean-tests && npm run db:seed`, then redeploy if anything changed since Task 4.
- [ ] **Final review:** one fresh reviewer on the most capable model checks the whole branch. Fix the Important findings test-first and record the rest in the ledger.
- [ ] **Merge** `sprint-5` into `main`.
- [ ] **Checkpoint with the user:**
  - the live URL;
  - a quote negotiated into an order there;
  - the evaluation kit;
  - the timings CSV.
