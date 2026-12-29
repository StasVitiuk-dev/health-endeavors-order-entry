#!/usr/bin/env bash
# LOCAL TEST ONLY (2026-12-29). Never point this at Supabase.
# Question: when an account is switched off (or marked removed), is a session that is ALREADY OPEN
# (a sign-in token issued earlier; the database only ever sees the same person id) refused at once
# on protected reads and writes? Modelled on a throwaway copy of the real-shape local schema (he_real):
# row rules there are the local stand-ins for the Oct 7 role matrix (orders: any active staff;
# inventory and expenses: owner or administrator). This is a MODEL of production, not production:
# whether production's own rules match must be shown by the owner's read-only policy listing
# (Query D, never run). It also does NOT model the sign-in provider's own session or token expiry.
# All values are made up.
# Usage: access_pause_existing_session_test.sh -h /var/tmp/hepg -p 5499 -U postgres   (source db: he_real)
set -u
CONN=("$@"); SRC=he_real; DB=he_access_pause_test
pass=0; fail=0
ok()  { if [ "$2" = "$3" ]; then pass=$((pass+1)); echo "  ok   $1"; else fail=$((fail+1)); echo "  FAIL $1: expected [$3], got [$2]"; fi; }
has() { if echo "$2" | tr '\n' ' ' | grep -q -- "$3"; then pass=$((pass+1)); echo "  ok   $1"; else fail=$((fail+1)); echo "  FAIL $1: expected to find [$3] in [$2]"; fi; }
q()   { psql "${CONN[@]}" -d "$DB" -qtAX -c "$1" 2>&1; }
as()  { local who="$1" sql="$2"
        psql "${CONN[@]}" -d "$DB" -qtAX -c "begin; set local role authenticated; set local request.jwt.claim.sub = '$who'; $sql; commit;" 2>&1 | grep -v '^\(BEGIN\|COMMIT\|SET\|ROLLBACK\)$'; }
O=00000000-0000-4000-8000-000000000d01   # the owner
A=00000000-0000-4000-8000-000000000d02   # an administrator (owner-equivalent today)
E=00000000-0000-4000-8000-000000000d03   # an employee
psql "${CONN[@]}" -d postgres -qX -c "drop database if exists $DB with (force)" >/dev/null 2>&1
psql "${CONN[@]}" -d postgres -qX -v ON_ERROR_STOP=1 -c "create database $DB template $SRC" >/dev/null || { echo "cannot copy $SRC"; exit 2; }
q "insert into profiles (id, email, role, account_number) values
   ('$O','owner@example.test','owner','900000001'), ('$A','admin@example.test','administrator','900000002'), ('$E','staff@example.test','employee','900000003')" >/dev/null
EXP="insert into expenses (amount, expense_date, note) values (1, current_date, 'SYNTHETIC') returning 1"
echo "Account switched off while a session is open (throwaway database $DB)"

echo " 1. before: an active administrator and an active employee work normally"
ok  "administrator writes an expense" "$(as $A "$EXP" | wc -l | tr -d ' ')" "1"
ok  "employee reads orders (any active staff)" "$(as $E "select count(*) >= 0 from orders")" "t"
has "employee cannot write an expense (owner or administrator only)" "$(as $E "$EXP")" "row-level security"
ok  "the helper functions say yes for the administrator" "$(as $A "select is_owner_or_admin() and is_active_staff()")" "t"

echo " 2. the administrator is switched off; the SAME person id (an earlier token) arrives again"
q "update profiles set is_active = false where id = '$A'" >/dev/null
ok  "the helper functions now say no" "$(as $A "select is_owner_or_admin() or is_active_staff()")" "f"
has "the expense write is refused" "$(as $A "$EXP")" "row-level security"
ok  "orders read returns nothing" "$(as $A "select count(*) from orders")" "0"

echo " 3. the employee is switched off, and another is marked removed"
q "update profiles set is_active = false where id = '$E'" >/dev/null
ok  "the employee's earlier token no longer passes the staff check" "$(as $E "select is_active_staff()")" "f"
q "update profiles set is_active = true, deleted_at = now() where id = '$E'" >/dev/null
ok  "a removed account (deleted_at set) is refused even if still marked active" "$(as $E "select is_active_staff()")" "f"

echo " 4. bring the administrator back: access returns, nothing else changed"
q "update profiles set is_active = true where id = '$A'" >/dev/null
ok  "the expense write works again" "$(as $A "$EXP" | wc -l | tr -d ' ')" "1"

echo " 5. the owner is unaffected by switching someone else off"
ok  "owner still passes" "$(as $O "select is_owner_or_admin()")" "t"

echo " 6. what this test cannot show (stated, not hidden)"
echo "  note the sign-in provider's own session and token life are not modelled; a pause is immediate for database rules, not for a screen already drawn"
echo "  note the stand-in lets any signed-in person read the profiles table; production's own-row rules must be confirmed by Query D"
psql "${CONN[@]}" -d postgres -qX -c "drop database if exists $DB with (force)" >/dev/null 2>&1
echo; echo "passed: $pass   failed: $fail"; [ "$fail" = 0 ]
