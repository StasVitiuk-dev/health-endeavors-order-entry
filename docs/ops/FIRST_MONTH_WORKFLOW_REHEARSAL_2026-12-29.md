# First-month hand workflow rehearsal (made-up data, local database model)

Status: **CURRENT** (corrected Dec 29, late evening, see "Correction" below) · branch `claude/ops-first-batch` (pushed as a backup only; nothing merged or deployed).
Evidence label: **LOCAL MODEL, NOT PRODUCTION.** Nothing was sent, nothing touched Shopify or Supabase, no real customer or money.
Companion pages: `FIRST_MONTH_MANUAL_COPY_FIX_2026-12-29.md` (the proposed database step and its tests) and `TWO_PERSON_DAILY_GUIDE_2026-12-29.md` (the interim daily steps).

## CORRECTION (read this first)

The first version of this page said a Shopify sale typed by hand "works": the import recognises it and skips it, so nothing is counted twice. **That was wrong for real data.** The test used the same number for Shopify's internal order id and for the order number Shopify displays. They are two different things: Shopify's internal id is a long number (for example 5832004913157); the displayed order number is a short one (#1042). The order program (`drafts/78`) stores the internal id (`gid://shopify/Order/<long number>`) and the displayed name (`#1042`), and it compared a hand-typed copy's number with the **internal** id. With realistic ids the copy is **not** recognised: the import would save a second order (revenue twice) and take the bottles a second time. This is now reproduced in the local test `manual_copy_follows_shopify_test.sh` (PART 1) and fixed by the proposed `drafts/84`. Until `drafts/84` is installed (needs the owner's approval), **keep Shopify Order Sync switched off while Shopify sales are typed in by hand.**

## What was rehearsed, and how

A throwaway PostgreSQL copy of the real-shape database, with the production stock functions (drafts 10, 76, 78, 80, the ones the owner's change log lists as installed) added, and made-up orders (one product, SKU `HE-TEST-1`, 20 on the shelf). Scripts: `docs/ops/sql/local-test/first_month_workflow_rehearsal_test.sh` (hand workflow today) and `docs/ops/sql/local-test/manual_copy_follows_shopify_test.sh` (before and after `drafts/84`, 85 checks). They record what the rules do; they change no rule.

The "hand-typed Shopify copy" is saved exactly as the manual page's sale type "Shopify (by hand)" saves it: source manual, channel shopify, automatic order number, the **displayed** Shopify number (digits) in the Shopify-id column.

## Results today (drafts 76, 78, 80 only)

| Step | Result | Verdict |
|---|---|---|
| **S1** typed by hand with its number; Take; import with a **realistic** id | The import does not recognise the copy: **two orders; bottles taken twice** (20 → 14). | **GAP 0 (new, serious)** |
| **S1b** the same, with an id equal to the displayed number (not real) | Recognised and skipped, stock once. | Only a test artefact |
| **S2** unpaid → paid | A copy saved "Pending payment" stays pending; the stock-when-paid step never fires for it (if the import ever recognised it, it was skipped). | **GAP 1** |
| **S3** cancellation / refund | The copy keeps its old status and keeps counting as revenue. Give back returns the bottles once; a second press changes nothing. | **GAP 2** (status), stock rules work |
| **S4** full-line return | Mark Received with restock puts the whole line back once; a second Mark Received changes nothing; Give back after the return is refused; a return restock after Give back is refused. | **Works** (settled rules unchanged) |
| **S5** return for an order whose stock was never taken | The shelf goes up by the returned quantity (20 → 23). | **GAP 3** (now warned, see below) |
| **S6** a second return for the same line | Nothing in the database stops two return records for one line (no unique rule); each can be received once. | **GAP 4** (warned in the page; database guard drafted: `drafts/86`) |

The dashboard has no control that changes an order's status (it only inserts orders, deletes them and restores them; every orders write was read to check).

## What is built (development only, not installed, not merged)

| Gap | Built and tested locally | Still proposed (needs the owner) |
|---|---|---|
| 0, 1, 2 | `drafts/84` + rollback `drafts/85`: finds the hand-typed copy by the **displayed** number, links it (its Shopify id is saved), and from then on it follows Shopify's **status** only; ambiguous matches are refused; nothing else of the copy is touched. 85 checks pass; the five existing Shopify test files (59 + 33 + 55 + 44 + 21 checks) still pass with it in place of `drafts/78`'s function. Details: `FIRST_MONTH_MANUAL_COPY_FIX_2026-12-29.md`. | Installing it in production (preflight, install, check, rollback are written; **no production change was made**). |
| 1, 2 until then | The manual page warns when a Shopify copy is saved as pending, cancelled or refunded, and tells the person to keep Shopify Order Sync off while copying orders by hand. | — |
| 3, 4 | Returns → Mark Received now says what it will do to the shelf and **asks first** only when it is doubtful: no Take record for the order line (with Stock per order on), or another return for the same line already received. A line with a Take record, and Stock per order switched off, are never stopped. Logging a return for a line that already has one also asks. 21 browser checks; the database's own once-only rules are unchanged. | The database guard `drafts/86` + rollback `drafts/87` (drafted Dec 30; **atomic**: a second receipt-with-restock for the same order line is refused under the per-order lock and rolls back the stock step with it; 34 local checks including 10 two-person races; Discard, manual adjustments and the Give back exclusion untouched; **not installed, needs approval**); making Stock per order mandatory; partial returns (decision D-ops-5). |

## What the person sees (Returns, exact words; synthetic order)

When Stock per order is on and the order line has no Take record, pressing Mark Received with "Restock to Available" opens a question box:

> There is no "Take" record for this order line, so the dashboard has no sign that its bottles were ever taken off the shelf.
>
> Receiving puts 3 back into Available for SYN-A: 20 becomes 23.
>
> Press OK only if this sale's bottles were already lowered by hand. Otherwise press Cancel, press Take on the order first (Orders → Stock per order), or choose Discard.

If a manual stock change that mentions the order is found, a line says so ("-3 on 2026-12-20 ..."). If another return for the same line was already received: "...A line can only come back once; receiving this one as well would put its bottles on the shelf twice." Cancel changes nothing. With a Take record, or Stock per order off, no question is asked (with it off a one-line note says the Take record could not be checked). Screenshots (made-up data, 320, 390 and 1100 px): the Returns row and the manual page hint, in the session folder `shots4/` and the delivered bundle.

## Rules for the first month

See `TWO_PERSON_DAILY_GUIDE_2026-12-29.md` (it now has the short reconciliation step and the unsupported cases). In short: "enter paid orders and press Take" is **not enough**: a later cancellation, refund or unpaid → paid change in Shopify does not reach a hand-typed copy until `drafts/84` is installed, so each day the two lists must be compared by hand.

## Rollback

Everything here is local and additive. Remove: the two rehearsal scripts and `shopify_tests_with_draft84.sh` under `docs/ops/sql/local-test/`; `drafts/84` and `drafts/85` and their two entries in `docs/ops/sql/MANIFEST.json`; the `returnStockWarning` / `duplicateReturnText` functions in `assets/inventory/he-order-stock.js` and the two blocks marked "OPS3" in `assets/owner-login-app.js` (plus the `data-order-item-id` attribute); the `#shopifyStatusHint` block and the two corrected hint sentences in the manual page and `owner-login.html`; the three new spec files. Nothing exists in production to roll back.

## Not covered

Real Shopify data and real ids (the shape of the ids was taken from how the order program reads Shopify, `docs/ops/edge-drafts/shopify-orders-sync/sync-core.mjs`); a Shopify order name with a prefix or suffix (refused, not matched); refunds of money (the dashboard records, Shopify moves money); partial returns; wholesale payment (undecided); the Orders-page buttons in a browser (the database functions behind them were exercised directly).
