# Owner preflight packet, L1: Query C and the `feature_flags` look (read-only)

Status: **CURRENT** · prepared Tue Dec 1, 2026 · for the owner to run **with the chat open**, about 15 minutes.
This is the one-page version. The full guide (what each section means, why it is safe) is
`QUERY_C_OWNER_RUN_GUIDE.md`; the launch line is **L1** in `LAUNCH_CRITICAL_CHECKLIST.md`.

**What this does:** two read-only looks at the production database, so we know nothing else writes stock before the
stock session (L2, Wed Dec 2). **What it does not do:** it changes nothing, installs nothing, touches no switch and no
Shopify setting. Claude never runs it; only you do, by hand.

## 0. Before you start (2 minutes)

- [ ] You are in the **Health Endeavors** Supabase project (not another one).
- [ ] Open the chat so you can send a screenshot at any step.
- [ ] You will use only **SQL Editor → New query**. Don't click Run on anything else, and don't accept "Explain",
      "Fix with AI", "Optimize" or a suggested rewrite. Leave the **Role** on `postgres`; don't touch **RLS**.

## 1. Query C (about 5 minutes)

1. GitHub → `docs/ops/sql/02_READONLY_C_agents.sql` → **Raw** → select all → copy.
2. Supabase → **SQL Editor → New query** → paste.
3. **Check the file** (30 seconds): the first line starts with `-- ===`; the last line is `order by 1, 2;`; the file
   has **288 lines** (shown by GitHub's file view). Anything else: **stop** (wrong text pasted).
4. Click **Run**. A table with three columns (`section`, `item`, `result`) appears within a few seconds.
5. **Export → Download CSV.** Before you send it, scroll through it: in section `1 agents`, any `last_error=` cell
   that holds a customer's name, a phone number or something like a password: delete that cell. Send the CSV in the
   **private chat**, never on GitHub.

### What you should see (safe answers)

The verdict comes from the same rules Claude's reader uses (`tests/tools/query-c-reader.js`), so the columns below are
its words. **STOP** = something already changes stock, L2 waits. **REVIEW** = we read the named row together before
L2. **Fine** = information only.

| Look at | Fine | **REVIEW** (send it; we read it together) | **STOP** (don't approve L2; send the CSV or a screenshot) |
|---|---|---|---|
| The whole result | 3 columns `section`, `item`, `result`; sections `0 counts` … `10 audit coverage`; about 100–200 rows (110 on the test copy) | — | a red **ERROR**; a dialog about "destructive operations"; other columns; fewer than about 50 rows (wrong text pasted, or incomplete: run again) |
| `2 switches` → `flag shopify_order_sync` | `off` | `ON` (it must be off until launch), or "flag row not found" | — |
| `2 switches` → `system mode` | `NORMAL`, or **"table system_mode not found"** (see below) | any other mode (for example `EMERGENCY since …`: someone switched Emergency on; the reader answers REVIEW) | — |
| `4 shopify sync` | switch `off`; "scheduled jobs named like shopify / order sync" = `none`; "orders that came from Shopify" = `0` | — | — (orders from Shopify **above 0** is information: something imported orders before; tell Claude, who checks for duplicates before path B) |
| `5 scheduled jobs` | `NO` (no pg_cron), or every job `reaches stock=false` | a paused job that reaches stock; a job that calls a program outside the database | any **active** job with `reaches stock=true` |
| `6 stock writers` | `none`, or only the reviewed stock functions (after the L2, L4 and L5 sittings the reader also counts the per-order ones of drafts 76 and 80 as reviewed; it still answers STOP if visitors can call one, a trigger fires one or a job calls one) | a stock-writing function that exists, or that any signed-in account can call | one that **anyone not signed in** can call; one run by an **enabled trigger**; one called by a **scheduled job** |
| `7 triggers` | `writes stock=false` | a **disabled** trigger with `writes stock=true` | an **enabled** trigger with `writes stock=true` |
| `8 direct writes` | `authenticated` with writes `true` and `row_security=on`: **expected today** (closed later, INV-20) | `anon` with any write `true` while `row_security=on` (unexpected: `AUTHORIZATION_CONTRACT_EXT18.md` says visitors hold no table rights; only the row rules stop them; closed by a reviewed draft, INV-20, never by hand) | **any** write `true` with `row_security=off` on a stock table |
| `0 counts` → `products` | any number (**0 is expected** until the product is entered) | — | — |
| `1 agents`, `3 agent #1 invoices`, `9`, `10` | any (agents shown `switch=ON` are listed as a note) | an agent switched **ON** whose job is about stock, inventory or orders: the reader lists every ON agent as a note and cannot judge its job, so **Claude and you read that list together** | — |

"table not found" on `agent_controls`, `ai_decision_log` or `system_mode` is **information, not a failure** (Query C
version 4 reads them only if they exist). If `system_mode` is missing, Emergency mode still switches **Shopify Order
Sync** off, but the page shows error messages instead of success; the direct stop is the **Shopify Order Sync switch**
itself (`QUERY_C_OWNER_RUN_GUIDE.md`, "If `2 switches` says table system_mode not found").

Do not try to "fix" any answer: no switch, table or setting is changed to make a row look right.

**Cancel / stop at any time:** click **Cancel** next to Run, or close the tab. It only reads, so nothing is left
half-done. If it runs longer than about a minute, stop it and tell Claude.

## 2. The `feature_flags` look (about 3 minutes)

New query (don't reuse Query C's tab). Paste exactly this and click **Run**:

```sql
select (select string_agg(column_name || ' ' || data_type || coalesce(' default ' || column_default, ''), ', ' order by ordinal_position)
          from information_schema.columns where table_schema = 'public' and table_name = 'feature_flags') as columns,
       (select string_agg(tgname || ' -> ' || tgfoid::regproc::text, ', ')
          from pg_trigger where tgrelid = 'public.feature_flags'::regclass and not tgisinternal) as triggers,
       (select count(*) from public.feature_flags) as switches,
       (select string_agg(flag_key || '=' || enabled, ', ') from public.feature_flags where flag_key = 'shopify_order_sync') as order_sync_switch;
```

| Safe | **Stop** |
|---|---|
| **One row.** `columns` includes `id uuid default gen_random_uuid()`, `flag_key text`, `label text`, `description text`, `enabled boolean` (more columns may follow). `triggers`: anything (an audit trigger is normal). `switches`: a number. `order_sync_switch`: exactly `shopify_order_sync=false` | an error saying `feature_flags` does not exist; `id` without `default gen_random_uuid()`, or `flag_key` / `enabled` missing; `order_sync_switch` empty, `true`, or two switches |

On the test copy the answer is: `id uuid default gen_random_uuid(), flag_key text, label text, description text, enabled
boolean default false | feature_flags_audit -> local_audit | 1 | shopify_order_sync=false`.

## 3. What to send, and what happens next

Send in the chat: the **CSV** (Query C) and **a screenshot of the `feature_flags` row**. Claude then runs
`node tests/tools/query-c-reader.js` on the CSV (it reads only that file) and answers with **one word**:

| Answer | Meaning | Next |
|---|---|---|
| **CLEAR** | nothing else writes stock (REVIEW-type notes may still be listed as notes) | L2 can proceed (Wed Dec 2), after your own approval of each file |
| **REVIEW** | a row needs a person's reading | we read the named rows together first |
| **STOP** | something already changes stock | L2 waits; each stock writer gets its own plan and your approval |
| **UNKNOWN** | the file is incomplete | run it again; never read as clear |

## 4. Rollback

None needed: both looks only read. Closing the tab or clicking Cancel leaves everything as it was. (If you ran
anything else by mistake, stop and send a screenshot before doing anything else.)

## 5. What this packet does and does not settle (launch blockers)

**Settles:** blocker **B-1** (L2 cannot start until Query C is answered CLEAR, or REVIEW read together) and the
`feature_flags` shape that drafts 21, 27 and 29 depend on.

**Does not settle, still blocking the launch (owner actions, not part of this look):**

| # | Blocker | Smallest action |
|---|---|---|
| B-2 | No filling date for sellable, stickered bottles | ask the lab for the date |
| B-3 | SKU and final ingredient list pending | ask the partner and the lab, by Sat Dec 5 |
| B-4 | Shopify store and payments not started | start Shopify Payments by Fri Dec 4 (approval can take 1–3 days) |
| B-5 | Sales tax registration | register, or ask the accountant |
| B-6 | Customer Notification Agent unproven | switch it off, or send the evidence in `CUSTOMER_MESSAGING_MAP.md` |

**Known and not a blocker:** `system_mode` or `agent_controls` missing (Emergency still switches the sync off);
`feature_flags` without `updated_by`/`updated_at` (finding X3-17, handled by the page's fallback); `products` = 0.
