-- DRAFT (2026-12-29). NOT INSTALLED. PRODUCTION CHANGE: needs the owner's written approval. DO NOT RUN until then.
-- @@ metadata (generated from docs/ops/sql/MANIFEST.json by `npm run sql:headers`; do not edit by hand) @@
-- @migration:   85   (ROLLBACK, rolls back 84)
-- @environment: production only after the owner's written approval; tested on the local throwaway database
-- @depends-on:  none
-- @risk:        LOW
-- @precheck:    stops, changing nothing, if drafts/84 is not what is installed
-- @effect:      puts save_shopify_order back to exactly the text of drafts/78 (md5 checked); changes no order, line, stock record or setting; copies already linked keep their Shopify id and status
-- @postcheck:   the function's md5 equals drafts/78's and its comment is empty; the service key can run it, visitors cannot
-- @rollback:    (this file is the rollback of drafts/84)
-- @@ end metadata @@
-- Rollback of 84_DRAFT_manual_copy_follows_shopify.sql: puts back save_shopify_order exactly as drafts/78 wrote it.
-- Changes no order, line, stock record or setting. A hand-typed copy that was already linked keeps the Shopify id and
-- the status it followed; from then on the old program does not look at it (an order saved with a gid is matched by that gid).
-- Tested only on the local throwaway database (local-test/manual_copy_follows_shopify_test.sh).

begin;
select pg_advisory_xact_lock(hashtext('health_endeavors_shopify_orders_install'));

do $pre$
begin
  if to_regprocedure('public.save_shopify_order(jsonb)') is null then
    raise exception 'Stopped, nothing was changed: save_shopify_order does not exist.' using errcode = '42883';
  end if;
  if coalesce(obj_description('public.save_shopify_order(jsonb)'::regprocedure, 'pg_proc'), '') not like 'Health Endeavors drafts/84%' then
    raise exception 'Stopped, nothing was changed: drafts/84 is not what is installed (nothing to roll back).' using errcode = '42P17';
  end if;
end $pre$;

create or replace function public.save_shopify_order(p_order jsonb)
returns jsonb
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
declare
  v_ext text := p_order ->> 'external_order_id';
  v_id uuid;
  v_created boolean := false;
  v_deleted timestamptz;
  v_moves boolean := to_regclass('public.order_stock_moves') is not null;
  v_added integer := 0;
  v_changed integer := 0;
  v_held text[] := '{}';
  v_line jsonb;
  v_old record;
  v_status text := lower(coalesce(nullif(btrim(p_order ->> 'status'), ''), 'pending'));
  v_stamp_text text := p_order ->> 'shopify_updated_at';
  v_stamp timestamptz;
  v_saved_stamp timestamptz;
  v_stock jsonb;
