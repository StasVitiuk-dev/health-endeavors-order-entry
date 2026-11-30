#!/usr/bin/env bash
# LOCAL TEST ONLY (2026-11-30). Never point this at Supabase.
# Tests drafts/82 (the 15-minute schedule for the order program, R9 path B step 3) and drafts/83 (its undo)
# on a throwaway copy of the real-shape database (he_real), after drafts/76 and 78.
# pg_cron, pg_net and Vault do not exist here, so STAND-INS with the same names and arguments are made
# for this copy only: cron.job + cron.schedule(name, schedule, command) + cron.unschedule(name),
# net.http_post(url, body, params, headers, timeout_milliseconds) that only writes down what it was asked,
# and vault.decrypted_secrets as a plain table. They prove the file's checks and the job's text; they do
# NOT prove the real scheduler, the real web call or the real Vault (those are checked at the sitting).
# Usage: shopify_sync_schedule_test.sh -h /var/tmp/hepg -p 5499 -U postgres   (source db: he_real)
set -u
CONN=("$@"); SRC=he_real; DB=he_sync_schedule_test
DIR="$(cd "$(dirname "$0")/.." && pwd)"
INSTALL="$DIR/drafts/82_DRAFT_shopify_sync_schedule.sql"; ROLLBACK="$DIR/drafts/83_DRAFT_rollback_shopify_sync_schedule.sql"
pass=0; fail=0
ok()  { if [ "$2" = "$3" ]; then pass=$((pass+1)); echo "  ok   $1"; else fail=$((fail+1)); echo "  FAIL $1: expected [$3], got [$2]"; fi; }
q()   { psql "${CONN[@]}" -d "$DB" -qtAX -c "$1" 2>&1; }
run() { psql "${CONN[@]}" -d "$DB" -qX -v ON_ERROR_STOP=1 -f "$1" >"$OUTF" 2>&1; echo $?; }
said() { grep -c -- "$1" "$OUTF"; }
OUTF=$(mktemp)
URL='https://abcdefghijklmnop.supabase.co/functions/v1/shopify-orders-sync'
SECRET='SYNTHETIC-trigger-secret-0123456789abcdef'   # made up, for this throwaway copy only
psql "${CONN[@]}" -d postgres -qX -c "drop database if exists $DB with (force)" >/dev/null 2>&1
psql "${CONN[@]}" -d postgres -qX -v ON_ERROR_STOP=1 -c "create database $DB template $SRC" >/dev/null || { echo "cannot copy $SRC"; exit 2; }
echo "Schedule for the order program, R9 path B step 3 (drafts/82, 83; stand-ins; throwaway database $DB)"

# the service key's rights as Supabase gives them by default (drafts/78 checks them)
q "grant usage on schema public to service_role; grant select, insert, update, delete on public.orders, public.order_items to service_role;
   alter default privileges in schema public grant execute on functions to service_role" >/dev/null
STUBS_CRON="create schema cron;
  create table cron.job (jobid bigserial primary key, jobname text unique, schedule text not null, command text not null, active boolean not null default true);
  create function cron.schedule(job_name text, schedule text, command text) returns bigint language sql as
    \$\$ insert into cron.job (jobname, schedule, command) values (job_name, schedule, command)
        on conflict (jobname) do update set schedule = excluded.schedule, command = excluded.command returning jobid \$\$;
  create function cron.unschedule(job_name text) returns boolean language plpgsql as
    \$\$ begin delete from cron.job where jobname = job_name; if not found then raise exception 'could not find valid entry for job ''%''', job_name; end if; return true; end \$\$;"
STUBS_NET="create schema net;
  create table net.calls (id bigserial primary key, url text, body jsonb, headers jsonb, timeout_milliseconds integer);
  create function net.http_post(url text, body jsonb default '{}', params jsonb default '{}', headers jsonb default '{\"Content-Type\": \"application/json\"}', timeout_milliseconds integer default 5000)
    returns bigint language sql as \$\$ insert into net.calls (url, body, headers, timeout_milliseconds) values (url, body, headers, timeout_milliseconds) returning id \$\$;"
STUBS_VAULT="create schema vault; create table vault.decrypted_secrets (name text, decrypted_secret text);"
FLAGS="create table if not exists public.feature_flags (id uuid primary key default gen_random_uuid(), flag_key text not null, label text, description text, enabled boolean not null default false);"
SNAP="select (select count(*) from orders)||'/'||(select count(*) from order_items)||'/'||(select count(*) from inventory_adjustments)||'/'||(select coalesce(sum(available),0) from inventory)"
before=$(q "$SNAP")

