#!/usr/bin/env bash
# LOCAL TEST ONLY (2026-12-29). Never point this at Supabase. NOTHING HERE IS A DRAFT TO INSTALL.
# Question (owner decision, Dec 29): "She can see employees' changes, but not mine." Can the database enforce that,
# and which obvious ways of doing it leak? Modelled on a throwaway copy of the real-shape schema (he_real) made to
# look like production's account rules (people_levels_stand_in.sql: an account reads its own row; the owner reads all).
# The audit table in the model is shaped like production's (who, when, old and new row copies). Production's own
# history function and policy bodies are NOT in the repository (Query D never run), so this shows what is possible
# and which leaks exist, not what production does today.
# Accounts (made up): c01 owner, c02 emergency owner, c03 and c04 administrators (c03 stands for the partner),
# c05 and c07 employees, c0a an agent account.
# Usage: owner_history_hidden_model_test.sh -h /var/tmp/hepg -p 5499 -U postgres   (source db: he_real)
set -u
CONN=("$@"); SRC=he_real; DB=he_owner_history_model_test
DIR="$(cd "$(dirname "$0")/.." && pwd)"
pass=0; fail=0
ok()  { if [ "$2" = "$3" ]; then pass=$((pass+1)); echo "  ok   $1"; else fail=$((fail+1)); echo "  FAIL $1: expected [$3], got [$2]"; fi; }
has() { if echo "$2" | tr '\n' ' ' | grep -q -- "$3"; then pass=$((pass+1)); echo "  ok   $1"; else fail=$((fail+1)); echo "  FAIL $1: expected to find [$3] in [$(echo "$2" | tr '\n' ' ' | cut -c1-200)]"; fi; }
q()   { psql "${CONN[@]}" -d "$DB" -qtAX -c "$1" 2>&1; }
as()  { local who="$1" sql="$2"
        psql "${CONN[@]}" -d "$DB" -qtAX -c "begin; set local role authenticated; set local request.jwt.claim.sub = '$who'; $sql; commit;" 2>&1 | grep -v '^\(BEGIN\|COMMIT\|SET\|ROLLBACK\)$'; }
O=00000000-0000-4000-8000-000000000c01; G=00000000-0000-4000-8000-000000000c02; P=00000000-0000-4000-8000-000000000c03
A2=00000000-0000-4000-8000-000000000c04; E1=00000000-0000-4000-8000-000000000c05; E2=00000000-0000-4000-8000-000000000c07; R=00000000-0000-4000-8000-000000000c0a
psql "${CONN[@]}" -d postgres -qX -c "drop database if exists $DB with (force)" >/dev/null 2>&1
psql "${CONN[@]}" -d postgres -qX -v ON_ERROR_STOP=1 -c "create database $DB template $SRC" >/dev/null || { echo "cannot copy $SRC"; exit 2; }
psql "${CONN[@]}" -d "$DB" -qX -v ON_ERROR_STOP=1 -f "$(dirname "$0")/people_levels_stand_in.sql" >/tmp/oh_$$.out 2>&1 || { echo "set-up failed"; tail -3 /tmp/oh_$$.out; exit 2; }
# The copy already holds audit rows written by its own set-up (account inserts); clear them so only the made-up rows below are counted
q "truncate audit_log" >/dev/null
# One order edited by three people in turn: the owner sets the price, an employee later changes the status (its
# "before" copy still carries the owner's fields), the partner adds a note, the owner and the emergency account act too,
# and an agent writes a record. Row copies carry made-up "updated_by" fields like many real tables do.
q "insert into audit_log (table_name, record_id, action, old_data, new_data, changed_by, changed_at) values
 ('orders','ord-1','UPDATE','{\"price\":9,\"updated_by\":\"$O\"}','{\"price\":10,\"updated_by\":\"$O\"}','$O', now() - interval '5 hours'),
 ('orders','ord-1','UPDATE','{\"status\":\"new\",\"price\":10,\"updated_by\":\"$O\"}','{\"status\":\"packed\",\"price\":10,\"updated_by\":\"$E1\"}','$E1', now() - interval '4 hours'),
 ('orders','ord-1','UPDATE','{\"note\":null,\"updated_by\":\"$E1\"}','{\"note\":\"hi\",\"updated_by\":\"$P\"}','$P', now() - interval '3 hours'),
 ('inventory','inv-1','UPDATE','{\"available\":5}','{\"available\":4}','$G', now() - interval '2 hours'),
 ('tasks','t-1','INSERT',null,'{\"title\":\"x\"}','$R', now() - interval '1 hour'),
 ('tasks','t-2','INSERT',null,'{\"title\":\"y\"}','$E2', now())" >/dev/null
echo "Owner's changes hidden from the partner (throwaway database $DB; made-up data)"

echo " 1. today's model: any signed-in person reads every actor (the gap the owner's rule closes)"
ok  "the partner sees all 6 entries, including the owner's and the emergency account's" "$(as $P "select count(*) from audit_log")" "6"
ok  "  of which 2 are owner-role actors (the owner and the emergency account)" "$(as $P "select count(*) from audit_log where changed_by in ('$O','$G')")" "2"

