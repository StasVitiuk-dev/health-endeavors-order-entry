# Launch-critical checklist (Dec 1 → Dec 13, 2026)

Status: **CURRENT · the one action list for the launch** · written Tue Dec 1, 2026, about 1 PM Central, after the owner
asked for one checklist with owners, dates, dependencies, rollback and a clear ready/blocked state. All dates and
times are **America/Chicago**.

How it fits with the other pages (one authoritative page per topic, linked, not copied):
- **This page:** what has to happen, who does it, when, after what, how to undo it, and whether it can start.
- `LAUNCH_READINESS_MATRIX.md`: the evidence for each item (built, tested, merged, installed, verified).
- `LAUNCH_PLAN_DEC13.md`: the must-have scope, the go/no-go lines and the forecast. Its day-by-day table is replaced by
  section 2 below.
- The runbooks named in each line hold the exact steps, SQL, expected answers and stop conditions.

**States.** **READY** = can be done now; nothing it depends on is missing. **BLOCKED** = waits on the named item.
**DONE** = done, with the evidence named. **NOT LAUNCH-CRITICAL** = useful, but the launch does not wait for it.
Nothing on this page authorizes a production step: each install, deploy, switch, Shopify change and merge is the
owner's own, approved separately. Claude prepares, tests and guides; it never runs anything against production.

## 1. Where things stand (checked read-only, Tue Dec 1, about 1 PM)

- `main` = `8552114` (#181, merged by the owner at 6:39 PM Central, Dec 1; it carried #180's records commit, so #180
  closed as merged too). **#180 was record-only, not launch-critical**; no line below ever waited for it. The live
  dashboard is unchanged by it (guides, records, tests and two images only).
- Open pull requests: none, apart from the records update that records this merge (record-only, **not
  launch-critical**).
- Protection: ruleset `protect-main` active (pull request, 1 approval, code owner, last push approved by someone else,
  stale approvals dismissed, no force push, no deletion). Claude's account `healthendeavors-claude`: push yes, admin
  no, maintain no.
- Working copy: one checkout, no uncommitted work outside this pull request. The session's assigned branch
  `claude/sweet-hamilton-5ty3zp` is an old, unmerged branch left untouched.
- Production: nothing new installed since Nov 27 (steps 0, A, A2, 18, 19 and FIX 3, verified then). Every launch
  step below is still to do.
- Self check-ins stopped on Dec 1 at the owner's request (the 15-minute chain deleted, the hourly one disabled).

## 2. The checklist

