# The test order: what to check, step by step

Status: **CURRENT** · rewritten 2026-11-30 for the launch plan's **Wed Dec 9** (fake-card order) and **Thu Dec 10**
(one real small order, refunded) (`LAUNCH_PLAN_DEC13.md`). First written 2026-11-27, when the order import and the
stock steps were still undecided; that version is in the history of this file. It is the procedure behind the
Launch page line **"One real test order went all the way through"** (`assets/views/he-launch.js`, key
`rehearsal`). Related: `sql-review/ITEM_24_SHOPIFY_ORDERS_PATH_B.md` (the order program and its schedule),
`OWNER_DECISION_2026-11-29_STOCK_WHEN_PAID.md` (your stock rule), `LAUNCH_DAY_ROLLBACK_PRACTICE.md` (going back),
`PRINTING_GUIDE.md` (printers), `CUSTOMER_MESSAGING_MAP.md` (who sends customers what).

**What this test proves (and what it doesn't).** Everything below was rehearsed on a throwaway copy with made-up
Shopify answers (item 24, "Staging rehearsal"; `tests/specs/order-journey-pg-ext29.spec.js`). The test order is the
first time the **real** Shopify store, the hosted program and the real schedule work together. That is why it
matters, and why any difference from this page means **stop**, not "fix it by hand".

## What happens by itself, and what you press (Nov 30)

| Promise | How it happens now |
|---|---|
| The order arrives in the dashboard, **once** | The order program (path B) runs every 15 minutes, at **4, 19, 34 and 49 minutes past the hour** (drafts/82), only while Feature Flags → **Shopify Order Sync** is on. It saves each order once by its Shopify number; later changes (paid, refunded, cancelled) update the same order and never make a second one |
| Stock goes down by exactly the amount sold | **By itself when the order is paid** (your rule of Nov 29; drafts/80), once per line. You don't press **Take these bottles off stock**; if you do, it answers "Nothing changed". An unknown SKU or too few bottles takes **nothing** and the order shows on Orders → Stock per order as **Not taken off stock yet** |
| Stock after a cancellation or refund | **Never by itself.** You press **Order cancelled: give them back** (twice) on Orders → Stock per order, or record a return on the Returns page. Never both: the second is refused |
| The packing slip prints | Orders → the order → print (Feature Flags → **Packing slips** on); 4×6 on the Rollo or Letter on the Brother. Letter printing confirmed by you (Nov 26); the Rollo arrived Nov 30, its test page is still to do (`PRINTING_GUIDE.md`) |
| The money is right | The order's total, tax and shipping come from Shopify. Revenue follows **today's rule**: it includes sales tax and unpaid orders, and a partly refunded order still counts in full (`REVENUE_REPORTING_PROPOSAL_2026-11-29.md`). Shopify's fee and payout are **not** on the dashboard at launch (drafts/42 is after launch); check them on Shopify |
| The customer is told | **Only by Shopify's own emails.** The dashboard and the order program send nothing; the program stores no customer email. The outside Customer Notification Agent must be proven log-only or off **before** this test (below) |

## Before you start (every line must be true)

- [ ] drafts/76, 78 and 80 installed, each with its read-only check as the guide shows (item 23; item 24, sitting 1).
- [ ] The order program deployed with **JWT verification off**, and its Shopify app has **only** `read_orders` (item 24, "Step 2").
- [ ] The schedule installed (drafts/82), and its read-only check shows the job (item 24, "Step 3").
- [ ] The old "Shopify Order Sync" workflow in the backups repository stays **Disabled** (one importer only).
- [ ] The **Customer Notification Agent**: proven log-only or switched off (`CUSTOMER_MESSAGING_MAP.md`).
- [ ] The product is in Shopify **and** on the dashboard with the **same SKU**, and its stock is counted on the
      dashboard (Inventory → Available, at least 2). Write the number down: **Available before = ____**.
- [ ] Shopify: product → Inventory → **Track quantity** on, **Continue selling when out of stock** off.
- [ ] Both printers printed their test page.
- [ ] Last night's backup succeeded (backups repository → Actions → Nightly Database Backup, green).
- [ ] You use **your own email** as the customer. Never a real customer's details.

## Read-only evidence queries (added Dec 1; tested on the production-shape copy)

Paste each into Supabase → SQL Editor → New query → Run. Each one **only reads**, and none shows a customer
detail. Run E1 and E2 once **before** step 1 of Part 1 (the baseline), then wherever a check below names them.
Tested on a throwaway copy shaped like production, with the launch steps installed and a made-up order taken all
the way through Part 1 and Part 2 (`docs/ops/sql/local-test/test_order_runbook_test.mjs`): every "Expected" below
is that test's answer.

**E1 — the newest Shopify orders on the dashboard (once? amounts? stock?)**

```sql
select o.order_number, o.status, o.currency, o.subtotal, o.shipping_total, o.tax_total, o.total,
       (select count(*) from public.orders d where d.order_number = o.order_number and d.deleted_at is null) as same_number,
       (select count(*) from public.order_items i where i.order_id = o.id) as lines,
       (select coalesce(sum(i.quantity), 0) from public.order_items i where i.order_id = o.id) as bottles,
       (select count(*) from public.order_stock_moves m where m.order_id = o.id and m.kind = 'take') as taken,
       (select count(*) from public.order_stock_moves m where m.order_id = o.id and m.kind = 'give_back') as given_back
  from public.orders o
 where o.channel = 'shopify' and o.external_order_id like 'gid://shopify/Order/%' and o.deleted_at is null
 order by o.placed_at desc, o.order_number desc
 limit 3;
```

Before the test: no rows (no Shopify order saved yet). After the fake-card order of 1 bottle (Shopify order `#1001`
as an example, free shipping): `#1001 | paid | USD | 36.99 | 0.00 | <tax> | <total> | 1 | 1 | 1 | 1 | 0`, where
`<tax>` and `<total>` are exactly Shopify's figures for that order.

**E2 — the stock of each product against its history (the reconciliation)**

```sql
select p.sku, i.available,
       (select coalesce(sum(a.change_amount), 0) from public.inventory_adjustments a where a.product_id = p.id and a.bucket = 'available') as history_total,
       (select count(*) from public.order_stock_moves m where m.product_id = p.id and m.kind = 'take') as order_takes,
       (select count(*) from public.order_stock_moves m where m.product_id = p.id and m.kind = 'give_back') as order_give_backs
  from public.products p join public.inventory i on i.product_id = p.id
 order by p.sku;
```

Expected at every point: `available` equals `history_total` (every bottle that moved has its history line). Before
the test: `available` = the opening count you entered (Dec 8). After the fake-card order: `available` one less,
`order_takes` one more.

**E3 — the order program's last three answers (its run report)** (the same check as item 24, "Step 3")

```sql
select created, status_code, left(content, 300) from net._http_response order by created desc limit 3;
```

Expected after the run that brought the fake-card order in: `200`, with `"ok":true`, `"created":1`, `"test_orders":1`,
`"stock_taken":1` and `"problems":[]` in the text. Runs after it: `"created":0`, `"stock_taken":0`. A run while Shopify Order
Sync is off (the switch, or Emergency): `200` with `"skipped":"The Shopify Order Sync switch is off (or could not be read): nothing
was asked or written."`.

## What the import saves, field by field (and what it must equal)

| Dashboard (`orders` / `order_items`) | Comes from Shopify (Admin API `2026-10`) | Must equal |
|---|---|---|
| `order_number` | the order's name (`#1001`) | Shopify's order number |
| `status` | the payment status, or `cancelled` once the order is cancelled | `paid` for a paid order; `cancelled`, `refunded`, `partially_refunded` later |
| `currency` | the store currency | `USD` |
| `subtotal` | the subtotal | Shopify's subtotal ($36.99 for 1 bottle) |
| `shipping_total` | the total shipping price | `0.00` with free shipping. **First real proof of this field** (Shopify's documentation listed it only on a related object on Nov 30) |
| `tax_total` | the total tax | Shopify's tax line |
| `total` | the total price (before refunds) | Shopify's total. Stays the same after a refund; the refund shows in `status` |
| `placed_at` | the time the order was created | Shopify's order time |
| `order_items.sku` / `product_name` / `quantity` / `unit_price` / `line_total` | each line | the product's SKU (**the same as on the dashboard**), 1, 36.99, 36.99. After a refund, a line whose bottles were already taken **keeps** its quantity (the run report says so) |
| no name, email or address | not asked for | the import keeps no customer details |

## Evidence to capture (send in the chat, never on GitHub)

1. The Shopify order page of each test order (number, total, tax, shipping, payment status). Hide your address.
2. E1, E2 and E3 as answered: before the test, after the fake-card order arrived, after 2 more runs, after
   the cancel and give-back, and the same for the real order and its refund.
3. A photo of the printed packing slip (4×6 on the Rollo) and of Shopify's confirmation email in your inbox (the only
   email).
4. Feature Flags at the end: **Shopify Order Sync** as you left it.
5. The times written in the steps below.

## Part 1 — a fake-card order (Wed Dec 9, about 45 minutes, most of it waiting)

1. Feature Flags → **Shopify Order Sync** → **on**. Write the time: ____.
   The page first shows an older warning ("Kept off on purpose. Blocked until launch checks …"), then **"Turn it ON anyway?"**: click OK,
   then enter your password. That is expected; the warning predates the plan, and the click only flips the switch (nothing is sent to Shopify from the page).
2. Shopify → turn on test payments → place one order for **1 bottle** with Shopify's test card, as yourself.
   **The exact clicks are in Shopify's own help pages** (Settings → Payments; search "test orders"). Claude doesn't
   open your store; confirm the steps there. Write the Shopify order number: ____ and the time: ____.
3. Wait for the next run (4, 19, 34 or 49 minutes past the hour), plus 2 minutes. Then the checks, one at a time.
   Write the time next to each.

| # | Check | Where | Pass when |
|---|---|---|---|
| 1 | The order arrived, **once** | Orders; then E1 and E3 | It shows after the next run; refresh, wait for the run after that, refresh: still **one**. E1: one row for it, `same_number` = 1. E3: `"created":1` for that run, `"created":0` after |
| 2 | The amounts match Shopify | Orders → the order; E1 | Items, quantity, subtotal, total, tax and shipping (`0.00`) equal Shopify's order page, to the cent |
| 3 | Stock went down **by itself**, once | Inventory, then Orders → Stock per order; E1 and E2 | Available = before − 1; the order shows **Taken off stock**. Press **Take these bottles off stock** twice: "Nothing changed". After the next run, refresh: still before − 1. E1: `taken` = 1. E2: `available` = `history_total` |
| 4 | The packing slip prints | Orders → the order → print | One slip, the right item and quantity |
| 5 | The shipping label prints | Shopify's own label, on the Rollo (4 × 6, margins None, scale 100%) | Readable barcode; nothing cut off. (For a test order, Shopify may not sell a real label: print its sample, or skip and note it) |
| 6 | Only Shopify wrote to you | Your own inbox | Shopify's order confirmation only; nothing from the dashboard or any other sender |
| 7 | Nothing unexpected asks for attention | Home / Needs Your Attention | No new warning, or one you understand |
| 8 | Emergency works, once, live | Feature Flags → System mode → **Emergency**, then back to normal; then E3 | Shopify Order Sync shows **off** while in Emergency (reload Feature Flags to see it), and E3 for the next run shows `"skipped"` with "The Shopify Order Sync switch is off". Back to normal, switch Shopify Order Sync on again by hand. **If Query C said "table system_mode not found"** (expected): the page shows "Emergency mode was NOT confirmed … Agent #7 (Customer Service) could NOT be paused", then "Could not load system mode …"; no success message, no banner; choosing Normal shows "Could not change system mode" and changes nothing. All expected: **the pass is the same** (the switch off, E3 skipped); the switch is then turned on by hand |
| 9 | The next morning: the order is in the daily recap | Report History (and the 12:02 AM printout) | One order, the right total |

**After check 9 (the next morning): put things back (5 minutes).** The fake-card order is not a sale; it took 1
bottle and sits in the sales numbers.
1. In Shopify, **cancel** the test order (and restock it in Shopify if Shopify tracks the quantity).
2. After the next run, refresh Orders: it shows **cancelled**. Stock is **not** given back by itself (your rule).
3. Orders → Stock per order → find it → **Order cancelled: give them back** (press twice). Inventory → Available is
   back to the number you wrote down. Reports leave cancelled orders out. E1: `cancelled`, still `same_number` 1,
   `taken` 1 and `given_back` 1. E2: `available` = `history_total` = the opening count.
4. **Don't delete it on the dashboard.** It stays as the record that the test passed (an order deleted on the
   dashboard is never brought back, so its later changes would not arrive).

