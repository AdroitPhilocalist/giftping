-- A separate rate for the vendor-to-GiftPing price. Existing amounts and
-- customer-facing product GST rates remain unchanged; old rates are unknown.
alter table public.product_vendor_prices add column if not exists vendor_gst_rate numeric(5,2);
alter table public.product_vendor_prices drop constraint if exists vendor_price_gst_rate_valid;
alter table public.product_vendor_prices add constraint vendor_price_gst_rate_valid
  check (vendor_gst_rate is null or (vendor_gst_rate >= 0 and vendor_gst_rate <= 100));
comment on column public.product_vendor_prices.vendor_gst_rate is 'Vendor-declared GST percentage used to break down the gross agreed vendor amount; null means not provided.';

-- A changed disclosure must go through product review, even if the gross price stays the same.
create or replace function public.review_vendor_gst_rate_change() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.vendor_gst_rate is distinct from old.vendor_gst_rate then
    update public.products set status = 'pending' where id = new.product_id and status in ('active', 'approved');
  end if;
  return new;
end $$;
drop trigger if exists review_vendor_gst_rate on public.product_vendor_prices;
create trigger review_vendor_gst_rate before update of vendor_gst_rate on public.product_vendor_prices
  for each row execute function public.review_vendor_gst_rate_change();