| # | Item | Owner does | Claude / system does | Date | Needs first | Rollback | State |
|---|---|---|---|---|---|---|---|
| **L1** | Query C + `feature_flags` look (read-only) | runs both in the SQL Editor, sends the CSV (15 min) | reads the CSV with `query-c-reader.js`: CLEAR / REVIEW / STOP / UNKNOWN | **Tue Dec 1** (latest before the Dec 2 sitting) | — | none needed (reads only) | **DONE** Wed Dec 2, about 12:05 PM Central: answered CLEAR (section 7) · one page: `OWNER_PREFLIGHT_L1_QUERY_C.md` (detail: `QUERY_C_OWNER_RUN_GUIDE.md`); the whole read-only morning in order, with the safest way to stop orders: `OWNER_PREFLIGHT_MORNING_PACKET.md` |
| **L2** | Stock session 1: Query E baseline, then drafts 10, 21, 17, each with its check | approves and runs each file (30 min) | guides; checks each answer against the runbook | **Wed Dec 2** | L1 = CLEAR (or REVIEW read together); last night's backup green | switches stay off; undo 18, then 22, then 11 (no record deleted) | **DONE** Wed Dec 2, 1:24 to 1:27 PM Central (section 7) · one page: `OWNER_PREFLIGHT_L2_STOCK_SESSION.md` (detail: `sql-review/ITEM_20_STOCK_STEPS_R1_R5.md`); section 3 below |
| **L3** | Rollo print test (synthetic payload; no postage, no order) | prints 2 labels from the Mac and the iPhone (20 min) | expected pictures and pass/fail ready | any day **Dec 2–7** | — | preview switch off | **DONE** Thu Dec 3, 1:23 AM Central, from the Mac: the PDF test page printed on one 4×6 label, frame on all four sides, text sharp (owner photo; Safari cannot print the web label on 4×6, so labels are PDFs since #187). Open, none blocks: the owner's ruler check of the 1-inch square; an order slip PDF and iPhone printing ride on the test order · `PRINTING_GUIDE.md`, "Rollo labels from Safari" |
| **L4** | Stock session 2: drafts 76 (stock per order), then 19 + 27 (request keys, switch off) | approves and runs (30 min) | guides | **Thu Dec 3** (done early, Wed Dec 2) | L2 | undo 28, 20, 77 | **DONE** Wed Dec 2, 1:30 to 1:36 PM Central (section 7) · one page: `OWNER_PREFLIGHT_L4_L5_DATABASE_SITTINGS.md` (detail: items 23, 21) |
| **L5** | Path B step 1: drafts 78 (orders saved once), then 80 (stock when paid) | approves and runs (20 min) | guides | **Fri Dec 4** | L4 | undo 81, then 79 (keep every order and stock record) | **DONE** Wed Dec 2, 1:40 to 1:42 PM Central (section 7) · one page: `OWNER_PREFLIGHT_L4_L5_DATABASE_SITTINGS.md` (detail: item 24, sitting 1) |
| **L6** | Money: send the accountant email; sales tax registration | sends the ready email; registers (or asks the accountant) | email ready (`ACCOUNTANT_QUESTIONS_2026-11-30.md`) | **Thu Dec 3** | — | — | **READY** (owner) |
| **L7** | Product facts: SKU (partner), final ingredient list (lab), **filling date of sellable bottles** (lab) | asks; sends the answers | updates the store texts and the dashboard product | **by Sat Dec 5** at the latest | — | — | **BLOCKED** (outside: partner, lab) |
| **L8** | Shopify store: payments first (review takes 1–3 days), then shipping, taxes, policies, legal pages, the product | sets up with the guide | guide ready (`SHOPIFY_STORE_SETUP_GUIDE.md`); never opens the store | payments **started by Fri Dec 4**; the rest **Sat Dec 5** | L7 for the product page; L6 for tax | Shopify settings changed back by hand | **READY** to start (not started) |
| **L9** | Rollback practice (15 min) and one backup restore drill | does both | guides (`LAUNCH_DAY_ROLLBACK_PRACTICE.md`, `RECOVERY_AND_BACKUP_READINESS.md` §4) | **Sun Dec 6** | — | the drill uses a throwaway project or only reads | **MOSTLY DONE (Dec 6)**: rollback practice Parts 1 and 2 done (3 min 38 s; `LAUNCH_DAY_ROLLBACK_PRACTICE.md`); restore drill (level 2) done and the throwaway project deleted (about 4 minutes to restore; the copy matched production; `RECOVERY_AND_BACKUP_READINESS.md` section 4a). Still open: the database-step undo practice (Part 3, at the schedule sitting, Tue Dec 8) and the owner's tick on the Ready to launch page |
| **L10** | Path B step 2: read-only Shopify app (Dev Dashboard, `read_orders` only), 4 secrets, deploy, switch **off**; Customer Notification Agent proven log-only or off | does each step (45 min) | guides (item 24, "Step 2"); `CUSTOMER_MESSAGING_MAP.md` | **Mon Dec 7** | L5, L8 (the store exists) | delete the function; uninstall the app; delete the secrets | **BLOCKED** by L5, L8 |
| **L11** | Path B step 3 (schedule, drafts/82) **and the opening count** (item 20, "The Dec 8 opening count"): filled bottles counted into the dashboard (one adjustment with its history line) and the same number in Shopify (Track quantity on, Continue selling off); then Query E and E2 | runs 82; counts; sets Shopify | guides; reads Query E and E2 | **Tue Dec 8** | L10; filled bottles (L7) | undo 83 (job only); a wrong count is fixed by a new adjustment, never by deleting | **BLOCKED** by L10, L7 |
| **L12** | Fake-card test order, end to end | places it with the owner's own email; captures the evidence | expected answers ready (E1–E3) | **Wed Dec 9** | L3, L11, the Agent (L10) | Shopify Order Sync switch off (the direct stop; Emergency also turns it off, see section 5b); cancel + Give back | **BLOCKED** by L11 · `TEST_ORDER_CHECKLIST.md` (runbook tested 31/31) |
| **L13** | One real small order, refunded | places and refunds it | reads E1–E3 | **Thu Dec 10** | L12; decision D3 | refund in Shopify; Give back or Returns | **BLOCKED** by L12 |
| **L14** | Go / no-go | decides | fills the readiness matrix with the evidence | **Fri Dec 11** | L1–L13 | — | **BLOCKED** · `LAUNCH_PLAN_DEC13.md` §4 |
| **L15** | Launch (publish the store); switch on Packing slips and the daily recap timer | publishes | watches orders, stock and money | **Sat Dec 12** (or Sun Dec 13) | L14 = GO | unpublish the store; sync switch off | **BLOCKED** by L14 |

**Not launch-critical (the launch does not wait for these):** PR **#180** (records); the red "Screenshots" check
(informational; cause measured, `SCREENSHOT_CHECK_2026-11-29.md`); stock-count approval, staff see purchase orders,
partial receiving (34, 44, 40); invoices (32); payouts (42); the nightly check (23, 25, 29; recommended soon after
launch); the import-health view; the custom website; every frozen optional feature.

## 3. Is the Dec 2 stock session enough? (review, Dec 1)

**For its own scope, yes:** drafts 10, 21 and 17 install the five all-or-nothing stock functions, their five switches
(all **off**) and the purchase-order guard. Each file stops by itself if what it needs is missing, every after-check
is tested as printed (`owner_readonly_checks_test.sh`, 24/24), and with every switch off the dashboard behaves
exactly as today. **For launch, no, not alone:** stock is right from the first order only after L4 (drafts 76, 19,
27), L5 (78, 80) and L11 (the opening count, the same number in Shopify). Two gaps found and closed in this review:

1. **No inventory baseline was planned.** Query E (`docs/ops/sql/04_READONLY_E_stock_reconciliation.sql`, read-only,
   one statement, prepared in October, never in the launch plan) compares every product's stock with its history,
   deliveries with their stock and expense, and finds orders without items. Run on the copy shaped like production
   today, it finishes and answers **0 / none** on every line. **Added to L2, before draft 10:** if it shows any
   difference, the stock steps still install safely, but the difference is understood first (an opening balance
   typed before the history existed is the usual cause; nothing is deleted or rewritten). **And to L11, after the
   opening count:** `0` differences, and E2 (`TEST_ORDER_CHECKLIST.md`) `available` = `history_total`.
2. **The opening count had no method.** It is done on Dec 8, when the filled bottles exist (not Dec 2): one
   adjustment on Inventory with the reason "Opening count (filled bottles)", so the count has its history line, and
   the **same** number typed into Shopify. Proven on the copy: E2 and Query E then agree through the whole test order,
   cancel, refund and give-back (`test_order_runbook_test.mjs`, 31/31).

**What must be confirmed at the Dec 2 sitting (in this order):** last night's backup green; L1 answered CLEAR (or
REVIEW, read together); the **Query E** baseline (expected: every line `0` or `none`; with an empty catalogue,
`products` 0 in Query C); each file's fingerprint and line count as in item 20 before Run; the check after each file
(10: six rows `false | true | false` and the fingerprint `f6d9c2c8be690710eeb721041f6779d9`; 21: five switches, all
`false`; 17: `1 | false | false | false`); Feature Flags shows the five stock switches **off**. **Stop** at the first
answer that differs: the next file waits, and nothing is "fixed by hand".

