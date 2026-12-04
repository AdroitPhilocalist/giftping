-- Supabase SQL Editor dry run: runs the migration inside one transaction, then rolls it back.
-- A successful result means the statements ran against this schema; it does not publish any changes.
-- This temporarily locks and updates product rows until the final ROLLBACK.
BEGIN;

-- Vendor prices are private; product and variant rows are publicly readable.
create table public.product_vendor_prices (
  product_id uuid primary key references public.products(id) on delete cascade,
  unit_amount numeric(10,2) not null check (unit_amount > 0),
  updated_at timestamptz not null default now()
);
create table public.variant_vendor_prices (
  variant_id uuid primary key references public.product_variants(id) on delete cascade,
  adjustment numeric(10,2) not null default 0,
  updated_at timestamptz not null default now()
);
alter table public.product_vendor_prices enable row level security;
alter table public.variant_vendor_prices enable row level security;
create policy product_vendor_prices_read on public.product_vendor_prices for select
  using (public.owns_product(product_id) or public.is_admin());
create policy product_vendor_prices_insert on public.product_vendor_prices for insert
  with check (public.owns_product(product_id) or public.is_admin());
create policy product_vendor_prices_update on public.product_vendor_prices for update
  using (public.owns_product(product_id) or public.is_admin())
  with check (public.owns_product(product_id) or public.is_admin());
create policy variant_vendor_prices_read on public.variant_vendor_prices for select using (
  public.is_admin() or exists (select 1 from public.product_variants v where v.id = variant_id and public.owns_product(v.product_id))
);
create policy variant_vendor_prices_insert on public.variant_vendor_prices for insert with check (
  public.is_admin() or exists (select 1 from public.product_variants v where v.id = variant_id and public.owns_product(v.product_id))
);
create policy variant_vendor_prices_update on public.variant_vendor_prices for update using (
  public.is_admin() or exists (select 1 from public.product_variants v where v.id = variant_id and public.owns_product(v.product_id))
) with check (
  public.is_admin() or exists (select 1 from public.product_variants v where v.id = variant_id and public.owns_product(v.product_id))
);
revoke all on public.product_vendor_prices, public.variant_vendor_prices from anon;
revoke delete on public.product_vendor_prices, public.variant_vendor_prices from authenticated;
create trigger product_vendor_prices_updated_at before update on public.product_vendor_prices
  for each row execute function public.set_updated_at();
create trigger variant_vendor_prices_updated_at before update on public.variant_vendor_prices
  for each row execute function public.set_updated_at();

-- Keep past products and orders intact. Listings without a newly agreed amount must
-- not be purchasable until both parties have supplied prices and an admin approves.
alter table public.products add column legacy_pricing boolean not null default false;
update public.products set legacy_pricing = true;
update public.products set status = 'inactive' where status in ('active', 'approved');

-- Archived legacy listings do not consume the new catalogue allowance. The
-- existing per-vendor lock still serialises ordinary inserts and CSV imports.
create or replace function public.enforce_vendor_product_limit() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_limit integer; v_count integer;
begin
  select product_limit into v_limit from public.vendors where id = new.vendor_id for update;
  if not found then raise exception 'VENDOR_NOT_FOUND'; end if;
  select count(*) into v_count from public.products where vendor_id = new.vendor_id and not legacy_pricing;
  if v_count >= v_limit then raise exception 'VENDOR_PRODUCT_LIMIT:%', v_limit using errcode = 'P0001'; end if;
  return new;
end $$;

-- Sales created before this migration retain their original commission accounting.
alter table public.order_item_financials add column pricing_model text not null default 'commission'
  check (pricing_model in ('commission', 'fixed'));

-- Retail prices are controlled by GiftPing even when a vendor talks directly to PostgREST.
create function public.guard_retail_prices() returns trigger language plpgsql set search_path = public as $$
begin
  if public.is_admin() or public.is_service_role() then return new; end if;
  if tg_op = 'INSERT' then
    if new.base_price <> 0 or new.sale_price is not null then raise exception 'RETAIL_PRICE_ADMIN_ONLY'; end if;
    if new.legacy_pricing then raise exception 'LEGACY_STATUS_SYSTEM_ONLY'; end if;
  elsif new.base_price is distinct from old.base_price or new.sale_price is distinct from old.sale_price then
    raise exception 'RETAIL_PRICE_ADMIN_ONLY';
  end if;
  if tg_op = 'UPDATE' and new.legacy_pricing is distinct from old.legacy_pricing
     and current_setting('giftping.convert_legacy', true) is distinct from 'yes' then
    raise exception 'LEGACY_STATUS_SYSTEM_ONLY';
  end if;
  if tg_op = 'UPDATE' and old.status in ('active', 'approved') and new.status = old.status then
    new.status := 'pending';
  end if;
  return new;
