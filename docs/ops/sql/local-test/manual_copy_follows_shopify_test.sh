#!/usr/bin/env bash
# LOCAL TEST ONLY (2026-12-29). Never point this at Supabase or Shopify. Nothing is sent to anyone.
# Tests drafts/84 (a hand-typed Shopify copy is found by the order number Shopify DISPLAYS and follows Shopify's status) and
# its rollback drafts/85, on a throwaway copy of the real-shape database (he_real) with drafts 10, 76, 78 and 80 installed.
# All data is made up. The ids are REALISTIC: Shopify's internal order id is a long number (here 5832004913157) and the
# displayed order number is a short one (#1042): the two are never equal. (The earlier gap test used the same number for both,
# which hid the problem.)
#   PART 1  BEFORE drafts/84: what the program does today with a hand-typed copy and realistic ids (a real gap)
#   PART 2  AFTER  drafts/84: link, repeat, out-of-order, concurrent, unpaid->paid once, cancellation, full and partial refund,
#           local data kept, ambiguous matches refused, internal-id coincidence, normal imports unchanged, fingerprint refusal
#   (Dec 30) defensive review: a copy is linked ONLY if the number, currency, total, date and lines agree; anything else is
#           skipped = 'needs_review' and writes nothing (no link, no new order, no stock change, nothing of the copy touched)
#   PART 3  rollback drafts/85
# Usage: manual_copy_follows_shopify_test.sh -h /var/tmp/hepg -p 5499 -U postgres   (source db: he_real)
set -u
CONN=("$@"); SRC=he_real; DB=he_manual_copy_test; DB2=he_manual_copy_fp_test
DIR="$(cd "$(dirname "$0")/.." && pwd)"
REPO="$(cd "$DIR/../../.." && pwd)"
pass=0; fail=0
ok()   { if [ "$2" = "$3" ]; then pass=$((pass+1)); echo "  ok   $1"; else fail=$((fail+1)); echo "  FAIL $1: expected [$3], got [$2]"; fi; }
has()  { if echo "$2" | tr '\n' ' ' | grep -q -- "$3"; then pass=$((pass+1)); echo "  ok   $1"; else fail=$((fail+1)); echo "  FAIL $1: expected to find [$3] in [$(echo "$2" | tr '\n' ' ' | cut -c1-260)]"; fi; }
q()    { psql "${CONN[@]}" -d "$DB" -qtAX -c "$1" 2>&1; }
svc()  { psql "${CONN[@]}" -d "$DB" -qtAX -c "begin; set local role service_role; $1; commit;" 2>&1 | grep -v '^\(BEGIN\|COMMIT\|SET\|ROLLBACK\)$'; }
asown(){ psql "${CONN[@]}" -d "$DB" -qtAX -c "begin; set local role authenticated; set local request.jwt.claim.sub = '$O'; $1; commit;" 2>&1 | grep -v '^\(BEGIN\|COMMIT\|SET\|ROLLBACK\)$'; }
counted() { node -e "const vm=require('vm'),fs=require('fs');const sb={window:{}};vm.runInNewContext(fs.readFileSync('$REPO/assets/owner-login-helpers.js','utf8'),sb);const c=sb.window.HE.helpers.classifyOrderStatus(process.argv[1]);console.log(!(c.isCancelled||(c.isRefund&&!c.isPartialRefund)))" "$1"; }
# the fingerprint of drafts/78's function text (what the rollback must restore), read from the draft itself
MD5_78=$(python3 - "$DIR/drafts/78_DRAFT_shopify_orders.sql" <<'PYEOF'
import hashlib,sys
s=open(sys.argv[1]).read(); a=s.index('create or replace function public.save_shopify_order'); b=s.index('-- Only the program (the database')
fn=s[a:b].rstrip(); print(hashlib.md5(fn[fn.index('as $$')+5:fn.rindex('$$')].encode()).hexdigest())
PYEOF
)
O=00000000-0000-4000-8000-0000000f1a01
P1=00000000-0000-4000-8000-0000000f1b01
psql "${CONN[@]}" -d postgres -qX -c "drop database if exists $DB with (force)" >/dev/null 2>&1
psql "${CONN[@]}" -d postgres -qX -c "drop database if exists $DB2 with (force)" >/dev/null 2>&1
psql "${CONN[@]}" -d postgres -qX -v ON_ERROR_STOP=1 -c "create database $DB template $SRC" >/dev/null || { echo "cannot copy $SRC"; exit 2; }
inst() { psql "${CONN[@]}" -d "${2:-$DB}" -qX -v ON_ERROR_STOP=1 -f "$1" >/tmp/mig_$$.out 2>&1; return $?; }
mustinst() { inst "$1" || { echo "install of $1 failed"; tail -5 /tmp/mig_$$.out; exit 2; }; }
q "grant usage on schema public to service_role; grant select, insert, update, delete on public.orders, public.order_items to service_role; alter default privileges in schema public grant execute on functions to service_role" >/dev/null
q "create table if not exists public.feature_flags (id uuid primary key default gen_random_uuid(), flag_key text not null, label text, description text, enabled boolean not null default false); grant select on public.feature_flags to service_role" >/dev/null
mustinst "$DIR/drafts/10_DRAFT_stock_functions.sql"; mustinst "$DIR/drafts/76_DRAFT_order_stock_moves.sql"; mustinst "$DIR/drafts/78_DRAFT_shopify_orders.sql"
q "grant select, insert, update on public.products, public.inventory, public.inventory_adjustments to service_role" >/dev/null
mustinst "$DIR/drafts/80_DRAFT_paid_order_stock.sql"
q "insert into profiles (id, email, role, account_number) values ('$O','o@example.test','owner','910000003');
   insert into products (id, sku, name, status) values ('$P1','HE-TEST-1','Test lotion','active');
   insert into inventory (product_id, available) values ('$P1', 20)" >/dev/null
