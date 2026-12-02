# Review item 20 — the stock steps (R1–R5): stock is changed all at once, never twice

Status: OWNER DECISION REQUIRED · production run PENDING your separate approval · written 2026-11-27
(night, while you slept). Nothing here has been run in production. I never run it myself: you run it,
after approving it.

## Why this page exists

The two-week launch plan (`docs/ops/LAUNCH_PLAN_2_WEEKS.md`, PROPOSED) needs the stock to be right from
the very first order. Until now the stock steps were written down only in the October runbooks, and
`START_HERE_GUIDED_RUNS.md` said they were "not in this plan, a separate decision". This page is that
decision in one place, in the same format as tonight's steps 0, A and A2. The full technical runbook stays
`docs/ops/R1-R5-INSTALL-RUNBOOK.md`; this page does not replace it.

**The decision for you:** do the stock steps belong in the launch? My recommendation: **yes**, the first
four evenings of the plan, in the order below.

## What changes for you, in plain words

Today a stock button (Receive a delivery, Quarantine a recall, Restock a return, Save an adjustment,
Delete a product) sends several separate requests from the browser. If the phone loses its connection
half-way, part of the change is saved and part is not; pressing again can count it twice.

After these steps each of those buttons asks the database to do the whole change **at once**: all of it
or nothing, and pressing twice never counts twice. The buttons look and work the same. Each button
switches over only when **you** turn its own switch on, one at a time, and turning a switch off puts that
button back to today's way at once (no update needed).

## The order (one evening each, 15–30 minutes)

**Schedule now (Nov 30):** the current plan (`LAUNCH_PLAN_DEC13.md`, Wed Dec 2) runs drafts **10, 21, then 17 in one
sitting**, each followed by its check below, and turns the switches on only after the request keys (drafts 19
and 27, `LAUNCH_PLAN_2_WEEKS.md`, sitting S4). The table below is the Nov 27 order; the files, checks and
undo steps are the same.

| Evening | What | Changes anything? | Needs first |
|---|---|---|---|
| 1 | **Query C** (only reads): is anything else writing stock (an agent, a timer, a trigger)? Guide: `docs/ops/QUERY_C_OWNER_RUN_GUIDE.md` | no | nothing |
| 1 | **The read-only look at `feature_flags`** (the switch table) from the launch plan | no | nothing |
| 2 | **Draft 10**: the five stock functions (R1–R5) | adds 6 functions; no data changes | Query C shows no other stock writer (or we dealt with it) |
| 2 | **Draft 21**: the five switches, **all off** | adds 5 switch rows, off | draft 10 |
| 3 | Turn on **one** switch (Receive first), try it once on a real delivery, then the next: Receive → Adjust → Recall → Return → Delete | one button at a time | draft 21 |
| 4 (optional) | **Draft 17**: a purchase-order line cannot be changed while that order is being received | adds 1 guard | nothing (best after evening 3) |

## The Dec 2 sitting, in order (added Dec 1; launch checklist line L2)

1. Last night's backup green (backups repository → Actions → Nightly Database Backup).
2. Query C answered **CLEAR** (or REVIEW, read together) and the `feature_flags` look as expected
   (`QUERY_C_OWNER_RUN_GUIDE.md`, "Sitting card"). Without them, stop here.
3. **The stock baseline, Query E** (reads only; one statement): open
   `docs/ops/sql/04_READONLY_E_stock_reconciliation.sql` on GitHub → Raw → copy all → New query → paste → Run. The
   first line starts with `-- ===`, the last ends with `'none');`. Expected today (empty catalogue): 19 rows, every
   result `0` or `none` (that is its answer on the copy shaped like production). Any other number: the stock steps
   still install safely, but send the result first so the difference is understood (an opening balance typed before
   the history existed is the usual cause; nothing is deleted or rewritten to make it agree).
4. Draft **10**, then its two checks below; draft **21**, then its check; draft **17**, then its check. Before each
   Run: the file's line count and first lines as in the table below. Stop at the first answer that differs.
5. Feature Flags: the five stock switches are there, all **off**. Don't turn any on today (decision D2 in
   `LAUNCH_CRITICAL_CHECKLIST.md`: after the request keys, Adjust first).

