# Query C: owner run guide

**Status:** CURRENT (2026-10-06; updated 2026-11-30). Query C version 4 is **prepared, not run**. No production results exist yet, and none are recorded here.

**Nov 30, 2026 (version 4):** version 3 stopped with an error ("relation … does not exist") if any of four tables was missing: `agent_controls`, `feature_flags`, `system_mode`, `ai_decision_log`. None of the four has ever been confirmed by a read-only look (Query A2 was never run), so your first run could have failed for that reason alone. Version 4 reads those four only if they exist and otherwise prints **"table not found"** on their line, like section 0 already did. Tested on a throwaway copy shaped like production with every launch step installed: with all four tables present, versions 3 and 4 give **identical** results (135 of 135 rows, including text with `&`, `<`, `>` and quotes); with all four missing, version 4 finishes (122 rows, five "not found" lines) where version 3 stops. It still only reads. If you see "table not found" for any of the four, that is information for Claude, not a failure.

> **DO NOT RUN AUTOMATICALLY.** Query C is run only by you (Stas), by hand, in the Supabase SQL Editor, when you choose to. No Claude session, workflow, script or scheduled job runs it. A session may improve and test it only on a local copy with synthetic data.

## What it is for

Before the stock functions (R1–R5) can be installed safely, we need to know whether anything else writes stock directly: an agent, a scheduled job or a database trigger. Query C answers that, plus a few other questions about switches and value rules. It only **reads**. It changes nothing.

File: `docs/ops/sql/02_READONLY_C_agents.sql` (version 4, Nov 30, 2026).

## Sitting card: Query C, then the `feature_flags` look (added Dec 1; owner present; about 15 minutes)

**The one-page version to follow at the sitting is `OWNER_PREFLIGHT_L1_QUERY_C.md`** (checklist, exact clicks, safe answers
with REVIEW and STOP separated, what to send, blockers). The table below is the same content; a test keeps the shared
query and the key stop rule identical.

Launch checklist line **L1** (`LAUNCH_CRITICAL_CHECKLIST.md`). It must be done before the stock session (L2), because
the stock steps (drafts 10, 21, 17) are approved only on a CLEAR or a reviewed REVIEW answer. **Only you run it**, by
hand, in the Supabase SQL Editor, with the chat open; Claude never runs it against production. Both parts only read.

**Before you start:** last night's backup green (backups repository → Actions → Nightly Database Backup). Not needed
for safety (nothing is written), but it is the habit for every database sitting.

**Part 1, Query C.** Run it exactly as "How to run it" below says (Raw file, select all, copy, paste, check the first
and last lines, Run). Then Export → Download CSV, look it over (below), and send it in the chat.

What a safe answer looks like (Query C run on the throwaway copy shaped like production, as it is today, before any
stock step; `node tests/tools/query-c-reader.js` gave **CLEAR**):

