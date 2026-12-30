-- DRAFT (2026-12-29). NOT INSTALLED. PRODUCTION CHANGE: needs the owner's written approval. DO NOT RUN until then.
-- @@ metadata (generated from docs/ops/sql/MANIFEST.json by `npm run sql:headers`; do not edit by hand) @@
-- @migration:   84   (PRODUCTION-CHANGE-DRAFT, step A hand-typed Shopify copy is found by its DISPLAYED order number and follows Shopify's status; any disagreement or ambiguity goes to review and writes nothing)
-- @environment: production only after the owner's written approval; tested on the local throwaway database
-- @depends-on:  78
-- @risk:        MEDIUM
-- @precheck:    stops, changing nothing, if drafts/78's save_shopify_order is not installed, if orders.source or orders.external_updated_at is missing, or if the installed function is not exactly the text of drafts/78 (md5 fingerprint) or of this file
-- @effect:      replaces the ONE function save_shopify_order(jsonb) with drafts/78's text plus a few lines: a live hand-typed copy (source manual, channel shopify) whose external_order_id equals the digits Shopify DISPLAYS (#1042 -> 1042; never the internal id) is linked (its external_order_id becomes Shopify's gid) ONLY if exactly one copy, a plain #digits name, no other order with that displayed name, and the same currency, total (to the cent), date (within 2 days) and lines (products and quantities); any disagreement returns skipped needs_review with the reasons and writes nothing (no link, no new order, no stock); a linked copy then follows Shopify's STATUS only; its customer, lines, totals, notes and number are never changed; a deleted copy is never brought back; no table, column, index, schedule, switch or right changes; a refund or cancellation never gives bottles back
-- @postcheck:   local-test/manual_copy_follows_shopify_test.sh passes on a throwaway copy; in production: the function's comment starts 'Health Endeavors drafts/84', the service key can run it, visitors and signed-in people cannot
-- @rollback:    drafts/85
-- @@ end metadata @@
-- Rollback: 85_DRAFT_rollback_manual_copy_follows_shopify.sql.
-- Tested only on the local throwaway database (local-test/manual_copy_follows_shopify_test.sh).
--
-- Why: the manual page can save a Shopify sale typed by hand (sale type "Shopify (by hand)", its Shopify order number in
-- the Shopify-id column). Today the order program (drafts/78) cannot recognise such a copy, because it compares that
-- number with the LONG INTERNAL id at the end of Shopify's order id, and Shopify's displayed order number (#1042) and its
-- internal id (for example 5832004913157) are two different things. So an imported order and its hand-typed copy would
-- both be saved (two orders, revenue twice, bottles taken twice). And even a recognised copy was skipped for ever, so a
-- later payment, cancellation or refund in Shopify never reached it.
--
-- What it changes (ONE function; no table, column, index, schedule, switch or permission):
--   * save_shopify_order(jsonb) is replaced by the same function plus a few lines (everything else is byte for byte as in
--     drafts/78; rollback 85 puts drafts/78's text back):
--     1. a hand-typed copy is found by the order number Shopify DISPLAYS ("#1042" -> 1042, plain digits only), never by the
--        internal id;
--     2. it is linked ONLY if the copy and the Shopify order agree: exactly one live copy; a plain "#digits" name; no other
--        saved order already carrying that displayed name under another Shopify id (displayed numbers are unique per store
--        only); the same currency; the same total (to the cent); an order date within 2 days; the same products and
--        quantities on the lines. A link makes the copy's external_order_id Shopify's gid (remembered; a second Shopify order
--        with the same displayed number can never take it too);
--     3. ANY disagreement or ambiguity (two copies, a store prefix or suffix on the name, a used displayed number, a different
--        currency, total, date or lines) writes NOTHING: no link, no new order, no stock, and the answer is skipped =
--        'needs_review' with the reasons, so the run report can name it for a person (it is reported again at every run until
--        resolved). A copy deleted on the dashboard is never brought back;
--     4. a linked copy follows Shopify's STATUS only (pending -> paid, cancelled, refunded, partially refunded). Its customer,
--        lines, totals, order number, notes and who entered it are never touched; a different Shopify total after the link is
--        only reported ("total_differs");
--     5. the old comparison with the internal id no longer looks at hand-typed copies.
--   * stock: unchanged rules. A copy that becomes PAID goes through the same once-only step as every Shopify order
--     (drafts/80, if installed): bottles already taken (the owner's Take) are never taken again. A cancellation or refund
--     NEVER puts bottles back by itself (the owner's Give back after a physical check, or Returns, as today); a refund or a
--     cancellation is no evidence that bottles came back.
--   * resolving a review is a person's decision (not built): see docs/ops/FIRST_MONTH_MANUAL_COPY_FIX_2026-12-29.md.
-- Safe to run twice. Only the database's own service key can call the function (unchanged).

begin;
select pg_advisory_xact_lock(hashtext('health_endeavors_shopify_orders_install'));

do $pre$
declare
  v_def text;
  v_cmt text;
begin
  if to_regprocedure('public.save_shopify_order(jsonb)') is null then
    raise exception 'Install stopped, nothing was changed: drafts/78 (save_shopify_order) is not installed.' using errcode = '42883';
  end if;
  if not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'orders' and column_name = 'source')
     or not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'orders' and column_name = 'external_updated_at') then
    raise exception 'Install stopped, nothing was changed: orders.source or orders.external_updated_at is missing (drafts/78 not complete).' using errcode = '42P01';
  end if;
  select prosrc, obj_description(p.oid, 'pg_proc') into v_def, v_cmt from pg_proc p where p.oid = 'public.save_shopify_order(jsonb)'::regprocedure;
  -- only replace the text that drafts/78 wrote (or this file's own, when run twice): never a version somebody changed
  if md5(v_def) <> '2fadd0f36ef5eca6e036fe91be1d7f1d' and coalesce(v_cmt, '') not like 'Health Endeavors drafts/84%' then
    raise exception 'Install stopped, nothing was changed: the installed save_shopify_order is not the text of drafts/78 (fingerprint %). Send this message to the session.', md5(v_def) using errcode = '42P17';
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
  v_src text;                    -- drafts/84: where the saved order came from ('manual' = typed by hand on the manual page)
  v_disp text;                   -- drafts/84: the order number Shopify DISPLAYS (digits after #), never its long internal id
  v_n integer;
  v_copy uuid;
  v_copy_deleted timestamptz;
  v_linked boolean := false;
  v_total_differs boolean := false;
  v_reasons text[] := '{}';       -- drafts/84: why a hand-typed copy and this Shopify order cannot be linked safely
  v_c_cur text;
  v_c_total numeric;
  v_c_placed timestamptz;
  v_copy_lines jsonb;
  v_shop_lines jsonb;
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

  select id, deleted_at, external_updated_at, source into v_id, v_deleted, v_saved_stamp, v_src from orders where channel = 'shopify' and external_order_id = v_ext for update;
  if v_id is not null and v_deleted is not null then
    return jsonb_build_object('order', p_order ->> 'order_number', 'skipped', 'deleted_on_the_dashboard');
  end if;
  -- an OLDER snapshot than the one saved (a run that read Shopify earlier and finished later): leave the order and its
  -- lines exactly as they are. The same time again is a plain repeat and changes nothing below.
  if v_id is not null and v_saved_stamp is not null and v_stamp < v_saved_stamp then
    return jsonb_build_object('order', p_order ->> 'order_number', 'skipped', 'older_than_saved');
  end if;
  -- drafts/84: a copy typed by hand on the manual page (sale type "Shopify (by hand)") keeps the order number Shopify
  -- DISPLAYS (the digits after #, e.g. 1042) in external_order_id. That is NOT Shopify's long internal id (the digits at the
  -- end of the gid), and the two are never compared with each other. A live hand-typed copy is linked to this Shopify order
  -- only when ALL of these hold; otherwise NOTHING is written (no link, no new order, no stock) and the answer says
  -- skipped = 'needs_review' with the reasons, for a person to look at:
  --   * exactly one live copy has that displayed number (two copies: two_copies);
  --   * the name is plain "#digits" (a store prefix or suffix: order_name_not_plain_digits);
  --   * no other saved order already carries that displayed name under another Shopify id (displayed numbers are only
  --     unique within ONE store: displayed_number_already_used);
  --   * the copy and the Shopify order agree on currency, on total (to the cent), on the order date (within 2 days) and on
  --     the lines (the same products, the same quantities): currency_differs, total_differs, date_differs, lines_differ.
  -- A linked copy's external_order_id becomes the gid (the link is remembered; a second Shopify order with the same displayed
  -- number can never take it too) and only its status follows Shopify below.
  if v_id is null then
    v_disp := substring(p_order ->> 'order_number' from '^#([0-9]{3,20})$');
    if v_disp is not null then
      perform pg_advisory_xact_lock(hashtext('health_endeavors_shopify_manual_copy:' || v_disp));
      select count(*), (array_agg(id order by created_at, id))[1], (array_agg(deleted_at order by created_at, id))[1]
        into v_n, v_copy, v_copy_deleted
        from orders where channel = 'shopify' and source = 'manual' and external_order_id = v_disp;
      if v_n > 1 then
        return jsonb_build_object('order', p_order ->> 'order_number', 'skipped', 'needs_review', 'reasons', jsonb_build_array('two_copies'), 'copies', v_n);
      elsif v_n = 1 then
        if v_copy_deleted is not null then
          return jsonb_build_object('order', p_order ->> 'order_number', 'skipped', 'deleted_on_the_dashboard');
        end if;
        select currency, total, placed_at into v_c_cur, v_c_total, v_c_placed from orders where id = v_copy;
        if v_c_cur is distinct from coalesce(p_order ->> 'currency', 'USD') then v_reasons := v_reasons || 'currency_differs'::text; end if;
        if v_c_total is null or abs(v_c_total - (p_order ->> 'total')::numeric) > 0.01 then v_reasons := v_reasons || 'total_differs'::text; end if;
        if v_c_placed is null or abs(extract(epoch from (v_c_placed - (p_order ->> 'placed_at')::timestamptz))) > 172800 then v_reasons := v_reasons || 'date_differs'::text; end if;
        select coalesce(jsonb_object_agg(k, q), '{}'::jsonb) into v_copy_lines from (
          select lower(coalesce(nullif(btrim(sku), ''), '(no SKU)')) k, sum(quantity) q from order_items where order_id = v_copy and quantity > 0 group by 1) t;
        select coalesce(jsonb_object_agg(k, q), '{}'::jsonb) into v_shop_lines from (
          select lower(coalesce(nullif(btrim(x ->> 'sku'), ''), '(no SKU)')) k, sum((x ->> 'quantity')::integer) q
            from jsonb_array_elements(p_order -> 'lines') x where (x ->> 'quantity')::integer > 0 group by 1) t;
        if v_copy_lines is distinct from v_shop_lines then v_reasons := v_reasons || 'lines_differ'::text; end if;
        if exists (select 1 from orders o where o.channel = 'shopify' and o.id <> v_copy
                      and o.order_number = left(p_order ->> 'order_number', 40) and o.external_order_id is distinct from v_ext) then
          v_reasons := v_reasons || 'displayed_number_already_used'::text;
        end if;
        if array_length(v_reasons, 1) > 0 then
          return jsonb_build_object('order', p_order ->> 'order_number', 'skipped', 'needs_review', 'reasons', to_jsonb(v_reasons),
                                    'copy', (select order_number from orders where id = v_copy));
        end if;
        update orders set external_order_id = v_ext where id = v_copy and external_order_id = v_disp and source = 'manual';
        if found then
          v_id := v_copy; v_src := 'manual'; v_saved_stamp := null; v_linked := true;
        end if;
      end if;
    elsif exists (select 1 from orders o
                   where o.channel = 'shopify' and o.source = 'manual' and coalesce(o.external_order_id, '') ~ '^[0-9]{3,20}$'
                     and (p_order ->> 'order_number') ~ ('[^0-9]' || o.external_order_id || '[^0-9]*$|^' || o.external_order_id || '[^0-9]')) then
      return jsonb_build_object('order', p_order ->> 'order_number', 'skipped', 'needs_review', 'reasons', jsonb_build_array('order_name_not_plain_digits'));
    end if;
  end if;
  -- Another import (path A) may have saved this order already, under Shopify's plain number or the order
  -- name instead of the long id. Never write it a second time (its lines too), even if it was deleted:
  -- that row stays as the other import left it, and the run report names it.
  -- (drafts/84: hand-typed copies hold the DISPLAYED number, so they are left out of the comparison with the internal id.)
  if v_id is null and exists (
       select 1 from orders o
        where o.channel = 'shopify' and coalesce(o.external_order_id, '') !~ '^gid://'
          and (o.source is distinct from 'manual' and o.external_order_id = substring(v_ext from '([0-9]+)$')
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
  elsif v_src = 'manual' then
    -- drafts/84: a hand-typed copy follows Shopify's STATUS only (paid, cancelled, refunded...). Its customer, lines, totals,
    -- notes, order number and who entered it stay exactly as typed; a different Shopify total is only reported.
    update orders set status = v_status, external_updated_at = v_stamp, updated_at = now()
     where id = v_id and (status, external_updated_at) is distinct from (v_status, v_stamp);
    select total is distinct from (p_order ->> 'total')::numeric into v_total_differs from orders where id = v_id;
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

  for v_line in select * from jsonb_array_elements(case when v_src = 'manual' then '[]'::jsonb else p_order -> 'lines' end)   -- drafts/84: a hand-typed copy keeps its own lines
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
                            'lines_added', v_added, 'lines_changed', v_changed, 'lines_held', to_jsonb(v_held), 'stock', v_stock)
         || case when v_src = 'manual' then jsonb_build_object('manual_copy', true, 'linked_now', v_linked, 'total_differs', v_total_differs) else '{}'::jsonb end;
end $$;

comment on function public.save_shopify_order(jsonb) is 'Health Endeavors drafts/84: Shopify orders; a hand-typed copy follows Shopify status';
revoke all on function public.save_shopify_order(jsonb) from public, anon, authenticated;

do $post$
begin
  if not has_function_privilege('service_role', 'public.save_shopify_order(jsonb)', 'execute') then
    raise exception 'Install stopped, nothing was changed: the service key would not be allowed to run save_shopify_order.' using errcode = '42501';
  end if;
  if has_function_privilege('anon', 'public.save_shopify_order(jsonb)', 'execute')
     or has_function_privilege('authenticated', 'public.save_shopify_order(jsonb)', 'execute') then
    raise exception 'Install stopped, nothing was changed: visitors or signed-in people could still run save_shopify_order.' using errcode = '42501';
  end if;
end $post$;

commit;
