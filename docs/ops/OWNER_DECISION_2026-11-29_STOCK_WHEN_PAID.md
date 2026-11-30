# Owner decision: stock goes down when the order is PAID (Nov 29, 2026)

Status: **CURRENT business rule** (owner, Nov 29, 2026). **Not installed, not switched on.** This records the rule
and the non-production work that implements it; every production step still needs its own written approval.

The owner's words: "reduce the available-to-sell bottle stock WHEN THE ORDER IS PAID, so those bottles cannot be
sold to somebody else. Record this as the confirmed stock-timing rule. … Ensure repeated paid notifications/imports
and later shipping cannot deduct the same units twice; test concurrent orders and reconciliation with the existing
stock design. Preserve the distinction between available stock and physical shipment where applicable. Do not
invent or change refund/restocking policy without asking about the specific unresolved decision."

This answers the open "paid or shipped?" timing question (LAUNCH_PLAN_2_WEEKS.md, item 23 and
`ONE_STOCK_COUNT_DECISION_2026-11-24.md`): **paid**.

## What "paid" means here

| Shopify payment status (as the importer saves it) | Bottles taken off "available"? |
|---|---|
| `paid` | **yes**, once |
| `partially_refunded` (paid, part refunded; first seen like that) | **yes**, the bottles still to ship (Shopify's current quantity), once |
| `pending`, `authorized` (card held, not charged), `partially_paid` | **no** (open question S1 below); taken once when a later import sees it paid |
| `refunded`, `voided`, `expired`, or the order cancelled | **no** |

The database decides from the order's own saved status, never from the caller's word.

## What was built (drafts only, tested on the throwaway copy)

- **`docs/ops/sql/drafts/80_DRAFT_paid_order_stock.sql`** (undo: `81_…`): after every Shopify order the importer
  saves (drafts/78), a paid order takes its bottles off **available** with the very same record the owner's
  **Take** button writes (drafts/76: one stock-move row per order line, unique, plus one history line per
  product, "Order #…: taken off stock when paid (automatic)").
- **Once, whatever happens:** repeated imports, 4 imports at the same moment, the owner pressing Take as well,
  a later "shipped" (fulfilled) snapshot of the same order, and an older snapshot arriving late take nothing
  more. Shipping never moves stock anywhere in the dashboard (checked in the code: no order and no shipment
  lowers stock except the Take button and now this step; recalls, returns and hand corrections change it for
  their own reasons, as before).
- **All or nothing per order:** too few bottles or an unknown SKU takes **nothing**; the order is still saved,
  the run report names it ("not enough in stock: … needs 2, has 1"), it waits on Orders → Stock per order, and
  the next import tries again (after a restock it is taken once).
- **Two orders for the last bottle at the same moment:** exactly one gets it; the count never goes below zero.
- **Reconciliation:** every bottle that left "available" automatically has exactly one stock-move row and one
  history line of the same size; no order line is ever taken twice; the shelf number is explained by the
  start count, hand corrections, takes and give-backs.
- **Emergency** (the Shopify Order Sync switch off): nothing is imported, nothing is taken; orders come in and
  are taken once when it is switched back on.
- **Undo (drafts/81):** automatic taking stops; every stock record and the shelf number stay as they are; the
  Take button works as before.
- **Rights:** it runs with the program's own rights (no raised rights; the project's SQL safety check forbids
  them). The one new right: the service key may **add** a stock move; it still may never change or delete one.
  Undo takes that right back.
- **Evidence:** `docs/ops/sql/local-test/paid_order_stock_test.mjs`, **44 of 44** (in the database suite; 39 before the Nov 29 overselling section). Two
  deliberate breakages fail it: without the rule, 15 checks fail; with the "is it paid?" check removed (unpaid
  orders taken), 3 fail.

## Available stock versus bottles physically on the shelf

- **Available** = bottles still free to sell. It goes down when the order is paid.
- A paid order that has **not shipped yet** still has its bottles on the shelf. So, between payment and shipping:
  **bottles on the shelf = available + bottles of paid, not-yet-shipped orders.** Orders → Stock per order lists
  each order as "Taken off stock"; the shipping status says whether it has left.
