#!/usr/bin/env bash
# LOCAL TEST ONLY (2026-12-30). Never point this at Supabase or Shopify. Nothing is sent to anyone.
# Tests drafts/86 (the database refuses a second Received-with-restock for the same order line) and its rollback drafts/87 on a
# throwaway copy of the real-shape database (he_real) with drafts 10 (receive_return) and 76 (stock per order) installed.
# All data is made up. Cases:
#   PART 1  BEFORE drafts/86: the real gap (two returns for one line both restock: the shelf goes up twice)
#   PART 2  AFTER: second receipt refused (atomically: the shelf, the stock history and the return stay as they were); a retry of the
#           same return; two people at the same moment (10 rounds); the page's own claim path; Discard allowed; different lines
#           allowed; manual adjustments untouched; Give back exclusion both ways; no stock records (drafts/76 absent); a return
#           without an order line; a customer return inspection; the history log; stored duplicates are left alone
#   PART 3  rollback drafts/87 and a second install
# Usage: returns_one_receipt_per_line_test.sh -h /var/tmp/hepg -p 5499 -U postgres   (source db: he_real)
set -u
CONN=("$@"); SRC=he_real; DB=he_one_receipt_test; DB2=he_one_receipt_noled_test
DIR="$(cd "$(dirname "$0")/.." && pwd)"
pass=0; fail=0
ok()   { if [ "$2" = "$3" ]; then pass=$((pass+1)); echo "  ok   $1"; else fail=$((fail+1)); echo "  FAIL $1: expected [$3], got [$2]"; fi; }
has()  { if echo "$2" | tr '\n' ' ' | grep -q -- "$3"; then pass=$((pass+1)); echo "  ok   $1"; else fail=$((fail+1)); echo "  FAIL $1: expected to find [$3] in [$(echo "$2" | tr '\n' ' ' | cut -c1-260)]"; fi; }
q()    { psql "${CONN[@]}" -d "$DB" -qtAX -c "$1" 2>&1; }
asown(){ psql "${CONN[@]}" -d "$DB" -qtAX -c "begin; set local role authenticated; set local request.jwt.claim.sub = '$O'; $1; commit;" 2>&1 | grep -v '^\(BEGIN\|COMMIT\|SET\|ROLLBACK\)$'; }
O=00000000-0000-4000-8000-0000000f2a01
P1=00000000-0000-4000-8000-0000000f2b01
psql "${CONN[@]}" -d postgres -qX -c "drop database if exists $DB with (force)" >/dev/null 2>&1
psql "${CONN[@]}" -d postgres -qX -c "drop database if exists $DB2 with (force)" >/dev/null 2>&1
psql "${CONN[@]}" -d postgres -qX -v ON_ERROR_STOP=1 -c "create database $DB template $SRC" >/dev/null || { echo "cannot copy $SRC"; exit 2; }
inst() { psql "${CONN[@]}" -d "${2:-$DB}" -qX -v ON_ERROR_STOP=1 -f "$1" >/tmp/mig_$$.out 2>&1; return $?; }
mustinst() { inst "$1" "${2:-$DB}" || { echo "install of $1 failed"; tail -5 /tmp/mig_$$.out; exit 2; }; }
mustinst "$DIR/drafts/10_DRAFT_stock_functions.sql"; mustinst "$DIR/drafts/76_DRAFT_order_stock_moves.sql"
q "insert into profiles (id, email, role, account_number) values ('$O','o@example.test','owner','910000004');
   insert into products (id, sku, name, status) values ('$P1','HE-TEST-1','Test lotion','active');
   insert into inventory (product_id, available, damaged) values ('$P1', 20, 0)" >/dev/null
