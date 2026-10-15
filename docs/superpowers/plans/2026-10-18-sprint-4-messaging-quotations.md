# Sprint 4: Messaging and Quotations (Implementation Plan)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:**
- **Messaging (FR-A1):** one conversation per supplier–contractor pair, with text, photo and PDF attachments, order-event cards and quote cards. Unread counts and read receipts update live. Every order page shows its own thread.
- **Quotation and negotiation (report Fig. 4.16):** a contractor requests a quote, then the two sides counter-offer for up to 5 rounds. An accepted quote becomes an order at the agreed prices.
- **Checkpoint:** *negotiate a quote into an order.*

**Architecture:**
- Same pattern as Sprints 2–3: tables with read-only RLS, all writes through `security definer` functions that check the caller and the state, and notifications from triggers.
- Messages and quote revisions are pushed live through Supabase Realtime (RLS applies).
- An accepted quote creates its order through the same internal path as `place_order`, so payment, stock and snapshot rules stay in one place.

**Tech Stack:** as Sprints 1–3.

**Spec:** `docs/superpowers/specs/2026-10-15-supplykita-design.md`: §1.5 (chat linked to order IDs), §3 (conversations, messages, quotes, quote_revisions), §4 Messaging and Quotation, §5 (supplier quote response time).

## Decisions taken in planning (confirm with the user)
1. **Accepted quote and the payment rule (spec §4 vs §1.4).** The spec says an accepted quote becomes an order "with status Processing". The Sprint 2 payment rule says a supplier may only start once paid or on credit terms.
   - **Ruling:** with Online Banking (paid at once) or Credit Terms, the order is created **Processing** and stock is deducted.
   - With Bank Transfer, it is created **Pending** at the agreed prices and follows slip → verify → accept.
2. **Deployment (Vercel) and the evaluation kit** move to a short Sprint 5. They need the user's Vercel account and the before-go-live checklist.

## Global Constraints
- **Conversations:**
  - Unique per `(supplier_id, contractor_id)`.
  - A **contractor starts** a conversation (`start_conversation`).
  - A supplier can write only in an existing conversation. Placing an order creates the conversation automatically, so a supplier can always message about an order.
- **Message `kind`:** `text | quote | order_event`.
  - `order_event` and `quote` messages are written by the database only.
  - Body ≤ 2000 characters; a text message needs a body or an attachment.
- **Attachments:**
  - Private bucket `message-attachments`, ≤ 5 MB, pdf/jpeg/png.
  - Path `{conversation_id}/{sender uid}/…`.
  - Readable by both parties of that conversation (and admin).
- **Quote `status`:** `requested | offered | countered | accepted | declined | expired`.
  - `expired` is computed on read: an `offered`/`countered` quote with `valid_until` < today (Malaysia) counts as expired, and accepting it is refused.
- **Rounds:**
  - Round 0 is the request (contractor: items, quantities, optional target unit price, project, needed-by, delivery address, payment method).
  - Each offer or counter adds a revision (unit prices per item, delivery fee, lead time in days, valid-until, note).
  - **At most 5 rounds after the request** (rounds 1–5); after that the only options are accept or decline.
  - The side that made the latest revision cannot accept their own revision.
