-- A vendor must have a GSTIN on file to declare a non-zero GST component.
-- This checks disclosure consistency, not registration or input-credit eligibility.
create or replace function public.check_vendor_gst_declaration()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if new.vendor_gst_rate > 0 and not exists (
    select 1 from public.products p
    join public.vendor_private vp on vp.vendor_id = p.vendor_id
    where p.id = new.product_id and nullif(trim(vp.gstin), '') is not null
  ) then
    raise exception 'VENDOR_GSTIN_REQUIRED';
  end if;
  return new;
end $$;

revoke all on function public.check_vendor_gst_declaration() from public, anon, authenticated;
drop trigger if exists check_vendor_gst_declaration on public.product_vendor_prices;
create trigger check_vendor_gst_declaration before insert or update of vendor_gst_rate on public.product_vendor_prices
  for each row execute function public.check_vendor_gst_declaration();
