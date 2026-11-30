-- DRAFT (2026-11-29). NOT INSTALLED. Rollback of 80_DRAFT_paid_order_stock.sql.
-- @@ metadata (generated from docs/ops/sql/MANIFEST.json by `npm run sql:headers`; do not edit by hand) @@
-- @migration:   81   (ROLLBACK, rolls back 80)
-- @environment: production only after the owner's written approval; tested on the local throwaway database
-- @depends-on:  none
-- @risk:        LOW
-- @precheck:    stops, changing nothing, if drafts/80 is not installed
-- @effect:      removes _he_paid_order_stock() and the service key's right to add stock moves; changes no stock count, stock-move record or order (bottles already taken stay taken)
-- @postcheck:   the function is gone
-- @rollback:    (this file is the rollback of drafts/80)
-- @@ end metadata @@
-- Needs the owner's written approval. DO NOT RUN until then.
-- Tested only on the local throwaway database (local-test/paid_order_stock_test.mjs).
--
-- Removes _he_paid_order_stock() and the service key's right to add stock moves, so a paid Shopify order no
-- longer takes its bottles off stock by itself:
-- the owner's Take button (drafts/76) is the only way again. It does NOT change any stock count, any
-- stock-move record or any order: bottles already taken stay taken (give them back with Give back, one
-- order at a time, if that is wanted). save_shopify_order (drafts/78) looks for the function on every save,
-- so it simply stops calling it. If drafts/80 is not installed, it stops and changes nothing. Safe to run twice.

begin;
select pg_advisory_xact_lock(hashtext('health_endeavors_paid_order_stock_install'));

do $pre$
begin
  if to_regprocedure('public._he_paid_order_stock(uuid)') is null then
    raise exception 'Nothing to undo: drafts/80 (stock when paid) is not installed.';
  end if;
end $pre$;

drop function if exists public._he_paid_order_stock(uuid);
-- the service key goes back to only reading the stock-move record, as drafts/76 left it
do $svc$
begin
  if exists (select 1 from pg_roles where rolname = 'service_role') and to_regclass('public.order_stock_moves') is not null then
    revoke insert on public.order_stock_moves from service_role;
  end if;
end $svc$;

commit;
