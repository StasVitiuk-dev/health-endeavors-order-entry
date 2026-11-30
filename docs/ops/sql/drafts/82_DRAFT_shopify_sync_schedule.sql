-- DRAFT (2026-11-30). NOT INSTALLED. R9 path B, step 3 (docs/ops/sql-review/ITEM_24_SHOPIFY_ORDERS_PATH_B.md).
-- @@ metadata (generated from docs/ops/sql/MANIFEST.json by `npm run sql:headers`; do not edit by hand) @@
-- @migration:   82   (PRODUCTION-CHANGE-DRAFT, step The 15-minute schedule that starts the order program (R9 path B step 3))
-- @environment: production only after the owner's written approval; tested on the local throwaway database
-- @depends-on:  78
-- @risk:        LOW
-- @precheck:    stops, changing nothing, if pg_cron, pg_net (with a timeout setting) or Vault is missing, if drafts/78 is not installed, if the shopify_order_sync switch is missing or not visible to the installing role, if the two Vault secrets (he_shopify_sync_url, he_shopify_sync_secret) are missing, doubled, the wrong address or a secret under 32 characters, or if the job already exists; never shows the secret
-- @effect:      one pg_cron job he_shopify_orders_sync at 4, 19, 34 and 49 minutes past each hour: while the switch is on it calls the order program with the trigger secret read from Vault at run time (never in the job's text); while it is off it calls nothing; changes no business data
-- @postcheck:   cron.job has exactly 1 he_shopify_orders_sync row, active, reading Vault, without the secret in its text; after the switch is on, net._http_response shows the program's answers
-- @rollback:    drafts/83
-- @@ end metadata @@
-- Needs the owner's written approval, after steps 1 (drafts/78) and 2 (the program deployed). Undo:
-- 83_DRAFT_rollback_shopify_sync_schedule.sql. Tested only on a throwaway local copy with stand-ins for
-- pg_cron, pg_net and Vault (local-test/shopify_sync_schedule_test.sh).
--
-- What it is: one scheduled job, "he_shopify_orders_sync", that starts the order program (the Edge
-- Function "shopify-orders-sync") at 4, 19, 34 and 49 minutes past every hour. The job:
--   * does nothing at all while Feature Flags -> Shopify Order Sync is off (it does not even call);
--   * reads the program's web address and its trigger secret from Supabase's Vault when it runs, so
--     neither is in this file, in the job's text, in chat or in the repository;
--   * sends an empty body: the program then looks 3 days back (its normal run).
-- The program checks the switch and the secret again by itself. It never deletes or changes anything
-- except what the program saves through drafts/78. This file changes no business data.
--
-- Before running (the owner, in Supabase, never in chat):
--   Vault (Project Settings -> Vault, or Integrations -> Vault) -> add two secrets:
--     he_shopify_sync_url     = https://<project>.supabase.co/functions/v1/shopify-orders-sync
--     he_shopify_sync_secret  = exactly the value of the program's SYNC_TRIGGER_SECRET (32+ characters)
-- The program must be deployed with JWT verification off (its own secret check is the gate); see item 24.
--
-- Stops, changing nothing, if: pg_cron, pg_net (with a timeout setting) or Vault is missing; drafts/78 is
-- not installed; the switch row is missing or this role cannot see it (the job runs as the role that
-- installs it, so what this check sees is what the job sees); a Vault secret is missing or appears twice;
-- the web address is not the program's; the secret is shorter than 32 characters; or a job with this name
-- already exists. Its messages never show the secret.

begin;

do $do$
declare
  missing text[] := '{}';
  n_url integer; n_secret integer; v_url text; v_len integer;
  job_sql text;
begin
  if to_regclass('cron.job') is null then missing := array_append(missing, 'pg_cron (scheduled jobs)'); end if;
  if not exists (select 1 from pg_proc p join pg_namespace s on s.oid = p.pronamespace
                  where s.nspname = 'net' and p.proname = 'http_post'
                    and p.proargnames @> array['url', 'body', 'headers', 'timeout_milliseconds']) then
    missing := array_append(missing, 'pg_net (calling a web address, with a timeout setting)');
  end if;
  if to_regclass('vault.decrypted_secrets') is null then missing := array_append(missing, 'Vault (supabase_vault)'); end if;
  if cardinality(missing) > 0 then
    raise exception 'Stopped, nothing changed: not installed here: %.', array_to_string(missing, '; ');
  end if;

  if to_regprocedure('public.save_shopify_order(jsonb)') is null then
    raise exception 'Stopped, nothing changed: drafts/78 (save_shopify_order) is not installed. Step 1 comes first.';
  end if;
  if to_regclass('public.feature_flags') is null then
    raise exception 'Stopped, nothing changed: the switches table (feature_flags) is missing.';
  end if;
  if (select count(*) from public.feature_flags where flag_key = 'shopify_order_sync') <> 1 then
    raise exception 'Stopped, nothing changed: Feature Flags must have exactly one "shopify_order_sync" switch that this role can see.';
  end if;

  -- dynamic, so nothing about Vault is even planned before Vault is known to be there
  execute format('select count(*) filter (where name = %1$L), count(*) filter (where name = %2$L),
                         max(decrypted_secret) filter (where name = %1$L),
                         max(length(decrypted_secret)) filter (where name = %2$L)
                    from vault.decrypted_secrets where name in (%1$L, %2$L)',
                 'he_shopify_sync_url', 'he_shopify_sync_secret')
    into n_url, n_secret, v_url, v_len;
  if n_url <> 1 or n_secret <> 1 then
    raise exception 'Stopped, nothing changed: Vault must hold exactly one he_shopify_sync_url (has %) and one he_shopify_sync_secret (has %).', n_url, n_secret;
  end if;
  if v_url !~ '^https://[a-z0-9]+\.supabase\.co/functions/v1/shopify-orders-sync$' then
    raise exception 'Stopped, nothing changed: he_shopify_sync_url must be https://<project>.supabase.co/functions/v1/shopify-orders-sync.';
  end if;
  if coalesce(v_len, 0) < 32 then
    raise exception 'Stopped, nothing changed: he_shopify_sync_secret must be at least 32 characters (its value is not shown).';
  end if;

  if exists (select 1 from cron.job where jobname = 'he_shopify_orders_sync') then
    raise exception 'Stopped, nothing changed: a job named he_shopify_orders_sync already exists (undo: drafts/83).';
  end if;

  job_sql := $job$select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name = 'he_shopify_sync_url'),
    body := '{}'::jsonb,
    headers := jsonb_build_object('content-type', 'application/json',
                 'x-sync-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'he_shopify_sync_secret')),
    timeout_milliseconds := 60000)
  where exists (select 1 from public.feature_flags where flag_key = 'shopify_order_sync' and enabled)$job$;

  execute format('select cron.schedule(%L, %L, %L)', 'he_shopify_orders_sync', '4,19,34,49 * * * *', job_sql);
  raise notice 'Scheduled he_shopify_orders_sync (4, 19, 34 and 49 minutes past each hour). It calls nothing while the switch is off.';
end $do$;

commit;

-- Verification (read-only):
-- select jobname, schedule, active,
--        position('vault.decrypted_secrets' in command) > 0 as reads_vault,
--        position((select decrypted_secret from vault.decrypted_secrets where name = 'he_shopify_sync_secret') in command) = 0 as secret_not_in_job_text
--   from cron.job where jobname = 'he_shopify_orders_sync';                        -- 1 row: ... | true | true | true
-- After the switch is on and 15 minutes have passed (the program's answer; it never contains a key):
-- select created, status_code, left(content, 300) from net._http_response order by created desc limit 3;
