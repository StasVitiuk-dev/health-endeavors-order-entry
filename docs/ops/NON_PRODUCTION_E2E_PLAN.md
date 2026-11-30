# The strongest practical non-production end-to-end test (plan, Nov 29, 2026)

Status: **PROPOSED.** Levels 1 and 2 need nothing new. Level 3 needs **new accounts that only the owner can create**;
Claude does not create accounts, broaden access or use production credentials. Exact cost figures are given in chat
only (this repository is public); both services in level 3 have free plans.

## What has run, and what has not (precise)

| Level | What | State |
|---|---|---|
| 1 | Throwaway database **shaped like production** (from Query A), the **real** program code (core + wrapper), **made-up** Shopify answers | **RAN** (Nov 29): rehearsal 55/55, program 59/59, wrapper 21/21, stock when paid 44/44 (incl. the overselling boundary), installs 36/36; database suite 79/79 on a clean copy of `b915aaa` |
| 2 | The **dashboard pages themselves** in a browser against that throwaway database (order → Orders lines → Take/stock when paid → packing slip → refund/cancel → stock and money on the pages) | **RAN** (Nov 29, local only; skips on GitHub where no Postgres runs): `tests/specs/order-journey-pg-ext29.spec.js`, two journeys. (a) paid order saved by the order program → stock taken once by itself → Orders → Stock per order shows it taken → packing slip from the database → cancelled → no stock back by itself → Give back once. (b) two paid orders → Home's "Today's revenue" → full refund and partial refund (plus a late older snapshot) → stock unchanged → revenue by today's rule (refunded out, partly refunded still in full: the known overstatement, B4) → Give back once. Both fail when drafts/80 is left out. **Not covered:** the Accounting and Daily Summary pages for refunds (same rule as Home: `classifyOrderStatus`), and anything real Shopify, the hosted function or the scheduler do (levels 3–4) |
| 3 | A **Shopify development store** (real Shopify, test payments only) → the program deployed in a **separate Supabase test project** → its scheduler → the dashboard pointed at that test project | **NOT RUN**: needs owner accounts (below) |
| 4 | Production: the fake-card test order (launch step 4), owner's own email | **NOT RUN**: needs the owner's approvals of the install steps first |

Level 1 is a useful integration rehearsal. It is **not** evidence that Shopify authentication, the hosted Supabase
function, the scheduler and the live connection work together: only level 3 or 4 shows that.

## Level 3, exactly

**What the owner creates (about 30 minutes, once):**
1. A **Shopify Partner** account (free) → a **development store** (free; cannot take real payments; test orders with
   Shopify's "Bogus Gateway"). One product: the lotion, SKU as in the dashboard.
2. A **second Supabase project** (free plan), **in a separate organization or at least a separate project** from
   production, with no production data. Claude provides the schema script (the local production-shape copy, all
   made-up data).
3. In the development store: an app made in Shopify's **Dev Dashboard** (Nov 30: the older "Develop apps" kind can no
   longer be created) with **only** `read_orders`; its client ID and secret typed by the owner **straight into the
   test project's secrets** (never chat, never GitHub). Steps: item 24, "Step 2".

**What it proves that level 1 cannot:** Shopify's real API answers and authentication, the hosted Edge Function
(Deno), its secrets, the real scheduler and overlapping runs, Shopify's real refund and cancellation snapshots,
Shopify's own customer notifications (sent to the owner's own email in a test order).

**Risks and how they are kept out:** no production key is used anywhere; the test project's URL and keys are
different from production's; the dashboard is pointed at it only in a local copy, never on the live site; the
development store cannot charge cards.

**Time:** about one owner sitting (30 min) plus about half a day of Claude's work. **Recommended only if** level 2
passes and there are 2+ days of margin before Dec 13; otherwise the production test order (level 4, already in the
plan) is the first real proof, and level 3 waits until after launch.
