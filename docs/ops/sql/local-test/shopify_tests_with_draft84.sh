#!/usr/bin/env bash
# LOCAL TEST ONLY (2026-12-29). Regression for drafts/84: runs the existing Shopify order tests (78, 80 and the order-program
# rehearsal) with drafts/78's function text REPLACED by drafts/84's, in a temporary copy of the tree (nothing in the repository
# changes). Every one of those tests must still pass: a normal imported order must behave exactly as before.
# Usage: shopify_tests_with_draft84.sh -h /var/tmp/hepg -p 5499 -U postgres
set -u
HERE="$(cd "$(dirname "$0")" && pwd)"; ROOT="$(cd "$HERE/../../../.." && pwd)"
TMP="$(mktemp -d)"
mkdir -p "$TMP/docs/ops" && cp -r "$ROOT/docs/ops/sql" "$ROOT/docs/ops/edge-drafts" "$TMP/docs/ops/" && cp -r "$ROOT/assets" "$TMP/assets" && ln -s "$ROOT/node_modules" "$TMP/node_modules" 2>/dev/null
python3 - "$TMP/docs/ops/sql/drafts" <<'PYEOF'
import sys
d=sys.argv[1]
s78=open(d+'/78_DRAFT_shopify_orders.sql').read(); s84=open(d+'/84_DRAFT_manual_copy_follows_shopify.sql').read()
a=s78.index('create or replace function public.save_shopify_order'); b=s78.index('-- Only the program (the database')
a4=s84.index('create or replace function public.save_shopify_order'); b4=s84.index("\ncomment on function public.save_shopify_order")
open(d+'/78_DRAFT_shopify_orders.sql','w').write(s78[:a]+s84[a4:b4].rstrip()+'\n\n'+s78[b:])
PYEOF
fail=0
for t in shopify_orders_test.mjs shopify_orders_edge_test.mjs shopify_orders_rehearsal_test.mjs paid_order_stock_test.mjs shopify_sync_core_test.mjs; do
  [ -f "$TMP/docs/ops/sql/local-test/$t" ] || continue
  out=$(node "$TMP/docs/ops/sql/local-test/$t" "$@" 2>&1); rc=$?
  echo "$t (with drafts/84's function in place of drafts/78's): $(echo "$out" | grep -E 'passed' | tail -1)  exit=$rc"
  [ $rc = 0 ] || { fail=1; echo "$out" | grep -E "FAIL" | head -5; }
done
rm -rf "$TMP"
[ $fail = 0 ]
