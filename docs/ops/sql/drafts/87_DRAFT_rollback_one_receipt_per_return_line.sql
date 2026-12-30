-- DRAFT (2026-12-30). NOT INSTALLED. PRODUCTION CHANGE: needs the owner's written approval. DO NOT RUN until then.
-- @@ metadata (generated from docs/ops/sql/MANIFEST.json by `npm run sql:headers`; do not edit by hand) @@
-- @migration:   87   (ROLLBACK, rolls back 86)
-- @environment: production only after the owner's written approval; tested on the local throwaway database
-- @depends-on:  none
-- @risk:        LOW
-- @precheck:    stops, changing nothing, if a function of that name exists that drafts/86 did not create; harmless when drafts/86 is not installed
-- @effect:      removes the trigger returns_one_receipt_per_line and its function; changes no return, stock record or setting
-- @postcheck:   the trigger and the function are gone
-- @rollback:    (this file is the rollback of drafts/86)
-- @@ end metadata @@
-- Rollback of 86_DRAFT_one_receipt_per_return_line.sql: removes the trigger and its function. Changes no return, stock
-- record or setting; returns already received stay received. After it, the database no longer stops a second receipt for
-- the same order line (the question on the Returns page still asks). The drafts/76 check (a line given back cannot also be
-- restocked by a return) is a separate trigger and is not touched.
-- Tested only on the local throwaway database (local-test/returns_one_receipt_per_line_test.sh).

begin;
select pg_advisory_xact_lock(hashtext('health_endeavors_one_receipt_install'));

do $pre$
begin
  if to_regprocedure('public._he_one_receipt_per_line()') is not null
     and coalesce(obj_description(to_regprocedure('public._he_one_receipt_per_line()'), 'pg_proc'), '') not like 'Health Endeavors drafts/86%' then
    raise exception 'Stopped, nothing was changed: a function _he_one_receipt_per_line exists that drafts/86 did not create.' using errcode = '42P17';
  end if;
end $pre$;

drop trigger if exists returns_one_receipt_per_line on public.returns;
drop function if exists public._he_one_receipt_per_line();

commit;