SHELF="select available from inventory where product_id = '$P1'"
reset() { q "delete from returns; delete from order_stock_moves; delete from order_items; delete from orders; delete from inventory_adjustments; update inventory set available = 20 where product_id = '$P1'" >/dev/null 2>&1; }
# realistic ids: $1 = internal id (long), $2 = displayed name ("#1042"), $3 qty, $4 status, $5 stamp hour (UTC), $6 total
IMPORT() { echo "{\"external_order_id\":\"gid://shopify/Order/$1\",\"order_number\":\"$2\",\"status\":\"$4\",\"currency\":\"USD\",\"subtotal\":${6:-10},\"shipping_total\":0,\"tax_total\":0,\"total\":${6:-10},\"placed_at\":\"2026-12-30T09:00:00Z\",\"shopify_updated_at\":\"2026-12-30T${5:-10}:00:00Z\",\"lines\":[{\"external_line_id\":\"gid://shopify/LineItem/$1\",\"sku\":\"HE-TEST-1\",\"product_name\":\"Test lotion\",\"quantity\":$3,\"unit_price\":3,\"line_total\":$(( $3 * 3 ))}]}"; }
SAVE() { svc "select save_shopify_order('$(IMPORT "$@")'::jsonb)"; }
# a hand-typed copy exactly as the manual page saves it (digits = the DISPLAYED number)
MANUAL() { # $1 id, $2 displayed digits, $3 status, $4 qty, [$5 placed_at, $6 currency, $7 total, $8 sku]
  q "insert into orders (id, source, channel, order_number, external_order_id, status, currency, customer_name, customer_email, subtotal, total, placed_at, entered_by, raw_data, intake_checked_at) values ('$1','manual','shopify','HE-20261230-A$2','$2','$3','${6:-USD}','SYNTHETIC Buyer','buyer@example.test',10,${7:-10},'${5:-2026-12-30T08:00:00Z}','$O','{\"note\":\"typed by hand\"}','2026-12-30T08:30:00Z');
     insert into order_items (id, order_id, sku, product_name, quantity, unit_price, line_total) values (gen_random_uuid(), '$1','${8:-HE-TEST-1}','Test lotion',$4,3,$(( $4 * 3 )))" >/dev/null
}
# everything that must stay exactly as it is when a copy is NOT linked
SNAP() { echo "$(q "select md5(string_agg(o::text, '|' order by o.id)) from orders o") $(q "select md5(coalesce(string_agg(i::text, '|' order by i.id), '')) from order_items i") $(q "select count(*) from order_stock_moves") $(q "$SHELF") $(q "select count(*) from audit_log") $(q "select count(*) from inventory_adjustments")"; }
C1=00000000-0000-4000-8000-0000000f1c01; C2=00000000-0000-4000-8000-0000000f1c02; C3=00000000-0000-4000-8000-0000000f1c03
INTERNAL=5832004913157
echo "Hand-typed Shopify copies and the import (throwaway database $DB; made-up data; realistic ids)"