SHELF="select available from inventory where product_id = '$P1'"
ORD=00000000-0000-4000-8000-0000000f2c01; IT=00000000-0000-4000-8000-0000000f2d01; IT2=00000000-0000-4000-8000-0000000f2d02
RA=00000000-0000-4000-8000-0000000f2e01; RB=00000000-0000-4000-8000-0000000f2e02; RC=00000000-0000-4000-8000-0000000f2e03
# one paid order with two lines (3 bottles of the product on the first, 2 on the second), the first line's bottles taken by hand
setup() {
  q "delete from returns; delete from order_stock_moves; delete from order_items; delete from orders; delete from inventory_adjustments; delete from audit_log; update inventory set available = 20, damaged = 0 where product_id = '$P1'" >/dev/null 2>&1
  q "insert into orders (id, source, channel, order_number, status, total) values ('$ORD','manual','wholesale','SYN-9001','paid',50);
     insert into order_items (id, order_id, sku, product_name, quantity) values ('$IT','$ORD','HE-TEST-1','Test lotion',3), ('$IT2','$ORD','HE-TEST-1','Test lotion',2)" >/dev/null
}
ret() { q "insert into returns (id, order_id, order_item_id, reason, status, created_by) values ('$1','$ORD','$2','damaged','approved','$O')" >/dev/null; }
echo "One received return per order line (throwaway database $DB; made-up data)"

echo " PART 1. BEFORE drafts/86"
setup; asown "select take_order_stock('$ORD')" >/dev/null; ret $RA $IT; ret $RB $IT
asown "select receive_return('$RA','restock_available',null)" >/dev/null; asown "select receive_return('$RB','restock_available',null)" >/dev/null
ok  "REAL GAP: two returns for the same line both restock (20 - 5 taken + 3 + 3 = 21)" "$(q "$SHELF")" "21"

echo " PART 2. AFTER drafts/86"
mustinst "$DIR/drafts/86_DRAFT_one_receipt_per_return_line.sql"
ok  "installing again works (safe twice)" "$(inst "$DIR/drafts/86_DRAFT_one_receipt_per_return_line.sql" >/dev/null; echo $?)" "0"
ok  "visitors cannot run the trigger function" "$(q "select has_function_privilege('anon','public._he_one_receipt_per_line()','execute')")" "f"

echo " B1. the second return for the same line is refused, and NOTHING moves"
setup; asown "select take_order_stock('$ORD')" >/dev/null; ret $RA $IT; ret $RB $IT
asown "select receive_return('$RA','restock_available',null)" >/dev/null
adj=$(q "select count(*) from inventory_adjustments"); aud=$(q "select count(*) from audit_log")
r=$(asown "select receive_return('$RB','restock_available',null)")
has "refused with the plain sentence" "$r" "That order line already came back"
has "and the machine-readable hint" "$r" "already_received_for_line"
ok  "the shelf is untouched by the refused attempt (20 - 5 taken + 3 = 18)" "$(q "$SHELF")" "18"
ok  "the second return is still approved (not received)" "$(q "select status from returns where id = '$RB'")" "approved"
ok  "no stock history row and no log row were written by the refused attempt" "$(q "select count(*) from inventory_adjustments") $(q "select count(*) from audit_log")" "$adj $aud"
ok  "the first return's receipt is in the history log" "$(q "select count(*) from audit_log where table_name = 'returns' and record_id = '$RA' and action = 'UPDATE'")" "1"

echo " B2. a retry of the same return changes nothing (the existing rule)"
r=$(asown "select receive_return('$RA','restock_available',null)")
has "already received" "$r" "already_done"
ok  "shelf unchanged" "$(q "$SHELF")" "18"

echo " B3. two people at the same moment, 10 rounds: exactly one wins, the shelf moves once"
okrounds=0
for n in 1 2 3 4 5 6 7 8 9 10; do
  setup; asown "select take_order_stock('$ORD')" >/dev/null; ret $RA $IT; ret $RB $IT
  ( psql "${CONN[@]}" -d "$DB" -qtAX -c "begin; set local role authenticated; set local request.jwt.claim.sub = '$O'; select receive_return('$RA','restock_available',null); select pg_sleep(0.4); commit;" > /tmp/race_a_$$.out 2>&1 ) &
  sleep 0.1
  ( psql "${CONN[@]}" -d "$DB" -qtAX -c "begin; set local role authenticated; set local request.jwt.claim.sub = '$O'; select receive_return('$RB','restock_available',null); commit;" > /tmp/race_b_$$.out 2>&1 ) &
  wait
  wins=$(cat /tmp/race_a_$$.out /tmp/race_b_$$.out | grep -c '"restocked": true')
  [ "$wins" = "1" ] && [ "$(q "$SHELF")" = "18" ] && [ "$(q "select count(*) from returns where status = 'received'")" = "1" ] && okrounds=$((okrounds+1))
