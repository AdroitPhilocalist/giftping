-- Run against disposable fixture tables with the product moderation migration applied.
insert into public.users values ('00000000-0000-0000-0000-000000000001', 'admin'), ('00000000-0000-0000-0000-000000000002', 'vendor'), ('00000000-0000-0000-0000-000000000003', 'vendor');
insert into public.vendors values ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000002');
insert into public.products values ('20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', 'Gift box', 'active');
insert into public.order_items values ('30000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001', 'Gift box', 2);
set role authenticated;
select set_config('test.user_id', '00000000-0000-0000-0000-000000000002', false);
do $$ begin
  begin
    perform public.moderate_live_product('20000000-0000-0000-0000-000000000001','Change the image',true);
    raise exception 'Vendor could moderate';
  exception when raise_exception then if sqlerrm <> 'ADMIN_REQUIRED' then raise; end if; end;
end $$;
select set_config('test.user_id', '00000000-0000-0000-0000-000000000001', false);
select public.moderate_live_product('20000000-0000-0000-0000-000000000001','Change the image',false);
reset role;
do $$ begin
  if (select status from public.products limit 1) <> 'active' then raise exception 'Change request hid the product'; end if;
  if (select count(*) from public.product_moderation_requests where resolved_at is null) <> 1 then raise exception 'Request missing'; end if;
  if (select count(*) from public.notifications) <> 1 then raise exception 'Vendor not notified'; end if;
end $$;
set role authenticated;
select set_config('test.user_id', '00000000-0000-0000-0000-000000000003', false);
do $$ begin if exists(select 1 from public.product_moderation_requests) then raise exception 'Other vendor can read request'; end if; end $$;
select set_config('test.user_id', '00000000-0000-0000-0000-000000000002', false);
do $$ begin if (select count(*) from public.product_moderation_requests) <> 1 then raise exception 'Vendor cannot read request'; end if; end $$;
select set_config('test.user_id', '00000000-0000-0000-0000-000000000001', false);
select public.moderate_live_product('20000000-0000-0000-0000-000000000001','Please fix the image',true);
reset role;
do $$ begin
  if (select status from public.products limit 1) <> 'inactive' then raise exception 'Product was not hidden'; end if;
  if (select count(*) from public.order_items where product_name='Gift box' and quantity=2) <> 1 then raise exception 'Existing order changed'; end if;
  if (select count(*) from public.product_moderation_requests where resolved_at is null) <> 1 then raise exception 'Duplicate request'; end if;
end $$;
update public.products set status='pending';
do $$ begin if not exists(select 1 from public.product_moderation_requests where resolved_at is null) then raise exception 'Resubmission resolved request'; end if; end $$;
update public.products set status='active';
do $$ begin if exists(select 1 from public.product_moderation_requests where resolved_at is null) then raise exception 'Approval did not resolve request'; end if; end $$;