The same Query E is run again on Dec 8, after the opening count (expected: `0` differences).

## The Dec 8 opening count (added Dec 1; launch checklist line L11)

The first real stock number: the filled, stickered bottles. It is entered **once**, with its history line, and the
same number goes into Shopify, so the two counts start equal. Needs: the filled bottles (blocker B-2), the SKU
(B-3), and the request keys and stock steps installed (Dec 2–3). About 20 minutes.

1. **The product (once, as soon as the SKU is known, by Sat Dec 5):** Inventory → **Add a product**: Product name as
   on the label; **SKU exactly as in Shopify** (same letters and dashes); Status **Active**; Retail price 36.99; Cost
   if known. Save. The product shows on Inventory with Available 0.
1b. **Shopify Order Sync stays off** during the count (it is off until the Dec 9 test order; the schedule installed the
   same day calls nothing while it is off). So no order can take bottles while you count, and no System mode change is
   needed or useful here. If Query C said "table system_mode not found", Feature Flags shows "Could not load system
   mode": expected, and it does not affect stock or this count.
2. **Count** the sellable bottles twice (stickered, sealed). Write the number: ____. Damaged or unlabelled bottles are
   not in this number.
3. **Recommended first (decision D2):** Feature Flags → **Stock: all-or-nothing adjustment** → on, so the count is saved
   in one step. (With it off the count is still saved with its history line, in two writes.)
4. Inventory → **Adjust stock**: Product = the lotion; Bucket = **Available**; Change amount = **the count**; Reason =
   `Opening count (filled bottles), Dec 8`. Press **Save adjustment** once. If the page says it cannot tell whether it was saved,
   don't press again: it checks by itself and says so.
5. Shopify (you; decision D5): the product → Inventory → **Track quantity** on, **Continue selling when out of stock**
   off, quantity = **the same count**.
6. Checks (read-only): **E2** from `docs/ops/TEST_ORDER_CHECKLIST.md`: one row for the SKU, `available` = the count
   = `history_total`, `order_takes` 0. Then **Query E**: `0` on "product buckets whose stock differs from the sum of
   their history" and on "products with stock but no history at all".

**Stop** if E2 shows `available` different from `history_total`, a second row for the same product, or Query E
shows a difference: don't edit anything by hand; send the answers.

**Rollback / correction:** a wrong count is never deleted or overwritten: save one more adjustment of the difference
(for example `-2`) with the reason `Correction of the opening count`, and change the Shopify quantity to match. A
product entered by mistake: set its Status to **Draft**.

**From launch on (daily, 2 minutes, by hand):** Shopify's quantity for the product should equal the dashboard's
Available, plus the bottles of paid orders not yet imported (at most the last 15 minutes). A difference: send both
numbers; nothing is "fixed" by hand.

## The exact SQL

| File | Lines | Fingerprint (SHA-256, first 16) |
|---|---|---|
| `docs/ops/sql/drafts/10_DRAFT_stock_functions.sql` (install R1–R5) | 618 | `7fd83dde8009f018` |
| `docs/ops/sql/drafts/11_DRAFT_rollback_stock_functions.sql` (undo of 10) | 42 | `3d8a80cc600fca5a` |
| `docs/ops/sql/drafts/21_DRAFT_stock_function_switches.sql` (the switches, all off) | 79 | `c0d789cc056b7f27` |
| `docs/ops/sql/drafts/22_DRAFT_rollback_stock_function_switches.sql` (undo of 21) | 33 | `9269b4cc5a98d18c` |
| `docs/ops/sql/drafts/17_DRAFT_po_line_delete_guard.sql` (optional guard) | 139 | `3c09d100648ba588` |
| `docs/ops/sql/drafts/18_DRAFT_rollback_po_line_delete_guard.sql` (undo of 17) | 18 | `e0f8ff9c6e6c53b8` |