**Owner decisions that belong to the stock sessions (D1–D5 below):** approving each file; when the stock switches go
on (recommended: after the request keys, Dec 3, starting with **Adjust**, so the Dec 8 opening count goes through the
all-or-nothing path); confirming S1 and deciding S2 (`OWNER_DECISION_2026-11-29_STOCK_WHEN_PAID.md`); Shopify as the
selling count (S3) and its two settings on Dec 8.

## 4. Genuine blockers (each with the smallest action)

| # | Blocker | Blocks | Smallest action | Who |
|---|---|---|---|---|
| B-1 | ~~Query C not run yet~~ **closed Dec 2**: Query C, the `feature_flags` look and Query E were run by the owner and answered CLEAR (section 7) | (L2 may proceed) | — | done |
| B-2 | **No filling date for sellable, stickered bottles** | L11, L12, the launch itself | ask the lab for the date (and the final ingredient list) | owner → lab |
| B-3 | SKU and final ingredient list | the product in Shopify and on the dashboard (the same SKU), the stickers | ask the partner and the lab; **by Sat Dec 5** | owner → partner, lab |
| B-4 | Shopify store and payments not started | L10, L12 | start payments now (approval can take 1–3 days) | owner |
| B-5 | Sales tax registration | correct tax at checkout (go/no-go) | register, or ask the accountant (L6) | owner |
| B-6 | Customer Notification Agent unproven | L12 (a test order must not message anyone but Shopify) | switch it off, or send the evidence in `CUSTOMER_MESSAGING_MAP.md` | owner |

