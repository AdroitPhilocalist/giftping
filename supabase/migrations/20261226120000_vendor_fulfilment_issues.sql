create table public.vendor_fulfilment_issues (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id),
  vendor_id uuid not null references public.vendors(id),
  reason text not null check (char_length(trim(reason)) between 20 and 500),
  created_at timestamptz not null default now(),
  resolved_at timestamptz,
  resolved_by uuid references public.users(id)
);
create unique index vendor_fulfilment_one_open on public.vendor_fulfilment_issues(order_id,vendor_id) where resolved_at is null;
alter table public.vendor_fulfilment_issues enable row level security;
create policy fulfilment_issue_read on public.vendor_fulfilment_issues for select using (
  public.is_admin() or vendor_id = public.own_vendor_id() or exists (select 1 from public.orders o where o.id = order_id and o.customer_id = auth.uid())
);
revoke all on public.vendor_fulfilment_issues from anon, authenticated;
grant select on public.vendor_fulfilment_issues to authenticated;

-- Lock vendor order lines so a report and acceptance cannot both win.
create function public.report_vendor_fulfilment_issue(p_order_id uuid, p_vendor_id uuid, p_reason text) returns text
language plpgsql security definer set search_path = public as $$
declare o public.orders%rowtype; v_name text; n integer;
begin
  if char_length(trim(coalesce(p_reason,''))) not between 20 and 500 then return 'invalid_reason'; end if;
  perform pg_advisory_xact_lock(hashtextextended(p_order_id::text || ':' || p_vendor_id::text, 0));
  select * into o from public.orders where id=p_order_id for update;
  if not found or o.status not in ('confirmed','processing','partially_shipped','partially_delivered') then return 'unavailable'; end if;
  perform 1 from public.order_items where order_id=p_order_id and vendor_id=p_vendor_id order by id for update;
  select count(*) into n from public.order_items where order_id=p_order_id and vendor_id=p_vendor_id;
  if n=0 or exists(select 1 from public.order_items where order_id=p_order_id and vendor_id=p_vendor_id and fulfilment_status <> 'pending') then return 'unavailable'; end if;
  if exists(select 1 from public.vendor_fulfilment_issues where order_id=p_order_id and vendor_id=p_vendor_id and resolved_at is null) then return 'already_reported'; end if;
  select business_name into v_name from public.vendors where id=p_vendor_id and status='approved';
  if v_name is null then return 'unavailable'; end if;
  insert into public.vendor_fulfilment_issues(order_id,vendor_id,reason) values (p_order_id,p_vendor_id,trim(p_reason));
  insert into public.notifications(user_id,type,title,message,link_url)
  select u.id,'vendor_fulfilment_issue','Order needs attention',v_name || ' cannot fulfil its portion of order ' || o.order_number || '. Reason: ' || trim(p_reason),'/admin/orders/' || o.id::text
  from public.users u where u.role='admin' and u.is_active and u.deleted_at is null and u.anonymized_at is null;
  insert into public.notifications(user_id,type,title,message,link_url)
  values (o.customer_id,'order_fulfilment_issue','An update about your order',v_name || ' has reported that it cannot fulfil its items in order ' || o.order_number || '. Reason: ' || trim(p_reason) || '. GiftPing will review this and contact you about the next steps.','/orders/' || o.id::text);
  return 'reported';
end $$;
revoke all on function public.report_vendor_fulfilment_issue(uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.report_vendor_fulfilment_issue(uuid,uuid,text) to service_role;

create function public.accept_vendor_order_safely(p_order_id uuid, p_vendor_id uuid) returns text
language plpgsql security definer set search_path = public as $$
declare n integer;
begin
  perform pg_advisory_xact_lock(hashtextextended(p_order_id::text || ':' || p_vendor_id::text, 0));
  if exists(select 1 from public.vendor_fulfilment_issues where order_id=p_order_id and vendor_id=p_vendor_id and resolved_at is null) then return 'issue_open'; end if;
  perform 1 from public.orders where id=p_order_id and status in ('confirmed','processing','partially_shipped','partially_delivered') for update;
  if not found then return 'unavailable'; end if;
  update public.order_items set fulfilment_status='confirmed' where order_id=p_order_id and vendor_id=p_vendor_id and fulfilment_status='pending';
  get diagnostics n = row_count;
  return case when n > 0 then 'accepted' else 'unavailable' end;
end $$;
revoke all on function public.accept_vendor_order_safely(uuid,uuid) from public,anon,authenticated;
grant execute on function public.accept_vendor_order_safely(uuid,uuid) to service_role;

create function public.guard_reported_fulfilment() returns trigger language plpgsql security definer set search_path=public as $$
begin
  if old.fulfilment_status='pending' and new.fulfilment_status='confirmed' and exists(select 1 from public.vendor_fulfilment_issues where order_id=old.order_id and vendor_id=old.vendor_id and resolved_at is null) then
    raise exception 'FULFILMENT_ISSUE_OPEN';
  end if;
  return new;
end $$;
create trigger guard_reported_fulfilment before update of fulfilment_status on public.order_items for each row execute function public.guard_reported_fulfilment();