echo " PART 1. BEFORE drafts/84 (drafts 76, 78, 80 only)"
reset; MANUAL $C1 1042 paid 3; asown "select take_order_stock('$C1')" >/dev/null
r=$(SAVE $INTERNAL '#1042' 3 paid)
ok  "REAL GAP: with a real internal id the import does NOT recognise the hand-typed copy: two orders" "$(q "select count(*) from orders where deleted_at is null")" "2"
ok  "REAL GAP: the bottles are taken a second time (copy taken by hand + import paid)" "$(q "$SHELF")" "14"
ok  "(the earlier test passed only because it used the same number for the id and the displayed number)" "$(q "select count(*) from orders where external_order_id = 'gid://shopify/Order/$INTERNAL'")" "1"

echo " PART 2. AFTER drafts/84"
mustinst "$DIR/drafts/84_DRAFT_manual_copy_follows_shopify.sql"
ok  "drafts/84 can be run a second time (safe twice)" "$(inst "$DIR/drafts/84_DRAFT_manual_copy_follows_shopify.sql" >/dev/null; echo $?)" "0"
ok  "the function carries the drafts/84 comment" "$(q "select obj_description('public.save_shopify_order(jsonb)'::regprocedure,'pg_proc') like 'Health Endeavors drafts/84%'")" "t"
ok  "visitors and signed-in people still cannot run it" "$(q "select has_function_privilege('anon','public.save_shopify_order(jsonb)','execute') or has_function_privilege('authenticated','public.save_shopify_order(jsonb)','execute')")" "f"

echo " B1. link, repeat, no second order, no second stock take, local data kept"
reset; MANUAL $C1 1042 paid 3; asown "select take_order_stock('$C1')" >/dev/null
before=$(q "select customer_name, customer_email, entered_by, raw_data, placed_at, order_number, subtotal, total, intake_checked_at from orders where id = '$C1'")
r=$(SAVE $INTERNAL '#1042' 3 paid)
has "the copy is linked" "$r" '"linked_now": true'
ok  "one order" "$(q "select count(*) from orders where deleted_at is null")" "1"
ok  "the copy now carries Shopify's internal id (and is still a manual copy)" "$(q "select external_order_id || '/' || source from orders where id = '$C1'")" "gid://shopify/Order/$INTERNAL/manual"
ok  "no line was added or changed (it keeps its own line)" "$(q "select count(*) from order_items where order_id = '$C1' and external_line_id is null")" "1"
ok  "still exactly one line" "$(q "select count(*) from order_items where order_id = '$C1'")" "1"
ok  "stock counted once (17: taken by hand, the import took nothing more)" "$(q "$SHELF")" "17"
ok  "customer, email, who entered it, raw note, dates, our order number and totals are exactly as typed" "$(q "select customer_name, customer_email, entered_by, raw_data, placed_at, order_number, subtotal, total, intake_checked_at from orders where id = '$C1'")" "$before"
for i in 1 2 3; do r=$(SAVE $INTERNAL '#1042' 3 paid); done
has "repeated imports: nothing linked again" "$r" '"linked_now": false'
ok  "still one order and one stock record" "$(q "select (select count(*) from orders where deleted_at is null) || '/' || (select count(*) from order_stock_moves) || '/' || ($SHELF)")" "1/1/17"

echo " B2. out of order: a newer snapshot first, then an older one"
reset; MANUAL $C1 1042 pending 2
r=$(SAVE $INTERNAL '#1042' 2 paid 12)
ok  "paid (12:00) is followed" "$(q "select status from orders where id = '$C1'")" "paid"
r=$(SAVE $INTERNAL '#1042' 2 pending 10)
has "an older snapshot (10:00, pending) is ignored" "$r" "older_than_saved"
ok  "status stays paid" "$(q "select status from orders where id = '$C1'")" "paid"