## 5. Owner decisions (each needs the owner's own words)

| # | Decision | Needed by | Recommendation |
|---|---|---|---|
| D1 | Approve each stock file (10, 21, 17; later 76, 19, 27, 78, 80, 82), one at a time | the sitting | yes, when its check before matches |
| D2 | When the stock switches go on | Dec 3 | after the request keys; **Adjust** first, before the Dec 8 count |
| D3 | S2: what a refund or cancellation does to stock (today: nothing by itself; Give back or Returns, once) | Dec 10 | keep as is for launch |
| D4 | S1: card held but not charged, part-paid orders: not taken until paid | Dec 9 | keep as is |
| D5 | S3: Shopify's count is the selling count; Track quantity on, Continue selling off | Dec 8 | yes (owner sets it in Shopify) |
| D6 | Revenue: the accountant's answer, or accept the labelled limitation (switch "Revenue: show what it includes") | Dec 11 | accept the label if no answer by then |
| D7 | The Rollo app's "Connect to Shopify" | any time | don't connect; postage stays Shopify Shipping |
| D8 | The launch date moves with the filled bottles | Dec 5 | decide on Dec 5 if no filling date by then |

## 5b. Emergency when the `system_mode` table is missing (checked Dec 1)

**Dec 2 update: this case does NOT apply to production.** The owner's Query C run showed that production **has** both tables (`system_mode` = NORMAL since 2026-09-24, one row; `agent_controls` with 10 agents), so Emergency works in full there: it records the mode, pauses Agent #7 and turns Shopify Order Sync off. The case below stays proven for a database without them (the production-shape test copy), and the Order Sync switch is still the simplest direct stop.

