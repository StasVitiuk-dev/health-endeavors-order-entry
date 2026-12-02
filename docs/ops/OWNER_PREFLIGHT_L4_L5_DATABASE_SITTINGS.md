# Owner preflight packets, L4 and L5: the database sittings of Thu Dec 3 and Fri Dec 4

Status: **CURRENT** · prepared Tue Dec 1, 2026 · for the owner, **with the chat open**. One-page versions of
`sql-review/ITEM_23_STOCK_PER_ORDER.md`, `ITEM_21_REQUEST_KEYS.md` and `ITEM_24_SHOPIFY_ORDERS_PATH_B.md` (sitting 1).
Launch lines **L4** and **L5** in `LAUNCH_CRITICAL_CHECKLIST.md`. **Both sittings change production**: every file is
yours to approve and run, one at a time; Claude never runs anything against production. The format is the one of
`OWNER_PREFLIGHT_L2_STOCK_SESSION.md` (read its section 2 "For each file" once).

**Dependencies:** L4 needs **L2 done** (drafts 10, 21 installed and checked; draft 17 optional). L5 needs **L4 done**.
Nothing here needs the Shopify store, the program or the schedule: those come later (L10, L11). With the Shopify Order
Sync switch off (it is), none of these files changes any order or any stock number.

**Before each sitting (all true, or stop):** last night's backup green (backups repository → Actions → Nightly
Database Backup); you tell Claude **"ready for the Thu sitting"** / **"ready for the Fri sitting"** and Claude checks
the files against the fingerprints below; the previous sitting's checks all matched.

## L4, Thu Dec 3 (about 30 minutes): stock per order (76), then request keys (19, 27)

Run when nobody else is saving (draft 19 pauses saves on each table for a fraction of a second).

| # | File (`docs/ops/sql/drafts/`) | Lines | Fingerprint | What it does | Undo |
|---|---|---|---|---|---|
| 1 | `76_DRAFT_order_stock_moves.sql` | 308 | `ec4bbe2de2f13853` | the record table and the take / give-back functions; nothing calls them yet | `77_DRAFT_rollback_order_stock_moves.sql` (51 lines, `f72332a5dd33f643`) |
| 2 | `19_DRAFT_request_keys.sql` | 88 | `dd917fab8111e5b1` | an empty one-time-key column and an index on each table the dashboard creates records in (up to 22) | `20_DRAFT_rollback_request_keys.sql` (41 lines, `6c70f8bf5a4a08d8`) |
| 3 | `27_DRAFT_request_keys_switch.sql` | 51 | `0447f2ae7d10c478` | the `request_keys` switch, **off** | `28_DRAFT_rollback_request_keys_switch.sql` (27 lines, `0eb767783f69fcfe`) |

Each file ends its SQL on `commit;` and stops by itself, changing nothing, if what it needs is missing (draft 19 skips and
names a table it does not find; draft 27 stops without draft 19 or without `feature_flags` giving a new row an id).

**Check after file 1** (exactly `3 | true | false | true | 0 | true`):

```sql
select (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
         where n.nspname = 'public' and p.proname in ('take_order_stock', 'give_back_order_stock', '_he_order_stock')) as functions,
       to_regclass('public.order_stock_moves') is not null as record_table,
       has_function_privilege('anon', 'public.take_order_stock(uuid)', 'execute') as visitors_can_run,
       has_function_privilege('authenticated', 'public.take_order_stock(uuid)', 'execute') as staff_can_call,
       (select count(*) from public.order_stock_moves) as moves,
       exists (select 1 from pg_trigger where tgname = 'returns_not_given_back' and tgrelid = 'public.returns'::regclass) as returns_check;
```

**Check after files 2 and 3** (one row: a number from 1 to 22, then `request_keys=false`):

```sql
select (select count(*) from information_schema.columns
         where table_schema = 'public' and column_name = 'client_request_id') as tables_with_key,
       (select string_agg(flag_key || '=' || enabled, ', ') from public.feature_flags
         where flag_key = 'request_keys') as request_keys_switch;
```