echo " B3. at the same moment: 8 imports of the same order"
reset; MANUAL $C1 1042 pending 2
for i in 1 2 3 4 5 6 7 8; do ( svc "select save_shopify_order('$(IMPORT $INTERNAL '#1042' 2 paid 11)'::jsonb)" >/dev/null 2>&1 ) & done; wait
ok  "one order" "$(q "select count(*) from orders where deleted_at is null")" "1"
ok  "paid, linked once" "$(q "select status || '/' || (external_order_id = 'gid://shopify/Order/$INTERNAL')::text from orders where id = '$C1'")" "paid/true"
ok  "stock taken once (20 - 2)" "$(q "$SHELF")" "18"
ok  "one stock record" "$(q "select count(*) from order_stock_moves where kind = 'take'")" "1"

echo " B4. unpaid -> paid, once"
reset; MANUAL $C1 1042 pending 2
SAVE $INTERNAL '#1042' 2 pending 09 >/dev/null
ok  "still pending, nothing taken" "$(q "select status from orders where id = '$C1'") $(q "$SHELF")" "pending 20"
SAVE $INTERNAL '#1042' 2 paid 10 >/dev/null
ok  "paid: bottles taken once by the paid-order step" "$(q "select status from orders where id = '$C1'") $(q "$SHELF")" "paid 18"
SAVE $INTERNAL '#1042' 2 paid 10 >/dev/null; SAVE $INTERNAL '#1042' 2 paid 11 >/dev/null
ok  "repeated paid imports take nothing more" "$(q "$SHELF")" "18"
r=$(asown "select take_order_stock('$C1')")
has "the owner's Take afterwards finds the line done" "$r" '"lines_already_done": 1'
ok  "shelf unchanged" "$(q "$SHELF")" "18"

echo " B5. cancellation after paid and Take: status follows, bottles do NOT come back by themselves"
reset; MANUAL $C1 1042 paid 3; asown "select take_order_stock('$C1')" >/dev/null
SAVE $INTERNAL '#1042' 3 cancelled 12 >/dev/null
ok  "status is cancelled" "$(q "select status from orders where id = '$C1'")" "cancelled"
ok  "the dashboard's own rule stops counting it as revenue" "$(counted cancelled)" "false"
ok  "NO automatic restock: still 17, no give-back record" "$(q "$SHELF") $(q "select count(*) from order_stock_moves where kind = 'give_back'")" "17 0"
ok  "the owner's Give back returns them once" "$(asown "select (give_back_order_stock('$C1')->>'lines_changed')") $(q "$SHELF")" "1 20"
ok  "a second Give back changes nothing" "$(asown "select (give_back_order_stock('$C1')->>'lines_changed')") $(q "$SHELF")" "0 20"

echo " B6. full refund and partial refund"
reset; MANUAL $C1 1042 paid 3; MANUAL $C2 1043 paid 3; asown "select take_order_stock('$C1')" >/dev/null; asown "select take_order_stock('$C2')" >/dev/null
SAVE $INTERNAL '#1042' 3 refunded 12 >/dev/null
SAVE 5832004913999 '#1043' 3 partially_refunded 12 >/dev/null
ok  "full refund: status refunded, not counted, bottles not returned automatically" "$(q "select status from orders where id = '$C1'") $(counted refunded) $(q "$SHELF")" "refunded false 14"
ok  "partial refund: status partially_refunded, still counted" "$(q "select status from orders where id = '$C2'") $(counted partially_refunded)" "partially_refunded true"
ok  "lines untouched by a refund (3 bottles each)" "$(q "select string_agg(quantity::text, ',' order by quantity) from order_items")" "3,3"
ok  "no automatic restock for either: 20 - 3 - 3 = 14" "$(q "$SHELF") $(q "select count(*) from order_stock_moves where kind = 'give_back'")" "14 0"

echo " B7. a different Shopify total: before the link it goes to review; after the link it is only reported"
reset; MANUAL $C1 1042 paid 3
r=$(SAVE $INTERNAL '#1042' 3 paid 10 99)
has "a different total (before any link) goes to review" "$r" '"skipped": "needs_review"'
has "naming the reason" "$r" "total_differs"
ok  "our total stays as typed and the copy is not linked" "$(q "select total || '/' || external_order_id from orders where id = '$C1'")" "10/1042"
reset; MANUAL $C1 1042 paid 3; SAVE $INTERNAL '#1042' 3 paid 10 >/dev/null
r=$(SAVE $INTERNAL '#1042' 3 paid 11 99)
has "after the link a different total is only reported" "$r" '"total_differs": true'
ok  "and not written" "$(q "select total from orders where id = '$C1'")" "10"
reset; MANUAL $C1 1042 paid 3
r=$(SAVE $INTERNAL '#1042' 3 paid 10 10.005)
has "a difference under one cent still links" "$r" '"linked_now": true'

