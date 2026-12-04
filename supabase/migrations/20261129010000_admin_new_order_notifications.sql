-- A paid order is confirmed once, inside confirm_order_payment's transaction.
-- Insert each active administrator's in-app alert in that same transaction so
-- neither a webhook retry nor a callback/webhook race can lose or duplicate it.
-- Existing orders are intentionally not backfilled.
create or replace function public.notify_admins_new_confirmed_order()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
  insert into public.notifications (user_id, type, title, message, link_url, metadata)
  select u.id, 'admin_new_order', 'New order',
    'Paid order ' || new.order_number || ' has been placed.',
    '/admin/orders/' || new.id::text,
    jsonb_build_object('order_id', new.id, 'order_number', new.order_number)
  from public.users u
  where u.role = 'admin' and u.is_active = true
    and u.deleted_at is null and u.anonymized_at is null;
  return new;
end;
$$;

revoke all on function public.notify_admins_new_confirmed_order() from public, anon, authenticated;

drop trigger if exists orders_notify_admins_new_confirmed on public.orders;
create trigger orders_notify_admins_new_confirmed
  after update of status, placed_at on public.orders
  for each row
  when (old.placed_at is null and new.placed_at is not null and new.status = 'confirmed')
  execute function public.notify_admins_new_confirmed_order();
