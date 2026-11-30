#!/usr/bin/env bash
# LOCAL TEST ONLY (2026-11-30). Never point this at Supabase.
# The owner's read-only checks, exactly as the guides print them, give the answers the guides promise.
# Builds a copy shaped like production (production_shape_install_test.sh, kept) with the launch steps
# installed in their order (72 50 74 68 70, then 10 21 17 76 78 80 19 27), then:
#   * runs every ```sql block of review items 20 (drafts 10, 21 and, since Nov 30 afternoon, 17), 21, 23 and 24 that is an after-check, and compares
#     the answer with the "Expected" the item gives;
#   * runs Query C (02_READONLY_C_agents.sql) twice: with agent_controls, feature_flags, system_mode and
#     ai_decision_log present, and with all four missing (none of them was ever confirmed by a read-only
#     look). Version 3 stopped with an error in the second case; the owner's first run could have failed
#     for that reason alone (found Nov 30).
# Every check is extracted from the guide itself, so a guide edit that breaks a check fails here.
# Usage: owner_readonly_checks_test.sh -h /var/tmp/hepg -p 5499 -U postgres
set -u
CONN=("$@"); DB=he_owner_checks_test
DIR="$(cd "$(dirname "$0")/.." && pwd)"; REVIEW="$DIR/../sql-review"
case "$*" in *supabase.co*|*pooler.supabase*) echo "Refusing: local or CI database only."; exit 99;; esac
pass=0; fail=0
ok() { if [ "$2" = "$3" ]; then pass=$((pass+1)); echo "  ok   $1"; else fail=$((fail+1)); echo "  FAIL $1: expected [$3], got [$2]"; fi; }
q()  { psql "${CONN[@]}" -d "$DB" -qtAX -c "$1" 2>&1; }
TMP=$(mktemp -d)
# block N of a guide (1-based, ```sql fences only)
block() { awk -v want="$2" '/^```sql/{n++; if (n==want) {p=1}; next} /^```/{p=0; next} p' "$1"; }
runblock() { block "$1" "$2" > "$TMP/b.sql"; psql "${CONN[@]}" -d "$DB" -qtAX -v ON_ERROR_STOP=1 -f "$TMP/b.sql" 2>&1 | tr '\n' ' ' | sed 's/ $//'; }
# the ```sql block of a guide that contains a pattern (Nov 30: by content, not by position, so a new block elsewhere
# in a guide cannot shift which check is run)
runmatch() { awk -v pat="$2" '/^```sql/{p=1; b=""; next} /^```/{if (p && index(b, pat)) {printf "%s", b; exit} p=0; next} p{b=b $0 "\n"}' "$1" > "$TMP/b.sql"
  [ -s "$TMP/b.sql" ] || { echo "NO BLOCK WITH [$2]"; return; }
  psql "${CONN[@]}" -d "$DB" -qtAX -v ON_ERROR_STOP=1 -f "$TMP/b.sql" 2>&1 | tr '\n' ' ' | sed 's/ $//'; }

echo "The owner's read-only checks on a copy shaped like production (throwaway database $DB)"
HE_PS_KEEP=1 HE_PS_DB=$DB HE_PS_ORDER="72 50 74 68 70 10 21 17 76 78 80 19 27" \
  bash "$DIR/local-test/production_shape_install_test.sh" "${CONN[@]}" > "$TMP/build.log" 2>&1
ok "the launch steps install on the production-shape copy" "$(tail -1 "$TMP/build.log")" "passed 16, failed 0"

I20="$REVIEW/ITEM_20_STOCK_STEPS_R1_R5.md"; I21="$REVIEW/ITEM_21_REQUEST_KEYS.md"
I23="$REVIEW/ITEM_23_STOCK_PER_ORDER.md"; I24="$REVIEW/ITEM_24_SHOPIFY_ORDERS_PATH_B.md"
echo " 1. the after-checks in the review items"
ok "item 20, rights: 6 functions, each 'false | true | false'" "$(runblock "$I20" 1)" \
  "_he_apply_stock_change|f|t|f adjust_inventory|f|t|f delete_unused_product|f|t|f quarantine_recall|f|t|f receive_purchase_order|f|t|f receive_return|f|t|f"
ok "item 20, fingerprint: the reviewed R1-R5" "$(runblock "$I20" 2)" "f6d9c2c8be690710eeb721041f6779d9"
ok "item 20, switches: the five stock switches, all off" "$(runblock "$I20" 3)" \
  "stock_fn_adjust|f stock_fn_delete_product|f stock_fn_recall|f stock_fn_receive_po|f stock_fn_return|f"
