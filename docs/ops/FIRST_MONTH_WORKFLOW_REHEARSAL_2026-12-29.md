# First-month hand workflow rehearsal (made-up data, local database model)

Status: **CURRENT** · Dec 29, 2026 · branch `claude/ops-first-batch` (pushed as a backup only; nothing merged or deployed).
Evidence label: **LOCAL MODEL, NOT PRODUCTION.** Nothing was sent, nothing touched Shopify or Supabase, no real customer or money.

## What was rehearsed, and how

A throwaway PostgreSQL copy of the real-shape database, with the production stock functions (drafts 10, 76, 78, 80, the ones the owner's change log lists as installed) added, and made-up orders (one product, SKU `HE-TEST-1`, 20 on the shelf). The script is `docs/ops/sql/local-test/first_month_workflow_rehearsal_test.sh` (31 checks, all pass). It **records what the existing rules do**; it changes no rule.
Run: `bash docs/ops/sql/local-test/first_month_workflow_rehearsal_test.sh -h <socket dir> -p <port> -U postgres`.

The "hand-typed Shopify copy" is saved exactly as the new manual-page sale type "Shopify (by hand)" saves it: source manual, channel shopify, automatic order number, the Shopify number (digits) in the Shopify-id column.

## Results

| Step | Result | Verdict |
|---|---|---|
| **S1** Shopify sale typed by hand with its number; Take pressed twice; import run; import retried | Still one order. Shelf 20 → 17 once. A second Take says "already done". Both imports say "skipped: saved by another import". One stock record per line. | **Works.** Stock is counted once. |
| **S2** Unpaid → paid: copy saved as "Pending payment"; Shopify later marks it paid; import retried | The import skips the copy both times. The copy **stays "pending" forever** and the "stock when paid" step never fires for it. The owner can still press Take by hand (it does not check payment). The dashboard counts a pending order as revenue (its rule: everything except cancelled or fully refunded). | **GAP 1** |
| **S3** Cancellation / refund after a hand-typed paid copy | The import skips the copy, so it **still says "paid" and still counts as revenue** after Shopify cancelled or refunded it. Give back returns the bottles once (20); a second press changes nothing. | **GAP 2** (status), stock rules work |
| **S4** Full-line return | Mark Received with "restock" puts the whole line back once (net 20). A second Mark Received changes nothing. Give back after the return is refused; a return restock after Give back is refused. | **Works** (settled rules unchanged) |
| **S5** Return received for an order whose stock was never taken | The shelf goes **up by the returned quantity** (20 → 23): bottles were added that were never taken off. | **GAP 3** |

## The three gaps, in plain English

1. **A hand-typed Shopify copy never follows Shopify afterwards.** The import deliberately skips it (that is what stops the double count). So "pending → paid", "cancelled" and "refunded" in Shopify never reach the copy. And the dashboard has **no control that changes an order's status** (the code only inserts orders, deletes them and restores them; verified by reading every orders write), so the owner cannot fix the copy by hand either, except by Give back, delete, and enter it again.
2. **Because of 1, revenue can be wrong** for a copy whose Shopify status later changed: a cancelled or refunded sale still counts, and a pending one counts before it is paid.
3. **A return adds stock whether or not the order's stock was ever taken.** On an order nobody pressed Take for, receiving a returned bottle makes the shelf higher than it should be. Not new: it is how Returns has always worked, and the Take / Give back rules in drafts/76 only guard the other direction.

## Minimal fixes prepared, and what is only proposed

| Gap | Prepared in the branch (tested, local) | Proposed, needs the owner (not built) |
|---|---|---|
| 1 and 2 | The manual page now says, when the sale type is Shopify and the status is not Paid: *"Enter a Shopify sale here once it is paid. The automatic import never updates this copy later, and the dashboard cannot change an order's status afterwards…"* (`#shopifyStatusHint`; one test; hidden for Paid and for other sale types). Both page copies (`manual-order-entry.html`, `index.html`) stay identical. | **Database step (a draft, production change):** let the import update the **status** of a copy whose source is manual (only status and the "last changed" stamp, only when Shopify's snapshot is newer), then run the same stock-when-paid step. It changes no stock or refund rule. Test plan: S2 and S3 must then show status "paid" / "cancelled" and still no stock given back. **Or** a small Orders-page control "change this order's status". Both need approval; neither is started. |
| 3 | Operating rule (below) only. | A one-line warning on Returns → Mark Received when the order has no "take" record (needs drafts/76 installed to read it). Needs approval; not built. |

## First-month rules that keep the numbers right (until the proposals are decided)

- Type a Shopify sale into the dashboard only **once it is paid**, with status Paid and its Shopify number. Press **Take** for that order once.
- If Shopify later cancels it: press **Give back** (once is enough), then delete the copy if it should stop counting; do not also receive a return for it.
- If a customer sends bottles back: make sure the order was **taken** first, then Returns → Mark Received with restock. Never Give back and also receive a return (the database refuses it).
- Every hand-typed copy you leave as pending, cancelled or refunded keeps that status in the numbers.

## Rollback

Everything here is local and additive: delete `docs/ops/sql/local-test/first_month_workflow_rehearsal_test.sh` and this page; revert the `#shopifyStatusHint` block in `manual-order-entry.html` and `index.html` and the three `shopifyStatusHint` / `statusSel` lines in `assets/manual-order-entry.js` (the Shopify sale type itself is unaffected); drop the last test in `tests/specs/manual-order-shopify-ops1.spec.js`. The same batch also stacked the manual page's two-column rows on phones (`.row2` in `assets/manual-order-entry.css`, so "Shopify (by hand)" and "Pending payment" are no longer cut off) and shortened the Shopify number placeholder to "e.g. 1042"; revert those two lines to undo. Nothing exists in production to roll back.

## Not covered

Real Shopify data; the Orders page buttons in a browser (the database functions behind them were exercised directly); partial returns (decision D-ops-5: whole lines only); refunds of money (the dashboard records, Shopify moves money); wholesale payment (undecided).