echo " 2. a first idea that fails OPEN: a row rule that looks the actor up in the accounts table"
q "drop policy if exists local_audit_read on audit_log;
   create policy cand_a on audit_log for select to authenticated using (
     public.current_role()::text = 'owner' or not exists (select 1 from profiles p where p.id = audit_log.changed_by and p.role = 'owner'))" >/dev/null
ok  "the owner sees all 6" "$(as $O "select count(*) from audit_log")" "6"
ok  "the partner STILL sees all 6: she cannot read the owner's account row, so the lookup finds nothing and lets every row through" "$(as $P "select count(*) from audit_log")" "6"

echo " 3. a rule that works: a small checking function that is allowed to read the accounts table (needs a reviewed exception to the 'invoker only' rule)"
q "drop policy cand_a on audit_log;
   create function public.audit_actor_is_owner(a uuid) returns boolean language sql stable security definer set search_path = public, pg_temp as
     \$\$ select coalesce((select role::text = 'owner' from profiles where id = a), false) \$\$;
   revoke all on function public.audit_actor_is_owner(uuid) from public, anon;
   grant execute on function public.audit_actor_is_owner(uuid) to authenticated;
   create policy cand_b on audit_log for select to authenticated using (
     public.current_role()::text = 'owner' or not public.audit_actor_is_owner(changed_by))" >/dev/null
ok  "the owner still sees all 6" "$(as $O "select count(*) from audit_log")" "6"
ok  "the emergency owner account sees all 6" "$(as $G "select count(*) from audit_log")" "6"
ok  "the partner sees 4: the employees', her own and the agent's entries" "$(as $P "select string_agg(changed_by::text, ',' order by changed_at) from audit_log")" "$E1,$P,$R,$E2"
ok  "another administrator sees the same 4 (the rule is about owner-role actors, not about one person)" "$(as $A2 "select count(*) from audit_log")" "4"
ok  "an employee sees the same 4" "$(as $E1 "select count(*) from audit_log")" "4"
ok  "no owner-authored entry is reachable by id either" "$(as $P "select count(*) from audit_log where changed_by in ('$O','$G')")" "0"
ok  "counts and totals only count visible rows" "$(as $P "select count(*) from audit_log where table_name = 'inventory'")" "0"
ok  "the audit table itself still holds all 6, unchanged" "$(q "select count(*) from audit_log")" "6"

echo " 4. what the row rule alone CANNOT close (these leaks stay open: stated, not hidden)"
ok  "an employee's entry still carries the owner's earlier values and the owner's account id inside its row copies" "$(as $P "select old_data->>'updated_by' from audit_log where changed_by = '$E1'")" "$O"
ok  "the gap and timing remain: the partner can see entry 2 follow a change she cannot see (the before-price equals the owner's after-price)" "$(as $P "select old_data->>'price' from audit_log where changed_by = '$E1'")" "10"

echo " 5. closing the row-copy leak: no direct reads of the table; one reviewed read path that removes the who-fields"
q "revoke select on audit_log from authenticated;
   create view public.audit_log_visible as
     select id, table_name, record_id, action, changed_by, changed_at,
            case when public.current_role()::text = 'owner' then old_data else old_data - 'updated_by' - 'created_by' - 'recorded_by' end as old_data,
            case when public.current_role()::text = 'owner' then new_data else new_data - 'updated_by' - 'created_by' - 'recorded_by' end as new_data
       from audit_log
      where public.current_role()::text = 'owner' or not public.audit_actor_is_owner(changed_by);
   grant select on public.audit_log_visible to authenticated" >/dev/null
has "a direct read of the table is now refused for the partner" "$(as $P "select count(*) from audit_log")" "permission denied"
ok  "through the view the partner sees 4 entries" "$(as $P "select count(*) from public.audit_log_visible")" "4"
ok  "and the owner's account id is gone from the row copies" "$(as $P "select count(*) from public.audit_log_visible where old_data ? 'updated_by' or new_data ? 'updated_by'")" "0"
ok  "the owner through the view keeps the who-fields (3 entries carry them)" "$(as $O "select count(*) from public.audit_log_visible where old_data::text like '%updated_by%' or new_data::text like '%updated_by%'")" "3"
ok  "the audit trigger (the database writing as itself) is not affected: the table still takes new rows" "$(q "insert into audit_log (table_name, record_id, action, changed_by) values ('orders','ord-2','INSERT','$P') returning 1")" "1"

echo " 6. still open, by design of this test (needs the owner's call and a production check)"
echo "  note a later change of an account's role changes what the rule hides (it reads the CURRENT role, not the role at the time of the change); storing the role in each entry when it is written would fix that but means changing production's audit function, whose body is not in the repository"
echo "  note the 'who recorded it' columns on live records (batch scans, tasks) are outside this rule"
echo "  note backups, provider consoles and Shopify are outside every dashboard rule"
psql "${CONN[@]}" -d postgres -qX -c "drop database if exists $DB with (force)" >/dev/null 2>&1
echo; echo "passed: $pass   failed: $fail"; [ "$fail" = 0 ]
