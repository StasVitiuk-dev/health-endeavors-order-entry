-- DRAFT (2026-12-30). NOT INSTALLED. PRODUCTION CHANGE: needs the owner's written approval. DO NOT RUN until then.
-- @@ metadata (generated from docs/ops/sql/MANIFEST.json by `npm run sql:headers`; do not edit by hand) @@
-- @migration:   86   (PRODUCTION-CHANGE-DRAFT, step A whole order line can be received back (with a restock) only once, enforced by the database)
-- @environment: production only after the owner's written approval; tested on the local throwaway database
-- @depends-on:  none
-- @risk:        MEDIUM
-- @precheck:    stops, changing nothing, if returns or order_items lack the columns used, or if a function _he_one_receipt_per_line exists that this file did not create; lists (does not stop on) order lines that already have more than one received return
-- @effect:      adds one trigger on returns (and its function): before a return becomes Received with a restock it takes drafts/76's per-order lock and refuses, changing nothing, if another return for the same order line was already received (or a customer return inspection recorded it, if drafts/40 is installed); Discard, rows without an order line, stored data, manual stock adjustments and drafts/76's Give back exclusion are untouched; the refusal rolls back receive_return's stock step with it
-- @postcheck:   local-test/returns_one_receipt_per_line_test.sh passes on a throwaway copy; in production: the trigger returns_one_receipt_per_line exists on returns, visitors cannot run the function
-- @rollback:    drafts/87
-- @@ end metadata @@
-- Rollback: 87_DRAFT_rollback_one_receipt_per_return_line.sql.
-- Tested only on the local throwaway database (local-test/returns_one_receipt_per_line_test.sh).
--
-- Why: the Returns rule today is "a whole order line comes back once". Nothing in the database enforces it. Two return
-- records can exist for one order line (the page only asks), and each can be marked Received with a restock, so the same
-- bottles are added to the shelf twice (reproduced on the local model, local-test/first_month_workflow_rehearsal_test.sh,
-- check "GAP 4"). A question on the screen is not a guard: another person, another tab or a retry can still do it.
--
-- What it adds (one function and one trigger on returns; no table, column, index, schedule or permission):
--   * _he_one_receipt_per_line(): before a return becomes Received WITH a restock (restock_available or restock_damaged),
--     it takes the same per-order lock as drafts/76 (so two people, two tabs or a retry wait for each other) and refuses,
--     changing nothing, if ANOTHER return for the same order line was already received. The refusal rolls back the whole
--     step, including the stock that receive_return (drafts/10) added just before it, so the shelf never moves.
--   * a line that a customer return inspection (drafts/40, if installed) already recorded is refused the same way.
--   * "Discard" is never refused (it adds no stock), and neither is a return with no order line (old rows).
--   * it works on the table, so it covers receive_return (drafts/10), the page's own claim path used while that switch is
--     off, and any other writer. It does not read the stock records of drafts/76, so missing or unknown stock records change
--     nothing here, and the Give back exclusion of drafts/76 stays exactly as it is (both checks run, either may refuse).
--   * the first receipt is recorded as today (the table's own history log); a refused attempt writes nothing (it is rolled back).
-- What it does NOT do (each is an open owner decision, never invented here):
--   * it does not change what is already stored: lines that were already received twice stay as they are (a notice lists them
--     while installing);
--   * it does not allow a second restock when the first return was discarded: use "Discard" and adjust the stock by hand with a
--     written reason (the manual adjustment path is untouched);
--   * partial quantities (decision D-ops-5) are not part of this rule.
-- Safe to run twice.

begin;
select pg_advisory_xact_lock(hashtext('health_endeavors_one_receipt_install'));

do $pre$
declare
  missing text[] := '{}';
  v_dups text;
begin
  if to_regclass('public.returns') is null or to_regclass('public.order_items') is null then
    missing := missing || 'table returns or order_items';
  else
    missing := missing || array(
      select 'column returns.' || c from unnest(array['id','order_id','order_item_id','status','disposition','received_at']) c
      where not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'returns' and column_name = c));
  end if;
  if to_regprocedure('public._he_one_receipt_per_line()') is not null
     and coalesce(obj_description(to_regprocedure('public._he_one_receipt_per_line()'), 'pg_proc'), '') not like 'Health Endeavors drafts/86%' then
    missing := missing || 'a function _he_one_receipt_per_line that this file did not create';
  end if;
  if array_length(missing, 1) > 0 then
    raise exception 'Install stopped, nothing was changed. This database is missing or differs: %', array_to_string(missing, '; ')
      using errcode = '42P01', hint = 'Send this message to the session.';
  end if;
  -- information only (never stops the install): order lines that already have more than one received return
  select string_agg(order_item_id::text || ' (' || n || ' received)', ', ') into v_dups from (
    select order_item_id, count(*) n from returns where order_item_id is not null and received_at is not null group by order_item_id having count(*) > 1 limit 20) d;
  if v_dups is not null then
    raise notice 'Order lines that already have more than one received return (left as they are; look at them on Returns): %', v_dups;
  end if;
end $pre$;

create or replace function public._he_one_receipt_per_line() returns trigger
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
declare
  v_order uuid;
  v_when timestamptz;
  v_other uuid;
  v_insp text;
begin
  if new.status = 'received' and new.disposition in ('restock_available', 'restock_damaged') and new.order_item_id is not null
     and (tg_op = 'INSERT' or old.status is distinct from 'received' or old.disposition is distinct from new.disposition) then
    select oi.order_id into v_order from order_items oi where oi.id = new.order_item_id;
    -- the same per-order lock as drafts/76 (take, give back and the check on returns): everything that moves this order's
    -- bottles waits for the one before it, then looks again
    perform pg_advisory_xact_lock(hashtext('health_endeavors_order_stock:' || coalesce(v_order::text, new.order_item_id::text)));
    select r.id, coalesce(r.received_at, r.updated_at) into v_other, v_when
      from returns r
     where r.order_item_id = new.order_item_id and r.id <> new.id
       and (r.received_at is not null or (r.status in ('received', 'refunded', 'closed') and r.disposition is not null))
     order by coalesce(r.received_at, r.updated_at) limit 1;
    if v_other is not null then
      raise exception 'That order line already came back (another return for it was received on %). A line can come back only once, so nothing was changed. If a different bottle is coming back, choose "Discard" and adjust the stock by hand with a written reason.', to_char(v_when, 'YYYY-MM-DD')
        using errcode = '23514', hint = 'already_received_for_line';
    end if;
    if to_regclass('public.customer_return_inspections') is not null then
      select c.status into v_insp from customer_return_inspections c where c.order_item_id = new.order_item_id and c.status <> 'cancelled' limit 1;
      if found then
        raise exception 'A customer return inspection is already recorded for that order line. Nothing was changed. Returned bottles come back through one route only, never twice.'
          using errcode = '23514', hint = 'customer_return_recorded';
      end if;
    end if;
  end if;
  return new;
end $$;
comment on function public._he_one_receipt_per_line() is 'Health Endeavors drafts/86: one received return per order line';
drop trigger if exists returns_one_receipt_per_line on public.returns;
create trigger returns_one_receipt_per_line before insert or update on public.returns
  for each row execute function public._he_one_receipt_per_line();

revoke all on function public._he_one_receipt_per_line() from public, anon;

commit;