**Changed Nov 28 (after FIX 3), draft 17 only:** its last line now takes the guard function away from
visitors and signed-in staff **by name** (`from public, anon, authenticated`; before: `from public` only).
Nothing else changed. It is a trigger function, so nobody can call it directly anyway, and the guard still
fires for staff (checked on a throwaway database). New fingerprint above (was `a023bf98b4f940e0`).
The draft check now refuses any draft that does not name the visitor role.

## Is it safe? What was checked (all on throwaway copies, synthetic data)

- The functions run with **the caller's own rights** (security invoker): your existing rules and history
  recorder apply unchanged. Visitors (the public key) cannot use them.
- Every write was made to fail on purpose: the database stayed exactly as before each time. 40 stress
  runs, no deadlocks. Pressing Run twice is harmless (tested).
- Each file stops by itself, changing nothing, if a table, column or helper it needs is missing
  (the same protection that stopped step A safely on Nov 27).
- **Nov 27:** drafts 10, 21 and 17 install cleanly, in this order, on a copy shaped like your real
  database as tonight's looks showed it (`docs/ops/sql/local-test/production_shape_install_test.sh`,
  33 of 33).
- **Nov 27:** the "proof it is the reviewed code" check below still gives the value written in the
  runbook (`f6d9c2c8be690710eeb721041f6779d9`), re-computed tonight on a fresh copy.

## After each step: check (read-only)

**After draft 10** (6 rows, each `false | true | false`):

```sql
select p.proname,
       has_function_privilege('anon', p.oid, 'EXECUTE') as visitors_can_run,
       has_function_privilege('authenticated', p.oid, 'EXECUTE') as staff_can_run,
       p.prosecdef as runs_with_raised_rights
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public'
   and p.proname in ('_he_apply_stock_change','adjust_inventory','receive_purchase_order',
                     'quarantine_recall','receive_return','delete_unused_product')
 order by 1;
```

Then the fingerprint check from the runbook (one value, `f6d9c2c8be690710eeb721041f6779d9`):

```sql
select md5(string_agg(p.proname || ':' || pg_get_function_identity_arguments(p.oid) || ':' || md5(p.prosrc), ',' order by p.proname)) as fingerprint
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public'
   and p.proname in ('_he_apply_stock_change','adjust_inventory','receive_purchase_order',
                     'quarantine_recall','receive_return','delete_unused_product');
```

**After draft 21** (5 rows, each `false`):

```sql
select flag_key, enabled from public.feature_flags where flag_key like 'stock_fn_%' order by 1;
```

Then on the dashboard: Feature Flags shows the five stock switches, all off (each named "Stock: all-or-nothing …").
Turn on **Stock: all-or-nothing receive** only,
receive one real delivery, and check its stock on Inventory. Tell me before the next switch.

**After draft 17** (optional guard; added Nov 30: this step had no printed check). One row,
`1 | false | false | false`: the guard is on, nobody can call its function directly, and it runs with the
caller's own rights. `0` and empty values mean the guard is not there.

```sql
select count(*) filter (where t.tgenabled <> 'D') as guard_on,
       bool_or(has_function_privilege('anon', p.oid, 'EXECUTE')) as visitors_can_run,
       bool_or(has_function_privilege('authenticated', p.oid, 'EXECUTE')) as staff_can_run,
       bool_or(p.prosecdef) as runs_with_raised_rights
  from pg_trigger t
  join pg_class c on c.oid = t.tgrelid
  join pg_namespace n on n.oid = c.relnamespace
  join pg_proc p on p.oid = t.tgfoid
 where n.nspname = 'public' and c.relname = 'purchase_order_items'
   and t.tgname = 'he_po_line_delete_guard';
```

## Undo

- One button: turn its switch off on Feature Flags. Instant, no update needed.
- All five switches: turn them off, then file 22 (it removes the five rows and stops, changing nothing, while one is still on).
- The functions: turn every switch off first, then file 11. It removes only the six functions; no
  table and no record is touched.
- The guard: file 18.

## What is NOT in this page (later, separate decisions)

Request keys (drafts 19 and 27: no double order after a dropped connection), the nightly "everything
adds up" check (drafts 23, 25, 29), report totals (draft 13) and the permission fixes that wait on
Query G. Each gets its own page in this format when its turn in the launch plan comes.