| Section | Safe answer (what we expect or can accept) | **Stop** (don't approve L2; send the CSV) |
|---|---|---|
| (whole result) | 3 columns `section`, `item`, `result`; sections `0 counts` to `10 audit coverage`; about 100–200 rows (110 on the copy) | a red ERROR, a dialog about destructive operations, other columns, or fewer than about 50 rows |
| `0 counts` | numbers, or "table not found" | — (information only; `products` 0 is expected until the product is entered) |
| `1 agents` | "table not found", or each agent with ON/off | an agent ON whose name is about stock, inventory or orders (Claude reads it with you first) |
| `2 switches` | `flag shopify_order_sync` = **off**; `system mode` = normal, or "table system_mode not found" | `shopify_order_sync` **ON**, or missing; a `system mode` that is not normal (for example "EMERGENCY since …") (the 15-minute schedule, drafts/82, also stops if it is missing or twice) |
| `3 agent #1 invoices` | any answer | — (information for a later step) |
| `4 shopify sync` | the switch off; "scheduled jobs named like shopify / order sync" = none | — (orders that came from Shopify **above 0** is information: an older import has saved orders; tell Claude, who checks for duplicates before path B) |
| `5 scheduled jobs` | "NO" (no pg_cron) or every job with `reaches stock=false` | any **active** job with `reaches stock=true` |
| `6 stock writers` | "none", or only the reviewed stock functions (drafts 10, 21) | a stock-writing function that anyone not signed in can call, or that an enabled trigger or a scheduled job runs (any other one is REVIEW: we read it together) |
| `7 triggers` | triggers with `writes stock=false` | an **enabled** trigger with `writes stock=true` |
| `8 direct writes` | `authenticated` writes `true` with `row_security=on`: expected today (closed later, INV-20); `anon` all `false` | **any** write `true` with `row_security=off` on a stock table. (`anon` with a write `true` while `row_security=on` is REVIEW, not Stop: unexpected, since visitors should hold no table rights, but the row rules still stop them; it is closed by a reviewed draft, never by hand) |
| `9 value rules`, `10 audit coverage` | lists | — (information; `feature_flags` without `updated_by/updated_at` is known finding X3-17) |

**After you send it:** Claude runs `node tests/tools/query-c-reader.js` on the file (it only reads the file) and
answers with one word: **CLEAR** (go to Part 2, then L2), **REVIEW** (we read the named rows together before L2),
**STOP** (L2 waits; each stock writer gets its own plan and your approval) or **UNKNOWN** (the file is incomplete:
run it again; never read as clear).

**If `2 switches` says "table system_mode not found"** (on the copy shaped like production it does, and `1 agents` says
`agent_controls` not found): this does **not** stop L2, and nothing has to be created for the launch. What it changes
(proven on the page with the database answering "table not found", `tests/specs/emergency-no-mode-table-ext30.spec.js`, Dec 1):
- Feature Flags shows the error "Could not load system mode: Could not find the table 'public.system_mode' …" and no
  mode banner. The page treats the mode as Normal.
- **Emergency still switches Shopify Order Sync off**, the one switch the order import obeys (each run then asks
  Shopify nothing and saves nothing). But the page does **not** say so: it first shows "Emergency mode was NOT
  confirmed: The mode could not be recorded … Agent #7 (Customer Service) could NOT be paused …", then the error box
  ends on "Could not load system mode …". No success message, no Emergency banner. **The proof is the Shopify Order
  Sync switch shown off** on Feature Flags.
- Choosing Normal afterwards fails ("Could not change system mode …") and changes nothing: Shopify Order Sync stays off
  until you switch it on by hand.
- So, while `system_mode` is missing, the direct stop is the **Shopify Order Sync switch itself**; Emergency does the
  same thing with more alarming messages. The test order (check 8) and the launch-day pages say this.

**Part 2, the `feature_flags` look** (the same query as `LAUNCH_PLAN_2_WEEKS.md`; a test keeps the two copies
identical). New query, paste, Run:

```sql
select (select string_agg(column_name || ' ' || data_type || coalesce(' default ' || column_default, ''), ', ' order by ordinal_position)
          from information_schema.columns where table_schema = 'public' and table_name = 'feature_flags') as columns,
       (select string_agg(tgname || ' -> ' || tgfoid::regproc::text, ', ')
          from pg_trigger where tgrelid = 'public.feature_flags'::regclass and not tgisinternal) as triggers,
       (select count(*) from public.feature_flags) as switches,
       (select string_agg(flag_key || '=' || enabled, ', ') from public.feature_flags where flag_key = 'shopify_order_sync') as order_sync_switch;
```

Safe answer: **one row**. `columns` includes `id uuid default gen_random_uuid()`, `flag_key text`, `label text`,
`description text` and `enabled boolean` (other columns may follow; on the copy:
`id uuid default gen_random_uuid(), flag_key text, label text, description text, enabled boolean default false`).
`triggers`: any (an audit trigger is normal). `switches`: a number. `order_sync_switch`: exactly
`shopify_order_sync=false`.

**Stop** (send a screenshot; L2 waits) if: an error says `feature_flags` does not exist; `id` has no
`default gen_random_uuid()` or `flag_key` / `enabled` is missing (drafts 21, 27 and 29 would stop by themselves);
`order_sync_switch` is empty, says `true`, or lists two switches.

**Rollback:** none needed. Both parts only read; closing the tab or clicking Cancel leaves everything as it was.

## The package at a glance

| | |
|---|---|
| File | `docs/ops/sql/02_READONLY_C_agents.sql` (version 4), 288 lines |
| SHA-256 checksum | `ba50d777adf432d0f6a510b7da705125bbf00636d8f28ace4b0c4d50c45e07bd` (kept in step with the file by `sql-readonly.spec.js`; a session that changes the file must update this line in the same PR) |
| First line | `-- =============================================================================` |
| Last line | `order by 1, 2;` |
| Writes | **None.** One `SELECT`; proven by the automated check below |
| Expected output | 3 columns (`section`, `item`, `result`), sections `0 counts` to `10 audit coverage`, usually 50–200 rows |
| Expected time | A few seconds. It reads the system catalog and counts rows; it does not lock anything |

**How to check the file is the reviewed one (optional, 30 seconds):** on GitHub, open the file, click **Raw**, and compare the line count shown in the GitHub file view (288 lines) and the first and last lines with the table above. The checksum is for a session to verify if you ask; you don't have to compute it.

## What NOT to click

- Don't click **Run** on any other query or template in the SQL Editor during this step.
- If Supabase offers **"Explain"**, **"Fix with AI"**, **"Optimize"** or a suggested rewrite, don't accept it. Run the file exactly as copied.
- If a dialog warns about **"destructive operations"** or asks to confirm a change, **stop and click Cancel**. Query C never triggers that dialog, so seeing it means the wrong text was pasted.
- Don't change the **Role** selector (leave the default `postgres`), don't toggle **RLS** anywhere, and don't save the query as a shared snippet.
- Don't click any **Database → Functions / Triggers / Cron** "edit" or "delete" buttons while looking at the result. The result is information only.

## How to stop

- While it runs: click **Cancel** next to Run, or close the browser tab. Because it only reads, stopping changes nothing.
- If it runs longer than about a minute, stop it and tell the session. That is unexpected for this query.
- If anything on screen looks different from this guide, stop and send a screenshot before doing anything else.

## Why it is safe to run

Proven on a local copy and by an automated check (`tests/specs/sql-readonly.spec.js`, which runs with every test suite):

| Property | How it is proven |
|---|---|
| Read-only: exactly one `SELECT` statement, with no insert, update, delete, create, alter, drop, grant or revoke | Static check that removes comments and quoted text first, then counts statements and looks for write keywords. A control test proves the checker catches a hidden write. |
| No function source code or scheduled-job command text in the output (a job command can contain a key) | Those texts are used only for pattern matching. The static check fails if any other use is added. Local test: a job command containing a fake key and project address produces output with neither. |
| No customer data | Only counts, and the names of agents, flags, jobs, functions and tables. Agent error text is cut to 120 characters, with e-mail addresses shown as `[email]` and long token-like strings as `[token]` (both tested). |
| Named columns (`section`, `item`, `result`), so the CSV export keeps every field | Same layout as Query B. |
| Runs even if the scheduler extension (pg_cron) is not installed | Version 3 reads the scheduler tables only if they exist. Tested locally both ways. |

## How to run it (about 2 minutes)

1. Supabase → your Health Endeavors project → **SQL Editor** → **New query**.
2. Open `docs/ops/sql/02_READONLY_C_agents.sql` on GitHub, click **Raw**, select all, copy.
3. Paste into the editor. Check that the first line starts with `-- ===` and the last line ends with `order by 1, 2;`.
4. Click **Run**. Expected: a table with three columns (`section`, `item`, `result`), usually 50–200 rows.
5. If you see a red **ERROR** instead, nothing was changed. Copy the exact error text into the chat.

## Before you share the result: look it over (1 minute)

Export → **Download CSV**. Before sending it, scroll through and check:

- **Section `1 agents`, the `last_error=` parts:** they should contain only short technical messages. If you see a real customer's name, a phone number or anything that looks like a password, delete that cell before sending.
- **Nothing else should contain personal data.** Every other section is counts, names of switches, jobs and functions, or yes/no answers.
- **Do not paste the CSV into a public place** (for example a GitHub issue or PR). Send it in the private chat. The analysis written into the repository will describe findings only in general terms, as was done for Query B.

## What the sections mean

| Section | What you will see | How to read it |
|---|---|---|
| `0 counts` | Number of rows in each main table | Numbers only. "table not found" just means that table does not exist. This also answers "is the product catalogue populated?" (owner instruction: verify, don't assume). |
| `1 agents` | One row per agent switch: ON/off, last run, last status, last error (masked) | Shows which agents really run, and whether any switch is in an unexpected state. |
| `2 switches` | Each feature flag ON/off, and the system mode | Shopify Order Sync should read `off` (intentionally off before launch). |
| `3 agent #1 invoices` | The invoice trigger, whether it is enabled, and whether it checks its switch | Answers the open question about Agent #1 being "enabled". |
| `4 shopify sync` | Sync flag, orders that came from Shopify, sync-like jobs, AI decision log per agent | Evidence that the sync really has never run (or has). |
| `5 scheduled jobs` | Each scheduled database job (schedule, active, last run, failures, which functions it calls, whether it reaches stock), plus "(pg_cron installed)" | **Key section.** Any job with `reaches stock=true` must be dealt with before R1–R5. |
| `6 stock writers` | Every database function that writes the stock tables directly, who can call it, and what fires it | **Key section.** Each one is a second path into stock that R1–R5 would not protect. |
| `7 triggers` | Every trigger on the stock, order, purchasing and returns tables | A trigger with `writes stock=true` changes stock automatically. |
| `8 direct writes` | Whether the public (`anon`) and signed-in (`authenticated`) roles may write the stock tables directly, and whether row-level security is on | Used later to remove direct writes once R1–R5 are the only path (backlog INV-20). |
| `9 value rules` | Every database rule on allowed values (status lists, categories) | Fills in the tables Query A did not cover (incidents, legal holds, inquiries, …). |
| `10 audit coverage` | For every table: is there an audit trigger, and which who/when columns exist (names only) | Shows which actions record who did them (`AUDITABILITY_REVIEW.md`), and whether the flag table has the `updated_by` / `updated_at` columns the Emergency switch-off writes (finding X3-17). |

**Pattern flags are hints, not proof.** "writes stock" means the function's text matches a pattern such as `update inventory`. A person reads anything flagged before acting. Code that builds its SQL at run time (`EXECUTE format(…)`) is not detected; that limitation is stated in the file header.

## What Query C unlocks

| Waiting item | Unlocked by |
|---|---|
| INV-22: agents or automations writing stock directly | Sections 5, 6, 7 |
| R1–R5 install (INV-01…05), then the dashboard switch-over (INV-06) | Sections 5–7 show no other stock writer, or each one has been dealt with, plus your written approval |
| INV-20: remove direct stock-table writes after R1–R5 | Section 8 |
| SM-04, SM-05, SM-06, SM-09: value rules for incidents, `orders.channel`, feature requests, and others | Section 9 (added to `tests/helpers/db-constraints.js`) |
| incidents.severity `normal` question (escalation could fail) | Section 9 |
| Agent #1 "enabled" question | Section 3 |
| Catalogue populated? | Section 0 |
| X3-17: will the Emergency switch-off of Order Sync work without the fallback? / X3-18: who-did-it on compliance actions | Section 10 |

## What happens after you send it

1. A session analyses the CSV (read-only) and writes the general findings into `docs/ops/` without business details.
   The first pass is automatic (added Nov 27, 2026): `node tests/tools/query-c-reader.js <file.csv>` answers
   the stock question with one verdict. **STOP**: something already changes stock (an active timer job that
   reaches stock, an enabled trigger that writes stock, a stock writer signed-out visitors can call, a stock
   table with row rules off). **REVIEW**: a person reads an item first. **CLEAR**: nothing else writes stock.
   **UNKNOWN**: the file is incomplete, which is never treated as clear. It also points out personal data
   before the file is shared. The reviewed stock functions themselves (drafts 10 and 21) are recognised as
   the intended path. Tested on Query C's real output from the local copy
   (`tests/specs/query-c-reader-ext27.spec.js`). The broader evidence check (agents, history coverage) stays
   in `tests/tools/evidence.js`.
2. Value rules from section 9 go into the test mock, so the tests enforce them.
3. Any stock writer found gets its own plan (pause, rewrite, or route through R1–R5), each needing your approval.
4. Only then is the R1–R5 install runbook (`docs/ops/R1-R5-INSTALL-RUNBOOK.md`) ready for you to use.

**Query D** (elevated functions) stays prepared only. It is not part of this step and will not be given until you approve it.
