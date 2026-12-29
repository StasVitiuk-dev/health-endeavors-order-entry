#!/usr/bin/env bash
# LOCAL TEST ONLY (2026-12-29). Never point this at Supabase or Shopify. Nothing is sent to anyone.
# Rehearsal of the first-month hand workflow with MADE-UP data, on a throwaway copy of the real-shape database
# (he_real) with the production stock functions (drafts/10), stock per order (76), Shopify orders (78) and stock
# when paid (80) installed. It does NOT change any rule: it records what the existing rules do, step by step.
#   S1  a Shopify sale typed by hand WITH its Shopify number (the manual page's new "Shopify (by hand)" type),
#       stock taken once (Take pressed twice), then the import runs and is retried: still one order, stock once
#   S2  unpaid -> paid: the hand-typed copy was saved "Pending payment"; Shopify later marks it paid; the import
#       is retried. RECORDS the real gap: the copy is skipped, so it stays pending and stock-when-paid never fires
#   S3  cancellation and refund on a hand-typed copy: same skip; the owner's Give back works once; a second press
#       changes nothing; revenue (the dashboard's own rule) keeps counting it until the status is fixed by hand
#   S4  full-line return: Mark Received with a restock puts the bottles back once; a second Mark Received changes
#       nothing; Give back after it is refused; a return after Give back is refused (settled rules, unchanged)
#   S5  a return received for an order whose stock was NEVER taken: RECORDS what happens (stock goes UP)
# Usage: first_month_workflow_rehearsal_test.sh -h /var/tmp/hepg -p 5499 -U postgres   (source db: he_real)
set -u
CONN=("$@"); SRC=he_real; DB=he_first_month_rehearsal
DIR="$(cd "$(dirname "$0")/.." && pwd)"
REPO="$(cd "$DIR/../../.." && pwd)"
pass=0; fail=0
ok()   { if [ "$2" = "$3" ]; then pass=$((pass+1)); echo "  ok   $1"; else fail=$((fail+1)); echo "  FAIL $1: expected [$3], got [$2]"; fi; }
has()  { if echo "$2" | tr '\n' ' ' | grep -q -- "$3"; then pass=$((pass+1)); echo "  ok   $1"; else fail=$((fail+1)); echo "  FAIL $1: expected to find [$3] in [$(echo "$2" | tr '\n' ' ' | cut -c1-240)]"; fi; }
note() { echo "  note $1"; }
q()    { psql "${CONN[@]}" -d "$DB" -qtAX -c "$1" 2>&1; }
svc()  { psql "${CONN[@]}" -d "$DB" -qtAX -c "begin; set local role service_role; $1; commit;" 2>&1 | grep -v '^\(BEGIN\|COMMIT\|SET\|ROLLBACK\)$'; }
asown(){ psql "${CONN[@]}" -d "$DB" -qtAX -c "begin; set local role authenticated; set local request.jwt.claim.sub = '$O'; $1; commit;" 2>&1 | grep -v '^\(BEGIN\|COMMIT\|SET\|ROLLBACK\)$'; }
# the dashboard's own revenue rule (owner-login-helpers.js classifyOrderStatus), not a copy of it
counted() { node -e "const vm=require('vm'),fs=require('fs');const sb={window:{}};vm.runInNewContext(fs.readFileSync('$REPO/assets/owner-login-helpers.js','utf8'),sb);const c=sb.window.HE.helpers.classifyOrderStatus(process.argv[1]);console.log(!(c.isCancelled||(c.isRefund&&!c.isPartialRefund)))" "$1"; }
O=00000000-0000-4000-8000-0000000f0a01
P1=00000000-0000-4000-8000-0000000f0b01
psql "${CONN[@]}" -d postgres -qX -c "drop database if exists $DB with (force)" >/dev/null 2>&1
psql "${CONN[@]}" -d postgres -qX -v ON_ERROR_STOP=1 -c "create database $DB template $SRC" >/dev/null || { echo "cannot copy $SRC"; exit 2; }
inst() { psql "${CONN[@]}" -d "$DB" -qX -v ON_ERROR_STOP=1 -f "$1" >/tmp/mig_$$.out 2>&1 || { echo "install of $1 failed"; tail -5 /tmp/mig_$$.out; exit 2; }; }
q "grant usage on schema public to service_role; grant select, insert, update, delete on public.orders, public.order_items to service_role; alter default privileges in schema public grant execute on functions to service_role" >/dev/null
q "create table if not exists public.feature_flags (id uuid primary key default gen_random_uuid(), flag_key text not null, label text, description text, enabled boolean not null default false); grant select on public.feature_flags to service_role" >/dev/null
inst "$DIR/drafts/10_DRAFT_stock_functions.sql"; inst "$DIR/drafts/76_DRAFT_order_stock_moves.sql"; inst "$DIR/drafts/78_DRAFT_shopify_orders.sql"
q "grant select, insert, update on public.products, public.inventory, public.inventory_adjustments to service_role" >/dev/null
inst "$DIR/drafts/80_DRAFT_paid_order_stock.sql"
q "insert into profiles (id, email, role, account_number) values ('$O','o@example.test','owner','910000002');
   insert into products (id, sku, name, status) values ('$P1','HE-TEST-1','Test lotion','active');
   insert into inventory (product_id, available) values ('$P1', 20)" >/dev/null
