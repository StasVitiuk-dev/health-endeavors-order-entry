# Owner preflight packet, L2: stock session 1 (Wed Dec 2)

Status: **CURRENT** · prepared Tue Dec 1, 2026 · for the owner, **with the chat open**, about 30 minutes. One-page
version of `sql-review/ITEM_20_STOCK_STEPS_R1_R5.md` (the full review: why it is safe, what was tested). Launch line **L2** in
`LAUNCH_CRITICAL_CHECKLIST.md`. **This session changes production**: every file below is yours to approve and run,
one at a time. Claude never runs anything against production.

**What it does:** installs the five all-or-nothing stock functions (draft 10), their five switches, **all off**
(draft 21), and the purchase-order guard (draft 17). With every switch off, the dashboard behaves **exactly as today**.
Nothing is turned on in this session.

## 0. Go / no-go before you start (all four must be true)

- [ ] **L1 is done** and Query C was answered **CLEAR** (or REVIEW, read together) and the `feature_flags` look was as
      expected (`OWNER_PREFLIGHT_L1_QUERY_C.md`). Without it: **stop**, don't start.
- [ ] **Last night's backup is green** (backups repository → Actions → Nightly Database Backup, latest run). A green
      backup is not a tested restore, but it is the habit before every database change.
- [ ] You can stay for about 30 minutes without interruption. Each file can be stopped after, never in the middle.
- [ ] Tell Claude: **"ready for the stock session"**. Claude checks the files against the fingerprints below.

## 1. The baseline: Query E (read-only, 3 minutes)

SQL Editor → **New query** → paste `docs/ops/sql/04_READONLY_E_stock_reconciliation.sql` (GitHub → **Raw** → copy all;
first line starts `-- ===`, last line ends `'none');`, 103 lines) → **Run**. Expected today (empty catalogue): **19
rows**, every `result` equal to `0` or `none`.

- **Any other number:** the stock files still install safely, but **send the result first** so the difference is
  understood (an opening balance typed before the history existed is the usual cause). Nothing is deleted or
  rewritten to make it agree. **Stop here until Claude answers.**

## 2. The three files, in this order (one at a time; check each before the next)

For each file: SQL Editor → **New query** → GitHub → the file → **Raw** → copy all → paste → compare the **line count
and first line** → **Run** → screenshot the result → run its **check** (box below) → screenshot → send both → **wait
for Claude's "go on"** before the next file.

| # | File (`docs/ops/sql/drafts/`) | Lines | Fingerprint (SHA-256, first 16) | Last line of SQL | Undo |
|---|---|---|---|---|---|
| 1 | `10_DRAFT_stock_functions.sql` (the five functions + helper) | 618 | `7fd83dde8009f018` | `commit;` | `11_DRAFT_rollback_stock_functions.sql` |
| 2 | `21_DRAFT_stock_function_switches.sql` (five switches, off) | 79 | `c0d789cc056b7f27` | `commit;` (a few `--` lines follow it: expected) | `22_DRAFT_rollback_stock_function_switches.sql` |
| 3 | `17_DRAFT_po_line_delete_guard.sql` (optional guard) | 139 | `3c09d100648ba588` | `commit;` | `18_DRAFT_rollback_po_line_delete_guard.sql` |

Each file **stops by itself, changing nothing**, if what it needs is missing (it names what). A file that finishes
normally ends on `commit;` and Supabase shows its plain "Success" answer (no table of rows), except files 1 and 3, which
show one row named `pg_advisory_xact_lock` (their install lock; normal, seen Dec 2); a file that stops shows a
red message naming what is missing. If Supabase shows a warning Claude did not mention beforehand, click **Cancel** and
send a screenshot.

### Checks (read-only; paste each in its own box and Run; one statement per box)

**After file 1** (box A: 6 rows, each `false | true | false`, the three columns after the name):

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

**After file 1** (box B: one value, exactly `f6d9c2c8be690710eeb721041f6779d9`, the reviewed code):

```sql
select md5(string_agg(p.proname || ':' || pg_get_function_identity_arguments(p.oid) || ':' || md5(p.prosrc), ',' order by p.proname)) as fingerprint
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public'
   and p.proname in ('_he_apply_stock_change','adjust_inventory','receive_purchase_order',
                     'quarantine_recall','receive_return','delete_unused_product');
```

**After file 2** (5 rows, `stock_fn_adjust`, `stock_fn_delete_product`, `stock_fn_recall`, `stock_fn_receive_po`, `stock_fn_return`, each `false`):

```sql
select flag_key, enabled from public.feature_flags where flag_key like 'stock_fn_%' order by 1;
```

**After file 3** (one row, exactly `1 | false | false | false`; `0` or empty means the guard is not there):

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

### Stop conditions (any one: don't run the next file, don't "fix" anything, send a screenshot)

- A file says it **stopped** (its precheck names what is missing), or a red **ERROR**.
- The line count or first line you see differs from the table.
- Box A: any row other than `false | true | false`, or fewer than 6 rows.
- Box B: any value other than `f6d9c2c8be690710eeb721041f6779d9`.
- File 2's check: fewer or more than 5 rows, or any `true`.
- File 3's check: anything other than `1 | false | false | false`.
- Query E (section 1) showed a difference you haven't discussed with Claude.

## 3. After the three files

- Dashboard → **Feature Flags**: the five **"Stock: all-or-nothing …"** switches are there, all **off**. **Don't turn
  any on today.** (Decision D2: after the request keys, on Thu Dec 3, **Adjust first**, so the Dec 8 opening count
  goes through the all-or-nothing path.)
- Send Claude the screenshots. Claude writes the sitting into the project record and the change log.
- Optional, 2 minutes: click through Purchase orders, Inventory and Returns once. With the switches off, they must look
  and work exactly as yesterday.

## 4. Rollback (each file on its own; nothing is ever deleted from your records)

| To undo | Run | Notes |
|---|---|---|
| The guard | `18_…` | drops the trigger and its function; harmless twice |
| The switches | `22_…` | refuses while any switch is on; removes the five rows only |
| The functions | `11_…` | refuses while any `stock_fn_*` switch is on (turn them off first); removes the six functions; no table, no record is touched |

The refusal of 22 and 11 says "Turn it off on Feature Switches first": that page is called **Feature Flags** in the menu (same page).

Order of undoing: **18, then 22, then 11** (the reverse of installing). Then the read-only check in the file's own
comment. The backups are never touched.

## 5. What this session does and does not settle

**Settles:** the stock functions and their switches exist, tested, all off. **Does not settle (still blocking launch):**
the stock is right from the first order only after Thu Dec 3 (L4: drafts 76, 19, 27), Fri Dec 4 (L5: drafts 78, 80),
and the Dec 8 opening count (L11). The business blockers are unchanged: no filling date for sellable bottles (B-2),
SKU and ingredient list (B-3), Shopify store and payments (B-4), tax registration (B-5), Customer Notification Agent
(B-6).