**Stop** (don't run the next file, don't "fix" anything, send a screenshot): a file says it stopped or shows a red
ERROR; the line count or first line differs; the check differs from the expected answer; Feature Flags shows
**Request keys on new records** or **Stock per order** already **on** (both must be **off**).

**Afterwards:** Feature Flags shows **Stock per order** as installed, and **Request keys on new records** off. **Don't
turn any switch on at this sitting** except as decision D2 says (the stock switch for Adjust (named "Stock: all-or-nothing adjustment" on Feature Flags) may go on after the
request keys, Dec 3, so the Dec 8 opening count goes through the all-or-nothing path; Claude walks you through it).
**Rollback:** 28, then 20, then 77 (28 stops while the switch is on, so turn the switch off first: its message says "Feature Switches", the page is called **Feature Flags** in the menu; 28 and 20 can be run
twice with no message; run **77 once**: a second run shows a red "Nothing to undo: drafts/76 … is not installed" and changes
nothing, which is the expected answer, not a fault); no stock number and no record is changed by any undo.

## L5, Fri Dec 4 (about 15 minutes): Shopify orders saved once (78), then stock when paid (80)

| # | File (`docs/ops/sql/drafts/`) | Lines | Fingerprint | What it does | Undo |
|---|---|---|---|---|---|
| 1 | `78_DRAFT_shopify_orders.sql` | 242 | `2a432c8dbc80d4db` | one new line-id column, one uniqueness rule, the `save_shopify_order` function only the program's key may run | `79_DRAFT_rollback_shopify_orders.sql` (55 lines, `9fd817ddcdd0d33a`; keeps every order and line) |
| 2 | `80_DRAFT_paid_order_stock.sql` | 174 | `49aaa80e07bdc293` | a paid Shopify order takes its bottles off available once per line (your Nov 29 rule) | `81_DRAFT_rollback_paid_order_stock.sql` (41 lines, `0cceaf23307683ed`; keeps every stock record) |

Run **78, check, then 80, check** (80 stops by itself without 76 and 78). With the Shopify Order Sync switch off, neither
file changes any order or stock number; the program is deployed later (L10).

**Check after file 1** (exactly `true | true | true | false | false | true`):

```sql
select to_regprocedure('public.save_shopify_order(jsonb)') is not null as save_function,
       exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'order_items' and column_name = 'external_line_id') as line_ids,
       exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'orders' and column_name = 'external_updated_at') as shopify_times,
       has_function_privilege('anon', 'public.save_shopify_order(jsonb)', 'execute') as visitors_can_run,
       has_function_privilege('authenticated', 'public.save_shopify_order(jsonb)', 'execute') as signed_in_can_run,
       has_function_privilege('service_role', 'public.save_shopify_order(jsonb)', 'execute') as program_can_run;
```

**Check after file 2** (exactly `true | false | false | true | true`):

```sql
select f is not null as paid_stock_function,
       f is not null and has_function_privilege('anon', f, 'execute') as visitors_can_run,
       f is not null and has_function_privilege('authenticated', f, 'execute') as signed_in_can_run,
       f is not null and has_function_privilege('service_role', f, 'execute') as program_can_run,
       has_table_privilege('service_role', 'public.order_stock_moves', 'insert') as program_can_add_moves
from (select to_regprocedure('public._he_paid_order_stock(uuid)')::oid as f) x;
```

**Stop:** a file says it stopped (for example the one-order-per-Shopify-id rule is missing, or the program's key may
not write orders); a red ERROR; a differing line count or answer. Send a screenshot; nothing is "fixed" by hand.
**Rollback:** 81, then 79 (79 keeps every order and every line's Shopify id). Run each **once**: a second run of 81 or 79
shows a red "Nothing to undo: drafts/80 (or 78) … is not installed" and changes nothing (expected, not a fault). Backups are
never touched.

## What these sittings do and do not settle

They install the stock-per-order and Shopify-order functions, tested, with every switch off. The Shopify import still
needs the read-only app and the program (L10, Mon Dec 7), the schedule and the opening count (L11, Tue Dec 8) and the
store (L8). Business blockers are unchanged (`LAUNCH_CRITICAL_CHECKLIST.md` §4: B-2 … B-6).