begin
  if v_ext is null or v_ext !~ '^gid://shopify/Order/[0-9]{1,20}$' then
    raise exception 'Not a Shopify order id: %', left(coalesce(v_ext, '(none)'), 60) using errcode = '22023';
  end if;
  if jsonb_typeof(p_order -> 'lines') is distinct from 'array' or jsonb_array_length(p_order -> 'lines') > 250 then
    raise exception 'Order %: its lines are missing or too many.', v_ext using errcode = '22023';
  end if;
  if v_status !~ '^[a-z_]{1,30}$' then
    raise exception 'Order %: unreadable status.', v_ext using errcode = '22023';
  end if;
  -- when Shopify last changed it: required, so the newest snapshot always wins (Nov 29)
  if v_stamp_text is null or v_stamp_text !~ '^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,6})?(Z|[+-]\d{2}:\d{2})$' then
    raise exception 'Order %: no readable "last changed" time from Shopify. Nothing was saved.', v_ext using errcode = '22023';
  end if;
  v_stamp := v_stamp_text::timestamptz;
  -- one save per Shopify order at a time (two runs at the same moment wait for each other)
  perform pg_advisory_xact_lock(hashtext('health_endeavors_shopify_order:' || v_ext));

  select id, deleted_at, external_updated_at into v_id, v_deleted, v_saved_stamp from orders where channel = 'shopify' and external_order_id = v_ext for update;
  if v_id is not null and v_deleted is not null then
    return jsonb_build_object('order', p_order ->> 'order_number', 'skipped', 'deleted_on_the_dashboard');
  end if;
  -- an OLDER snapshot than the one saved (a run that read Shopify earlier and finished later): leave the order and its
  -- lines exactly as they are. The same time again is a plain repeat and changes nothing below.
  if v_id is not null and v_saved_stamp is not null and v_stamp < v_saved_stamp then
    return jsonb_build_object('order', p_order ->> 'order_number', 'skipped', 'older_than_saved');
  end if;
  -- Another import (path A) may have saved this order already, under Shopify's plain number or the order
  -- name instead of the long id. Never write it a second time (its lines too), even if it was deleted:
  -- that row stays as the other import left it, and the run report names it.
  if v_id is null and exists (
       select 1 from orders o
        where o.channel = 'shopify' and coalesce(o.external_order_id, '') !~ '^gid://'
          and (o.external_order_id = substring(v_ext from '([0-9]+)$')
               or o.order_number = left(p_order ->> 'order_number', 40))) then
    return jsonb_build_object('order', p_order ->> 'order_number', 'skipped', 'saved_by_another_import');
  end if;
  if v_id is null then
    insert into orders (channel, external_order_id, order_number, status, currency, subtotal, shipping_total, tax_total, total, placed_at, source, external_updated_at)
    values ('shopify', v_ext, left(p_order ->> 'order_number', 40), v_status, coalesce(p_order ->> 'currency', 'USD'),
            (p_order ->> 'subtotal')::numeric, (p_order ->> 'shipping_total')::numeric, (p_order ->> 'tax_total')::numeric,
            (p_order ->> 'total')::numeric, (p_order ->> 'placed_at')::timestamptz, 'shopify', v_stamp)
    on conflict (channel, external_order_id) do nothing
    returning id into v_id;
    if v_id is null then   -- written at this very moment by another run: use that row (and its time, checked again)
      select id, external_updated_at into v_id, v_saved_stamp from orders where channel = 'shopify' and external_order_id = v_ext;
      if v_saved_stamp is not null and v_stamp < v_saved_stamp then
        return jsonb_build_object('order', p_order ->> 'order_number', 'skipped', 'older_than_saved');
      end if;
    else
      v_created := true;
    end if;
  else
    update orders set status = v_status, currency = coalesce(p_order ->> 'currency', currency),
           subtotal = (p_order ->> 'subtotal')::numeric, shipping_total = (p_order ->> 'shipping_total')::numeric,
           tax_total = (p_order ->> 'tax_total')::numeric, total = (p_order ->> 'total')::numeric,
           external_updated_at = v_stamp, updated_at = now()
     where id = v_id
       and (status, currency, subtotal, shipping_total, tax_total, total, external_updated_at) is distinct from
           (v_status, coalesce(p_order ->> 'currency', currency), (p_order ->> 'subtotal')::numeric, (p_order ->> 'shipping_total')::numeric,
            (p_order ->> 'tax_total')::numeric, (p_order ->> 'total')::numeric, v_stamp);
  end if;

  -- and the same per-order lock as drafts/76, so a stock move and a Shopify edit never pass each other unseen
  perform pg_advisory_xact_lock(hashtext('health_endeavors_order_stock:' || v_id::text));

  for v_line in select * from jsonb_array_elements(p_order -> 'lines')
  loop
    if (v_line ->> 'external_line_id') !~ '^gid://shopify/LineItem/[0-9]{1,20}$' or (v_line ->> 'quantity')::integer < 0 then
      raise exception 'Order %: a line has no Shopify line id or a negative quantity. Nothing was saved.', v_ext using errcode = '22023';
    end if;
    select id, sku, product_name, quantity, unit_price, line_total into v_old
      from order_items where order_id = v_id and external_line_id = v_line ->> 'external_line_id';
    if v_old.id is null then
      insert into order_items (order_id, external_line_id, sku, product_name, quantity, unit_price, line_total)
      values (v_id, v_line ->> 'external_line_id', nullif(btrim(v_line ->> 'sku'), ''), left(v_line ->> 'product_name', 200),
              (v_line ->> 'quantity')::integer, (v_line ->> 'unit_price')::numeric, (v_line ->> 'line_total')::numeric)
      on conflict (order_id, external_line_id) do nothing;
      if found then v_added := v_added + 1; end if;
    elsif (v_old.sku, v_old.product_name, v_old.quantity, v_old.unit_price, v_old.line_total) is distinct from
          (nullif(btrim(v_line ->> 'sku'), ''), left(v_line ->> 'product_name', 200), (v_line ->> 'quantity')::integer,
           (v_line ->> 'unit_price')::numeric, (v_line ->> 'line_total')::numeric) then
      if v_moves and exists (select 1 from order_stock_moves m where m.order_item_id = v_old.id) then
        v_held := v_held || coalesce(v_old.sku, '(no SKU)');   -- stock already moved for this line: never rewrite it
      else
        update order_items set sku = nullif(btrim(v_line ->> 'sku'), ''), product_name = left(v_line ->> 'product_name', 200),
               quantity = (v_line ->> 'quantity')::integer, unit_price = (v_line ->> 'unit_price')::numeric,
               line_total = (v_line ->> 'line_total')::numeric
         where id = v_old.id;
        v_changed := v_changed + 1;
      end if;
    end if;
  end loop;

  -- the owner's rule of Nov 29 (drafts/80, if installed): a PAID order takes its bottles off stock, once
  if to_regprocedure('public._he_paid_order_stock(uuid)') is not null then
    v_stock := public._he_paid_order_stock(v_id);
  end if;

  return jsonb_build_object('order', p_order ->> 'order_number', 'created', v_created,
                            'lines_added', v_added, 'lines_changed', v_changed, 'lines_held', to_jsonb(v_held), 'stock', v_stock);
end $$;

comment on function public.save_shopify_order(jsonb) is null;
revoke all on function public.save_shopify_order(jsonb) from public, anon, authenticated;

do $post$
begin
  if md5((select prosrc from pg_proc where oid = 'public.save_shopify_order(jsonb)'::regprocedure)) <> '2fadd0f36ef5eca6e036fe91be1d7f1d' then
    raise exception 'Stopped: the restored function is not the text of drafts/78.' using errcode = '42P17';
  end if;
  if not has_function_privilege('service_role', 'public.save_shopify_order(jsonb)', 'execute')
     or has_function_privilege('anon', 'public.save_shopify_order(jsonb)', 'execute')
     or has_function_privilege('authenticated', 'public.save_shopify_order(jsonb)', 'execute') then
    raise exception 'Stopped, nothing was changed: the rights on save_shopify_order are not as before.' using errcode = '42501';
  end if;
end $post$;

commit;
