-- DRAFT (2026-11-30). NOT INSTALLED. Rollback of
-- @@ metadata (generated from docs/ops/sql/MANIFEST.json by `npm run sql:headers`; do not edit by hand) @@
-- @migration:   83   (ROLLBACK, rolls back 82)
-- @environment: production only after the owner's written approval; tested on the local throwaway database
-- @depends-on:  none
-- @risk:        LOW
-- @precheck:    none: harmless when the job or pg_cron is missing
-- @effect:      removes the job he_shopify_orders_sync; changes no order, line, stock, switch or Vault secret
-- @postcheck:   no he_shopify_orders_sync row in cron.job
-- @rollback:    (this file is the rollback of drafts/82)
-- @@ end metadata @@
-- 82_DRAFT_shopify_sync_schedule.sql: removes the job "he_shopify_orders_sync", so the order program is
-- no longer started. Changes no order, line, stock count, switch or Vault secret. Harmless to run twice
-- and harmless where pg_cron is missing. The two Vault secrets stay until the owner deletes them in Vault
-- (Project Settings -> Vault) as part of removing the program (item 24, undo step 4).

begin;

do $do$
begin
  if to_regclass('cron.job') is null then
    raise notice 'pg_cron is not installed here: there is no job to remove.';
  elsif exists (select 1 from cron.job where jobname = 'he_shopify_orders_sync') then
    -- dynamic, so the statement is not even planned where pg_cron is missing
    execute format('select cron.unschedule(%L)', 'he_shopify_orders_sync');
    raise notice 'Removed the job he_shopify_orders_sync.';
  else
    raise notice 'There is no job named he_shopify_orders_sync: nothing to remove.';
  end if;
end $do$;

commit;

-- Verification (read-only):
-- select count(*) from cron.job where jobname = 'he_shopify_orders_sync';   -- 0
