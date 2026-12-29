#!/usr/bin/env bash
# LOCAL TEST ONLY (2026-12-29). Never point this at Supabase or Shopify.
# Question (owner, Dec 29): if Shopify sales are typed in by hand on the Manual Order Entry page now, and the
# Shopify import is switched on later, is the same order counted (and its stock taken) twice?
# Method: a throwaway copy of the real-shape database (he_real) with drafts/76 (stock per order), drafts/78
# (save_shopify_order) and drafts/80 (stock when paid) installed. A made-up order is typed in by hand the way the
# manual page saves it (order_number empty, no Shopify id), and then "imported" with the program's own database
# call. A second case types the Shopify order number the way a future optional field would. All data is made up.
# This is a CHARACTERIZATION: it records what happens today. Case A is the known gap; case B shows the cheapest
# mitigation that already works in the database (matching by order number). Nothing is installed anywhere else.
# Usage: manual_then_import_gap_test.sh -h /var/tmp/hepg -p 5499 -U postgres   (source db: he_real)
set -u
CONN=("$@"); SRC=he_real; DB=he_manual_import_gap_test
DIR="$(cd "$(dirname "$0")/.." && pwd)"
pass=0; fail=0
ok()  { if [ "$2" = "$3" ]; then pass=$((pass+1)); echo "  ok   $1"; else fail=$((fail+1)); echo "  FAIL $1: expected [$3], got [$2]"; fi; }
has() { if echo "$2" | tr '\n' ' ' | grep -q -- "$3"; then pass=$((pass+1)); echo "  ok   $1"; else fail=$((fail+1)); echo "  FAIL $1: expected to find [$3] in [$(echo "$2" | tr '\n' ' ' | cut -c1-200)]"; fi; }
q()   { psql "${CONN[@]}" -d "$DB" -qtAX -c "$1" 2>&1; }
svc() { psql "${CONN[@]}" -d "$DB" -qtAX -c "begin; set local role service_role; $1; commit;" 2>&1 | grep -v '^\(BEGIN\|COMMIT\|SET\|ROLLBACK\)$'; }
O=00000000-0000-4000-8000-0000000d0a01
P1=00000000-0000-4000-8000-0000000d0b01
psql "${CONN[@]}" -d postgres -qX -c "drop database if exists $DB with (force)" >/dev/null 2>&1
psql "${CONN[@]}" -d postgres -qX -v ON_ERROR_STOP=1 -c "create database $DB template $SRC" >/dev/null || { echo "cannot copy $SRC"; exit 2; }
inst() { psql "${CONN[@]}" -d "$DB" -qX -v ON_ERROR_STOP=1 -f "$1" >/tmp/mig_$$.out 2>&1 || { echo "install of $1 failed"; tail -5 /tmp/mig_$$.out; exit 2; }; }
# what Supabase gives its own service key by default (the drafts' prechecks assume it); as in the existing rehearsal tests
q "grant usage on schema public to service_role; grant select, insert, update, delete on public.orders, public.order_items to service_role; alter default privileges in schema public grant execute on functions to service_role" >/dev/null
q "create table if not exists public.feature_flags (id uuid primary key default gen_random_uuid(), flag_key text not null, label text, description text, enabled boolean not null default false); grant select on public.feature_flags to service_role" >/dev/null
inst "$DIR/drafts/76_DRAFT_order_stock_moves.sql"; inst "$DIR/drafts/78_DRAFT_shopify_orders.sql"
q "grant select, insert, update on public.products, public.inventory, public.inventory_adjustments to service_role" >/dev/null
inst "$DIR/drafts/80_DRAFT_paid_order_stock.sql"
q "insert into profiles (id, email, role, account_number) values ('$O','o@example.test','owner','910000001');
   insert into products (id, sku, name, status) values ('$P1','HE-TEST-1','Test lotion','active');
   insert into inventory (product_id, available) values ('$P1', 20)" >/dev/null