end $$;
create trigger guard_retail_prices before insert or update on public.products
  for each row execute function public.guard_retail_prices();

create function public.guard_variant_retail_price() returns trigger language plpgsql set search_path = public as $$
begin
  if public.is_admin() or public.is_service_role() then return new; end if;
  if (tg_op = 'INSERT' and new.price_adjustment <> 0) or
     (tg_op = 'UPDATE' and new.price_adjustment is distinct from old.price_adjustment) then
    raise exception 'RETAIL_PRICE_ADMIN_ONLY';
  end if;
  return new;
end $$;
create trigger guard_variant_retail_price before insert or update on public.product_variants
  for each row execute function public.guard_variant_retail_price();

create function public.review_variant_change() returns trigger language plpgsql security definer set search_path = public as $$
declare v_product_id uuid;
begin
  if public.is_admin() or public.is_service_role() then return coalesce(new, old); end if;
  v_product_id := case when tg_op = 'DELETE' then old.product_id else new.product_id end;
  perform 1 from public.products where id = v_product_id for update;
  update public.products set status = 'pending' where id = v_product_id and status in ('active', 'approved');
  return coalesce(new, old);
end $$;
create trigger review_variant_change before insert or update or delete on public.product_variants
  for each row execute function public.review_variant_change();

-- Changing a vendor's amount takes the listing offline atomically, including direct API writes.
create function public.review_vendor_price_change() returns trigger language plpgsql security definer set search_path = public as $$
declare v_product_id uuid; v_vendor_id uuid; v_legacy boolean; v_limit integer; v_count integer;
begin
  if tg_table_name = 'product_vendor_prices' then
    if tg_op = 'UPDATE' and new.product_id is distinct from old.product_id then raise exception 'PRODUCT_IMMUTABLE'; end if;
    if tg_op = 'UPDATE' and new.unit_amount is not distinct from old.unit_amount then return new; end if;
    v_product_id := new.product_id;
  else
    if tg_op = 'UPDATE' and new.variant_id is distinct from old.variant_id then raise exception 'VARIANT_IMMUTABLE'; end if;
    if tg_op = 'UPDATE' and new.adjustment is not distinct from old.adjustment then return new; end if;
    select product_id into v_product_id from public.product_variants where id = new.variant_id;
  end if;
  select vendor_id, legacy_pricing into v_vendor_id, v_legacy from public.products where id = v_product_id for update;
  if tg_table_name = 'product_vendor_prices' and v_legacy then
    select product_limit into v_limit from public.vendors where id = v_vendor_id for update;
    select count(*) into v_count from public.products where vendor_id = v_vendor_id and not legacy_pricing;
    if v_count >= v_limit then raise exception 'VENDOR_PRODUCT_LIMIT:%', v_limit using errcode = 'P0001'; end if;
    perform set_config('giftping.convert_legacy', 'yes', true);
    update public.products set legacy_pricing = false where id = v_product_id;
    perform set_config('giftping.convert_legacy', '', true);
  end if;
  update public.products set status = 'pending' where id = v_product_id and status in ('active', 'approved');
  return new;
end $$;
create trigger review_product_vendor_price before insert or update on public.product_vendor_prices
  for each row execute function public.review_vendor_price_change();
create trigger review_variant_vendor_price before insert or update on public.variant_vendor_prices
  for each row execute function public.review_vendor_price_change();

create function public.require_fixed_price_approval() returns trigger language plpgsql set search_path = public as $$
begin
  if new.status in ('active', 'approved') and new.status is distinct from old.status
     and current_setting('giftping.fixed_price_approval', true) is distinct from 'yes' then
    raise exception 'USE_FIXED_PRICE_APPROVAL';
  end if;
  return new;
end $$;
create trigger require_fixed_price_approval before update on public.products
  for each row execute function public.require_fixed_price_approval();

