-- Customer-sale GST is reviewed by GiftPing; vendors cannot set or overwrite it.
create or replace function public.guard_retail_prices() returns trigger language plpgsql set search_path = public as $$
begin
  if public.is_admin() or public.is_service_role() then return new; end if;
  if tg_op = 'INSERT' then
    if new.base_price <> 0 or new.sale_price is not null then raise exception 'RETAIL_PRICE_ADMIN_ONLY'; end if;
    if new.legacy_pricing then raise exception 'LEGACY_STATUS_SYSTEM_ONLY'; end if;
    -- This is an inactive placeholder. Approval requires an admin-reviewed rate.
    new.gst_rate := 18;
  elsif new.base_price is distinct from old.base_price or new.sale_price is distinct from old.sale_price then
    raise exception 'RETAIL_PRICE_ADMIN_ONLY';
  elsif new.gst_rate is distinct from old.gst_rate then
    raise exception 'CUSTOMER_GST_ADMIN_ONLY';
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

-- Remove the old approval entry point so a rate cannot be omitted.
drop function public.approve_fixed_price_product(uuid, numeric, numeric, numeric, jsonb);
create function public.approve_fixed_price_product(p_product_id uuid, p_mrp numeric, p_selling numeric, p_expected_cost numeric, p_customer_gst_rate numeric, p_variants jsonb)
returns void language plpgsql security definer set search_path = public as $$
declare v_cost numeric; v_row record; v_count integer; v_min_retail numeric; v_min_vendor numeric;
begin
  if not public.is_admin() then raise exception 'ADMIN_REQUIRED'; end if;
  perform 1 from public.products where id = p_product_id and status in ('pending', 'active') for update;
  if not found then raise exception 'PRODUCT_NOT_PENDING'; end if;
  select unit_amount into v_cost from public.product_vendor_prices where product_id = p_product_id;
  if v_cost is null then raise exception 'VENDOR_PRICE_REQUIRED'; end if;
  if p_expected_cost is distinct from v_cost then raise exception 'VENDOR_PRICE_CHANGED'; end if;
  if p_customer_gst_rate is null or p_customer_gst_rate < 0 or p_customer_gst_rate > 28 or p_customer_gst_rate <> round(p_customer_gst_rate, 2) then raise exception 'INVALID_CUSTOMER_GST_RATE'; end if;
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
  update public.products set gst_rate = p_customer_gst_rate, base_price = p_mrp, sale_price = case when p_selling < p_mrp then p_selling else null end,
    status = 'active', approved_at = now(), rejection_reason = null where id = p_product_id;
end $$;
revoke all on function public.approve_fixed_price_product(uuid, numeric, numeric, numeric, numeric, jsonb) from public, anon;
grant execute on function public.approve_fixed_price_product(uuid, numeric, numeric, numeric, numeric, jsonb) to authenticated;


-- Reject checkout if the customer GST rate changed after the quote.
create or replace function public.snapshot_fixed_vendor_price() returns trigger language plpgsql security definer set search_path = public as $$
declare it public.order_items%rowtype; v_cost numeric; v_retail numeric; v_variant uuid; v_adjustment numeric; v_retail_adjustment numeric; v_customer_gst numeric;
begin
  select * into it from public.order_items where id = new.order_item_id;
  select coalesce(p.sale_price, p.base_price), c.unit_amount, p.gst_rate into v_retail, v_cost, v_customer_gst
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
  if it.gst_rate is distinct from v_customer_gst or v_cost <= 0 or round(v_cost * it.quantity, 2) <> new.vendor_payout
     or round(greatest(0, v_retail) * it.quantity, 2) <> it.total_price
     or new.commission_amount <> it.total_price - it.discount_amount - new.vendor_payout
     or new.vendor_funded_discount <> 0 then
    raise exception 'PRICE_CHANGED';
  end if;
  new.pricing_model := 'fixed';
  return new;
end $$;