- **Accept:** creates one order from the latest revision's prices. Stock and listing checks are the same as `place_order` (readable "only N left" messages), and the snapshot rules are the same. `orders.quote_id` is set.
- **Notification types added:**
  - `message_received` (only when the recipient had **no** unread messages in that conversation, so a chat burst doesn't spam);
  - `quote_requested`, `quote_offered`, `quote_countered`, `quote_accepted`, `quote_declined`.
  - Links: `/supplier/messages?c=<id>` / `/contractor/messages?c=<id>`.
- **Order events in chat:** each status change of an order posts an `order_event` message (`ORD-<id> accepted`, …) in that pair's conversation, tagged with `order_id`.
- **Seeding** stays silent (`supplykita.seeding`).
- **Browser tests** use `E2E-` PO numbers and are reset only by global setup.
- Commit after every task.

## Review Focus
1. **Privacy:** a third party can't read a conversation, its messages or its attachments, or act on its quotes. Realtime never delivers them. *(Task 1/2/3 tests with an outsider account.)*
2. **Negotiation integrity:**
   - Prices come only from the latest revision.
   - A side cannot accept its own offer.
   - An expired or already-settled quote cannot be accepted or countered.
   - The 6th counter is refused.
   - *(Task 3 tests.)*
3. **Accept → order** respects stock (fails cleanly when short) and the payment rule (Bank Transfer → Pending; Credit Terms → Processing with stock deducted). *(Task 3 tests.)*
4. **No message storms:** one `message_received` notification per unread burst; order events don't notify twice (the order notifications already exist). *(Task 2 test.)*
5. **Bad input:**
   - Empty or 2001-character messages are refused.
   - Fractional, zero or negative quantities and prices are refused.
   - A target price is optional, but must be > 0 when given.
   - *(Task 2/3 tests.)*

---

### Task 1: Conversation, message and quote tables

**Files:**
- Create: `supabase/migrations/20261019000001_messaging_schema.sql`.
- Test: `src/lib/messaging-schema.db.test.ts`.

**Tables:**

`conversations`:
- `conversation_id`
- `supplier_id → suppliers`
- `contractor_id → contractors`
- unique pair
- `last_message_at`
- `created_at`

`messages`:
- `message_id`
- `conversation_id → conversations on delete cascade`
- `sender_id uuid` (null for system `order_event`)
- `kind` (check)
- `body text check (char_length(body) <= 2000)`
- `attachment_path`
- `quote_id`
- `order_id → orders on delete set null`
- `read_at`
- `created_at`

`quotes`:
- `quote_id`
- `conversation_id`
- `contractor_id`
- `supplier_id`
- `project_id → projects`
- `delivery_address`
- `payment_method` (check)
- `status` (check)
- `needed_by date`
- `valid_until date`
- `order_id` (set on accept)
- `created_at`

`quote_revisions`:
- `revision_id`
- `quote_id → quotes on delete cascade`
- `round smallint` (0 = request)
- `proposed_by uuid`
- `items jsonb` (`[{material_id, name, uom, quantity, unit_price|null}]`)
- `delivery_fee numeric(10,2)`
- `lead_time_days int`
- `note text check (≤ 1000)`
- `created_at`

**Access:**
- Read-only RLS for the two parties and admin. No write policies.
- Bucket `message-attachments` with the storage policies above.
- Realtime publication: `messages`, `quote_revisions`, `quotes`.
- Notification `type` check extended with the six new types.

- [ ] **Step 1: Write the tests** (fresh supplier S, contractor C, outsider O):
  - `nobody can insert messages directly` → error;
  - `outsider sees no conversations, messages or quotes` (after Task 2 creates one: mark this test `.todo` until Task 2, then enable).
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Write the migration, push it and regenerate types.
- [ ] **Step 4:** Run. Expected: PASS.
- [ ] **Step 5:** Commit: `feat(db): conversation, message and quote tables`

### Task 2: Messaging functions and order events

**Files:**
- Create: `supabase/migrations/20261019000002_messaging_rpcs.sql`.
- Test: `src/lib/messaging.db.test.ts`.

**Functions** (security definer; each checks party, `is_active_user()` and input):
```sql
start_conversation(p_supplier_id uuid) returns bigint      -- contractor only; supplier must be listable; returns existing id if any
send_message(p_conversation_id bigint, p_body text, p_attachment_path text default null, p_order_id bigint default null) returns bigint
-- party only; body or attachment required; ≤ 2000 chars; attachment path must start with '{conversation}/{uid}/';
-- p_order_id must belong to this pair. Updates last_message_at.
mark_conversation_read(p_conversation_id bigint) returns void   -- sets read_at on the other party's messages
```
**Triggers:**
- After `orders` insert: ensure the pair's conversation exists and post `order_event` "ORD-<id> placed".
- After `order_status` changes: post `order_event` "ORD-<id> accepted / shipped / delivered / cancelled".
- After `messages` insert of kind `text`: notify the recipient with `message_received` only if they have no other unread message in that conversation.
- All triggers stay silent while seeding.

- [ ] **Step 1: Write the tests.**
  - Contractor starts a conversation (same id twice).
  - `supplier cannot start a conversation`.
  - Supplier replies in an existing one.
  - `outsider cannot send or read`.
  - `empty and 2001-character messages are refused`.
  - `placing an order opens the conversation and posts an order event`.
  - `three quick messages create one notification`.
  - `mark_conversation_read sets read_at on the other side's messages only`.
  - `attachment path outside the conversation folder is refused`.
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Write the migration and push it.
- [ ] **Step 4:** Run. Expected: PASS. Enable the Task 1 `.todo`.
- [ ] **Step 5:** Commit: `feat(db): messaging functions with order events and quiet notifications`

### Task 3: Quotation functions

**Files:**
- Create: `supabase/migrations/20261019000003_quote_rpcs.sql`.
- Test: `src/lib/quotes.db.test.ts`.

**Functions:**
```sql
request_quote(p_supplier_id uuid, p_project_id bigint, p_delivery_address text, p_payment_method text,
              p_needed_by date, p_items jsonb /* [{material_id, quantity, target_price?}] */, p_note text default null) returns bigint
respond_quote(p_quote_id bigint, p_items jsonb /* [{material_id, unit_price}] */, p_delivery_fee numeric,
              p_lead_time_days int, p_valid_until date, p_note text default null) returns void
              -- supplier: first response sets 'offered'; later either side counters ('countered'); ≤ 5 rounds
accept_quote(p_quote_id bigint) returns bigint   -- returns the new order id; the other side's latest revision only
decline_quote(p_quote_id bigint, p_reason text default null) returns void
```
- Every call posts a `quote` message card in the conversation and sends the matching notification.
- `accept_quote` creates the order via a new internal function `create_order_from_lines(...)`, refactored out of `place_order`; `place_order` then calls it too.
- Add `quote_response_hours` (request → first offer) to `report_supplier` and `report_admin`.

- [ ] **Step 1: Write the tests.**
  - Full round trip: request → offer → counter → counter → accept creates an order at the last countered prices with `quote_id` set.
  - `credit-terms acceptance creates a Processing order and deducts stock`.
  - `bank-transfer acceptance creates a Pending order and leaves stock`.
  - `cannot accept your own revision`.
  - `sixth revision is refused`.
  - `expired quote cannot be accepted` (valid_until yesterday).
  - `accepting when stock ran out fails with 'only N left' and the quote stays open`.
  - `outsider cannot respond or accept`.
  - `zero or fractional quantities and non-positive prices are refused`.
  - `quote_response_hours appears in the supplier report`.
  - All existing `orders-rpc.db.test.ts` tests still pass after the refactor.
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Write the migration and push it.
- [ ] **Step 4:** Run `npm run test:db`. Expected: PASS (whole suite).
- [ ] **Step 5:** Commit: `feat(db): multi-round quotations that become orders`

### Task 4: API and mapping

**Files:**
- Create: `src/lib/api/messages.ts`, `src/lib/api/quotes.ts`.
- Modify: `src/lib/api/mappers.ts` (+ tests), `src/types/domain.ts`.

**Interfaces (Produces):**
```ts
interface Conversation { id: string; supplierId: string; contractorId: string; otherParty: string; lastMessageAt?: string; unread: number }
interface Message { id: string; conversationId: string; senderId?: string; kind: "text" | "quote" | "order_event"; body?: string;
  attachmentPath?: string; quoteId?: string; orderId?: string; readAt?: string; createdAt: string }
interface QuoteRevision { round: number; proposedBy: string; items: { materialId: string; name: string; uom: string; quantity: number; unitPrice?: number }[];
  deliveryFee?: number; leadTimeDays?: number; note?: string; createdAt: string }
interface Quote { id: string; conversationId: string; supplierId: string; contractorId: string; projectId: string; paymentMethod: PaymentMethod;
  status: "requested" | "offered" | "countered" | "accepted" | "declined" | "expired"; neededBy?: string; validUntil?: string; orderId?: string;
  revisions: QuoteRevision[]; total?: number /* latest priced revision incl. delivery fee */ }
// messages.ts
listConversations(): Promise<Conversation[]>; startConversation(supplierId: string): Promise<string>
listMessages(conversationId: string): Promise<Message[]>; sendMessage(conversationId: string, body: string, opts?: { file?: File; orderId?: string }): Promise<void>
markConversationRead(conversationId: string): Promise<void>; getAttachmentUrl(path: string): Promise<string>
subscribeToConversation(conversationId: string, onChange: () => void): () => void
// quotes.ts
listQuotes(conversationId?: string): Promise<Quote[]>; requestQuote(...); respondQuote(...); acceptQuote(id): Promise<string /* "ORD-…" */>; declineQuote(...)
```
`toQuote` computes `expired` from `validUntil` against today in Malaysia.

- [ ] **Step 1: Write the mapper unit tests.**
  - An offered quote whose `valid_until` is yesterday maps to `"expired"`.
  - `total` = Σ quantity × unit price + delivery fee of the latest priced revision.
  - `otherParty` is the supplier's company for a contractor, and the contractor's company for a supplier.
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run `npm test && npm run typecheck`. Expected: PASS.
- [ ] **Step 5:** Commit: `feat: messaging and quotation APIs`

### Task 5: Messages page

**Files:**
- Create: `src/features/messages/MessagesPage.tsx`:
  - conversation list with unread counts and the other party's name;
  - the thread;
  - composer with an attachment button;
  - read receipt "Seen" under your last message once `read_at` is set;
  - empty states.
- Create: `src/features/messages/MessageBubble.tsx` and `OrderEventCard.tsx`.
- Modify:
  - `Sidebar.tsx`: "Messages" for supplier and contractor, with a total unread badge;
  - `paths.ts`: `s-messages` → `/supplier/messages`, `c-messages` → `/contractor/messages`;
  - route files (`?c=` opens a conversation);
  - `AppState.tsx`: unread total, refreshed by `message_received` notifications;
  - `e2e/smoke.spec.ts` nav lists.
- Test: `e2e/messages.spec.ts`.
  - Contractor opens Borneo's supplier info in the catalogue → "Message supplier" → sends "Do you deliver to Tuaran?" with a photo.
  - Supplier (second browser context) sees the unread badge, opens the thread, sees the photo thumbnail and replies.
  - The contractor's view shows the reply live and "Seen" under their message.

- [ ] **Step 1:** Write the test. Run it. Expected: FAIL.
- [ ] **Step 2:** Implement, including the "Message supplier" button in `SupplierInfoPopover.tsx`.
- [ ] **Step 3:** Run `npm run e2e && npm run typecheck`. Expected: PASS.
- [ ] **Step 4:** Commit: `feat: messages page with attachments, live updates and read receipts`

### Task 6: Quote cards and requests

**Files:**
- Create: `src/features/quotes/QuoteCard.tsx`:
  - items table (requested quantity, target price, offered/countered prices), delivery fee, lead time, valid-until, total, status badge;
  - **only the actions allowed for the viewer at this state**: Offer / Counter / Accept / Decline.
- Create: `src/features/quotes/QuoteForm.tsx`: offer/counter form (price per item, delivery fee, lead time, valid until, note), validated like the database.
- Create: `src/features/quotes/RequestQuoteDialog.tsx`: items from the cart for one supplier (or picked from that supplier's materials), plus project, needed-by, delivery address, payment method, note.
- Modify:
  - `ContractorCart.tsx`: per-supplier group link "Request a quote instead";
  - `MessagesPage.tsx`: render quote cards; "New quote request" in a contractor's thread.
- Test: e2e `quotes.spec.ts`, the Sprint 4 checkpoint flow in two browser contexts:
  1. Contractor requests a quote for 50 bags of Portland Cement (Credit Terms, `E2E-` delivery note) with a target price of RM 18.
  2. Supplier offers RM 19.00 and a RM 30 delivery fee, valid 7 days.
  3. Contractor counters at RM 18.50.
  4. Supplier accepts.
  5. The order appears in the contractor's My Orders as **Processing** at RM 18.50 × 50 + 30 = RM 955.00. The supplier's stock of material 1 dropped by 50.
  6. Both bells show the quote notifications.

- [ ] **Step 1:** Write the test. Run it. Expected: FAIL.
- [ ] **Step 2:** Implement.
- [ ] **Step 3:** Run `npm run e2e && npm run typecheck`. Expected: PASS.
- [ ] **Step 4:** Commit: `feat: quote requests, offers, counters and acceptance in chat`

### Task 7: Order threads and the quote response report

**Files:**
- Modify: `src/features/orders/ContractorOrders.tsx`, `SupplierFulfillment.tsx`:
  - a "Messages about this order" panel: messages with that `order_id` plus a small composer that sends with `orderId`;
  - "Open full conversation" links to the Messages page.
- Modify: `src/features/reports/SupplierReports.tsx` and `AdminReports.tsx`: show `quote_response_hours` (replaces the "arrives with quotations" note).
- Test: e2e `order-thread.spec.ts`. On seeded ORD-1042 (supplier u1, contractor u2):
  - the contractor sends "Can you deliver before 3pm?" from the order panel;
  - the supplier sees it in the same order's panel and in Messages, tagged "ORD-1042".

- [ ] **Step 1:** Write the test. Run it. Expected: FAIL.
- [ ] **Step 2:** Implement.
- [ ] **Step 3:** Run it. Expected: PASS.
- [ ] **Step 4:** Commit: `feat: order-linked message threads (FR-A1) and quote response time`

### Task 8: Final checks, review and user checkpoint
- [ ] Run `npm test && npm run test:db && npm run e2e && npm run typecheck && npm run build`. All must pass with no retries.
- [ ] Fresh-reviewer pass on the whole sprint. Fix Critical and Important findings with tests.
- [ ] Walk through with the user:
  - message a supplier with a photo;
  - negotiate a quote over two rounds;
  - accept it;
  - see the order, the stock change, the notifications and the order thread.
- [ ] **Wait for approval before Sprint 5 (deployment and evaluation kit).**