-- The administrator approves the complete set of retail prices in one transaction.
create function public.approve_fixed_price_product(p_product_id uuid, p_mrp numeric, p_selling numeric, p_expected_cost numeric, p_variants jsonb)
returns void language plpgsql security definer set search_path = public as $$
declare v_cost numeric; v_row record; v_count integer; v_min_retail numeric; v_min_vendor numeric;
begin
  if not public.is_admin() then raise exception 'ADMIN_REQUIRED'; end if;
  perform 1 from public.products where id = p_product_id and status in ('pending', 'active') for update;
  if not found then raise exception 'PRODUCT_NOT_PENDING'; end if;
  select unit_amount into v_cost from public.product_vendor_prices where product_id = p_product_id;
  if v_cost is null then raise exception 'VENDOR_PRICE_REQUIRED'; end if;
  if p_expected_cost is distinct from v_cost then raise exception 'VENDOR_PRICE_CHANGED'; end if;
  if p_mrp <= 0 or p_selling <= 0 or p_selling > p_mrp or p_mrp > 99999999 then raise exception 'INVALID_RETAIL_PRICE'; end if;
  if jsonb_typeof(p_variants) <> 'array' then raise exception 'INVALID_VARIANTS'; end if;
  select count(*) into v_count from public.product_variants where product_id = p_product_id and is_active;
  if jsonb_array_length(p_variants) <> v_count then raise exception 'VARIANT_PRICES_REQUIRED'; end if;
  for v_row in select * from jsonb_to_recordset(p_variants) as x(id uuid, adjustment numeric, vendor_adjustment numeric) loop
    if v_row.adjustment is null or abs(v_row.adjustment) > 100000 then raise exception 'INVALID_VARIANT_PRICE'; end if;
    update public.product_variants set price_adjustment = v_row.adjustment
      where id = v_row.id and product_id = p_product_id and is_active
        and exists (select 1 from public.variant_vendor_prices p where p.variant_id = v_row.id and p.adjustment = v_row.vendor_adjustment);
    if not found then raise exception 'VARIANT_PRICE_MISSING'; end if;
  end loop;
  if (select count(distinct x.id) from jsonb_to_recordset(p_variants) as x(id uuid)) <> v_count then
    raise exception 'DUPLICATE_VARIANT';
  end if;
  select coalesce(sum(least(0, t.retail)), 0), coalesce(sum(least(0, t.vendor)), 0)
    into v_min_retail, v_min_vendor from (
      select lower(trim(v.name)), min(v.price_adjustment) retail, min(c.adjustment) vendor
      from public.product_variants v join public.variant_vendor_prices c on c.variant_id = v.id
      where v.product_id = p_product_id and v.is_active group by lower(trim(v.name))
    ) t;
  if p_selling + v_min_retail <= 0 or v_cost + v_min_vendor <= 0 then raise exception 'INVALID_VARIANT_PRICE'; end if;
  perform set_config('giftping.fixed_price_approval', 'yes', true);
  update public.products set base_price = p_mrp, sale_price = case when p_selling < p_mrp then p_selling else null end,
    status = 'active', approved_at = now(), rejection_reason = null where id = p_product_id;
end $$;
revoke all on function public.approve_fixed_price_product(uuid, numeric, numeric, numeric, jsonb) from public, anon;
grant execute on function public.approve_fixed_price_product(uuid, numeric, numeric, numeric, jsonb) to authenticated;

-- Recheck the agreed amount and retail price under the same product lock as order
-- creation. A price change after quote generation must never create a stale payout.
create function public.snapshot_fixed_vendor_price() returns trigger language plpgsql security definer set search_path = public as $$
declare it public.order_items%rowtype; v_cost numeric; v_retail numeric; v_variant uuid; v_adjustment numeric; v_retail_adjustment numeric;
begin
  select * into it from public.order_items where id = new.order_item_id;
  select coalesce(p.sale_price, p.base_price), c.unit_amount into v_retail, v_cost
    from public.products p join public.product_vendor_prices c on c.product_id = p.id
    where p.id = it.product_id and p.status = 'active' for share of p;
  if v_cost is null then raise exception 'PRICE_CHANGED'; end if;
  foreach v_variant in array it.variant_ids loop
    select c.adjustment, v.price_adjustment into v_adjustment, v_retail_adjustment
      from public.product_variants v join public.variant_vendor_prices c on c.variant_id = v.id
      where v.id = v_variant and v.product_id = it.product_id and v.is_active;
    if not found then raise exception 'PRICE_CHANGED'; end if;
    v_cost := v_cost + v_adjustment;
    v_retail := v_retail + v_retail_adjustment;
  end loop;
  if v_cost <= 0 or round(v_cost * it.quantity, 2) <> new.vendor_payout
     or round(greatest(0, v_retail) * it.quantity, 2) <> it.total_price
     or new.commission_amount <> it.total_price - it.discount_amount - new.vendor_payout
     or new.vendor_funded_discount <> 0 then
    raise exception 'PRICE_CHANGED';
  end if;
  new.pricing_model := 'fixed';
  return new;
end $$;
create trigger snapshot_fixed_vendor_price before insert on public.order_item_financials
  for each row execute function public.snapshot_fixed_vendor_price();

