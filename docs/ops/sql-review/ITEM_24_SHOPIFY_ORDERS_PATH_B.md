# Review item 24 — Shopify orders saved once (R9 path B: draft 78 and the order program)

Status: **OWNER DECISION (Nov 29, 2026): path B chosen.** Prepared and **verified in staging** (the local
production-shape copy, see "Staging rehearsal" below). **Nothing is installed, deployed, scheduled or switched on.**
Every production step below needs its **own separate written approval** from the owner; the owner's words of
Nov 29: "Wait for my separate approval before production database changes or activation." The old order sync
in the backups repository stays **Disabled**; nothing here touches the backups repository or the backups.

## What it does, in plain words

Launch promise 2 says every order lands on the dashboard. If today's import (in the private backups
repository) is off or broken, this is the replacement, prepared in advance so it does not cost launch days:

1. A small program at Supabase asks Shopify, with a **read-only** key, for the orders created or changed
   in the last few days, every few minutes or once an hour (your choice).
2. Each order is written **once**: the order by Shopify's order id, each line by Shopify's line id. Running
   it twice, or two runs at the same moment, changes nothing.
3. When Shopify changes an order (a quantity, a refund, a cancellation), the dashboard copy follows. Two
   exceptions:
   - a line whose bottles were already taken off stock (item 23) is **left as it was**, and the run says so;
   - an order you deleted on the dashboard is **never brought back**;
   - an order **today's import already saved** its own way (Shopify's plain order number, or only the
     order name) is never written a second time, deleted or not; the run report names it and says to
     switch one import off (added Nov 28 after review: the two imports may not use the same id).
4. **No customer details** are asked for or kept: no name, email, address or card. The order shows its
   number, date, status, lines and totals.
5. It obeys the dashboard's own **Shopify Order Sync** switch (Feature Flags): while that is off it asks
   Shopify nothing and writes nothing, and **System mode → Emergency** (which turns that switch off) stops it
   too. The switch stays off until the test order.
6. Stock: the owner chose **"when paid"** (Nov 29, `OWNER_DECISION_2026-11-29_STOCK_WHEN_PAID.md`). With
   drafts/80 installed, a paid order takes its bottles off "available" once, with the same record as the Take
   button (item 23); without drafts/80, the importer never changes stock and the button is the only way.

## Before you decide