ok "without pg_cron, pg_net and Vault: stops" "$(run "$INSTALL")" "3"
ok "  names all three" "$(said 'not installed here: pg_cron (scheduled jobs); pg_net (calling a web address, with a timeout setting); Vault (supabase_vault)')" "1"
q "$STUBS_CRON" >/dev/null
q "create schema net; create function net.http_post(url text, body jsonb default '{}', headers jsonb default '{}') returns bigint language sql as \$\$ select 1::bigint \$\$;" >/dev/null
q "$STUBS_VAULT" >/dev/null
ok "an older pg_net without a timeout setting: stops" "$(run "$INSTALL")" "3"
ok "  names pg_net only" "$(said 'not installed here: pg_net (calling a web address, with a timeout setting)\.')" "1"
q "drop schema net cascade" >/dev/null; q "$STUBS_NET" >/dev/null
ok "drafts/78 not installed: stops" "$(run "$INSTALL")" "3"
ok "  says step 1 comes first" "$(said 'drafts/78 (save_shopify_order) is not installed')" "1"
ok "drafts/76 installs" "$(run "$DIR/drafts/76_DRAFT_order_stock_moves.sql")" "0"
ok "drafts/78 installs" "$(run "$DIR/drafts/78_DRAFT_shopify_orders.sql")" "0"
ok "no switches table: stops" "$(run "$INSTALL")" "3"
q "$FLAGS" >/dev/null
ok "no Shopify Order Sync switch: stops" "$(run "$INSTALL")" "3"
ok "  names the switch" "$(said 'exactly one "shopify_order_sync" switch')" "1"
q "insert into public.feature_flags (flag_key, label, enabled) values ('shopify_order_sync', 'Shopify order sync', false)" >/dev/null
ok "Vault secrets missing: stops" "$(run "$INSTALL")" "3"
ok "  counts them (0 and 0)" "$(said 'has 0) and one he_shopify_sync_secret (has 0)')" "1"
q "insert into vault.decrypted_secrets values ('he_shopify_sync_url', '$URL'), ('he_shopify_sync_url', '$URL'), ('he_shopify_sync_secret', '$SECRET')" >/dev/null
ok "a Vault secret twice: stops" "$(run "$INSTALL")" "3"
q "delete from vault.decrypted_secrets; insert into vault.decrypted_secrets values ('he_shopify_sync_url', 'https://example.com/steal'), ('he_shopify_sync_secret', '$SECRET')" >/dev/null
ok "a web address that is not the program: stops" "$(run "$INSTALL")" "3"
q "update vault.decrypted_secrets set decrypted_secret = '$URL' where name = 'he_shopify_sync_url'; update vault.decrypted_secrets set decrypted_secret = 'short-SECRET-xyz' where name = 'he_shopify_sync_secret'" >/dev/null
ok "a secret shorter than 32 characters: stops" "$(run "$INSTALL")" "3"
ok "  and never shows it" "$(said 'short-SECRET-xyz')" "0"
ok "nothing was scheduled by any stop" "$(q "select count(*) from cron.job")" "0"
q "update vault.decrypted_secrets set decrypted_secret = '$SECRET' where name = 'he_shopify_sync_secret'" >/dev/null