echo " B8. ambiguous matches are refused (nothing written, no new order)"
reset; MANUAL $C1 2001 paid 1; MANUAL $C2 2001 paid 1
ok  "the database itself already refuses two copies with the same Shopify number (unique rule on channel + number)" "$(q "select count(*) from orders")" "1"
# defence in depth: if that rule were ever missing, the program must still refuse rather than guess
q "alter table orders drop constraint orders_channel_external_order_id_key" >/dev/null
reset; MANUAL $C1 2001 paid 1; MANUAL $C2 2001 paid 1
r=$(SAVE 5832004910001 '#2001' 1 paid)
has "two copies with the same number (rule removed for this check): to review" "$r" "two_copies"
ok  "nothing linked, no third order" "$(q "select count(*) from orders") $(q "select count(*) from orders where external_order_id like 'gid://%'")" "2 0"
reset; q "alter table orders add constraint orders_channel_external_order_id_key unique (channel, external_order_id)" >/dev/null
reset; MANUAL $C1 2002 paid 1
r=$(SAVE 5832004910002 'HE2002' 1 paid)
has "a name with a prefix that contains a copy's digits: to review" "$r" "order_name_not_plain_digits"
ok  "no new order, copy untouched" "$(q "select count(*) from orders") $(q "select external_order_id from orders where id = '$C1'")" "1 2002"
reset; MANUAL $C1 2003 paid 1; q "update orders set deleted_at = now() where id = '$C1'" >/dev/null
r=$(SAVE 5832004910003 '#2003' 1 paid)
has "a copy deleted on the dashboard is not brought back" "$r" "deleted_on_the_dashboard"
ok  "still one (deleted) order" "$(q "select count(*) from orders")" "1"
reset; MANUAL $C1 2004 paid 1
r=$(SAVE 5832004910004 '#2999' 1 paid)
has "a different displayed number is a normal new order" "$r" '"created": true'
ok  "the copy was not touched" "$(q "select external_order_id from orders where id = '$C1'")" "2004"

echo " B8b. DEFENSIVE REVIEW: any disagreement between the copy and the Shopify order writes nothing"
reset; MANUAL $C1 4001 paid 3 2026-12-30T08:00:00Z USD 10 HE-OTHER-SKU; asown "select take_order_stock('$C1')" >/dev/null 2>&1
q "insert into returns (id, order_id, order_item_id, reason, status, notes, created_by) select '00000000-0000-4000-8000-0000000f1d01', '$C1', id, 'damaged', 'requested', 'customer wrote: box was crushed', '$O' from order_items where order_id = '$C1'" >/dev/null
before=$(SNAP)
r=$(SAVE 5832004914001 '#4001' 3 paid)
has "a different product (SKU) goes to review" "$r" "lines_differ"
ok  "NOTHING changed: orders, lines, stock records, shelf, log and stock history are identical" "$(SNAP)" "$before"
ok  "the copy keeps its number, no second order" "$(q "select external_order_id from orders where id = '$C1'") $(q "select count(*) from orders")" "4001 1"
reset; MANUAL $C1 4002 paid 3; before=$(SNAP)
r=$(SAVE 5832004914002 '#4002' 2 paid)
has "a different quantity goes to review" "$r" "lines_differ"
ok  "nothing changed" "$(SNAP)" "$before"
reset; MANUAL $C1 4003 paid 3 2026-12-30T08:00:00Z EUR; before=$(SNAP)
r=$(SAVE 5832004914003 '#4003' 3 paid)
has "a different currency goes to review" "$r" "currency_differs"
ok  "nothing changed" "$(SNAP)" "$before"
reset; MANUAL $C1 4004 paid 3 2026-12-20T08:00:00Z; before=$(SNAP)
r=$(SAVE 5832004914004 '#4004' 3 paid)
has "an order date 10 days apart goes to review" "$r" "date_differs"
ok  "nothing changed" "$(SNAP)" "$before"
reset; MANUAL $C1 4005 paid 3 2026-12-29T09:30:00Z
r=$(SAVE 5832004914005 '#4005' 3 paid)
has "an order date one day apart still links" "$r" '"linked_now": true'
reset; MANUAL $C1 4006 paid 3 2026-12-30T08:00:00Z USD 10
q "insert into orders (id, source, channel, order_number, external_order_id, status, total) values ('$C3','shopify','shopify','#4006','gid://shopify/Order/5832000000001','paid',10)" >/dev/null; before=$(SNAP)
r=$(SAVE 5832004914006 '#4006' 3 paid)
has "a displayed number already used by another saved order goes to review (a second store, or a reused number)" "$r" "displayed_number_already_used"
ok  "nothing changed" "$(SNAP)" "$before"
reset; MANUAL $C1 4007 paid 3; asown "select take_order_stock('$C1')" >/dev/null 2>&1; before=$(SNAP)
for i in 1 2 3; do r=$(SAVE 5832004914007 '#4008' 3 paid); done
ok  "a Shopify order whose displayed number matches nothing is a normal new order, and the copy 4007 is untouched" "$(q "select external_order_id from orders where id = '$C1'") $(q "select count(*) from orders")" "4007 2"