done
ok  "10 of 10 rounds: one receipt, shelf 18" "$okrounds" "10"
# the other order of arrival (the second return first)
setup; asown "select take_order_stock('$ORD')" >/dev/null; ret $RA $IT; ret $RB $IT
( psql "${CONN[@]}" -d "$DB" -qtAX -c "begin; set local role authenticated; set local request.jwt.claim.sub = '$O'; select receive_return('$RB','restock_available',null); select pg_sleep(0.4); commit;" > /tmp/race_a_$$.out 2>&1 ) &
sleep 0.1
( psql "${CONN[@]}" -d "$DB" -qtAX -c "begin; set local role authenticated; set local request.jwt.claim.sub = '$O'; select receive_return('$RA','restock_available',null); commit;" > /tmp/race_b_$$.out 2>&1 ) &
wait
ok  "reversed order: still one receipt, shelf 18" "$(q "select count(*) from returns where status = 'received'") $(q "$SHELF")" "1 18"

echo " B4. the page's own path while the function switch is off (claim by a plain update, then the stock change)"
setup; ret $RA $IT; ret $RB $IT
q "update returns set status = 'received', disposition = 'restock_available', received_at = now() where id = '$RA' and status = 'approved'" >/dev/null
out=$(psql "${CONN[@]}" -d "$DB" -qtAX -c "update returns set status = 'received', disposition = 'restock_available', received_at = now() where id = '$RB' and status = 'approved'" 2>&1)
has "the second claim is refused by the database" "$out" "already came back"
ok  "and stays approved" "$(q "select status from returns where id = '$RB'")" "approved"

echo " B5. what is still allowed"
setup; ret $RA $IT; ret $RB $IT
asown "select receive_return('$RA','restock_available',null)" >/dev/null
r=$(asown "select receive_return('$RB','discard',null)")
has "a second return received with Discard (no stock) is allowed" "$r" '"restocked": false'
ok  "and adds nothing" "$(q "$SHELF")" "23"
setup; ret $RA $IT; ret $RC $IT2
asown "select receive_return('$RA','restock_available',null)" >/dev/null; asown "select receive_return('$RC','restock_available',null)" >/dev/null
ok  "a different line of the same order restocks normally (20 + 3 + 2)" "$(q "$SHELF")" "25"
setup; q "insert into returns (id, order_id, order_item_id, reason, status, created_by) values ('$RA','$ORD',null,'damaged','approved','$O'), ('$RB','$ORD',null,'damaged','approved','$O')" >/dev/null
r=$(asown "select receive_return('$RA','restock_available',null)")
has "an old return without an order line is not blocked by this rule" "$r" "restocked"
setup
asown "insert into inventory_adjustments (product_id, bucket, change_amount, reason, adjusted_by) values ('$P1','available',-3,'Sold order SYN-9001 (by hand)','$O')" >/dev/null 2>&1
q "update inventory set available = available - 3 where product_id = '$P1'" >/dev/null
ret $RA $IT; asown "select receive_return('$RA','restock_available',null)" >/dev/null
ok  "a manually adjusted order: the one legitimate return restocks (20 - 3 by hand + 3)" "$(q "$SHELF")" "20"
ok  "manual stock changes are untouched by the rule (still allowed)" "$(asown "insert into inventory_adjustments (product_id, bucket, change_amount, reason, adjusted_by) values ('$P1','available',-1,'manual correction','$O') returning 1")" "1"

echo " B6. the Give back exclusion of drafts/76 still works both ways"
setup; asown "select take_order_stock('$ORD')" >/dev/null; asown "select give_back_order_stock('$ORD')" >/dev/null; ret $RA $IT
r=$(asown "select receive_return('$RA','restock_available',null)")
has "a line given back cannot also be restocked by a return" "$r" "already_given_back"
setup; asown "select take_order_stock('$ORD')" >/dev/null; ret $RA $IT; asown "select receive_return('$RA','restock_available',null)" >/dev/null
r=$(asown "select give_back_order_stock('$ORD')")
has "a returned line cannot also be given back" "$r" "already_returned"