ok "installs" "$(run "$INSTALL")" "0"
ok "  one job, 4/19/34/49 past each hour, active" "$(q "select count(*)||'|'||max(schedule)||'|'||bool_and(active) from cron.job where jobname = 'he_shopify_orders_sync'")" "1|4,19,34,49 * * * *|true"
ok "  the job's text has neither the secret nor the web address" "$(q "select (position('$SECRET' in command) = 0 and position('$URL' in command) = 0 and position('supabase.co' in command) = 0)::text from cron.job")" "true"
ok "  the job reads both from Vault" "$(q "select (command like '%vault.decrypted_secrets%he_shopify_sync_url%' and command like '%vault.decrypted_secrets%he_shopify_sync_secret%')::text from cron.job")" "true"
ok "  the file's after-check reads as expected" "$(q "select jobname||'|'||active||'|'||(position('vault.decrypted_secrets' in command) > 0)||'|'||(position((select decrypted_secret from vault.decrypted_secrets where name = 'he_shopify_sync_secret') in command) = 0) from cron.job where jobname = 'he_shopify_orders_sync'")" "he_shopify_orders_sync|true|true|true"
# Item 24, "Step 3", step 4 prints this check as a block to paste (Nov 30): run the block exactly as printed.
I24B=$(awk '/^```sql/{p=1; b=""; next} /^```/{if (p && b ~ /cron\.job/) print b; p=0; next} p{b=b $0 "\n"}' "$DIR/../sql-review/ITEM_24_SHOPIFY_ORDERS_PATH_B.md")
ok "  item 24's printed check, as printed: '... | true | true | true'" "$(psql "${CONN[@]}" -d "$DB" -qtAX -c "$I24B" 2>&1)" "he_shopify_orders_sync|4,19,34,49 * * * *|t|t|t"
JOB=$(q "select command from cron.job where jobname = 'he_shopify_orders_sync'")
ok "switch off: a run of the job calls nothing" "$(psql "${CONN[@]}" -d "$DB" -qtAX -c "$JOB" >/dev/null 2>&1; q "select count(*) from net.calls")" "0"
q "update public.feature_flags set enabled = true where flag_key = 'shopify_order_sync'" >/dev/null
ok "switch on: a run calls the program once" "$(psql "${CONN[@]}" -d "$DB" -qtAX -c "$JOB" >/dev/null 2>&1; q "select count(*) from net.calls")" "1"
ok "  at the address from Vault" "$(q "select url from net.calls")" "$URL"
ok "  with the secret from Vault in x-sync-secret" "$(q "select (headers->>'x-sync-secret' = '$SECRET')::text from net.calls")" "true"
ok "  an empty body (the normal 3-day run) and a 60 s wait" "$(q "select body::text||'|'||timeout_milliseconds from net.calls")" "{}|60000"
ok "  no other header (no key of any kind)" "$(q "select string_agg(k, ',' order by k) from net.calls, jsonb_object_keys(headers) k")" "content-type,x-sync-secret"
q "update vault.decrypted_secrets set decrypted_secret = 'SYNTHETIC-new-secret-after-a-change-0123456789' where name = 'he_shopify_sync_secret'" >/dev/null
ok "a new secret in Vault is used at the next run, no reinstall" "$(psql "${CONN[@]}" -d "$DB" -qtAX -c "$JOB" >/dev/null 2>&1; q "select headers->>'x-sync-secret' from net.calls order by id desc limit 1")" "SYNTHETIC-new-secret-after-a-change-0123456789"
q "update public.feature_flags set enabled = false where flag_key = 'shopify_order_sync'" >/dev/null
ok "switch off again: the next run calls nothing" "$(psql "${CONN[@]}" -d "$DB" -qtAX -c "$JOB" >/dev/null 2>&1; q "select count(*) from net.calls")" "2"
ok "a second install: stops (already exists), still one job" "$(run "$INSTALL")|$(q "select count(*) from cron.job")" "3|1"
ok "business data unchanged by all of this" "$(q "$SNAP")" "$before"

ok "undo succeeds" "$(run "$ROLLBACK")" "0"
ok "  the job is gone" "$(q "select count(*) from cron.job where jobname = 'he_shopify_orders_sync'")" "0"
ok "  the switch, Vault and the program's step are untouched" "$(q "select (select count(*) from public.feature_flags where flag_key = 'shopify_order_sync')||'|'||(select count(*) from vault.decrypted_secrets)||'|'||(to_regprocedure('public.save_shopify_order(jsonb)') is not null)")" "1|2|true"
ok "a second undo is harmless" "$(run "$ROLLBACK")" "0"
ok "  and says there was nothing to remove" "$(said 'nothing to remove')" "1"
q "drop schema cron cascade" >/dev/null
ok "undo where pg_cron is missing is harmless" "$(run "$ROLLBACK")" "0"
ok "install after undo works again (with pg_cron back)" "$(q "$STUBS_CRON" >/dev/null; run "$INSTALL")" "0"
ok "business data still unchanged" "$(q "$SNAP")" "$before"

psql "${CONN[@]}" -d postgres -qX -c "drop database if exists $DB with (force)" >/dev/null 2>&1
rm -f "$OUTF"
echo "TOTAL: $pass passed, $fail failed"
[ "$fail" = 0 ]