SHELF="select available from inventory where product_id = '$P1'"
reset() { q "delete from returns; delete from order_stock_moves; delete from order_items; delete from orders; delete from inventory_adjustments; update inventory set available = 20 where product_id = '$P1'" >/dev/null 2>&1; }
IMPORT_JSON() { # $1 shopify id number, $2 order number text, $3 quantity, $4 status
  echo "{\"external_order_id\":\"gid://shopify/Order/$1\",\"order_number\":\"$2\",\"status\":\"$4\",\"currency\":\"USD\",\"subtotal\":10,\"shipping_total\":0,\"tax_total\":0,\"total\":10,\"placed_at\":\"2026-12-30T10:00:00Z\",\"shopify_updated_at\":\"2026-12-30T10:00:00Z\",\"lines\":[{\"external_line_id\":\"gid://shopify/LineItem/$1\",\"sku\":\"HE-TEST-1\",\"title\":\"Test lotion\",\"quantity\":$3,\"price\":10}]}"
}
# a hand-typed copy exactly as the manual page saves it: source manual, channel shopify, automatic order number, Shopify digits in external_order_id
MANUAL() { # $1 order id, $2 digits, $3 status, $4 quantity
  q "insert into orders (id, source, channel, order_number, external_order_id, status, total) values ('$1','manual','shopify','HE-20261230-A$2','$2','$3',10);
     insert into order_items (id, order_id, sku, product_name, quantity) values (gen_random_uuid(), '$1','HE-TEST-1','Test lotion',$4)" >/dev/null
}
echo "First-month hand workflow rehearsal (throwaway database $DB; made-up data; no rule changed)"