echo " B8c. existing notes and stock stay intact when a copy IS linked and then follows Shopify"
reset; MANUAL $C1 4101 paid 3; asown "select take_order_stock('$C1')" >/dev/null 2>&1
q "insert into returns (id, order_id, order_item_id, reason, status, notes, created_by) select '00000000-0000-4000-8000-0000000f1d02', '$C1', id, 'damaged', 'requested', 'customer wrote: box was crushed', '$O' from order_items where order_id = '$C1'" >/dev/null
keep=$(q "select md5(string_agg(x::text, '|')) from (select customer_name, customer_email, raw_data::text, entered_by, order_number, placed_at, subtotal, total, intake_checked_at from orders where id = '$C1') x") ; lines=$(q "select md5(string_agg(i::text, '|' order by i.id)) from order_items i where order_id = '$C1'"); notes=$(q "select notes from returns where id = '00000000-0000-4000-8000-0000000f1d02'"); moves=$(q "select md5(string_agg(m::text, '|' order by m.id)) from order_stock_moves m"); sh=$(q "$SHELF")
SAVE 5832004914101 '#4101' 3 paid 10 >/dev/null; SAVE 5832004914101 '#4101' 3 cancelled 12 >/dev/null; SAVE 5832004914101 '#4101' 3 refunded 13 >/dev/null
ok  "customer, email, raw note, who entered it, number, dates and totals unchanged" "$(q "select md5(string_agg(x::text, '|')) from (select customer_name, customer_email, raw_data::text, entered_by, order_number, placed_at, subtotal, total, intake_checked_at from orders where id = '$C1') x")" "$keep"
ok  "its lines unchanged" "$(q "select md5(string_agg(i::text, '|' order by i.id)) from order_items i where order_id = '$C1'")" "$lines"
ok  "the return's note unchanged" "$(q "select notes from returns where id = '00000000-0000-4000-8000-0000000f1d02'")" "$notes"
ok  "stock records and the shelf unchanged by cancel then refund (no automatic give back)" "$(q "select md5(string_agg(m::text, '|' order by m.id)) from order_stock_moves m") $(q "$SHELF")" "$moves $sh"
ok  "only the status moved (cancelled, then refunded)" "$(q "select status from orders where id = '$C1'")" "refunded"

echo " B9. the internal id of some other order happens to equal a copy's displayed number"
reset; MANUAL $C1 777777 paid 1
r=$(SAVE 777777 '#5000' 1 paid)
has "not linked (the internal id is never compared with a displayed number)" "$r" '"created": true'
ok  "two orders, the copy untouched" "$(q "select count(*) from orders") $(q "select external_order_id from orders where id = '$C1'")" "2 777777"

echo " B10. a normal imported order is unchanged by drafts/84"
reset
r=$(SAVE 5832004911111 '#3001' 2 pending 09)
has "created with its line" "$r" '"lines_added": 1'
SAVE 5832004911111 '#3001' 2 paid 10 >/dev/null
ok  "status updated, still one line, bottles taken once (paid)" "$(q "select status from orders") $(q "select count(*) from order_items") $(q "$SHELF")" "paid 1 18"
ok  "its source is still shopify and its lines carry Shopify's line id" "$(q "select source from orders") $(q "select count(*) from order_items where external_line_id is not null")" "shopify 1"

