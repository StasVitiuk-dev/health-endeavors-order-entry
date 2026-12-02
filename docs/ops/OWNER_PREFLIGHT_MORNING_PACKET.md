# Owner morning packet, Wed Dec 2: the read-only looks, in order (one page)

Status: **CURRENT** · prepared overnight Dec 1 to 2, 2026 (local until the owner says to publish it) · for the owner, **with
the chat open**, about 25 minutes in all. This page only **orders** the looks and says what a safe answer and a stop are; the
exact clicks and the SQL stay in the page each step names (one authoritative page per topic). Launch lines **L1** (and the
baseline for **L2**) in `LAUNCH_CRITICAL_CHECKLIST.md`.

**Everything on this page only reads.** It installs nothing, runs no `DRAFT` file, touches no switch, no Shopify setting,
no order, no stock number. The database **files** (drafts 10, 21, 17, later 76, 19, 27, 78, 80) are separate sittings, one at a
time, each with its own approval (`OWNER_PREFLIGHT_L2_STOCK_SESSION.md`, `OWNER_PREFLIGHT_L4_L5_DATABASE_SITTINGS.md`).
Claude never runs any of this against production: only you do, by hand.

## 1. The five steps, in this order

| # | Step | Where (exact clicks) | Safe answer | **Stop** (don't go on, send a screenshot) | Needs |
|---|---|---|---|---|---|
| 1 | Last night's backup is green | backups repository → Actions → Nightly Database Backup → latest run | green tick (a green backup is not a tested restore, B-7) | red, or no run since yesterday | nothing |
| 2 | **Query C** (5 min) | `OWNER_PREFLIGHT_L1_QUERY_C.md` §1: Supabase → SQL Editor → New query → paste `docs/ops/sql/02_READONLY_C_agents.sql` (288 lines) → Run → Export → Download CSV | 3 columns, sections `0 counts` … `10 audit coverage`, about 100 to 200 rows; no red ERROR | a red **ERROR**, a "destructive operations" dialog, other columns, far fewer rows (wrong text pasted) | step 1 |
| 3 | The `feature_flags` look (3 min) | `OWNER_PREFLIGHT_L1_QUERY_C.md` §2: a **new** query tab, the one statement printed there | **one row**: columns include `id uuid default gen_random_uuid()`, `flag_key`, `label`, `description`, `enabled`; `order_sync_switch` = `shopify_order_sync=false` | an error saying `feature_flags` does not exist; `id` without `default gen_random_uuid()`, or `flag_key` / `enabled` missing; `order_sync_switch` empty, `true`, or two switches | step 2 |
| 4 | **Query E** baseline (3 min) | `OWNER_PREFLIGHT_L2_STOCK_SESSION.md` §1: a new query tab, paste `docs/ops/sql/04_READONLY_E_stock_reconciliation.sql` (103 lines) → Run | **19 rows**, every `result` = `0` or `none` (the catalogue is empty today) | any other number: send it first; nothing is deleted or rewritten to make it agree | step 2 |
| 5 | Send, then wait for **one word** | private chat: the Query C CSV, a screenshot of the `feature_flags` row, a screenshot of Query E | Claude's answer **CLEAR** (or **REVIEW**, read together) | **STOP**: something already changes stock, so L2 waits; **UNKNOWN**: run it again | steps 2 to 4 |

Rules for steps 2 to 4: use only **SQL Editor → New query**; leave **Role** on `postgres`; don't touch **RLS**; don't accept
"Explain", "Fix with AI", "Optimize" or a suggested rewrite; click **Cancel** (or close the tab) at any time, because it only
reads. In the CSV, delete any `last_error=` cell that holds a name, a phone number or something like a password before you send it.

## 2. Reading the answers (the rows that matter; the full table is `OWNER_PREFLIGHT_L1_QUERY_C.md` §1)

