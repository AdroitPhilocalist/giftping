-- A revealed reward stays attached to the shopper until an order is paid. This prevents
-- rerolls via refresh, failed payment, abandoned checkout, cart edits, or a second tab.
create table public.member_game_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  provider_mode text not null check (provider_mode in ('test', 'live')),
  game text not null default 'robin' check (game = 'robin'),
  reward_percent integer not null check (reward_percent in (5, 10, 15)),
  envelope integer not null check (envelope between 0 and 2),
  order_id uuid references public.orders(id) on delete restrict,
  closed_at timestamptz,
  created_at timestamptz not null default now()
);
create unique index one_open_member_game on public.member_game_sessions(user_id, provider_mode) where closed_at is null;
alter table public.member_game_sessions enable row level security;
revoke all on public.member_game_sessions from anon, authenticated;
grant select, insert, update on public.member_game_sessions to service_role;

alter table public.orders add column member_game_session_id uuid references public.member_game_sessions(id) on delete restrict;
alter table public.orders add column member_game_reward_percent integer check (member_game_reward_percent is null or member_game_reward_percent in (5, 10, 15));

-- Only trusted server code may supply a candidate selected using secure randomness.
create or replace function public.reveal_member_robin(p_user_id uuid, p_mode text, p_reward integer, p_envelope integer)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare s public.member_game_sessions%rowtype;
begin
  if p_user_id is null or p_mode is null or p_mode not in ('test','live') or p_reward is null or p_reward not in (5,10,15) or p_envelope is null or p_envelope not between 0 and 2 then raise exception 'INVALID_GAME'; end if;
  perform 1 from public.users where id = p_user_id and is_active and deleted_at is null for update;
  if not found then raise exception 'GAME_ACCOUNT_UNAVAILABLE'; end if;
  if not exists (select 1 from public.membership_subscriptions where user_id = p_user_id and provider_mode = p_mode and current_period_start <= now() and current_period_end > now()) then raise exception 'GAME_MEMBERSHIP_REQUIRED'; end if;
  perform 1 from public.orders o join public.member_game_sessions g on g.order_id = o.id
    where g.user_id = p_user_id and g.provider_mode = p_mode and g.closed_at is null for update of o;
  update public.member_game_sessions g set closed_at = now()
    where g.user_id = p_user_id and g.provider_mode = p_mode and g.closed_at is null and g.order_id is not null
      and (exists(select 1 from public.orders o where o.id = g.order_id and o.placed_at is not null)
        or exists(select 1 from public.payments p where p.order_id = g.order_id and p.status in ('captured','refunded')));
  select * into s from public.member_game_sessions where user_id = p_user_id and provider_mode = p_mode and closed_at is null for update;
  if not found then
    insert into public.member_game_sessions(user_id, provider_mode, reward_percent, envelope) values(p_user_id, p_mode, p_reward, p_envelope) returning * into s;
  end if;
  return jsonb_build_object('id', s.id, 'reward_percent', s.reward_percent, 'envelope', s.envelope);
end $$;
revoke all on function public.reveal_member_robin(uuid,text,integer,integer) from public, anon, authenticated;
grant execute on function public.reveal_member_robin(uuid,text,integer,integer) to service_role;

create or replace function public.current_member_game(p_user_id uuid, p_mode text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare s public.member_game_sessions%rowtype;
begin
  perform 1 from public.users where id = p_user_id for update;
  if not found then return null; end if;
  perform 1 from public.orders o join public.member_game_sessions g on g.order_id = o.id
    where g.user_id = p_user_id and g.provider_mode = p_mode and g.closed_at is null for update of o;
  update public.member_game_sessions g set closed_at = now()
    where g.user_id = p_user_id and g.provider_mode = p_mode and g.closed_at is null and g.order_id is not null
      and (exists(select 1 from public.orders o where o.id = g.order_id and o.placed_at is not null)
        or exists(select 1 from public.payments p where p.order_id = g.order_id and p.status in ('captured','refunded')));
  select * into s from public.member_game_sessions where user_id = p_user_id and provider_mode = p_mode and closed_at is null;
  if not found then return null; end if;
  return jsonb_build_object('id',s.id,'reward_percent',s.reward_percent,'envelope',s.envelope);
end $$;
revoke all on function public.current_member_game(uuid,text) from public, anon, authenticated;
grant execute on function public.current_member_game(uuid,text) to service_role;

-- The original atomic order routine still owns stock, coupon and total checks. Lock the
-- same customer row first and attach the active game to every new checkout, even when the
-- shopper chooses a coupon or score instead. A reward can only be used by its owner.
create or replace function public.place_order_with_member_game(p_customer_id uuid, p_order jsonb, p_items jsonb, p_mode text, p_game_id uuid, p_use_game boolean)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare s public.member_game_sessions%rowtype; result jsonb; order_uuid uuid; existing boolean;
begin
  if p_customer_id is null or p_mode is null or p_mode not in ('test','live') or p_use_game is null then raise exception 'INVALID_GAME'; end if;
  perform 1 from public.users where id = p_customer_id for update;
  if not found then raise exception 'GAME_ACCOUNT_UNAVAILABLE'; end if;
  -- The original routine guarantees idempotency. Return the existing order without moving its reward.
  if nullif(p_order->>'idempotency_key','') is not null then
    select jsonb_build_object('order_id',o.id,'order_number',o.order_number,'existing',true) into result from public.orders o
      where o.customer_id = p_customer_id and o.idempotency_key = (p_order->>'idempotency_key')::uuid;
    if found then return result; end if;
  end if;
  -- Serialize against payment capture for the previously attached order, so a payment
  -- cannot succeed halfway through a second order using the same reward.
  perform 1 from public.orders o join public.member_game_sessions g on g.order_id = o.id
    where g.user_id = p_customer_id and g.provider_mode = p_mode and g.closed_at is null for update of o;
  update public.member_game_sessions g set closed_at = now()
    where g.user_id = p_customer_id and g.provider_mode = p_mode and g.closed_at is null and g.order_id is not null
      and (exists(select 1 from public.orders o where o.id = g.order_id and o.placed_at is not null)
        or exists(select 1 from public.payments p where p.order_id = g.order_id and p.status in ('captured','refunded')));
  select * into s from public.member_game_sessions where user_id = p_customer_id and provider_mode = p_mode and closed_at is null for update;
  existing := found;
  if p_use_game then
    if not existing or p_game_id is distinct from s.id then raise exception 'GAME_NOT_AVAILABLE'; end if;
    if not exists (select 1 from public.membership_subscriptions where user_id = p_customer_id and provider_mode = p_mode and current_period_start <= now() and current_period_end > now()) then raise exception 'GAME_MEMBERSHIP_REQUIRED'; end if;
    if nullif(p_order->>'coupon_id','') is not null then raise exception 'GAME_CANNOT_STACK'; end if;
  elsif p_game_id is not null and (not existing or p_game_id is distinct from s.id) then
    raise exception 'GAME_NOT_AVAILABLE';
  end if;
  result := public.place_order(p_customer_id, p_order, p_items);
  order_uuid := (result->>'order_id')::uuid;
  if existing then
    update public.member_game_sessions set order_id = order_uuid where id = s.id;
    update public.orders set member_game_session_id = s.id, member_game_reward_percent = case when p_use_game then s.reward_percent else null end where id = order_uuid;
  end if;
  return result;
end $$;
revoke all on function public.place_order_with_member_game(uuid,jsonb,jsonb,text,uuid,boolean) from public, anon, authenticated;
grant execute on function public.place_order_with_member_game(uuid,jsonb,jsonb,text,uuid,boolean) to service_role;
