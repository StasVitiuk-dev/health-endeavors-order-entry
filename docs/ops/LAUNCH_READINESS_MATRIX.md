# Launch readiness matrix (the one authoritative page) — as of Mon Nov 30, 2026, about 5:30 PM, Central

> **Update, Dec 4, 2026:** rows A3, A4, A5, A6 and A9 now show the owner's Dec 2 installs (L2, L4, L5: drafts 10, 21, 17, 76, 19, 27, 78, 80), each checked as printed with no warning; every switch stays **off** and Shopify Order Sync is **off**, so nothing exercises them yet. Evidence: `LAUNCH_CRITICAL_CHECKLIST.md` section 7. Everything else on this page is as of Nov 30 and not re-read.

Status: **CURRENT.** This page replaces, for launch readiness, `PRODUCTION_READINESS_MATRIX.md` (historical, Oct),
`READINESS_GATE.md` and the readiness rows of older pages. Dates are **America/Chicago**. Plan and dates:
`LAUNCH_PLAN_DEC13.md`. Actions, owners, dates and ready/blocked: `LAUNCH_CRITICAL_CHECKLIST.md` (Dec 1). Detail per
database step: `sql-review/START_HERE_GUIDED_RUNS.md`.

**How to read it.** Y = yes, with the evidence named · N = no · **?** = unknown (never read as "fine") · — = does not
apply. "Staging" = the throwaway database shaped like production (from Query A) with made-up data and made-up Shopify
answers; it is **not** a real Shopify store or a second Supabase project (`NON_PRODUCTION_E2E_PLAN.md`).
"CI" = GitHub's checks. Nothing is counted as installed, enabled or verified without the owner's dated evidence.

Columns: **B** built · **L** locally tested · **CI** passed on GitHub · **M** merged to `main` · **SI** installed in
staging · **SV** verified in staging · **PI** production installed · **E** enabled (switch on) · **PV** verified in
production.

## A. Database steps and the order program