ORDER_JSON() { # $1 shopify id number, $2 order number text, $3 quantity
  echo "{\"external_order_id\":\"gid://shopify/Order/$1\",\"order_number\":\"$2\",\"status\":\"paid\",\"currency\":\"USD\",\"subtotal\":10,\"shipping_total\":0,\"tax_total\":0,\"total\":10,\"placed_at\":\"2026-12-30T10:00:00Z\",\"shopify_updated_at\":\"2026-12-30T10:00:00Z\",\"lines\":[{\"external_line_id\":\"gid://shopify/LineItem/$1\",\"sku\":\"HE-TEST-1\",\"title\":\"Test lotion\",\"quantity\":$3,\"price\":10}]}"
}
echo "Manual copy first, import later (throwaway database $DB; made-up data)"

echo " A. typed by hand the way the manual page saves it: order number EMPTY, no Shopify id (THE KNOWN GAP)"
q "insert into orders (id, source, channel, order_number, status, total) values ('00000000-0000-4000-8000-0000000d0c01','manual','shopify',null,'paid',10);
   insert into order_items (order_id, sku, product_name, quantity) values ('00000000-0000-4000-8000-0000000d0c01','HE-TEST-1','Test lotion',3)" >/dev/null
psql "${CONN[@]}" -d "$DB" -qtAX -c "begin; set local role authenticated; set local request.jwt.claim.sub = '$O'; select take_order_stock('00000000-0000-4000-8000-0000000d0c01'); commit;" >/dev/null 2>&1   # the owner presses Take once
ok  "stock after the manual take" "$(q "select available from inventory where product_id = '$P1'")" "17"
svc "select save_shopify_order('$(ORDER_JSON 1001 '#1001' 3)'::jsonb)" >/dev/null
ok  "the import then saves the SAME sale as a second order (two orders now)" "$(q "select count(*) from orders where deleted_at is null")" "2"
ok  "and takes the bottles AGAIN (stock taken twice for one sale)" "$(q "select available from inventory where product_id = '$P1'")" "14"
ok  "revenue would count both (20 for one 10 sale)" "$(q "select sum(total) from orders where deleted_at is null and status = 'paid'")" "20"

echo " B. typed by hand WITH the Shopify order number (what a future optional field would save)"
q "delete from order_stock_moves; delete from order_items; delete from orders; update inventory set available = 20 where product_id = '$P1'" >/dev/null 2>&1
q "insert into orders (id, source, channel, order_number, status, total) values ('00000000-0000-4000-8000-0000000d0c02','manual','shopify','#1002','paid',10);
   insert into order_items (order_id, sku, product_name, quantity) values ('00000000-0000-4000-8000-0000000d0c02','HE-TEST-1','Test lotion',3)" >/dev/null
psql "${CONN[@]}" -d "$DB" -qtAX -c "begin; set local role authenticated; set local request.jwt.claim.sub = '$O'; select take_order_stock('00000000-0000-4000-8000-0000000d0c02'); commit;" >/dev/null 2>&1
res=$(svc "select save_shopify_order('$(ORDER_JSON 1002 '#1002' 3)'::jsonb)")
has "the import recognises it by order number and skips it" "$res" "saved_by_another_import"
ok  "still one order" "$(q "select count(*) from orders where deleted_at is null")" "1"
ok  "stock was taken once, not twice" "$(q "select available from inventory where product_id = '$P1'")" "17"

echo " C. what this means"
echo "  note a hand-typed copy and the import look like two orders unless the order number is saved on the hand-typed one;"
echo "  note the manual page saves order_number empty today, so case A is what happens now (a form field is an OWNER DECISION);"
echo "  note the match is by channel 'shopify' plus order number: a copy typed with another channel or a different number is NOT matched"
psql "${CONN[@]}" -d postgres -qX -c "drop database if exists $DB with (force)" >/dev/null 2>&1
echo; echo "passed: $pass   failed: $fail"; [ "$fail" = 0 ]