- **One active importer is the intended design.** If today's import were running too, drafts/78 skips any
  order it finds saved under Shopify's plain number or the order name (tested), so orders are not written
  twice by path B. What the other import itself does with path B's orders is **not known** (its code is in
  the backups repository, which Claude never opens), so "no duplicates" with two importers is **not proven**:
  keep the old one Disabled and confirm by reconciliation (Shopify's order count and total for a day against
  the dashboard's), not by inference.
- Customer names on the dashboard's orders: path B keeps none. If you want names on packing slips, say so;
  it needs one more Shopify permission (customers) and your privacy text to cover it.
- How often: every 15 minutes is enough for a small store and stays well inside Shopify's limits.

## The exact SQL

| File | Lines | Fingerprint (SHA-256, first 16) |
|---|---|---|
| `docs/ops/sql/drafts/78_DRAFT_shopify_orders.sql` (Shopify orders saved once) | 242 | `2a432c8dbc80d4db` |
| `docs/ops/sql/drafts/79_DRAFT_rollback_shopify_orders.sql` (undo of 78) | 55 | `9fd817ddcdd0d33a` |
| `docs/ops/sql/drafts/80_DRAFT_paid_order_stock.sql` (stock when paid, Nov 29) | 174 | `49aaa80e07bdc293` |
| `docs/ops/sql/drafts/81_DRAFT_rollback_paid_order_stock.sql` (undo of 80) | 41 | `0cceaf23307683ed` |
| `docs/ops/sql/drafts/82_DRAFT_shopify_sync_schedule.sql` (the 15-minute schedule, step 3; Nov 30) | 107 | `fd0bd8ad71697437` |
| `docs/ops/sql/drafts/83_DRAFT_rollback_shopify_sync_schedule.sql` (undo of 82) | 35 | `e3c6374bc1eea45b` |

The program: `docs/ops/edge-drafts/shopify-orders-sync/` (`index.ts`, `sync-core.mjs`).

It stops by itself, changing nothing, if your orders or order lines differ from the shape your Query A
showed, if the rule "one order per Shopify order id" is missing, if the database's service key may not read
and write orders (Supabase gives it that by default), or if the service key would not be allowed to run the
new function. Only the program can run it: visitors and signed-in people (you included) are refused by
name. Tested on a throwaway copy with made-up Shopify answers: 59 of 59 checks (Nov 29: newest first in a busy stretch; Nov 29: a column it did not create stops it)
(`docs/ops/sql/local-test/shopify_orders_test.mjs`); it installs in its place on a copy shaped like your
real database (`production_shape_install_test.sh`, 36 of 36 with drafts/80).

## Exactly what changes in the database (drafts/78)

1. **One new column** `order_items.external_line_id` (text, empty for every existing line), with the comment
   "Health Endeavors drafts/78: the Shopify line id".
2. **One new unique rule** `order_items_external_line_key` on `(order_id, external_line_id)`: one line per
   Shopify line per order, so a line can never be written twice. Existing lines (all empty) are not affected.
2b. **One new column** `orders.external_updated_at` (timestamp, empty for every existing order; added Nov 29),
   with the comment "Health Endeavors drafts/78: when Shopify last changed the order": the time of the newest
   Shopify snapshot saved. An **older** snapshot (a run that read Shopify earlier and finishes later, or two
   schedules overlapping) is left alone, order and lines, and the run counts it as `older_skipped`; a save
   without a readable time is refused. Undo (drafts/79) keeps it if any order has one.
3. **One new function** `save_shopify_order(jsonb)` (runs with the caller's own rights, `security invoker`): the
   only way the program writes. It writes an order once by Shopify's order id (the existing rule
   `orders(channel, external_order_id)`) and each line once by Shopify's line id; never rewrites a line whose
   stock was taken; never lets an older Shopify snapshot overwrite a newer one; never brings back a deleted
   order; never writes an order another import saved; keeps no customer details.
4. **Who may run it:** taken away from everyone (`public`, visitors, signed-in people, the owner included);
   only the database's own service key (the program) keeps it. The file checks both before it finishes, and
   undoes everything if either is wrong.

Nothing else: no existing row is changed, no table is created or removed, no permission is widened, no
scheduled job is added. The existing history trigger records every order and line the program writes.

## Exactly which permissions it needs

| Where | What | Why |
|---|---|---|
| Shopify | an app made in Shopify's **Dev Dashboard** (Nov 30: a store can no longer create the older "Develop apps" kind) with **only** the `read_orders` scope, installed on your store | reads orders; cannot change anything in Shopify (the program **stops** if the app has any `write_` permission); sees no card data, and the program asks for no customer details |
| Supabase → Edge Functions → Secrets | `SHOPIFY_STORE_DOMAIN` (your-store.myshopify.com), `SHOPIFY_CLIENT_ID` and `SHOPIFY_CLIENT_SECRET` (the app's, from the Dev Dashboard; each run trades them for a key that lasts 24 hours and is kept in memory only), `SYNC_TRIGGER_SECRET` (a long random string) | typed by the owner straight into Supabase, **never** into chat, code or GitHub |
| Supabase (automatic) | `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` | given to every Edge Function by Supabase; used server side only, to read the switch and call the save function |
| Database | the service key's existing right to read, add and change `orders` and `order_items` (Supabase default; drafts/78 checks it) and to read `feature_flags` | to save orders and obey the switch |
| Schedule | drafts/82: starts the program every 15 minutes, sending `SYNC_TRIGGER_SECRET` read from Vault | **a new scheduled job: its own approval** (step 3) |

The program contacts exactly two addresses: your store's Shopify Admin API and your Supabase project (proven
by `shopify_orders_edge_test.mjs`, which refuses every other address).

## Staging rehearsal (Nov 29)

"Staging" here is what exists without new accounts: a **throwaway copy of the database built in the shape of
production** (from the owner's Query A), the **real program code** (core and wrapper), and **made-up Shopify
answers** shaped like the launch product (one lotion, $36.99, free shipping). All data is SYNTHETIC; nothing is
sent anywhere. A real Shopify development store and a Supabase test project would be a further level; both
need new accounts, so they are the owner's choice (not needed for the proofs below).

| Test (all in `docs/ops/sql/local-test/`, run by GitHub on every change) | Result |
|---|---|
| `shopify_orders_rehearsal_test.mjs`: the owner's Nov 29 list and the Nov 29 review gaps (below) | **55 of 55** (on the code before the Nov 29 fix: 49 passed, **6 failed**, below) |
| `shopify_orders_test.mjs`: reading Shopify, paging, rate limits, edits, other import, refusals, undo | **59 of 59** |
| `shopify_orders_edge_test.mjs` (browser suite, `shopify-orders-edge-ext28.spec.js`): the wrapper | **33 of 33** (Nov 30, with the 24-hour key and the read-only rule; was 21 of 21) |
| `production_shape_install_test.sh`: drafts install in their place on the production-shape copy (drafts/80 included) | **36 of 36** |
| `paid_order_stock_test.mjs`: stock when paid (drafts/80, 81) | **44 of 44** (39 on Nov 29; 5 added later the same night, incl. the overselling boundary) |

What the rehearsal proves, each with a check that fails if it is not so:

- **Repeated imports duplicate nothing.** After the first run (4 orders, 7 bottles, $258.93), 5 more runs one
  after another and 3 at the same moment leave **exactly** the same picture: orders, lines, bottles, the
  money total (counted with the dashboard's own rule, loaded from `assets/owner-login-helpers.js`), the
  stock and the history log (not one extra entry).
- **Stock moves only when the owner presses Take or Give back, each once.** Imports never move stock; a
  second Take, a second Give back, or a Take after Give back changes nothing; 3 more imports change nothing.
- **Refunds.** A partial refund before the stock was taken: status "partially_refunded", the line follows
  Shopify (3 → 2 bottles). After the stock was taken: the line is held as taken and the run says so; no
  bottle comes back by itself (returned bottles come back through Returns, once). A full refund: status
  "refunded", the order leaves the revenue. Re-imported 3 times: nothing changes.
- **Cancellations.** Status "cancelled" whatever was paid; not revenue; the owner's Give back returns the
  bottles once; an order cancelled before its stock was taken has nothing to take. Re-imported 3 times:
  nothing changes.
- **Emergency stop.** With the dashboard's Shopify Order Sync switch off (what System mode → Emergency does,
  tested on the page in `admin-pages.spec.js`), 3 runs ask Shopify nothing and write nothing; switched back
  on, the order placed during the stop comes in **once**; a 10-day catch-up brings nothing twice.
- **No customer messaging.** Every question to Shopify is a read-only query asking for no customer details; the
  program makes only two kinds of database call (read the switch, save an order); no customer detail is
  kept; the only tables that get new rows are orders, their lines, the history log and the owner's own stock
  presses; the production-shape database has no message or email table at all. The dashboard's own shipping
  email never goes to Shopify orders (owner's decision of Nov 25; `staging-rehearsal-ext25.spec.js`).
- **Undo** (drafts/79) keeps every order, line, total and stock count; a run after it saves nothing and says
  why; installing again finds everything in place.
- **Stale and out-of-order updates (Nov 29 review gap, fixed).** An order placed, then partly refunded, then a
  late run carrying the older "paid" snapshot: the order stays "partially_refunded" with 1 bottle, and the run
  says it left one older snapshot alone. Two overlapping schedules, 6 runs at the same moment with the old and
  the new snapshot of a cancelled order: the newest wins, one order, exactly one history entry for the order and
  one for its line. **Before the fix this failed:** a 10-day catch-up fed the original snapshots turned the
  refunded and cancelled orders back into "paid" (5 orders) and the dashboard's revenue rose from $258.93 to
  **$406.89** (saved output of both runs: the Nov 29 project record row).
- **Interrupted runs and failed calls.** Shopify failing on the second page (500): the run stops and says so,
  the first page is saved whole; the network failing on the first page: nothing more written; the next run
  saves the rest, each order once. One save failing mid-run (connection reset): the other orders are saved, the
  run names the one that was not, the next run saves it once.
- **An unknown SKU.** The order and its line are saved as Shopify sent them; Take refuses and names the SKU; no
  bottle moves and no stock record is written. Once the SKU is corrected in Shopify, the next run corrects the
  line (its stock was never taken) and Take works once.

### What this rehearsal did NOT run (so it is not proof of these)

- **Shopify itself:** no real Shopify store, no real Admin API, no real app key or its `read_orders` scope, no
  real webhook or rate limit. Shopify's answers are made up in the shape of its documented API.
- **Supabase's hosted runtime:** the program's wrapper ran in Node with a stand-in for Deno, not as a deployed
  Edge Function; Supabase's secrets, its service key and its network were stand-ins.
- **The schedule:** no 15-minute job ran; overlap was tested by starting runs at the same moment, not by a scheduler.
- **The live chain together:** Shopify → Edge Function → database → dashboard has never run end to end. The
  first real proof is the fake-card test order in step 4, or a non-production chain (a Shopify development store
  and a Supabase test project, both new accounts: `docs/ops/NON_PRODUCTION_E2E_PLAN.md`).
- **Customer messages outside the dashboard:** see `docs/ops/CUSTOMER_MESSAGING_MAP.md`.

## Findings (reported, not changed: they are money rules, so the owner decides)

1. **A partial refund is not subtracted from revenue** (the order stays at its full total, marked "needs
   review"). This is today's rule, open question **N4** for the accountant (`N4_DECISION_ONE_PAGE.md`).
2. **An order whose payment expired, was voided without the order being cancelled, or is still pending is
   counted as revenue** by today's rule (it only leaves out "cancelled" and full refunds). With Shopify Payments
   charging at checkout these should be rare, but they can happen. Proposed fix (needs the owner's approval,
   money logic): leave "expired" and "voided" out of revenue, and show "pending" as "needs review".
3. Known limit (unchanged): a line Shopify changed after its stock was taken is named in the program's run
   report, not yet on the dashboard. Showing it in Needs Your Attention is a small follow-up.

## Approvals, one at a time (nothing happens without each)

| # | Step | Who | Reversible by |
|---|---|---|---|
| 1 | **Database step:** run drafts/78 (fingerprint above), then the read-only check below | owner, Claude guides | drafts/79 |
| 1b | **Stock when paid:** run drafts/80 (after drafts/76 and 78; the owner's rule of Nov 29). Tested: `paid_order_stock_test.mjs` 44 of 44 | owner, Claude guides | drafts/81 (keeps every stock record) |
| 2 | **The program** (see "Step 2" below): create the read-only app in Shopify's Dev Dashboard, type its client ID and secret into Supabase secrets, deploy the Edge Function **with JWT verification off** (the program's own trigger-secret check is its gate; the schedule sends no key). The switch stays **off**: the program does nothing yet | owner, Claude guides | delete the function; uninstall the app (its keys die) |
| 3 | **The schedule:** every 15 minutes, **drafts/82** (Nov 30; see "Step 3" below). Starts with one read-only look; the trigger secret is kept in Supabase's Vault, never in the job's text. Tested: `shopify_sync_schedule_test.sh` 41 of 41 (stand-ins) | owner, Claude guides | drafts/83 (removes the job only) |
| 4 | **Activation for the test order:** switch Shopify Order Sync **on**, place one fake-card test order with your **own** email as the customer, watch it arrive once (`TEST_ORDER_CHECKLIST.md`) | owner | switch off, or Emergency |

**Before step 1:** check that last night's database backup succeeded (backups repository → Actions →
Nightly Database Backup, green). A green backup is not proof a restore works (see the readiness matrix).
**Before step 4:** the old "Shopify Order Sync" in the backups repository stays Disabled (one active importer
is the design), and the backups repository's **Customer Notification Agent** (enabled on Nov 29) is checked
with the evidence listed in `docs/ops/CUSTOMER_MESSAGING_MAP.md`: this program stores no customer email, so
it cannot message a Shopify customer, but that says nothing about the agent, which is outside the dashboard and
which Claude never opens.

## How to run (two sittings, only for path B)

**Sitting 1 (15 minutes): the two database steps, 78 then 80.**
1. Tell Claude "ready for item 24". Claude re-checks both fingerprints above against the files.
2. Supabase → SQL Editor → New query → paste the whole of `78_DRAFT_shopify_orders.sql` → check the last line
   is `commit;` → **Run** → screenshot.
3. Run the check "After running" below → screenshot. Stop here if it is not exactly as expected.
4. New query → paste the whole of `80_DRAFT_paid_order_stock.sql` → check the last line is `commit;` → **Run**
   → screenshot.
5. Run the check "After drafts/80" below → screenshot.

(Added Nov 30: this sitting used to name drafts/78 only, although the approvals table above has drafts/80 as
step 1b. Both files stop by themselves, changing nothing, if what they need is missing.)

**Sitting 2 (30 minutes, Claude guides click by click): the program.** See "Step 2" below.

**Sitting 3 (15 minutes): the schedule.** See "Step 3" below.

**Then step 4:** place the fake-card test order (`TEST_ORDER_CHECKLIST.md`) and watch it arrive once.

## Step 2: the program (Nov 30)

**Why this changed on Nov 30.** Shopify's documentation (shopify.dev, "Maintain admin-created custom apps", read
Nov 30) says a store can **no longer create** apps under Settings → Apps and sales channels → Develop apps. New
apps are made in Shopify's **Dev Dashboard**. They have no lasting key: the program trades the app's **client
ID and secret** for a key that lasts 24 hours ("client credentials grant"; it works only when the app and the
store belong to the same Shopify organization).

The program was changed to match (`index.ts`, `accessKeyFrom` in `sync-core.mjs`):
- it asks for that key at the start of each run, and only when the switch is on;
- it keeps the key in memory only;
- it **stops before asking anything** if the app has any `write_` permission, or lacks `read_orders`.

Tested: wrapper 33 of 33, and removing the read-only rule fails 3 of them. Program 59 of 59, rehearsal 55 of 55,
stock when paid 44 of 44, unchanged.

**A. The app (Shopify Dev Dashboard, about 10 minutes).** Claude follows along on your screenshots. Menu names
come from Shopify's documentation on Nov 30 and are confirmed on screen.
1. Open the Dev Dashboard (dev.shopify.com), signed in as the store's owner → **Apps** → **Create app** →
   **Start from Dev Dashboard** → name it `Health Endeavors order import` → **Create**.
2. **Versions** → in **Scopes** choose exactly `read_orders` and nothing else → leave App URL as it is →
   **Release**.
3. If Shopify asks about customer data (Settings → Access requests → Protected customer data), choose
   **Customer data** only, with no name, address, email or phone fields: the program asks for none. For an app
   used only in your own store, Shopify lists this as "always available" (no review).
4. **Install app** → choose your store → **Install**. Your store must be listed in the same organization in
   the Dev Dashboard (otherwise Shopify answers `shop_not_permitted`).
5. **Settings** → you will see **Client ID** and **Client secret**. Leave the page open for B; never paste them
   into chat.

**B. The four secrets (Supabase → Edge Functions → Secrets).** Type or paste each one straight from where it is:
- `SHOPIFY_STORE_DOMAIN` = `your-store.myshopify.com` (from Shopify admin → Settings → Domains);
- `SHOPIFY_CLIENT_ID` and `SHOPIFY_CLIENT_SECRET` = from step A5;
- `SYNC_TRIGGER_SECRET` = a new random string of 40 characters or more, from your password manager's generator.
  The same value goes into Vault in step 3.

**C. Deploy the program (Supabase → Edge Functions).**
1. **Deploy a new function** → via the editor → name it exactly `shopify-orders-sync`.
2. Make two files with exactly the text of `docs/ops/edge-drafts/shopify-orders-sync/index.ts` and
   `sync-core.mjs`. Claude gives you each file's text at the sitting.
3. **Deploy**.
4. In the function's settings, turn **JWT verification** off: the trigger secret is the program's gate, and the
   schedule sends no key.

If the editor cannot hold two files, the alternative is Supabase's command-line tool:
`supabase functions deploy shopify-orders-sync --no-verify-jwt`. Claude gives the steps then.

**D. Check, with the switch still off.** This asks Shopify nothing and writes nothing.

Use the function's **Test** panel (Supabase → Edge Functions → shopify-orders-sync):
1. Send a POST with no headers. Expected: `403 Forbidden`.
2. Send a POST with the header `x-sync-secret` set to your `SYNC_TRIGGER_SECRET`, typed in the panel. Expected:
   `200` with `"skipped"`, because the switch is off.

The Shopify key itself is first used at the test order (step 4). If the app is wrong there, the program's answer
says so in plain words:
- "refused the app's client ID or secret": a client ID or secret does not match the Dev Dashboard;
- "may change the store (write_...)": the app has a permission to change data;
- "does not have read_orders": the app is missing its one permission.

**The fields the program asks Shopify for (checked Nov 30).** Shopify's public documentation for API version
2026-10 (the version the program uses) lists them all:
- on the order: status, test-order mark, currency, subtotal, tax, total, last-changed time;
- the date filter and the newest-first sort;
- on each line: ID, SKU, name, quantity, units left after refunds, and price.

The cancelled time and the shipping total were seen only on a related object, not word for word on the order;
both are long-standing fields. The `read_orders` permission covers all of them and the last 60 days of orders
(the program's longest catch-up). The fake-card test order (step 4) is the final proof.

**E. Undo step 2:**
1. Delete the function.
2. Shopify admin → Settings → Apps → the app → **Uninstall**. From then on, the client secret gives no key.
3. Delete the four secrets.

## Step 3: the schedule (drafts/82), Nov 30

**What it is.** One scheduled job, `he_shopify_orders_sync`, at 4, 19, 34 and 49 minutes past every hour (not
on the hour, when many jobs start). While Feature Flags -> Shopify Order Sync is **off** it calls nothing at all;
while it is on, it starts the program with an empty request (the normal 3-day look back). The program's web
address and its trigger secret are read from Supabase's Vault each time the job runs, so neither is in the file,
the job's text, chat or this repository, and changing the secret in Vault needs no reinstall.

**Read-only look first** (before the sitting; changes nothing):

```sql
select extname, extversion from pg_extension where extname in ('pg_cron', 'pg_net', 'supabase_vault') order by 1;
```

Expected: three rows. If `pg_net` is missing, it is one switch in Supabase (Database -> Extensions -> pg_net),
which is its own approval; Claude does not assume it.

**The sitting (15 minutes, after step 2):**
1. Supabase -> Vault (Project Settings -> Vault, or Integrations -> Vault) -> add two secrets, typed there, never
   in chat:
   - `he_shopify_sync_url` = `https://<your project>.supabase.co/functions/v1/shopify-orders-sync`
   - `he_shopify_sync_secret` = exactly the program's `SYNC_TRIGGER_SECRET` (32 characters or more)
2. Tell Claude "ready for step 3". Claude re-checks the fingerprint above against the file.
3. SQL Editor -> New query -> paste the whole of `82_DRAFT_shopify_sync_schedule.sql` -> check the line `commit;` is
   there, followed only by a few lines that start with `--` (the after-checks, switched off by the `--`; the very
   last line is `-- select created, status_code, …`) -> **Run** -> screenshot. (Corrected Nov 30: this step used to
   say "the last line is `commit;`", which is not true for this file.) Expected: "Success. No rows returned" (the file's own note "Scheduled
   he_shopify_orders_sync ..." may not be shown by Supabase; step 4 is the proof), or it stops with one plain sentence
   in red, changing nothing.
4. New query -> paste this check (the same as the commented lines at the bottom of the file, ready to run; it only
   reads, and it shows only true/false about the secret, never the secret) -> **Run** -> screenshot. Expected:
   `he_shopify_orders_sync | 4,19,34,49 * * * * | true | true | true`.

```sql
select jobname, schedule, active,
       position('vault.decrypted_secrets' in command) > 0 as reads_vault,
       position((select decrypted_secret from vault.decrypted_secrets where name = 'he_shopify_sync_secret') in command) = 0 as secret_not_in_job_text
  from cron.job where jobname = 'he_shopify_orders_sync';
```

**It stops, changing nothing, if:**
- pg_cron, pg_net (a version with a timeout setting) or Vault is missing;
- drafts/78 is not installed;
- the Shopify Order Sync switch is missing, or the installing role cannot see it. The job runs as the role that
  installs it, so what the check sees is what the job sees;
- a Vault secret is missing or appears twice, the address is not the program's, or the secret is shorter than
  32 characters. The secret is never shown;
- the job already exists.

**What was tested, and what was not** (`docs/ops/sql/local-test/shopify_sync_schedule_test.sh`, 41 of 41,
throwaway copy). The local database has no pg_cron, pg_net or Vault, so stand-ins with the same names and
arguments were used.
- Proven:
  - every stop above;
  - the job's text holds neither the secret nor the address;
  - with the switch off a run calls nothing; with it on, exactly one call with the address and secret from
    Vault, an empty body, a 60-second wait and no other header;
  - a changed secret is used at the next run;
  - no business data changes;
  - the undo removes only the job, and is harmless twice and without pg_cron.
- Two deliberate breakages fail the test:
  - the switch check removed: 7 failed;
  - the address check removed: 3 failed.
- **Not proven:** the real scheduler, the real web call and the real Vault. The Supabase documentation could not
  be re-read from Claude's session on Nov 30, so the Vault menu name and the "JWT verification off" setting are
  from earlier knowledge and are confirmed on screen at the sitting.

**After the switch is on (step 4), the program's answers** (read-only; they never contain a key):

```sql
select created, status_code, left(content, 300) from net._http_response order by created desc limit 3;
```

What the answer means:
- `200` with `"ok": true`: it worked.
- `403`: the secret in Vault differs from the program's.
- `401`: the function still checks for a sign-in (JWT verification is on).
- `500`: a secret of the program is missing.

## After running: check (read-only)

```sql
select to_regprocedure('public.save_shopify_order(jsonb)') is not null as save_function,
       exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'order_items' and column_name = 'external_line_id') as line_ids,
       exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'orders' and column_name = 'external_updated_at') as shopify_times,
       has_function_privilege('anon', 'public.save_shopify_order(jsonb)', 'execute') as visitors_can_run,
       has_function_privilege('authenticated', 'public.save_shopify_order(jsonb)', 'execute') as signed_in_can_run,
       has_function_privilege('service_role', 'public.save_shopify_order(jsonb)', 'execute') as program_can_run;
```

Expected: `true | true | true | false | false | true`.

### After drafts/80: check (read-only; Nov 30)

```sql
select f is not null as paid_stock_function,
       f is not null and has_function_privilege('anon', f, 'execute') as visitors_can_run,
       f is not null and has_function_privilege('authenticated', f, 'execute') as signed_in_can_run,
       f is not null and has_function_privilege('service_role', f, 'execute') as program_can_run,
       has_table_privilege('service_role', 'public.order_stock_moves', 'insert') as program_can_add_moves
from (select to_regprocedure('public._he_paid_order_stock(uuid)')::oid as f) x;
```

Expected: `true | false | false | true | true`. Tested Nov 30 on a throwaway copy (drafts 72, 10, 76, 78, 80):
installed → `true | false | false | true | true`; after the undo (drafts/81) → `false | false | false | false |
false`; with a wrong right planted on purpose (signed-in people allowed to run it) → the third value turned
`true`, so the check catches it. It only reads; it is safe to run any number of times.

## Honest limits

- A line Shopify changed after its stock was taken is left as it was and named in the program's run
  report (Supabase → Edge Functions → its logs), **not yet on the dashboard**. Showing it in Needs Your
  Attention is a small follow-up once path B is chosen.
- An order with more than 100 lines is refused whole and named in the report (look at it in Shopify).
- Shopify's API version is pinned (`2026-10`); Shopify supports each version for about a year.

## After a pause longer than 3 days

Each run looks 3 days back. If the program was paused longer (the switch off, Emergency, the schedule
stopped), the orders of the pause would not come in by themselves. Once the switch is back on, start the
program **once by hand** with `{"days": N}` as its body, N = the days of the pause plus one (at most 60);
Claude gives the exact click steps then. Orders already saved are not written again, so a longer N is safe.

A run reads at most 1,000 changed orders, **newest first** (Nov 29). In a busy stretch with more changes than
that in 3 days, the runs before (every 15 minutes) have already read the older ones, so the newest orders always
come in; the run's first problem line says when the limit was reached. Before Nov 29 it read oldest first, and
every run would have read the same oldest 1,000 again, keeping the newest out until the stretch had passed.

## If something is wrong: undo (fastest first)

1. **Stop at once:** Feature Flags → Shopify Order Sync **off** (or System mode → **Emergency**, which turns the same
   switch off, also when the `system_mode` table is missing, then with error messages: `TEST_ORDER_CHECKLIST.md`, check 8). The next run asks
   Shopify nothing and writes nothing (proven). Nothing already saved is changed.
2. **Stop the schedule:** paste `83_DRAFT_rollback_shopify_sync_schedule.sql` and run it, so the program is not even
   started. It removes the job only (no order, line, stock, switch or Vault secret is changed) and is harmless twice.
3. **Undo the database step:** paste `79_DRAFT_rollback_shopify_orders.sql` and run it. It removes the
   function, so the program can no longer write. It **does not delete any order or line**. The Shopify line ids
   stay on lines that have them (they prevent a line being written twice if the step comes back).
4. **Remove the program and its access:**
   - delete the Edge Function;
   - uninstall the Shopify app (the client secret gives no key from then on);
   - delete the four secrets and the two Vault secrets (`he_shopify_sync_url`, `he_shopify_sync_secret`).

The backups are never touched by any of this; the nightly backup keeps running as before.

## Related

`docs/ops/R9_SHOPIFY_ORDERS_DESIGN.md` (the two paths), `sql-review/ITEM_23_STOCK_PER_ORDER.md` (stock per
order), `sql-review/ITEM_6_SHOPIFY_FEED_AND_MONEY_MATCHING.md` (the payouts program it is modelled on),
`docs/ops/TEST_ORDER_CHECKLIST.md`.