echo " S1. (corrected Dec 29) typed by hand with its DISPLAYED number; Take; import with a REALISTIC Shopify id (long internal id, short displayed number)"
reset; R1=00000000-0000-4000-8000-0000000f0c11; MANUAL $R1 1042 paid 3; asown "select take_order_stock('$R1')" >/dev/null
svc "select save_shopify_order('$(IMPORT_JSON 5832004913157 '#1042' 3 paid)'::jsonb)" >/dev/null
ok  "GAP 0: with a real internal id the import does NOT recognise the copy: two orders" "$(q "select count(*) from orders where deleted_at is null")" "2"
ok  "GAP 0: and the bottles are taken a second time (20 - 3 by hand - 3 by the import)" "$(q "$SHELF")" "14"
note "the proposed drafts/84 fixes this: local-test/manual_copy_follows_shopify_test.sh"
echo " S1b. the same with an id EQUAL to the displayed number (NOT how Shopify numbers orders: shown only to explain the earlier wrong result)"
reset; A=00000000-0000-4000-8000-0000000f0c01; MANUAL $A 3001 paid 3
asown "select take_order_stock('$A')" >/dev/null
ok  "stock after Take" "$(q "$SHELF")" "17"
r=$(asown "select take_order_stock('$A')")
has "a second Take changes nothing (lines already done)" "$r" '"lines_already_done": 1'
ok  "stock after the second Take" "$(q "$SHELF")" "17"
r=$(svc "select save_shopify_order('$(IMPORT_JSON 3001 '#3001' 3 paid)'::jsonb)")
has "the import skips the hand-typed copy" "$r" "saved_by_another_import"
r=$(svc "select save_shopify_order('$(IMPORT_JSON 3001 '#3001' 3 paid)'::jsonb)")
has "the retried import skips it again" "$r" "saved_by_another_import"
ok  "still one order" "$(q "select count(*) from orders where deleted_at is null")" "1"
ok  "stock counted once" "$(q "$SHELF")" "17"
ok  "one stock record per line (never two)" "$(q "select count(*) from order_stock_moves where kind = 'take'")" "1"

echo " S2. unpaid -> paid: copy saved 'Pending payment', Shopify later marks it paid, import retried"
reset; B=00000000-0000-4000-8000-0000000f0c02; MANUAL $B 3002 pending 2
ok  "a pending copy is counted as revenue by the dashboard's own rule" "$(counted pending)" "true"
r=$(svc "select save_shopify_order('$(IMPORT_JSON 3002 '#3002' 2 paid)'::jsonb)")
has "import with status PAID is skipped" "$r" "saved_by_another_import"
r=$(svc "select save_shopify_order('$(IMPORT_JSON 3002 '#3002' 2 paid)'::jsonb)")
has "and again on retry" "$r" "saved_by_another_import"
ok  "GAP 1: the copy is STILL 'pending' (the import never updates a hand-typed copy)" "$(q "select status from orders where id = '$B'")" "pending"
ok  "GAP 1: stock-when-paid never fired for it (shelf unchanged)" "$(q "$SHELF")" "20"
ok  "the owner's Take still works by hand (no status check): once" "$(asown "select (take_order_stock('$B')->>'lines_changed')")" "1"
ok  "shelf after the owner's Take" "$(q "$SHELF")" "18"
note "the dashboard has no control that changes an order's status (only delete/restore); see docs/ops/FIRST_MONTH_WORKFLOW_REHEARSAL_2026-12-29.md"

echo " S3. cancellation and refund on a hand-typed copy"
reset; C=00000000-0000-4000-8000-0000000f0c03; MANUAL $C 3003 paid 3
asown "select take_order_stock('$C')" >/dev/null
r=$(svc "select save_shopify_order('$(IMPORT_JSON 3003 '#3003' 3 cancelled)'::jsonb)")
has "Shopify says cancelled: the import skips the copy" "$r" "saved_by_another_import"
ok  "GAP 2: the copy still says 'paid'" "$(q "select status from orders where id = '$C'")" "paid"
ok  "GAP 2: and still counts as revenue" "$(counted "$(q "select status from orders where id = '$C'")")" "true"
ok  "Give back (the owner's button) returns the bottles" "$(asown "select (give_back_order_stock('$C')->>'lines_changed')")" "1"
ok  "shelf after Give back" "$(q "$SHELF")" "20"
ok  "a second Give back changes nothing" "$(asown "select (give_back_order_stock('$C')->>'lines_changed')")" "0"
ok  "shelf unchanged by the second press" "$(q "$SHELF")" "20"
ok  "a refunded copy WOULD stop counting only if its status said refunded (rule check)" "$(counted refunded)" "false"