| # | Item | B | L | CI | M | SI | SV | PI | E | PV | Evidence | Blocker / next |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| A1 | Steps 0, A, A2, 18, 19 (helpers, shared settings, history search path, backup reports table) | Y | Y | Y | Y | Y | Y | **Y** | Y | **Y** | owner's read-only checks, Nov 26–27 (`PRODUCTION_CHANGE_LOG.md`) | — |
| A2 | FIX 3 (visitors cannot run owner-rights functions) | Y | Y | Y | Y | Y | Y | **Y** | — | **Y** | owner, Nov 27 8:34 PM; 24-hour job check Nov 29 12:13 AM | privacy log at the first real order |
| A3 | Stock functions R1–R5 + switches + PO guard (drafts 10, 21, 17) | Y | Y | Y | Y | Y | Y | **Y** (Dec 2) | N (switch off) | **Y** (owner's check matched, Dec 2) | `production_shape_install_test.sh` 36/36; DB suite; every owner after-check as printed: `owner_readonly_checks_test.sh` 21/21 (Nov 30, #176, merged); 24/24 with the check after draft 17 (#178, merged) | owner runs Query C **version 4** (on `main` since Nov 30 afternoon; version 3 stopped if any of four unconfirmed tables was missing) + `feature_flags` look (read-only) first, then the stock sitting (Wed Dec 2) |
| A4 | Stock per order, Take / Give back (drafts 76/77) | Y | Y | Y | Y | Y | Y | **Y** (Dec 2) | N (switch off) | **Y** (owner's check matched, Dec 2) | `order_stock_moves_test.sh` (DB suite) | after A3 |
| A5 | Shopify orders saved once, path B (drafts 78/79) **with the Nov 29 out-of-order guard** | Y | Y | Y (#170) | **Y** (#170, Nov 30) | Y | Y | **Y** (Dec 2) | N (switch off) | **Y** (owner's check matched, Dec 2) | program 59/59, rehearsal 55/55 (old code failed 6) | owner's step 1 (item 24) |
| A6 | **Stock when paid** (drafts 80/81, owner's rule of Nov 29, CONFIRMED) | Y | Y | Y (#170) | **Y** (#170, Nov 30) | Y | Y | **Y** (Dec 2) | N (switch off) | **Y** (owner's check matched, Dec 2) | `paid_order_stock_test.mjs` 44/44 (incl. the overselling boundary, simulated Shopify gate); page journeys `order-journey-pg-ext29.spec.js` (cancel and refund) | after A4 + A5; Shopify's own stock settings: owner approval later |
| A7 | The order program (Edge Function), read-only Shopify app, secrets | Y (**Nov 30:** Dev Dashboard app, 24-hour key, stops on any `write_` permission) | Y (Node, stand-in for Deno; wrapper 33/33) | Y (#172: 4,090 passed, 0 failed) | **Y** (#172, Nov 30) | — | wrapper only | N | N | N | `shopify_orders_edge_test.mjs` | owner creates the app in Shopify's Dev Dashboard; Claude guides the deploy (item 24, "Step 2") |
| A8 | The 15-minute schedule for the program (drafts/82/83, Nov 30) | Y | Y (stand-ins for pg_cron, pg_net, Vault) | Y (#172; database suite ✓) | **Y** (#172, Nov 30) | N | N | N | N | N | `shopify_sync_schedule_test.sh` 41/41; two deliberate breakages fail it | after A7; the read-only `pg_extension` look first; the owner types two Vault secrets (item 24, "Step 3") |
| A9 | Request keys + switch (drafts 19, 27) | Y | Y | Y | Y | Y | Y | **Y** (Dec 2) | N (switch off) | **Y** (owner's check matched, Dec 2) | item 21 | after A3 |
| A10 | Nightly integrity check (drafts 23, 25, 29) | Y | Y | Y | Y | Y | Y | N | N | N | item 22 | decision X8-D4; draft 13 waits for N4 |
| A11 | Stock-count approval, staff see POs, partial receiving (34, 44, 40) | Y | Y | Y | Y | Y | Y | N | N | N | items 2, 7, 5 | not on the critical path (see plan) |
| A12 | Tax rates (46) | Y | Y | Y | Y | Y | Y | N | N | N | item 8 | the owner's tax answers |

Dependencies, rights and undo for each step: its review item. Every undo above **keeps records** (orders, lines, stock
moves, history); none deletes business data. drafts/81 keeps every stock move and the shelf count; drafts/79 keeps
order lines' Shopify ids and order times when any exist.

## B. Process, money, messages, store

| # | Item | State | Evidence | Blocker / next |
|---|---|---|---|---|
| B1 | **Merging without bypass** | **Y (resolved Nov 30, 12:10 AM)** | collaborators: `StasVitiuk-dev` admin, `healthendeavors-claude` write; the session acts as `healthendeavors-claude` and sees only this repository; `stasvitiuk-reos` is Real Estate only (`GITHUB_CREDENTIAL_ADMIN_FINDING_2026-10-07.md` §10) | owner approves and merges each pull request normally |
| B2 | Today's pull requests | **all merged by the owner, Mon Nov 30**, each approved normally (no bypass): #170 (Dec 3 bundle, about 1:21 AM), #171 (lost-press fix, about 2:05 AM), #172 (path B steps 2 and 3, about 3:02 AM), #173 (revenue label, about 3:03 AM); then in the afternoon #174 (records), #176 (Query C version 4, sitting guides) and #175 (launch-week guides), about 4:15–4:20 PM | each green on GitHub before merging (4,075–4,090 passed, 0 failed) | next: the read-only Query C + `feature_flags` look (owner, 10 min) |
| B3 | Red "Screenshots" check | **red** (informational) | measured cause: fallback font (Inter here, Liberation Sans on GitHub) + browser 153 vs 141; all 20 reviewed visually: lettering only (`SCREENSHOT_CHECK_2026-11-29.md`) | exact files missing: owner uploads the 20 `.png` to `claude/screenshot-refs-ci` |
| B4 | Revenue figures correct for refunds and unpaid orders | **N** (today's rule overstates); **the label option is merged** (#173, switch "Revenue: show what it includes", off) | `REVENUE_REPORTING_PROPOSAL_2026-11-29.md` §3b | owner + accountant (5 questions); at go/no-go, the label if no answer yet |
| B5 | Stock timing | **decided: when paid** (Nov 29) | `OWNER_DECISION_2026-11-29_STOCK_WHEN_PAID.md` | sub-questions S1–S4 |
| B6 | Customer messages: which system sends what | Shopify + the outside job **?** | `CUSTOMER_MESSAGING_MAP.md` | owner/maintainer evidence on the Customer Notification Agent |
| B7 | Backups | nightly job green (REPORTED by owner) · **restore tested Dec 6 (EVIDENCED, owner screenshots): the newest backup restored into a throwaway project in about 4 minutes and matched production; the monthly restore test was green on Dec 2** | — | one restore drill (owner; Claude guides; backups unchanged). Step by step since Nov 30 (#175): `RECOVERY_AND_BACKUP_READINESS.md` §4, level 1 (1 minute, read-only) or level 2 (throwaway project) |
| B8 | Rollback practice | Parts 1 and 2 done Dec 6 (3 min 38 s; EVIDENCED); Part 3 (database step) waits for the schedule sitting | `LAUNCH_DAY_ROLLBACK_PRACTICE.md` | owner, 15 min (B1 resolved, so the merge part can be practised) |
| B9 | Packing slips, 4×6 and Letter printing | **Letter on the Brother: confirmed by the owner (Nov 26).** **4×6 on the Rollo: not yet** (corrected Nov 30: the Rollo arrived that day; test page, 1-inch square and a 4×6 slip pending, `PRINTING_GUIDE.md`). Switch `he_order_slips` off | owner's printer tests | Rollo test page before the test order (Dec 9): runbook with a synthetic payload, expected pictures and pass/fail ready (Dec 1, `PRINTING_GUIDE.md`, checklist L3); switched on at launch |
| B10 | Daily recap print (12:02 AM timer) | set up, off until launch | owner, Nov 26 | switch on at launch |
| B11 | Import health on the dashboard | N (the program's run report is in Supabase's function logs only) | — | small view, only if it fits (plan) |
| B12 | Dashboard pages against the staging database, end to end | **Y (local)**, Nov 29 | `tests/specs/order-journey-pg-ext29.spec.js`: paid order → stock taken once by itself → Orders card "taken" → packing slip from the database → cancelled → no stock back by itself → Give back once; fails when drafts/80 is left out. **Refunds (Nov 29, late):** full and partial refund keep the bottles taken (nothing back by itself); Home's "Today's revenue" follows today's rule (refunded order out; partly refunded one still in full). Runs only with the local Postgres (skips on GitHub, by design) | money for partial refunds stays today's rule until B4 is decided |
| B13 | Real Shopify + hosted function + scheduler together | **N** (never run) | — | the test order (production) or a non-production chain (owner accounts). Its runbook's expected answers (E1–E3: once, amounts, stock, cancel, refund, duplicates) tested on the production-shape copy: `test_order_runbook_test.mjs` 31/31 (Dec 1) |

## C. Product and store (outside the dashboard; not proven by dashboard tests)

| # | Item | State | From |
|---|---|---|---|
| C1 | Product decided: one lotion, the provisional retail test figure (kept out of this repository) | decided | owner |
| C2 | SKU | **waiting** | business partner |
| C3 | Final ingredient list (INCI), claims, uses, label facts | **waiting / provisional** | lab, owner, lawyer |
| C4 | **Filled, sellable bottles** (with stickers) and their count | **? (no date)** | lab / owner |
| C5 | Shipping policy matching the website | provisional | owner |
| C6 | Shopify store: products, payments, shipping, taxes, policies, theme | not started | owner (guided) |
| C7 | Legal pages | drafted; owner + lawyer | owner |
| C8 | Sales tax registration and rate | **waiting** | owner / accountant |