Query C prints "table not found" for `system_mode` and `agent_controls` on the copy shaped like production; production
has never been looked at. **Verified safe behaviour** (on the page with the database answering "table not found":
`tests/specs/emergency-no-mode-table-ext30.spec.js`, 3/3, and a deliberate breakage of the page code fails it; on the
import side: `test_order_runbook_test.mjs`, section 7):
- Emergency **still switches Shopify Order Sync off**; the next import run is skipped ("The Shopify Order Sync switch
  is off …") and saves nothing; switched back on by hand, an order placed during the stop comes in once.
- The page reports **no success**: "Emergency mode was NOT confirmed … Agent #7 (Customer Service) could NOT be paused",
  then the error box ends on "Could not load system mode …"; no Emergency banner. Choosing Normal afterwards fails
  and changes nothing (the switch stays off until turned on by hand).
- So the **Shopify Order Sync switch is the direct stop**; every runbook that mentions Emergency now says so.

**Launch impact: none on safety; small on clarity (not launch-critical).** The confusing part is the message: the
page never says the sync **was** switched off, and the Emergency outcome is replaced in the error box by the failed
reload of the mode. A small page fix (keep the outcome visible, name the switch as off) is possible as its own pull
request; it changes the live dashboard, so only with the owner's go-ahead. Creating the `system_mode` table is a
database change and **not needed** for launch.

## 7. Dec 2 morning results (owner's read-only looks, answered CLEAR)

Run by the owner by hand in the SQL Editor on Wed Dec 2 (about 12:00 to 12:06 PM Central); read by Claude from the pasted results. Only summary facts are kept here (this repository is public).

- **Backup:** Nightly Database Backup #91, green, Dec 1 at 23:07 CST. (A "Monthly Backup Restore Test #4" is also green, Dec 2 00:24; what it proves is not yet looked at, so B-7 stays open.)
- **Query C (v4, 288 lines, 215 rows):** no stock writer function, no trigger that writes stock, no scheduled job that reaches stock (10 jobs, all succeeding), Shopify Order Sync `off`, 0 orders from Shopify, system mode NORMAL. Catalogue empty (products, inventory and orders all 0). All 10 agent switches are ON; agents #4, #5 and #6 run on schedule and succeed; #7 (Customer Service) has never run.
- **The one REVIEW item, resolved:** `anon` holds insert/update/delete rights on `inventory`, `inventory_adjustments` and `inventory_lots` (row security ON). The five row-security rules on those tables each require a signed-in **owner** or **administrator** (`is_owner_or_admin()`: a SECURITY DEFINER function that checks `auth.uid()` against an active owner or administrator profile), so a visitor gets no access. The visitor grant itself is the Supabase default and is closed later by INV-20 (`AUTHORIZATION_CONTRACT_EXT18.md` expected none; production has them, protected by the rules).
- **`feature_flags`:** one row (`shopify_order_sync=false`); columns include `updated_by` and `updated_at`; audit trigger present. A new row defaults to **enabled = true** in production (the test copy defaults to false), so every draft that adds a switch must set `false` explicitly: drafts 21, 27 and 29 do (checked).
- **Query E (103 lines):** 19 rows, all `0` or `none`.
- **Other:** `sync-apple-calendar-every-6h` calls an outside program (calendar only, no stock); `ai_decision_log` and `agent_controls` exist.

**L2, the stock session, done Wed Dec 2, 1:24 to 1:27 PM Central.** The owner ran drafts 10, 21 and 17 in the SQL Editor one at a time, each checked before the next: draft 10 (the six stock functions; box A: 6 rows, each `false | true | false`; box B: fingerprint `f6d9c2c8be690710eeb721041f6779d9`), draft 21 (the five `stock_fn_*` switches, all `false`), draft 17 (the purchase-order guard; check `1 | false | false | false`). Every answer matched the packet; no warning, no error. All five stock switches are **off**, so the dashboard behaves exactly as before. Draft 10 and draft 17 each show one `pg_advisory_xact_lock` row when run (the one-installer-at-a-time lock; normal). Undo order if ever needed: 18, then 22, then 11. Next: L4 (Thu Dec 3: drafts 76, 19, 27).

**L4, stock per order and request keys, done Wed Dec 2, 1:30 to 1:36 PM Central (a day early, at the owner's choice).** The owner ran drafts 76, 19 and 27 one at a time. Draft 76: check `3 | true | false | true | 0 | true` (three functions, the record table, visitors cannot run it, staff can, no moves, the returns safety rule). Draft 19: one `pg_advisory_xact_lock` row (normal). Draft 27: plain Success. Check after 19 and 27: `tables_with_key` = **22** (all 22 tables) and `request_keys=false`. No warning, no error. Every stock switch and the request-keys switch are **off**. Undo order: 28, 20, 77 (run each once; a second run of 77 answers "Nothing to undo"). Next: L5 (drafts 78, 80).

**L5, Shopify orders saved once and stock when paid, done Wed Dec 2, 1:40 to 1:42 PM Central (two days early, at the owner's choice).** The owner ran drafts 78 and 80, each checked before the next. Draft 78: check `true | true | true | false | false | true` (the save function, the Shopify line-id column and the "last changed" column exist; visitors and signed-in users cannot run it; only the program's key can). Draft 80: check `true | false | false | true | true` (the paid-order stock function exists; visitors and signed-in users cannot run it; the program's key can run it and add stock moves). Both runs showed the one-row `pg_advisory_xact_lock` result; no warning, no error. Shopify Order Sync is still **off**; nothing imports or changes any order or stock number. Undo order: 81, then 79 (run each once). **All three database sittings (L2, L4, L5) are now done:** the database side of the stock and Shopify-order path is installed with every switch off. Still ahead (outside the database): L3 Rollo test, L6 accountant, L7 SKU and ingredient list, L8 Shopify store, L9 rollback practice and restore drill, then L10 (read-only Shopify app and the program, Mon Dec 7).

## 6. Launch status (one screen)

| Area | Colour | Why |
|---|---|---|
| Dashboard, built and tested (non-production) | **GREEN** | every launch step written, tested on the production-shape copy and merged; runbooks for L1, L3 and L12 ready (the test order runbook tested 31/31) |
| Production install chain (L1 → L11) | **YELLOW** | *(updated Dec 4)* the database side is installed with every switch off (L1, L2, L4, L5 done Dec 2); left: L9 drills, then L10–L11 once the Shopify store exists (L8); one spare day (Sat Dec 5) |
| Store launch on Dec 12–13 | **RED** | no filling date for sellable bottles; SKU and ingredient list pending; Shopify store, payments and tax registration not started. Nothing in the dashboard can make up for these |

**Next 3 actions** *(as written Dec 1; L1, L2, L4, L5 have since been done; current open owner items on Dec 4: L6 accountant and tax registration, L7 product facts, L8 Shopify payments)*:
1. ~~Owner, today (about 30 min): L2, the stock sitting~~ **done Dec 2** (section 7).
2. **Owner:** ask the lab for the **filling date** and the final ingredient list, and the partner for the
   **SKU** (B-2, B-3). This decides whether Dec 12–13 holds.
3. **Owner, by Fri Dec 4:** start **Shopify Payments** (B-4). The Rollo test (L3) fits any evening before Dec 7.
