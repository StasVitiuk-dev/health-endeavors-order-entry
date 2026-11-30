-- DRAFT (2026-11-29). NOT INSTALLED. PRODUCTION CHANGE: needs the owner's written approval. DO NOT RUN until then.
-- @@ metadata (generated from docs/ops/sql/MANIFEST.json by `npm run sql:headers`; do not edit by hand) @@
-- @migration:   80   (PRODUCTION-CHANGE-DRAFT, step Stock taken off when a Shopify order is paid (the owner's rule of Nov 29; R9 path B only))
-- @environment: production only after the owner's written approval; tested on the local throwaway database
-- @depends-on:  76, 78
-- @risk:        MEDIUM
-- @precheck:    stops, changing nothing, if drafts/76 or drafts/78 (with the Shopify 'last changed' time) is not installed, if the service key's role or its default rights on stock are missing, or if inventory_adjustments.adjusted_by may not be empty
-- @effect:      adds _he_paid_order_stock(order) for the order program only (the service key): a paid or partly refunded Shopify order takes its bottles off 'available' once per line, with the same record as the Take button (drafts/76); all or nothing per order; an unknown SKU or too few bottles takes nothing and is named; never gives bottles back; lets the service key add (never change or delete) a stock move
-- @postcheck:   local-test/paid_order_stock_test.mjs passes on a throwaway copy; in production: the function exists, visitors and signed-in people cannot run it, the service key can
-- @rollback:    drafts/81
-- @@ end metadata @@
-- Rollback: 81_DRAFT_rollback_paid_order_stock.sql.
-- Tested only on the local throwaway database (local-test/paid_order_stock_test.mjs).
--
-- Why: the owner's rule of Nov 29, 2026 (CURRENT, docs/ops/OWNER_DECISION_2026-11-29_STOCK_WHEN_PAID.md):
-- "reduce the available-to-sell bottle stock WHEN THE ORDER IS PAID, so those bottles cannot be sold to
-- somebody else." Until now the dashboard's stock went down only when the owner pressed Take (drafts/76).
--
-- What it adds (one function; no table, no column, no schedule):
--   * _he_paid_order_stock(order id), called by save_shopify_order (drafts/78) after every Shopify order it
--     saves. If the order is PAID (status "paid", or "partially_refunded": paid, part of it refunded) it takes
--     the bottles still to ship off "available", with the very same record as the owner's Take button
--     (drafts/76: order_stock_moves, unique per order line, and one inventory_adjustments row per line).
--     So the same units can never be taken twice: not by a repeated or overlapping import, not by the owner
--     pressing Take as well, not when the order later ships (shipping never moves stock).
--   * all or nothing per order, never raising: an unknown SKU or too few bottles takes NOTHING, the order is
--     still saved, and the answer names why; the order stays on Orders → Stock per order as "Not taken off
--     stock yet" for the owner. The next import of that order tries again.
-- What it does NOT do (each is an open owner decision, never invented here):
--   * it never gives bottles back: a refund or a cancellation after payment changes no stock by itself
--     (the owner's Give back button, or Returns, as today);
--   * orders "pending", "authorized" (payment held, not captured) and "partially_paid" are not taken
--     (open question S1 in the decision page);
--   * Shopify's own stock count is not touched (this program only reads Shopify).
-- Who: only the database's own service key (the order program) can run it; nobody signed in, no visitor.
-- It runs with the caller's own rights (security invoker, like every function here). drafts/76 let the service
-- key only READ the stock-move record; this step lets it ADD a move too (never change or delete one), which is
-- all an automatic take needs. It checks the order's own saved status itself, never the caller's word.
-- Depends on drafts/76 (stock per order) and drafts/78 (Shopify orders): stops, changing nothing, without them.
-- Safe to run twice.

begin;
select pg_advisory_xact_lock(hashtext('health_endeavors_paid_order_stock_install'));

do $pre$
declare
  missing text[] := '{}';
begin
  if to_regclass('public.order_stock_moves') is null or to_regprocedure('public._he_order_stock(uuid, text)') is null then
    missing := missing || 'drafts/76 (stock per order)'::text;
  end if;
  if to_regprocedure('public.save_shopify_order(jsonb)') is null
     or not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'orders' and column_name = 'external_updated_at') then
    missing := missing || 'drafts/78 of Nov 29 (Shopify orders, with the "last changed" time)'::text;
  end if;
  if not exists (select 1 from pg_roles where rolname = 'service_role') then
    missing := missing || 'the role service_role (the database''s own service key)'::text;
  elsif not has_table_privilege('service_role', 'public.inventory', 'SELECT, INSERT, UPDATE')
        or not has_table_privilege('service_role', 'public.inventory_adjustments', 'INSERT')
        or not has_table_privilege('service_role', 'public.products', 'SELECT') then
    missing := missing || 'the service key''s right to read products, change stock and add stock history (Supabase gives it by default)'::text;
  end if;
  if not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'inventory_adjustments' and column_name = 'adjusted_by' and is_nullable = 'YES') then
    missing := missing || 'inventory_adjustments.adjusted_by that may be empty (an automatic move has no person)'::text;
  end if;
  if array_length(missing, 1) > 0 then
    raise exception 'Install stopped, nothing was changed. Missing first: %', array_to_string(missing, '; ')
      using errcode = '42P01', hint = 'Install drafts/76 and drafts/78 first. Send this message to the session.';
  end if;
end $pre$;

create or replace function public._he_paid_order_stock(p_order_id uuid)
returns jsonb
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
declare
  v_number text;
  v_status text;
  v_unmatched text;
  v_short text[] := '{}';
  v_done integer := 0;
  v_skipped integer := 0;
  v_avail integer;
  v_new uuid;
  r record;
begin
  -- the same per-order lock as the Take button (drafts/76) and the Shopify save (drafts/78)
  perform pg_advisory_xact_lock(hashtext('health_endeavors_order_stock:' || p_order_id::text));
  select coalesce(o.order_number, o.id::text), lower(coalesce(o.status, '')) into v_number, v_status
    from orders o where o.id = p_order_id and o.deleted_at is null;
  if not found then
    return jsonb_build_object('stock', 'no_order');
  end if;
  -- PAID: the owner's rule. Anything else (pending, authorized, partially_paid, refunded, voided, expired,
  -- cancelled) takes nothing here.
  if v_status not in ('paid', 'partially_refunded') then
    return jsonb_build_object('stock', 'not_paid', 'status', v_status);
  end if;
  if not exists (select 1 from order_items oi where oi.order_id = p_order_id and oi.quantity > 0
                  and not exists (select 1 from order_stock_moves m where m.order_item_id = oi.id and m.kind = 'take')) then
    return jsonb_build_object('stock', 'already_taken');
  end if;
  select string_agg(coalesce(nullif(oi.sku, ''), '(no SKU)'), ', ' order by oi.id) into v_unmatched
    from order_items oi
   where oi.order_id = p_order_id and oi.quantity > 0
     and not exists (select 1 from products p where oi.sku is not null and lower(p.sku) = lower(oi.sku));
  if v_unmatched is not null then
    return jsonb_build_object('stock', 'unmatched_sku', 'detail', v_unmatched);
  end if;

  begin   -- all or nothing: a short line undoes every move of this order (and only this order's moves)
    for r in
      select oi.id as item_id, oi.sku, p.id as product_id, oi.quantity as qty
        from order_items oi
        join products p on lower(p.sku) = lower(oi.sku)
       where oi.order_id = p_order_id and oi.quantity > 0
       order by p.id, oi.id   -- the same lock order as drafts/76, so two orders never wait for each other forever
    loop
      insert into order_stock_moves (order_id, order_item_id, product_id, quantity, kind, moved_by)
      values (p_order_id, r.item_id, r.product_id, r.qty, 'take', null)
      on conflict on constraint order_stock_moves_once do nothing
      returning id into v_new;
      if v_new is null then
        v_skipped := v_skipped + 1;   -- this line was already taken (the owner's Take, or an earlier import)
        continue;
      end if;
      v_new := null;
      perform 1 from products where id = r.product_id for key share;
      insert into inventory (product_id) values (r.product_id) on conflict (product_id) do nothing;
      select available into v_avail from inventory where product_id = r.product_id for update;
      if v_avail - r.qty < 0 then
        v_short := v_short || (r.sku || ': needs ' || r.qty || ', has ' || v_avail);
        continue;
      end if;
      update inventory set available = available - r.qty, updated_at = now(), updated_by = null where product_id = r.product_id;
      insert into inventory_adjustments (product_id, bucket, change_amount, reason, adjusted_by)
      values (r.product_id, 'available', -r.qty, 'Order ' || v_number || ': taken off stock when paid (automatic)', null);
      v_done := v_done + 1;
    end loop;
    if array_length(v_short, 1) > 0 then
      raise exception using errcode = 'P0001', message = 'short';
    end if;
  exception when sqlstate 'P0001' then
    return jsonb_build_object('stock', 'not_enough', 'detail', array_to_string(v_short, '; '));
  end;
  return jsonb_build_object('stock', 'taken', 'lines_changed', v_done, 'lines_already_done', v_skipped);
end $$;

comment on function public._he_paid_order_stock(uuid) is 'Health Endeavors drafts/80: stock taken off when a Shopify order is paid';

-- Only the order program (the service key) runs it; visitors and signed-in people are named (FIX 3 rule).
-- Supabase gives every new function to the service key by itself (as for save_shopify_order, drafts/78), so no
-- execute right is granted here; the check below makes sure of it, and undoes the whole step if not.
revoke all on function public._he_paid_order_stock(uuid) from public, anon, authenticated;
-- The service key may now ADD a stock move (an automatic take); it still may never change or delete one.
grant insert on public.order_stock_moves to service_role;

do $post$
begin
  if has_function_privilege('anon', 'public._he_paid_order_stock(uuid)', 'execute')
     or has_function_privilege('authenticated', 'public._he_paid_order_stock(uuid)', 'execute')
     or not has_function_privilege('service_role', 'public._he_paid_order_stock(uuid)', 'execute')
     or not has_table_privilege('service_role', 'public.order_stock_moves', 'INSERT')
     or has_table_privilege('service_role', 'public.order_stock_moves', 'UPDATE')
     or has_table_privilege('service_role', 'public.order_stock_moves', 'DELETE')
     or not has_table_privilege('service_role', 'public.inventory', 'SELECT, INSERT, UPDATE')
     or not has_table_privilege('service_role', 'public.inventory_adjustments', 'INSERT') then
    raise exception 'Install stopped, nothing was changed: the rights on _he_paid_order_stock are not as written.' using errcode = '42501';
  end if;
end $post$;

commit;
