-- Product-level moderation. Never delete or modify existing order items.
create table public.product_moderation_requests (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  requested_by uuid not null references public.users(id),
  reason text not null check (char_length(trim(reason)) between 5 and 1000),
  action text not null check (action in ('hide', 'changes')),
  created_at timestamptz not null default now(),
  resolved_at timestamptz
);
create unique index product_moderation_one_open on public.product_moderation_requests(product_id) where resolved_at is null;
create index product_moderation_product_history on public.product_moderation_requests(product_id, created_at desc);
alter table public.product_moderation_requests enable row level security;
revoke all on public.product_moderation_requests from public, anon, authenticated;
grant select on public.product_moderation_requests to authenticated;
grant all on public.product_moderation_requests to service_role;
create policy product_moderation_read on public.product_moderation_requests for select to authenticated
  using (public.is_admin() or public.owns_product(product_id));

-- Lock the product while recording the decision and the vendor's in-app notification.
create function public.moderate_live_product(p_product_id uuid, p_reason text, p_hide boolean)
returns void language plpgsql security definer set search_path = public as $$
declare v_product public.products%rowtype; v_owner uuid; v_reason text := trim(coalesce(p_reason, '')); v_action text;
begin
  if not public.is_admin() then raise exception 'ADMIN_REQUIRED'; end if;
  if p_hide is null or char_length(v_reason) < 5 or char_length(v_reason) > 1000 then raise exception 'INVALID_REASON'; end if;
  select * into v_product from public.products where id = p_product_id for update;
  if not found or v_product.status <> 'active' then raise exception 'PRODUCT_NOT_LIVE'; end if;
  select user_id into v_owner from public.vendors where id = v_product.vendor_id;
  v_action := case when p_hide then 'hide' else 'changes' end;
  insert into public.product_moderation_requests(product_id, requested_by, reason, action)
  values (p_product_id, auth.uid(), v_reason, v_action)
  on conflict (product_id) where resolved_at is null do update
    set requested_by = excluded.requested_by, reason = excluded.reason, action = excluded.action, created_at = now();
  if p_hide then update public.products set status = 'inactive' where id = p_product_id; end if;
  insert into public.audit_logs(actor_id, action, entity_type, entity_id, before_data, after_data)
  values (auth.uid(), case when p_hide then 'product.hidden_by_admin' else 'product.changes_requested' end,
    'product', p_product_id, jsonb_build_object('status', v_product.status),
    jsonb_build_object('status', case when p_hide then 'inactive' else 'active' end, 'reason', v_reason));
  if v_owner is not null then
    insert into public.notifications(user_id, title, message, type, link_url, metadata)
    values (v_owner, case when p_hide then 'Product hidden by GiftPing' else 'GiftPing requested product changes' end,
      v_product.name || ': ' || v_reason, 'product_changes_requested', '/vendor/products/' || p_product_id::text,
      jsonb_build_object('product_id', p_product_id));
  end if;
end $$;
revoke all on function public.moderate_live_product(uuid, text, boolean) from public, anon;
grant execute on function public.moderate_live_product(uuid, text, boolean) to authenticated;

-- A saved price change on an already-live product is not a review decision.
create function public.resolve_product_moderation_on_approval() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if old.status = 'pending' and new.status = 'active' then
    update public.product_moderation_requests set resolved_at = now() where product_id = new.id and resolved_at is null;
  end if;
  return new;
end $$;
create trigger resolve_product_moderation_after_approval after update of status on public.products
  for each row execute function public.resolve_product_moderation_on_approval();
