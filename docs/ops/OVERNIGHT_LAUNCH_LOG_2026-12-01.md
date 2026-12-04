# Overnight launch log: Tue Dec 1 night → Wed Dec 2, 2026

Status: **CURRENT · published Wed Dec 2, 2026 (the owner said "push the overnight work" after merging #183)** · started Wed Dec 2, 09:31 UTC (3:31 AM Central), owner asleep. Dates and times
are **America/Chicago** unless marked UTC. During the night nothing was pushed or opened as a pull request (the owner's rule for the night); the work sat in local commits on `claude/overnight-local`. After #183 was merged the owner asked for it to be published, as one pull request from branch `claude/overnight-launch-2026-12-02`.

**Rules of the night (owner's words, Dec 2):** stay local and read-only for every external system: no production database or
Supabase, no feature flag, no Shopify setting, no customer data, payments, email or live automation. No merge. **No push and
no new pull request, even for a fix**: a verified fix stays a local commit and is documented here. Only monitor the existing
pull requests. Every 15 minutes: self-check, record a checkpoint row below, continue with the next safe task. Stop only for an
owner decision or an unsafe action.

Related pages: `LAUNCH_CRITICAL_CHECKLIST.md` (the action list), `LAUNCH_READINESS_MATRIX.md` (the evidence),
`OWNER_PREFLIGHT_MORNING_PACKET.md` (the one page to start with), `OWNER_PREFLIGHT_L1_QUERY_C.md`, `OWNER_PREFLIGHT_L2_STOCK_SESSION.md`, `OWNER_PREFLIGHT_L4_L5_DATABASE_SITTINGS.md`.

## 1. Task list (in order)

| # | Task | State |
|---|---|---|
| T1 | Dry-run the L2 sitting exactly as its packet says, on a production-shape local copy (Query E, drafts 10 / 21 / 17, the printed checks, the undo order 18 → 22 → 11, "harmless twice", refusal while a switch is on) | **DONE 09:35Z**: every printed check, count and fingerprint matched; 22 and 11 refused while a switch was on and changed nothing; 18 / 22 / 11 harmless twice; reinstall and a second install changed nothing |
| T2 | Same for L4 (76, 19, 27) and L5 (78, 80), including the undo order | **DONE 09:35Z**: checks matched (`3\|t\|f\|t\|0\|t`; `14\|request_keys=false`; `t\|t\|t\|f\|f\|t`; `t\|f\|f\|t\|t`); 28 refused while on; 80 and 27 stop by themselves without their dependencies; one wording gap found (F1) |
| T3 | Query C and its reader: plant each condition of the L1 packet's table; confirm Fine / REVIEW / STOP match the packet | **DONE 09:37Z**: 13 planted conditions; two mismatches found and fixed (F2, F3) |
| T4 | Audit every UI label (page, button, switch) quoted in the owner packets and runbooks against the dashboard's real labels | **DONE 09:38Z**: bold and quoted strings of 8 runbooks/packets checked against the dashboard source and the switch rows in drafts 21 and 27; one wording clash (F4); every other page, button and switch name exists |
| T5 | `guide-switch-names` test recognises only 2 of 5 stock switch names: local fix with a test (local commit) | **DONE 10:00Z** (F6) |
| T6 | Emergency Mode / sync-switch discrepancy: document the safest owner procedure, no UX change | **DONE 09:45Z**: section 3 of the morning packet; checklist, launch-day pages already say the same (see F5, D9, D10) |
| T7 | One concise owner preflight packet for the whole read-only morning (steps, safe results, stop conditions, dependencies, blockers) | **DONE 09:45Z**: `OWNER_PREFLIGHT_MORNING_PACKET.md`, with a guard test |
| T8 | Reconcile the packets and runbooks against current code and guides (Query C / `feature_flags`, stock and order-sync recovery, rollback and stop conditions); expand local tests or docs where a real gap is found | ongoing |
| T9 | Keep monitoring #183 (read-only); the known screenshot-font check stays informational | ongoing |

## 2. Checkpoints (every 15 minutes)

| Time (UTC) | Active task | Git (local) | CI / suites | Docs consistency | Blockers / notes |
|---|---|---|---|---|---|
| 09:31 | start; branch `claude/overnight-local` from the tip of #183 (`db657a9`) | clean; nothing pushed | #183: 4 browser shards ✓, static ✓, DB job skipped (docs and static tests only), Screenshots ✗ (informational font cause; one comment already on the PR); #182 merged (`main` = `d012b11`); local DB suite 82/82 on the earlier content; wide local doc-reading run 984 passed | one known gap: `guide-switch-names` reads 2 of 5 stock switch names (T5) | none new |
| 09:35 | T1 and T2 done (L2, L4, L5 dry-runs on the production-shape copy); next T3 (Query C reader tiers) | F1 edit to the L4/L5 packet and one guard test pending commit; nothing pushed | #183 unchanged (open, blocked on owner approval, head `db657a9`); launch-runbooks spec 12/12 | packet now agrees with the undo files | none |
| 10:01 | T3 (reader tiers), T4 (labels), T5 (extractor), T6 and T7 (stop procedure, morning packet) done; next T8 reconcile, then a last full local run | 3 local commits (F1; F2/F3 + reader fix); uncommitted: F4 to F6 edits, the morning packet, TEST_ORDER note; nothing pushed | #183 unchanged (head `db657a9`, 0 reviews, blocked on owner approval; 4 shards ✓, static ✓, DB job skipped, Screenshots ✗ informational); local DB suite 82/82 (566 s) on the T3 commit; docs-reading specs: 797 passed without a browser, run with chromium in progress | packets agree with the reader, the undo files and the dashboard labels (F1 to F5); F4: "Feature Switches" vs "Feature Flags" noted | none new; D14 added |
| 10:23 | T1 to T7 done; T8 reconciliation continuing (rollback / stop conditions re-read against the undo files and the dashboard); next: morning report, then deeper T8 | clean after commit `8cd9547`; 5 local commits on `claude/overnight-local`; **nothing pushed** (no remote branch exists) | #183 unchanged (`db657a9`, open, 0 reviews, blocked on owner approval; real checks green, Screenshots ✗ informational); local DB suite **82/82, 0 failed** (585 s) on the final content; wide specs 1,426 passed + the one race fixed (F7), 15/15 launch-runbook tests; static tools OK | packets, guides, undo files, reader and dashboard labels agree (F1 to F7); `PROJECT_RECORD.md` row added | none; owner decisions D9, D10, D14 are wording-only and optional |
| 10:34 | T8: F8 (reader and packet), launch-day pages now point to the one safest-stop procedure; all of T1 to T7 done; the morning report is drafted in the scratch folder | 8 local commits on `claude/overnight-local` (tip `e4bddce`); clean; **nothing pushed** | #183 unchanged (`db657a9`, open, blocked on owner approval; Screenshots ✗ informational); local DB suite **82/82** again (576 s) after F8; 28 reader and runbook specs pass | all packets, guides and undo files agree with the reader and the dashboard labels | none |
| 10:39 | idle between tasks: queue T1 to T7 done, T8 reconciliation ongoing; nothing new found since 10:34 | clean, 9 local commits (tip before this row `9d23b37`); nothing pushed | #183: open merged=false head=db657a9 blocked, reviews=0, comments=0; `main` = d012b11; no change; last local suite 82/82 | consistent | none |
| 10:56 | idle: T1 to T7 done, T8 ongoing; no new gap found; doc check and the Query C reader re-run clean | clean, 10 local commits; nothing pushed | #183: open merged=false head=db657a9 blocked, reviews=0, comments=0; `main` = d012b11; unchanged; last local suite 82/82 | consistent | none |
| 11:08 | hourly backup check: the 15-minute chain is armed (next 11:12); no new work needed | clean, 11 local commits; nothing pushed | #183: open merged=false head=db657a9 blocked, reviews=0, unchanged | consistent | none |
| 11:13 | idle: queue done, T8 ongoing; no new gap | clean, 12 local commits; nothing pushed | #183: open merged=false head=db657a9 blocked, reviews=0; `main` = d012b11; unchanged | consistent | none |
| 11:29 | idle: queue done, T8 ongoing; no new gap | clean, 13 local commits; nothing pushed | #183: open merged=false head=db657a9 blocked, reviews=0; `main` = d012b11; unchanged | consistent | none |
| 11:46 | idle: queue done, T8 ongoing; no new gap | clean, 14 local commits; nothing pushed | #183: open merged=false head=db657a9 blocked, reviews=0; `main` = d012b11; unchanged; local Postgres restarted at 11:30 after a container pause | consistent | none |
| 12:02 | idle: queue done, T8 ongoing; no new gap | clean, 15 local commits; nothing pushed | #183: open merged=false head=db657a9 blocked, reviews=0; `main` = d012b11; unchanged | consistent | none |
| 12:08 | hourly check: the 15-minute chain is armed (next 12:18); no new work | clean, 16 local commits; nothing pushed | #183: open merged=false head=db657a9 blocked, reviews=0; unchanged | consistent | none |
| 12:19 | idle: queue done, T8 ongoing; no new gap | clean, 17 local commits; nothing pushed | #183: open merged=false head=db657a9 blocked, reviews=0; `main` = d012b11; unchanged | consistent | none |
| 12:36 | idle: queue done, T8 ongoing; no new gap | clean, 18 local commits; nothing pushed | #183: open merged=false head=db657a9 blocked, reviews=0; `main` = d012b11; unchanged | consistent | none |
| 12:52 | idle: queue done, T8 ongoing; no new gap | clean, 19 local commits; nothing pushed | #183: open merged=false head=db657a9 blocked, reviews=0; `main` = d012b11; unchanged | consistent | none |
| 13:08 | hourly check: the 15-minute chain is armed (its 13:08 firing is due); no new work | clean, 20 local commits; nothing pushed | #183: open merged=false head=db657a9 blocked, reviews=0; unchanged | consistent | none |
| 13:09 | idle: queue done, T8 ongoing; no new gap | clean, 21 local commits; nothing pushed | #183: open merged=false head=db657a9 blocked, reviews=0; `main` = d012b11; unchanged | consistent | none |
| 13:26 | idle: queue done, T8 ongoing; no new gap | clean, 22 local commits; nothing pushed | #183: open merged=false head=db657a9 blocked, reviews=0; `main` = d012b11; unchanged | consistent | none |
| 13:43 | idle: queue done, T8 ongoing; no new gap | clean, 23 local commits; nothing pushed | #183: open merged=false head=db657a9 blocked, reviews=0; `main` = d012b11; unchanged | consistent | none |
| 13:59 | idle: queue done, T8 ongoing; no new gap | clean, 24 local commits; nothing pushed | #183: open merged=false head=db657a9 blocked, reviews=0; `main` = d012b11; unchanged | consistent | none |
| 14:09 | hourly check: the 15-minute chain is armed (14:15); no new work | clean, 25 local commits; nothing pushed | #183: open merged=false head=db657a9 blocked, reviews=0; unchanged | consistent | none |
| 14:15 | idle: queue done, T8 ongoing; no new gap | clean, 26 local commits; nothing pushed | #183: open merged=false head=db657a9 blocked, reviews=0; `main` = d012b11; unchanged | consistent | none |
| 14:32 | idle: queue done, T8 ongoing; no new gap | clean, 27 local commits; nothing pushed | #183: open merged=false head=db657a9 blocked, reviews=0; `main` = d012b11; unchanged | consistent | none |
| 14:49 | idle: queue done, T8 ongoing; no new gap | clean, 28 local commits; nothing pushed | #183: open merged=false head=db657a9 blocked, reviews=0; `main` = d012b11; unchanged | consistent | none |
| 15:06 | idle: queue done, T8 ongoing; no new gap | clean, 29 local commits; nothing pushed | #183: open merged=false head=db657a9 blocked, reviews=0; `main` = d012b11; unchanged | consistent | none |
| 15:08 | hourly check: the 15-minute chain is armed (15:22); no new work | clean, 30 local commits; nothing pushed | #183: open merged=false head=db657a9 blocked, reviews=0; unchanged | consistent | none |
| 15:22 | idle: queue done, T8 ongoing; no new gap | clean, 31 local commits; nothing pushed | #183: open merged=false head=db657a9 blocked, reviews=0; `main` = d012b11; unchanged | consistent | none |
| 15:39 | idle: queue done, T8 ongoing; no new gap | clean, 32 local commits; nothing pushed | #183: open merged=false head=db657a9 blocked, reviews=0; `main` = d012b11; unchanged | consistent | none |
| 15:55 | idle: queue done, T8 ongoing; no new gap | clean, 33 local commits; nothing pushed | #183: open merged=false head=db657a9 blocked, reviews=0; `main` = d012b11; unchanged | consistent | none |
| 16:09 | hourly check: the 15-minute chain is armed (16:11); no new work | clean, 34 local commits; nothing pushed | #183: open merged=false head=db657a9 blocked, reviews=0; unchanged | consistent | none |
| 16:11 | idle: queue done, T8 ongoing; no new gap | clean, 35 local commits; nothing pushed | #183: open merged=false head=db657a9 blocked, reviews=0; `main` = d012b11; unchanged | consistent | none |
| 16:28 | idle: queue done, T8 ongoing; no new gap | clean, 36 local commits; nothing pushed | #183: open merged=false head=db657a9 blocked, reviews=0; `main` = d012b11; unchanged | consistent | none |
| 16:45 | idle: queue done, T8 ongoing; no new gap | clean, 37 local commits; nothing pushed | #183: open merged=false head=db657a9 blocked, reviews=0; `main` = d012b11; unchanged | consistent | none |
| 17:02 | idle: queue done, T8 ongoing; no new gap | clean, 38 local commits; nothing pushed | #183: open merged=false head=db657a9 blocked, reviews=0; `main` = d012b11; unchanged | consistent | none |
| 17:08 | hourly check: the 15-minute chain is armed (17:18); no new work | clean, 39 local commits; nothing pushed | #183: open merged=false head=db657a9 blocked, reviews=0; unchanged | consistent | none |
| 17:19 | idle: queue done, T8 ongoing; no new gap | clean, 40 local commits; nothing pushed | #183: open merged=false head=db657a9 blocked, reviews=0; `main` = d012b11; unchanged | consistent | none |
| 17:35 | idle: queue done, T8 ongoing; no new gap | clean, 41 local commits; nothing pushed | #183: open merged=false head=db657a9 blocked, reviews=0; `main` = d012b11; unchanged | consistent | none |

## 3. Launch-blocker inventory (complete; ID, what it blocks, the smallest action, who)

"Blocked" here means the launch cannot go ahead (or the next step cannot start) until it is answered. Source lines:
`LAUNCH_CRITICAL_CHECKLIST.md` §4, `LAUNCH_READINESS_MATRIX.md`, `LAUNCH_PLAN_DEC13.md` §4 (go / no-go), `MORNING_LIST_2026-11-30.md`.

| ID | Blocker | Blocks | Smallest action | Who | State |
|---|---|---|---|---|---|
| B-1 | Query C and the `feature_flags` look not yet run | L2 (Wed Dec 2) and every database step after it | the 15-minute read-only sitting in `OWNER_PREFLIGHT_L1_QUERY_C.md` | owner | **closed Dec 2** (answered CLEAR; `LAUNCH_CRITICAL_CHECKLIST.md` section 7) |
| B-2 | No filling date for sellable, stickered bottles | opening count (L11), test order (L12), the launch itself | ask the lab for the date | owner → lab | open (latest unknown) |
| B-3 | SKU (partner) and final ingredient list (lab) | product in Shopify and on the dashboard (same SKU), stickers | ask; **by Sat Dec 5** | owner → partner, lab | open |
| B-4 | Shopify store and payments not started (review takes 1–3 days) | L10, L12, launch | start Settings → Payments **by Fri Dec 4** | owner | open |
| B-5 | Sales tax registration and rate | go / no-go line 7 and must-have 5; correct tax at checkout | send `ACCOUNTANT_QUESTIONS_2026-11-30.md`; answers by **Thu Dec 3** | owner → accountant | open |
| B-6 | Outside "Customer Notification Agent" unproven (enabled in the backups repository, Nov 29) | the test order (a test must not message anyone but Shopify) | switch it off (1 minute, reversible) **or** send the evidence in `CUSTOMER_MESSAGING_MAP.md` | owner | open |
| B-7 | Backup **restore** never tested (the nightly backup job is green, reported by the owner) | go / no-go line 5 | restore drill, level 1 (1 minute, read-only) or level 2: `RECOVERY_AND_BACKUP_READINESS.md` §4; planned **Sun Dec 6** | owner (Claude guides) | open |
| B-8 | Rollback not practised | go / no-go line 5 | 15-minute practice: `LAUNCH_DAY_ROLLBACK_PRACTICE.md`; **Sun Dec 6** | owner | open |
| B-9 | The real chain (Shopify → hosted program → scheduler → database → dashboard) has never run | go / no-go lines 2 and 3 | the fake-card test order (Dec 9) and one real small order refunded (Dec 10) | owner | planned |
| B-10 | Old "Shopify Order Sync" workflow in the backups repository must stay **Disabled** (one importer only) | the test order | owner confirms it shows Disabled | owner | to confirm |
| B-11 | Shopify store content: shipping policy, legal pages, products, theme, **store contact email is personal** (change before opening; owner proposes orders@ (on the business domain), Dec 3, to confirm) | launch (go / no-go line 8) | `SHOPIFY_STORE_SETUP_GUIDE.md`; **Sat Dec 5** | owner (lawyer for legal pages) | open |
| B-12 | Rollo print test (the Brother passed Nov 26): printer works; Safari cannot print 4×6 from the page, so labels are a PDF (#187, Dec 3) | test order check 4 and 5 | `PRINTING_GUIDE.md` "Rollo labels from Safari" | owner | **passed Dec 3, 1:23 AM Central** (owner photo: one label, whole frame, sharp text); an order slip PDF waits for the test order |
| B-13 | Opening stock count method needs filled bottles (B-2) | the stock being right from the first order | item 20, "The Dec 8 opening count" | owner | waits on B-2 |

**Known, not blockers:** (Dec 2: production **has** `system_mode` and `agent_controls`, and `feature_flags` has `updated_by` / `updated_at`; the earlier assumption that they were missing came from the test copy, see F9); `products` = 0 until the product
is entered; the red informational "Screenshots" check (cause measured, `SCREENSHOT_CHECK_2026-11-29.md`); invoices, payouts matching,
stock-count approval, staff see purchase orders, partial receiving, nightly integrity check (all after launch).

## 4. Owner-decision inventory (each needs the owner's own words)

| ID | Decision | Needed by | Recommendation | Source |
|---|---|---|---|---|
| D1 | Approve each database file, one at a time, at its sitting (10, 21, 17, 76, 19, 27, 78, 80, later 82) | each sitting | yes, when its checks match | packets L2, L4, L5 |
| D2 | When the stock switches go on | Dec 3 | after the request keys; the one named "Stock: all-or-nothing adjustment" first, before the Dec 8 count | checklist §5 |
| D3 | S2: refund / cancellation and stock (today: nothing comes back by itself; Give back or Returns, once) | Dec 10 | keep for launch | `OWNER_DECISION_2026-11-29_STOCK_WHEN_PAID.md` |
| D4 | S1: card held but not charged (`authorized`) and part-paid orders (not taken until paid) | Dec 9 | keep | same |
| D5 | S3: Shopify's count is the selling count; Track quantity on, Continue selling off | Dec 8 | yes | same |
| D6 | Revenue: the accountant's answers, or accept the labelled limitation (switch "Revenue: show what it includes") | Dec 11 | accept the label if no answer | `REVENUE_REPORTING_PROPOSAL_2026-11-29.md` |
| D7 | The Rollo app's "Connect to Shopify" | any time | don't connect; postage stays Shopify Shipping | `PRINTING_GUIDE.md` |
| D8 | The launch date moves with the filled bottles | Dec 5 | decide Dec 5 if no filling date | plan §6 |
| D9 | The dashboard's own warning text on the Shopify Order Sync switch is out of date (see §5): leave it, or have Claude change the wording in a small pull request (a dashboard change, only with the owner's go-ahead) | before Dec 9 | leave it for launch; the runbooks now say how to read it | §5 |
| D10 | The Emergency messages when `system_mode` is missing never say that the sync **was** switched off: leave, or fix the wording (dashboard change) | any time | leave; the safest procedure below does not depend on it | §5 |
| D11 | Whether to create the `system_mode` and `agent_controls` tables at all (database change) | after launch | not needed for launch | checklist §5b |
| D12 | Optional: GitHub Support removal of the old email commit (details in chat only) | any time | owner's choice | `MORNING_LIST_2026-11-30.md` §5 |
| D13 | Screenshot references: upload the 20 `.png` files to `claude/screenshot-refs-ci`, or approve a helper session on the approved environment | any time (not launch-critical) | optional | `SCREENSHOT_CHECK_2026-11-29.md` |
| D14 | The dashboard's own messages (and the undo files) say "Feature Switches" where the page is called "Feature Flags": leave, or change the dashboard wording in a small pull request (dashboard change, only with the owner's go-ahead) | any time | leave; the packets explain it | §5 F4 |

## 5. Findings and corrections (filled in as the night goes on)

**F1 (found 09:35Z, fixed in a local commit).** The L4/L5 packet said the undo files are "each harmless twice". True for 28 and 20, but **77, 79 and 81 end in a red
"Nothing to undo: drafts/76 (78, 80) … is not installed" error on a second run** (nothing is changed). The packet's own stop rule says to stop on a red ERROR, so
the owner could have stopped on an expected answer. The packet now says "run 77, 79, 81 once; a second run's red message is expected". A guard test reads the
three undo files and the packet. The SQL files were **not** touched (their fingerprints stay as reviewed).

**F2 (found 09:37Z, local commit).** The L1 packet promised **REVIEW** for "any other [system] mode", but the reader (`tests/tools/query-c-reader.js`) printed
every system mode as a plain note, so a database already **in Emergency mode would have been answered CLEAR**. The reader now answers REVIEW for any mode that
is not `normal` (a missing table or "no mode row" stays a note). Planted and tested. A read-only analysis tool only; no dashboard or database file changed.

**F3 (found 09:37Z, local commit, wording only).** (a) Query C prints the switch as `ON` / `off`; the packet and guide said `on`. (b) The packet put "an agent switched on
whose job is about stock…" in the REVIEW column, but the reader can only list ON agents as a note (it cannot know an agent's job). The packet now says so: Claude
lists them and the owner and Claude read that list together. A guard test pins the three statements.

**F4 (found 09:38Z, local commit, wording only).** The menu page is **Feature Flags**, but the refusal messages of undo files 11, 22 and 28 (and a few dashboard messages,
for example `he-status.js` and `he-data.js`) say "Turn it off on **Feature Switches**". The SQL files are frozen (their fingerprints are in the packets), so the L2 and L4/L5
packets now say it is the same page. Decision **D14** (section 4): leave the dashboard's own messages, or change the wording in a small dashboard pull request.

**F5 (found earlier tonight, documented 09:45Z).** The warning text the dashboard shows on the **Shopify Order Sync** switch (`LAUNCH_BLOCKED_FLAGS` in
`assets/app/he-config.js`) is older than the plan: it says to keep the switch off "until the stock fixes (R1–R4) are live and Agent #1 (invoices) is confirmed
on". Turning the switch on shows that text, then **"Turn it ON anyway?"**, then asks for the password; turning it **off** asks only for the password. The click only flips
the switch (nothing is sent to Shopify from the page). The runbooks now say this is expected; changing the wording is decision D9. **No dashboard change was made.**

**F6 (found Dec 1, fixed 09:44Z, local commit; test code only).** `tests/specs/guide-switch-names-ext28.spec.js` read the switch names out of the database drafts with a pattern that
(a) stopped at the first `;` and (b) paired quote marks wrongly once a description was longer than 60 characters, so it knew only 2 of draft 21's 5 stock switch names.
That is how a guide naming "**Adjust**" (not an exact switch name) was caught only by chance, and why "Stock: all-or-nothing adjustment" needed care. It now reads whole
string literals to the end of the statement and asserts that all five stock names are known. The check is no looser for guides: every name a guide uses must still be an exact
switch name (the planted test still passes).

**F7 (found 10:12Z, fixed, local commit; test code only).** In the wide local run of 1,452 doc-reading and page specs (19 minutes, chromium), exactly one failed:
`revenue-note-ext30.spec.js` "the figures are identical with the switch off and on" read `$110.97` instead of `$221.94` for Accounting "All time". Cause: the test read the
number as soon as the stat box was **visible**, which it already is on the previous range, so under load it read the old figure. It is a **test timing race, not a
page fault** (the page, with the same data, shows `$221.94` once the range loads; it passed alone 3 of 3 before and 3 of 3 after the fix). The test now waits for
the all-time figure itself. No page code changed.

**F8 (found 10:24Z, fixed, local commit; read-only tool and packet text).** On the local copy with every sitting installed (10, 21, 17, 76, 19, 27, 78, 80), Query C
read by `query-c-reader.js` answered **REVIEW** for the reviewed per-order functions (`_he_order_stock`, `_he_paid_order_stock` and their callers), because the reader knew only the
six R1 to R5 functions as "reviewed". Anyone re-running Query C after the Dec 3 and Dec 4 sittings would have been asked to "read together" the intended path. The reader now
counts those five as reviewed (answer CLEAR on that copy), **and** a reviewed function (R1 to R5 and the per-order ones) is now a **STOP** if visitors can call it, an enabled trigger fires it or
a scheduled job calls it (before, a reviewed name skipped every rule: a small hole). Planted tests for both. The pre-install answer on the production-shape copy is unchanged (CLEAR).

**Checked, nothing wrong (10:24Z).** 165 weekday-and-date pairs ("Wed Dec 9" …) across `docs/` match the 2026 calendar. The sitting dates agree between the checklist,
the Dec 13 plan and the packets (L4 Thu Dec 3, L5 Fri Dec 4, L10 Mon Dec 7, L11 Tue Dec 8, L12 Wed Dec 9). Undo file 83 (the schedule) is harmless twice, with and without pg_cron.

**F9 (Dec 2, 12:06 PM Central, from the owner's Query C, `feature_flags` and Query E results).** Production differs from the production-shape test copy in four ways, all harmless: (a) `system_mode` (NORMAL) and `agent_controls` exist, so decisions D10 and most of D9's Emergency wording only concern a database without them; (b) `feature_flags` has `updated_by` / `updated_at`; (c) a new switch defaults to **on**, so every switch-adding draft must say `false` (21, 27 and 29 do); (d) `anon` holds write grants on the three stock tables, blocked by row-security rules that need a signed-in owner or administrator. Summary: `LAUNCH_CRITICAL_CHECKLIST.md` section 7.

**L2 done (Dec 2, 1:24 to 1:27 PM Central).** Drafts 10, 21 and 17 installed by the owner on production and every check matched (details: `LAUNCH_CRITICAL_CHECKLIST.md` section 7). Two things the packet did not say beforehand, both harmless: draft 10 and draft 17 each show a one-row `pg_advisory_xact_lock` result (the file's own install lock) instead of a plain "Success". The L2 packet now says so.

**L4 done (Dec 2, 1:30 to 1:36 PM Central).** Drafts 76, 19 and 27 installed by the owner on production, every check matched (`LAUNCH_CRITICAL_CHECKLIST.md` section 7). Drafts 76 and 19 show the one-row `pg_advisory_xact_lock` result, like 10 and 17 (normal).

**L5 done (Dec 2, 1:40 to 1:42 PM Central).** Drafts 78 and 80 installed by the owner on production, every check matched. With L2 and L4, all three database sittings are done in one afternoon (1:24 to 1:42 PM); every switch is still off (`LAUNCH_CRITICAL_CHECKLIST.md` section 7).

## 6. Local commits tonight (not pushed)

1. `6ee6d95` overnight log (created).
2. `37f5a26` F1: L4/L5 packet wording about the second run of 77, 79, 81, plus its guard test.
3. `5da5995` F2, F3: Query C reader (non-normal mode is REVIEW), L1 packet and guide wording, planted-condition tests.
4. `9bb384d` F4 to F7 and T6/T7: `OWNER_PREFLIGHT_MORNING_PACKET.md` (new), Feature Flags / Feature Switches note in the L2 and L4/L5 packets, TEST_ORDER_CHECKLIST step 1 note, guide-switch-names extractor fix, revenue-note timing fix, guard tests.
5. `8cd9547` and `249c98e`: project record row; 10:23 checkpoint.
6. `32cd61f` F8: Query C reader counts the per-order stock functions as reviewed (and still stops on visitors, triggers, jobs), packet wording, planted tests.
7. `e4bddce` the launch-day checklist and rollback practice point to the safest-stop procedure; guard test.
