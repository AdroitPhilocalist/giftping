-- A catalogue allowance belongs to each boutique, not to a global platform setting. It is
-- enforced in the database as well as surfaced in the portal, so direct calls and concurrent
-- CSV imports cannot bypass it.
alter table public.vendors
  add column if not exists product_limit integer not null default 100
  check (product_limit >= 0 and product_limit <= 100000);

create or replace function public.enforce_vendor_product_limit()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_limit integer;
  v_count integer;
begin
  -- Lock the boutique row. Every insert for this boutique queues behind this lock, making the
  -- count-and-insert decision safe even when a form save and a CSV import happen together.
  select product_limit into v_limit from public.vendors where id = new.vendor_id for update;
  if not found then
    raise exception 'VENDOR_NOT_FOUND';
  end if;

  select count(*) into v_count from public.products where vendor_id = new.vendor_id;
  if v_count >= v_limit then
    raise exception 'VENDOR_PRODUCT_LIMIT:%', v_limit using errcode = 'P0001';
  end if;
  return new;
end;
$$;

drop trigger if exists enforce_vendor_product_limit_before_insert on public.products;
create trigger enforce_vendor_product_limit_before_insert
  before insert on public.products
  for each row execute function public.enforce_vendor_product_limit();

-- Keep the atomic importer’s helpful, pre-insert response. The trigger above remains the final
-- guard for every individual row it writes.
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
begin
  select product_limit into v_limit from public.vendors where id = p_vendor_id and status = 'approved' for update;
  if not found then
    return jsonb_build_object('result', 'vendor_not_approved');
  end if;
  if jsonb_typeof(p_products) <> 'array' or jsonb_array_length(p_products) not between 1 and 200 then
    return jsonb_build_object('result', 'bad_size');
  end if;
  v_count := jsonb_array_length(p_products);

  select count(*) into v_existing from public.products where vendor_id = p_vendor_id;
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
        (e->>'base_price')::numeric, (e->>'sale_price')::numeric, nullif(e->>'sku', ''), (e->>'stock_quantity')::integer, (e->>'weight_grams')::integer,
        (e->>'gst_rate')::numeric, nullif(e->>'hsn_code', ''),
        array(select jsonb_array_elements_text(coalesce(e->'tags', '[]'::jsonb))),
        array(select jsonb_array_elements_text(coalesce(e->'occasion_tags', '[]'::jsonb))),
        array(select jsonb_array_elements_text(coalesce(e->'recipient_tags', '[]'::jsonb))),
        'inactive', false
      ) returning id into v_id;
    exception when unique_violation then
      raise exception 'SKU_TAKEN:%', coalesce(e->>'sku', e->>'slug');
    end;

    for v in select * from jsonb_array_elements(coalesce(e->'variants', '[]'::jsonb)) loop
      insert into public.product_variants (product_id, name, value, price_adjustment, stock_quantity, is_active)
      values (v_id, v->>'name', v->>'value', coalesce((v->>'price_adjustment')::numeric, 0), coalesce((v->>'stock_quantity')::integer, 0), true);
    end loop;
  end loop;

  return jsonb_build_object('result', 'imported', 'count', v_count);
end;
$$;