-- New-model items are returned as a complete order line and refunded in full.
-- Legacy commission orders keep their original refund rules.
create function public.require_full_fixed_return() returns trigger language plpgsql security definer set search_path = public as $$
declare it public.order_items%rowtype; v_model text;
begin
  select * into it from public.order_items where id = new.order_item_id;
  select pricing_model into v_model from public.order_item_financials where order_item_id = it.id;
  if v_model = 'fixed' and (new.quantity <> it.quantity or it.returned_quantity <> 0 or it.refunded_amount <> 0) then
    raise exception 'FULL_RETURN_REQUIRED';
  end if;
  return new;
end $$;
create trigger require_full_fixed_return before insert on public.return_requests
  for each row execute function public.require_full_fixed_return();

create function public.require_full_fixed_refund() returns trigger language plpgsql security definer set search_path = public as $$
declare it public.order_items%rowtype; v_model text;
begin
  select * into it from public.order_items where id = new.order_item_id;
  select pricing_model into v_model from public.order_item_financials where order_item_id = it.id;
  if v_model = 'fixed' and (new.amount <> it.total_price - it.discount_amount or new.returned_quantity <> it.quantity
    or it.returned_quantity <> 0 or it.refunded_amount <> 0 or new.return_request_id is null
    or not exists (select 1 from public.return_requests r where r.id = new.return_request_id and r.order_item_id = it.id and r.status = 'approved' and r.quantity = it.quantity)) then
    raise exception 'FULL_RETURN_REQUIRED';
  end if;
  return new;
end $$;
create trigger require_full_fixed_refund before insert on public.refunds
  for each row execute function public.require_full_fixed_refund();

-- Import vendor amounts privately and leave retail pricing to GiftPing.
create or replace function public.import_vendor_products(p_vendor_id uuid, p_file_hash text, p_products jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  e jsonb;
  v jsonb;
  v_id uuid;
  v_count integer;
  v_limit integer;
  v_existing integer;
  v_inserted uuid;
  v_variant_id uuid;
begin
  select product_limit into v_limit from public.vendors where id = p_vendor_id and status = 'approved' for update;
  if not found then
    return jsonb_build_object('result', 'vendor_not_approved');
  end if;
  if jsonb_typeof(p_products) <> 'array' or jsonb_array_length(p_products) not between 1 and 200 then
    return jsonb_build_object('result', 'bad_size');
  end if;
  v_count := jsonb_array_length(p_products);

  select count(*) into v_existing from public.products where vendor_id = p_vendor_id and not legacy_pricing;
  if v_existing + v_count > v_limit then
    return jsonb_build_object('result', 'product_limit', 'limit', v_limit, 'existing', v_existing);
  end if;

  insert into public.product_imports (vendor_id, file_hash, product_count)
  values (p_vendor_id, p_file_hash, v_count)
  on conflict (vendor_id, file_hash) do nothing
  returning id into v_inserted;
  if v_inserted is null then
    return jsonb_build_object('result', 'already_imported');
  end if;

  for e in select * from jsonb_array_elements(p_products) loop
    begin
      insert into public.products (
        vendor_id, category_id, name, slug, short_description, description, base_price, sale_price, sku, stock_quantity, weight_grams,
        gst_rate, hsn_code, tags, occasion_tags, recipient_tags, status, is_in_house
      ) values (
        p_vendor_id, (e->>'category_id')::uuid, e->>'name', e->>'slug', nullif(e->>'short_description', ''), nullif(e->>'description', ''),
        0, null, nullif(e->>'sku', ''), (e->>'stock_quantity')::integer, (e->>'weight_grams')::integer,
        (e->>'gst_rate')::numeric, nullif(e->>'hsn_code', ''),
        array(select jsonb_array_elements_text(coalesce(e->'tags', '[]'::jsonb))),
        array(select jsonb_array_elements_text(coalesce(e->'occasion_tags', '[]'::jsonb))),
        array(select jsonb_array_elements_text(coalesce(e->'recipient_tags', '[]'::jsonb))),
        'inactive', false
      ) returning id into v_id;
    exception when unique_violation then
      raise exception 'SKU_TAKEN:%', coalesce(e->>'sku', e->>'slug');
    end;

    insert into public.product_vendor_prices (product_id, unit_amount) values (v_id, (e->>'base_price')::numeric);

    for v in select * from jsonb_array_elements(coalesce(e->'variants', '[]'::jsonb)) loop
      insert into public.product_variants (product_id, name, value, price_adjustment, stock_quantity, is_active)
      values (v_id, v->>'name', v->>'value', 0, coalesce((v->>'stock_quantity')::integer, 0), true) returning id into v_variant_id;
      insert into public.variant_vendor_prices (variant_id, adjustment) values (v_variant_id, coalesce((v->>'price_adjustment')::numeric, 0));
    end loop;
  end loop;

  return jsonb_build_object('result', 'imported', 'count', v_count);
end;
$$;


ROLLBACK;