## Part 2 — one real small order, then refund it (Thu Dec 10, about 30 minutes)

Test payments **off**. Place one real order for 1 bottle with your own card. Same checks 1–7, then:

| # | Check | Where | Pass when |
|---|---|---|---|
| 10 | The refund arrives | Shopify: refund the order in full. Then, after the next run, Orders; E1 and E3 | The order shows **refunded**, still **one** order. E1: `refunded`, `same_number` 1, `bottles` still 1, `taken` 1. E3: the run says "Shopify changed 1 order line(s) whose stock was already taken" (expected: the bottle was taken when paid) |
| 11 | Stock after the refund | Inventory | **Unchanged by itself** (your rule). If the bottle never left: Orders → Stock per order → **give them back** (twice), Available = before. If it was shipped and comes back: record it on Returns after you inspect it. Never both (the second is refused) |
| 12 | The revenue figure | Home → Today's revenue | The fully refunded order is **out** of revenue. (A *partly* refunded order would still count in full: today's rule, until your accountant answers) |
| 13 | Shopify's fee and payout | **Shopify** (Finances → Payouts) | The payout shows the order, the fee and the refund. The dashboard does not show payouts at launch |

## When something does not match

1. **Stop.** Don't fix it by hand, and don't press anything twice to "make it right".
2. Feature Flags → **Shopify Order Sync** → **off**. This is the direct stop and works whatever Query C said about
   `system_mode`. (System mode → **Emergency** turns the same switch off; without the `system_mode` table it also shows
   error messages, see check 8.) The program then does nothing; nothing is lost, and it catches up when switched back on.
3. Take a screenshot of the check that failed and send it to Claude, with the Shopify order number (no customer
   details). Undo options, fastest first: item 24, "If something is wrong: undo".

## When every check passed

Launch page → "One real test order went all the way through" → mark it done. Write both order numbers and the dates
in the chat, so the record shows when it passed.
