-- Run only against an empty disposable PostgreSQL database, after creating the
-- minimal fixture tables and applying the admin order notification migration.
insert into public.users (id, role, is_active, deleted_at, anonymized_at) values
  ('00000000-0000-0000-0000-000000000001', 'admin', true, null, null),
  ('00000000-0000-0000-0000-000000000002', 'admin', true, null, null),
  ('00000000-0000-0000-0000-000000000003', 'admin', false, null, null),
  ('00000000-0000-0000-0000-000000000004', 'customer', true, null, null),
  ('00000000-0000-0000-0000-000000000005', 'admin', true, now(), null);
insert into public.orders (id, order_number, status) values
  ('10000000-0000-0000-0000-000000000001', 'GP-TEST-1', 'created'),
  ('10000000-0000-0000-0000-000000000002', 'GP-TEST-2', 'created');
update public.orders set status = 'payment_initiated' where order_number = 'GP-TEST-1';
do $$ begin
  if exists (select 1 from public.notifications) then raise exception 'Draft notified'; end if;
end $$;
update public.orders set status = 'confirmed', placed_at = now() where order_number = 'GP-TEST-1';
update public.orders set status = 'processing' where order_number = 'GP-TEST-1';
update public.orders set status = 'confirmed' where order_number = 'GP-TEST-1';
update public.orders set status = 'cancelled' where order_number = 'GP-TEST-2';
do $$ begin
  if (select count(*) from public.notifications) <> 2 then raise exception 'Expected one notification per active admin, without duplicates'; end if;
  if exists (select 1 from public.notifications where type <> 'admin_new_order' or link_url <> '/admin/orders/10000000-0000-0000-0000-000000000001') then raise exception 'Unexpected notification details'; end if;
  if exists (select 1 from public.notifications where user_id not in ('00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000002')) then raise exception 'Inactive or non-admin notified'; end if;
end $$;
-- If notification insertion fails, confirmation rolls back and can be retried.
alter table public.notifications add constraint force_failure check (message <> 'Paid order GP-TEST-2 has been placed.');
do $$ begin
  begin
    update public.orders set status = 'confirmed', placed_at = now() where order_number = 'GP-TEST-2';
    raise exception 'Expected notification failure';
  exception when check_violation then null;
  end;
  if (select placed_at from public.orders where order_number = 'GP-TEST-2') is not null then raise exception 'Confirmation did not roll back'; end if;
end $$;