- **When you count the shelf**, count before the day's packing or after it, and add the bottles of paid orders
  still waiting to ship before comparing with "available". (No new screen is built for this now: optional,
  frozen.)

## The overselling boundary: which system stops a sale of bottles you do not have (Nov 29 review)

- **Shopify's own stock count is the checkout gate (authoritative for selling).** With "Track quantity" on and
  "Continue selling when out of stock" off, Shopify lowers its own count at checkout and refuses a sale beyond it,
  at that moment. The dashboard is **not** involved at checkout.
- **The dashboard is not a gate.** Its import runs every 15 minutes (once the schedule is approved), so between two
  runs it cannot see new orders, and it never writes to Shopify. Its "available" is the business's own book count,
  lowered when the paid order arrives, once per line.
- **Reconciliation (how the two are compared):** at launch, by hand: once a day, the owner compares Shopify's
  quantity for the product with the dashboard's "available" (plus the bottles of paid orders not yet imported, if
  any). An automatic comparison would need Shopify's `read_inventory` permission for the program: **a new permission,
  not requested now, its own owner approval** if wanted later.
- **Failure and retry:** if an import fails, lags, or Emergency stops it, Shopify still guards checkout; the next run
  (or a catch-up run) brings the orders in and takes their bottles once (tested: interrupted runs, failed calls,
  Emergency, catch-up). If the dashboard has too few bottles for a paid order, it takes **nothing** for that order
  and names it ("not enough in stock"): the oversale is **detected**, not prevented.
- **Smallest non-production proof** (`paid_order_stock_test.mjs`, section 9, with a **simulated** Shopify gate):
  three buyers for two bottles within one import window. Shopify set right: Shopify sells 2 and refuses 1; the next
  import takes 2 once and both counts end at 0. Shopify set wrong (continue selling on): 3 are sold; the dashboard
  takes 2, never goes below zero, names the third as short, and the two counts disagree (0 vs −1). The simulated
  Shopify behaviour is Shopify's documented behaviour, **not yet observed**: the fake-card test order confirms it.
- **Production configuration that needs the owner's separate approval later (not changed now):** in Shopify, the
  product's "Track quantity" on, "Continue selling when out of stock" off, and its quantity set to the real count of
  filled bottles. No reservation policy is added: "available" goes down when paid, exactly as decided.

## Open questions (not decided, nothing invented)

- **S1. Card held but not charged (`authorized`), and part-paid orders (`partially_paid`).** Today: not taken
  until Shopify says paid. With Shopify Payments charging at checkout (the default) these should not occur.
  Recommendation: keep as is. *Owner: confirm, or say they should also be taken.*
- **S2. Restocking after payment (refund or cancellation).** Today, as before: **nothing comes back by itself.**
  A cancelled order comes back with the owner's **Give back** (once); a returned bottle comes back through
  **Returns** (once). Whether a cancelled-before-shipping order should give its bottles back automatically, and
  whether a refunded-but-not-returned bottle counts as back on the shelf, are refund/restocking policy: **owner
  decision required**, not changed here.
- **S3. Shopify's own stock count.** This step changes the **dashboard's** count; it does not stop Shopify from
  selling. What stops a sale of bottles you do not have is Shopify's own setting: product → Inventory → **Track
  quantity** on, **Continue selling when out of stock** off, and the Shopify quantity set to the real count.
  Which count is "the" selling count across channels is still the open decision in
  `ONE_STOCK_COUNT_DECISION_2026-11-24.md` (Shopify's is recommended while Shopify is the only channel).
- **S4. The fake-card test order** (launch step 4) is "paid", so it **will** take 1 bottle. After the test:
  cancel it in Shopify, then press **Give back** on Orders → Stock per order (the count returns once).

## Where it sits in the install order (each its own approval)

drafts/76 (stock per order) → drafts/78 (Shopify orders) → **drafts/80 (stock when paid)**, before the program is
switched on. Review package: `sql-review/ITEM_24_SHOPIFY_ORDERS_PATH_B.md`.