echo " S4. full-line return (the settled rules)"
reset; D=00000000-0000-4000-8000-0000000f0c04; MANUAL $D 3004 paid 3
asown "select take_order_stock('$D')" >/dev/null
IT=$(q "select id from order_items where order_id = '$D'")
q "insert into returns (id, order_id, order_item_id, reason, status, created_by) values ('00000000-0000-4000-8000-0000000f0d04','$D','$IT','damaged','approved','$O')" >/dev/null
r=$(asown "select receive_return('00000000-0000-4000-8000-0000000f0d04','restock_available',null)")
has "Mark Received with restock puts the whole line back" "$r" '"quantity": 3'
ok  "shelf: 20 -3 taken +3 returned" "$(q "$SHELF")" "20"
r=$(asown "select receive_return('00000000-0000-4000-8000-0000000f0d04','restock_available',null)")
has "a second Mark Received changes nothing" "$r" "already_done"
ok  "shelf unchanged" "$(q "$SHELF")" "20"
r=$(asown "select give_back_order_stock('$D')")
has "Give back after the return is refused" "$r" "already_returned"
reset; E=00000000-0000-4000-8000-0000000f0c05; MANUAL $E 3005 paid 3
asown "select take_order_stock('$E')" >/dev/null; asown "select give_back_order_stock('$E')" >/dev/null
IT=$(q "select id from order_items where order_id = '$E'")
q "insert into returns (id, order_id, order_item_id, reason, status, created_by) values ('00000000-0000-4000-8000-0000000f0d05','$E','$IT','damaged','approved','$O')" >/dev/null
r=$(asown "select receive_return('00000000-0000-4000-8000-0000000f0d05','restock_available',null)")
has "a return restock after Give back is refused" "$r" "already_given_back"
ok  "shelf stays at the Give back result" "$(q "$SHELF")" "20"

echo " S6. a second return record for the same order line (nothing in the database forbids it)"
reset; G=00000000-0000-4000-8000-0000000f0c07; MANUAL $G 3007 paid 3; asown "select take_order_stock('$G')" >/dev/null
IT=$(q "select id from order_items where order_id = '$G'")
q "insert into returns (id, order_id, order_item_id, reason, status, created_by) values ('00000000-0000-4000-8000-0000000f0d07','$G','$IT','damaged','approved','$O'), ('00000000-0000-4000-8000-0000000f0d08','$G','$IT','damaged','approved','$O')" >/dev/null
asown "select receive_return('00000000-0000-4000-8000-0000000f0d07','restock_available',null)" >/dev/null
asown "select receive_return('00000000-0000-4000-8000-0000000f0d08','restock_available',null)" >/dev/null
ok  "GAP 4: both returns for the one line are received: the shelf ends 3 ABOVE the start (23)" "$(q "$SHELF")" "23"
note "the Returns page now asks before the second one (return-stock-warning-ops3.spec.js); a database rule is proposed, not built"

echo " S5. a return received for an order whose stock was never taken"
reset; F=00000000-0000-4000-8000-0000000f0c06; MANUAL $F 3006 paid 3
IT=$(q "select id from order_items where order_id = '$F'")
q "insert into returns (id, order_id, order_item_id, reason, status, created_by) values ('00000000-0000-4000-8000-0000000f0d06','$F','$IT','damaged','approved','$O')" >/dev/null
asown "select receive_return('00000000-0000-4000-8000-0000000f0d06','restock_available',null)" >/dev/null
ok  "GAP 3: stock goes UP to 23 (3 bottles added that were never taken off)" "$(q "$SHELF")" "23"
note "the Returns page does not check that the order's stock was ever taken; see the rehearsal document"

psql "${CONN[@]}" -d postgres -qX -c "drop database if exists $DB with (force)" >/dev/null 2>&1
echo; echo "passed: $pass   failed: $fail"; [ "$fail" = 0 ]