echo " B11. a second Shopify order with the same displayed number is not tied to a copy that is already linked"
reset; MANUAL $C1 1042 paid 1; SAVE $INTERNAL '#1042' 1 paid >/dev/null
r=$(SAVE 5832004913888 '#1042' 1 paid)
has "created as its own order" "$r" '"created": true'
ok  "the first copy keeps its own Shopify id" "$(q "select external_order_id from orders where id = '$C1'")" "gid://shopify/Order/$INTERNAL"

echo " B12. fingerprint refusal: a changed function is never overwritten (fresh copy of the database)"
psql "${CONN[@]}" -d postgres -qX -c "drop database if exists $DB2 with (force)" >/dev/null 2>&1
mig=$(mktemp)
psql "${CONN[@]}" -d postgres -qX -c "create database $DB2 template $SRC" >/dev/null
q2() { psql "${CONN[@]}" -d "$DB2" -qtAX -c "$1" 2>&1; }
q2 "grant usage on schema public to service_role; grant select, insert, update, delete on public.orders, public.order_items to service_role; alter default privileges in schema public grant execute on functions to service_role; create table if not exists public.feature_flags (id uuid primary key default gen_random_uuid(), flag_key text not null, label text, description text, enabled boolean not null default false); grant select on public.feature_flags to service_role" >/dev/null
for f in 10_DRAFT_stock_functions 76_DRAFT_order_stock_moves 78_DRAFT_shopify_orders; do psql "${CONN[@]}" -d "$DB2" -qX -v ON_ERROR_STOP=1 -f "$DIR/drafts/$f.sql" >/dev/null 2>&1; done
q2 "create or replace function public.save_shopify_order(p_order jsonb) returns jsonb language sql as \$f\$ select '{}'::jsonb \$f\$" >/dev/null
out=$(psql "${CONN[@]}" -d "$DB2" -qX -v ON_ERROR_STOP=1 -f "$DIR/drafts/84_DRAFT_manual_copy_follows_shopify.sql" 2>&1); rc=$?
ok  "drafts/84 stops on a function that is not drafts/78's text" "$rc" "3"
has "and says why" "$out" "not the text of drafts/78"
out=$(psql "${CONN[@]}" -d "$DB2" -qX -v ON_ERROR_STOP=1 -f "$DIR/drafts/85_DRAFT_rollback_manual_copy_follows_shopify.sql" 2>&1); rc=$?
ok  "drafts/85 stops when drafts/84 is not what is installed" "$rc" "3"
psql "${CONN[@]}" -d postgres -qX -c "drop database if exists $DB2 with (force)" >/dev/null 2>&1

echo " PART 3. rollback drafts/85"
reset; MANUAL $C1 1042 paid 3; SAVE $INTERNAL '#1042' 3 paid >/dev/null
mustinst "$DIR/drafts/85_DRAFT_rollback_manual_copy_follows_shopify.sql"
ok  "the function is exactly drafts/78's text again" "$(q "select md5(prosrc) from pg_proc where oid = 'public.save_shopify_order(jsonb)'::regprocedure")" "$MD5_78"
ok  "its comment is empty again" "$(q "select coalesce(obj_description('public.save_shopify_order(jsonb)'::regprocedure,'pg_proc'),'(none)')")" "(none)"
ok  "visitors and signed-in people still cannot run it; the service key can" "$(q "select has_function_privilege('anon','public.save_shopify_order(jsonb)','execute') or has_function_privilege('authenticated','public.save_shopify_order(jsonb)','execute')") $(q "select has_function_privilege('service_role','public.save_shopify_order(jsonb)','execute')")" "f t"
ok  "orders, lines and stock are exactly as before the rollback" "$(q "select count(*) from orders") $(q "select count(*) from order_items") $(q "$SHELF")" "1 1 17"
ok  "a linked copy is still found by its Shopify id after the rollback (no second order)" "$(SAVE $INTERNAL '#1042' 3 paid 11 >/dev/null; q "select count(*) from orders")" "1"
ok  "drafts/84 can be installed again after a rollback" "$(inst "$DIR/drafts/84_DRAFT_manual_copy_follows_shopify.sql" >/dev/null; echo $?)" "0"

psql "${CONN[@]}" -d postgres -qX -c "drop database if exists $DB with (force)" >/dev/null 2>&1
echo; echo "passed: $pass   failed: $fail"; [ "$fail" = 0 ]