echo " B7. a customer return inspection (drafts/40, stood in for by a one-column table) already recorded the line"
q "create table if not exists public.customer_return_inspections (order_item_id uuid, status text); grant select on public.customer_return_inspections to authenticated" >/dev/null
setup; ret $RA $IT; q "insert into customer_return_inspections values ('$IT','received')" >/dev/null
r=$(asown "select receive_return('$RA','restock_available',null)")
has "refused with its own sentence" "$r" "customer_return_recorded"
ok  "shelf untouched" "$(q "$SHELF")" "20"
q "drop table public.customer_return_inspections" >/dev/null

echo " B8. stored duplicates are left alone; the install notice lists them (fresh copy)"
psql "${CONN[@]}" -d postgres -qX -c "create database $DB2 template $SRC" >/dev/null
q2() { psql "${CONN[@]}" -d "$DB2" -qtAX -c "$1" 2>&1; }
for f in 10_DRAFT_stock_functions; do psql "${CONN[@]}" -d "$DB2" -qX -v ON_ERROR_STOP=1 -f "$DIR/drafts/$f.sql" >/dev/null 2>&1; done
q2 "insert into profiles (id, email, role, account_number) values ('$O','o@example.test','owner','910000004'); insert into products (id, sku, name, status) values ('$P1','HE-TEST-1','Test lotion','active'); insert into inventory (product_id, available) values ('$P1', 20);
    insert into orders (id, source, channel, order_number, status, total) values ('$ORD','manual','wholesale','SYN-9001','paid',50);
    insert into order_items (id, order_id, sku, product_name, quantity) values ('$IT','$ORD','HE-TEST-1','Test lotion',3);
    insert into returns (id, order_id, order_item_id, reason, status, received_at, disposition, created_by) values ('$RA','$ORD','$IT','damaged','received',now(),'restock_available','$O'), ('$RB','$ORD','$IT','damaged','received',now(),'restock_available','$O')" >/dev/null
out=$(psql "${CONN[@]}" -d "$DB2" -qX -v ON_ERROR_STOP=1 -f "$DIR/drafts/86_DRAFT_one_receipt_per_return_line.sql" 2>&1); rc=$?
ok  "installs on a database that already holds a double receipt (no data scan can stop it)" "$rc" "0"
has "and names the lines in a notice" "$out" "more than one received return"
ok  "the stored rows are unchanged" "$(q2 "select count(*) from returns where status = 'received'")" "2"
ok  "and without drafts/76 (no stock records at all) the rule still works" "$(psql "${CONN[@]}" -d "$DB2" -qtAX -c "insert into returns (id, order_id, order_item_id, reason, status, created_by) values ('00000000-0000-4000-8000-0000000f2e09','$ORD','$IT','damaged','approved','$O'); update returns set status = 'received', disposition = 'restock_available', received_at = now() where id = '00000000-0000-4000-8000-0000000f2e09'" 2>&1 | grep -c 'already came back')" "1"
psql "${CONN[@]}" -d postgres -qX -c "drop database if exists $DB2 with (force)" >/dev/null 2>&1

echo " PART 3. rollback drafts/87"
mustinst "$DIR/drafts/87_DRAFT_rollback_one_receipt_per_return_line.sql"
ok  "the trigger and the function are gone" "$(q "select count(*) from pg_trigger where tgname = 'returns_one_receipt_per_line'") $(q "select count(*) from pg_proc where proname = '_he_one_receipt_per_line'")" "0 0"
ok  "drafts/76's own check on returns is still there" "$(q "select count(*) from pg_trigger where tgname = 'returns_not_given_back'")" "1"
setup; ret $RA $IT; ret $RB $IT
asown "select receive_return('$RA','restock_available',null)" >/dev/null; asown "select receive_return('$RB','restock_available',null)" >/dev/null
ok  "after the rollback the old behaviour is back (the gap)" "$(q "$SHELF")" "26"
ok  "the rollback can be run again (harmless)" "$(inst "$DIR/drafts/87_DRAFT_rollback_one_receipt_per_return_line.sql" >/dev/null; echo $?)" "0"
ok  "drafts/86 can be installed again" "$(inst "$DIR/drafts/86_DRAFT_one_receipt_per_return_line.sql" >/dev/null; echo $?)" "0"

psql "${CONN[@]}" -d postgres -qX -c "drop database if exists $DB with (force)" >/dev/null 2>&1
echo; echo "passed: $pass   failed: $fail"; [ "$fail" = 0 ]