ok "item 20, after draft 17: '1 | false | false | false' (the guard on; nobody calls its function)" "$(runmatch "$I20" "as guard_on")" "1|f|f|f"
q "grant execute on function public._he_po_line_delete_guard() to authenticated" >/dev/null
ok "  the draft 17 check catches a wrong right planted on purpose" "$(runmatch "$I20" "as guard_on")" "1|f|t|f"
q "revoke execute on function public._he_po_line_delete_guard() from authenticated; alter table public.purchase_order_items disable trigger he_po_line_delete_guard" >/dev/null
ok "  and a guard switched off (0 on)" "$(runmatch "$I20" "as guard_on" | cut -d'|' -f1)" "0"
q "alter table public.purchase_order_items enable trigger he_po_line_delete_guard" >/dev/null
r21=$(runmatch "$I21" "as request_keys_switch")
ok "item 21: one row, a number of tables with the key, then 'request_keys=false'" "$(echo "$r21" | sed -E 's/^[0-9]+\|/N|/')" "N|request_keys=false"
ok "  the number is the tables draft 19 gave a key (more than 0)" "$(echo "$r21" | cut -d'|' -f1 | awk '{print ($1 > 0)}')" "1"
ok "item 23, after: '3 | true | false | true | 0 | true'" "$(runblock "$I23" 2)" "3|t|f|t|0|t"
ok "item 24, after drafts/78: 'true | true | true | false | false | true'" "$(runmatch "$I24" "save_shopify_order(jsonb)') is not null as save_function")" "t|t|t|f|f|t"
ok "item 24, after drafts/80: 'true | false | false | true | true'" "$(runmatch "$I24" "as paid_stock_function")" "t|f|f|t|t"
q "grant execute on function public._he_paid_order_stock(uuid) to authenticated" >/dev/null
ok "  the drafts/80 check catches a wrong right planted on purpose" "$(runmatch "$I24" "as paid_stock_function")" "t|f|t|t|t"
q "revoke execute on function public._he_paid_order_stock(uuid) from authenticated" >/dev/null
awk '/^```sql/{p=1; next} /^```/{p=0; next} p' "$DIR/../LAUNCH_PLAN_2_WEEKS.md" > "$TMP/ff.sql"
ok "feature_flags look: the Shopify Order Sync switch, one, off" \
  "$(psql "${CONN[@]}" -d "$DB" -qtAX -v ON_ERROR_STOP=1 -f "$TMP/ff.sql" 2>&1 | awk -F'|' '{print $NF}')" "shopify_order_sync=false"

echo " 2. Query C"
QC="$DIR/02_READONLY_C_agents.sql"
q "create table public.agent_controls (agent_num int primary key, enabled boolean not null default false, last_run_at timestamptz, last_run_status text, last_error text, updated_at timestamptz default now());
   insert into public.agent_controls values (1, false, null, null, null, now()), (2, true, now(), 'ok', 'failed for someone@example.test <b>&amp; \"x\" it''s</b> AAAAAAAAAAAAAAAAAAAAAAAAAAAAAA', now());
   create table public.system_mode (mode text, changed_at timestamptz default now()); insert into public.system_mode values ('normal', now());
   create table public.ai_decision_log (id bigserial primary key, agent_key text, created_at timestamptz default now());
   insert into public.ai_decision_log (agent_key) values ('shopify_sync'), ('shopify_sync'), (null);" >/dev/null
psql "${CONN[@]}" -d "$DB" -qtAX -v ON_ERROR_STOP=1 -f "$QC" > "$TMP/c1.out" 2>&1; rc=$?
ok "with the four tables: Query C finishes" "$rc" "0"
ok "  no line says one of the four is missing" "$(grep -c -E '^(1 agents|2 switches|4 shopify sync)\|.*not found' "$TMP/c1.out")" "0"
ok "  agent #02 is ON, its error text masked (e-mail and token)" "$(grep -c '^1 agents|agent #02|switch=ON; .*last_error=failed for \[email\] <b>&amp; "x" it'"'"'s</b> \[token\]' "$TMP/c1.out")" "1"
ok "  the Shopify Order Sync switch reads off" "$(grep '^4 shopify sync|flag shopify_order_sync|' "$TMP/c1.out" | cut -d'|' -f3)" "off"
ok "  the decision log is counted per agent" "$(grep '^4 shopify sync|ai_decision_log shopify_sync|' "$TMP/c1.out" | cut -d'|' -f3 | cut -d';' -f1)" "rows=2"
ok "  the system mode is read" "$(grep -c '^2 switches|system mode|normal since ' "$TMP/c1.out")" "1"
ok "  no other stock writer than the launch steps' own (section 6)" \
  "$(grep '^6 stock writers|public\.' "$TMP/c1.out" | cut -d'|' -f2 | tr '\n' ' ' | sed 's/ $//')" \
  "public._he_apply_stock_change public._he_order_stock public._he_paid_order_stock public.delete_unused_product public.quarantine_recall public.receive_purchase_order"
q "drop table public.agent_controls; drop table public.ai_decision_log; drop table public.system_mode; drop table public.feature_flags cascade" >/dev/null
psql "${CONN[@]}" -d "$DB" -qtAX -v ON_ERROR_STOP=1 -f "$QC" > "$TMP/c2.out" 2>&1; rc=$?
ok "with all four missing: Query C still finishes (version 3 stopped here)" "$rc" "0"
ok "  each of the four says 'not found' on its line" "$(grep -E '^(1 agents|2 switches|4 shopify sync)\|' "$TMP/c2.out" | grep 'not found' | cut -d'|' -f2,3 | sort | tr '\n' ' ' | sed 's/ $//')" \
  "agent_controls|table not found ai_decision_log|table not found feature_flags|table not found flag shopify_order_sync|table feature_flags not found system mode|table system_mode not found"
ok "  every section 0 to 10 still answers" \
  "$(cut -d'|' -f1 "$TMP/c2.out" | sed -E 's/^([0-9]+) .*/\1/' | sort -n -u | tr '\n' ' ' | sed 's/ $//')" "0 1 2 3 4 5 6 7 8 9 10"

psql "${CONN[@]}" -d postgres -qX -c "drop database if exists $DB with (force)" >/dev/null 2>&1
rm -rf "$TMP"
echo "passed $pass, failed $fail"
[ "$fail" = 0 ]