- **Not a failure:** `table system_mode not found`, `agent_controls` or `ai_decision_log` "table not found", `products` = 0,
  `feature_flags` without `updated_by` / `updated_at`.
- **STOP:** an **active** scheduled job that reaches stock; an **enabled** trigger that writes stock; a stock writer that anyone
  not signed in can call, that an enabled trigger fires, or that a scheduled job calls; any stock-table write right with
  `row_security=OFF`.
- **REVIEW** (read together, not a stop): `shopify_order_sync` shown `ON`; a system mode that is not normal (for example
  `EMERGENCY since …`); a stock-writing function that exists; `anon` with a write right while `row_security=on`; a paused job
  that reaches stock; a job that calls a program outside the database; an agent switched `ON` whose job touches stock,
  inventory or orders.
- If `system_mode` is missing, nothing has to be created for the launch (section 3 says what that changes).

## 3. The safest way to stop orders (any time, launch day included)

Orders reach the dashboard through **one** door: the **Shopify Order Sync** switch (the program runs every 15 minutes and
asks Shopify for nothing when it is off). So the safest stop is that switch itself, **not** Emergency mode:

1. Dashboard → **Feature Flags** → **Shopify Order Sync** → turn **off** → enter your password when asked.
2. **Reload** Feature Flags and check that the switch shows **off**. That is the proof. Screenshot it for Claude.
3. The next run (within 15 minutes, at about 4, 19, 34 and 49 past the hour) saves nothing. Orders wait in Shopify and come
   in **once** when you switch it on again (a pause longer than 3 days needs one catch-up run: item 24, "After a pause").
   Turning it on shows Shopify Order Sync's older warning text and **"Turn it ON anyway?"**, then your password: that is
   expected (the warning text is older than the plan, see `OVERNIGHT_LAUNCH_LOG_2026-12-01.md` finding F5); nothing is sent
   to Shopify from that click.

**Emergency mode is optional, second.** It also switches the same switch off, and pauses Agent #7 (Customer Service) only
when the `system_mode` and `agent_controls` tables exist. If they do not (Query C will say), Emergency still switches the
sync off, but the page shows "Emergency mode was NOT confirmed …", "Agent #7 … could NOT be paused" and ends on "Could not
load system mode …", with no success message and no banner. Choosing Normal afterwards fails and changes nothing. Read
that as a working stop with confusing words: check the **switch**, not the messages. (Proven on the page with the database
answering "table not found": `tests/specs/emergency-no-mode-table-ext30.spec.js`.) The dashboard is **not** changed by this
packet; changing the Emergency wording is decision D10 in the overnight log.

## 4. What each step unlocks, and what still blocks the launch

| After | Unlocks |
|---|---|
| steps 1 to 5 answered CLEAR | **L2**, the stock sitting (drafts 10, 21, 17: about 30 minutes, later today or Thu) |
| L2 checks matched | **L4** Thu Dec 3 (76, 19, 27), then **L5** Fri Dec 4 (78, 80) |
| L4 and L5 | the order program (L10, Mon Dec 7), the opening count (L11, Tue Dec 8), the test order (L12, Wed Dec 9) |

**Launch blockers that none of these looks settles** (owners and dates: `LAUNCH_CRITICAL_CHECKLIST.md` §4,
`OVERNIGHT_LAUNCH_LOG_2026-12-01.md` §3): **B-2** no filling date for sellable bottles; **B-3** SKU and ingredient list (by Sat
Dec 5); **B-4** Shopify store and payments not started (start by Fri Dec 4); **B-5** sales tax registration (accountant by
Thu Dec 3); **B-6** the outside Customer Notification Agent unproven; **B-7** backup restore not tested (Sun Dec 6); **B-8**
rollback not practised (Sun Dec 6); **B-11** store content and the store contact email; **B-12** Rollo print test.

## 5. Not part of this page

Any switch change, any `DRAFT` file, any Shopify setting, any message to a customer. If something is unclear, stop and ask:
nothing here has to be finished today.
