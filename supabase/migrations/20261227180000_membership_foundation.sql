-- Membership subscriptions and their payment history are separate from product orders.
-- Customers can read their own records; only trusted server-side code may write them.
create table public.membership_plan_versions (
  provider_mode text not null check (provider_mode in ('test', 'live')),
  price_paise integer not null check (price_paise > 0),
  provider_plan_id text not null unique,
  created_at timestamptz not null default now(),
  primary key (provider_mode, price_paise)
);
alter table public.membership_plan_versions enable row level security;

create table public.membership_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  provider text not null default 'razorpay' check (provider = 'razorpay'),
  provider_mode text not null check (provider_mode in ('test', 'live')),
  provider_plan_id text not null,
  provider_subscription_id text unique,
  price_paise integer not null check (price_paise > 0),
  currency text not null default 'INR' check (currency = 'INR'),
  status text not null default 'creating' check (status in ('creating', 'created', 'authenticated', 'active', 'pending', 'halted', 'cancel_scheduled', 'cancelled', 'completed', 'expired', 'failed')),
  current_period_start timestamptz,
  current_period_end timestamptz,
  cancel_at_period_end boolean not null default false,
  last_provider_event_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (current_period_end is null or current_period_start is null or current_period_end > current_period_start)
);

create unique index membership_one_open_subscription_per_user_mode
  on public.membership_subscriptions (user_id, provider_mode)
  where status in ('creating', 'created', 'authenticated', 'active', 'pending', 'halted', 'cancel_scheduled');
create index membership_subscriptions_user_created on public.membership_subscriptions(user_id, created_at desc);
create trigger set_membership_subscriptions_updated_at before update on public.membership_subscriptions
  for each row execute function public.set_updated_at();

-- Do not leave a recurring payment behind after an account is erased.
create or replace function public.block_erasure_with_membership() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.anonymized_at is not null and old.anonymized_at is null and exists (
    select 1 from public.membership_subscriptions where user_id = old.id
      and status in ('creating', 'created', 'authenticated', 'active', 'pending', 'halted')
  ) then raise exception 'MEMBERSHIP_RENEWAL_ACTIVE'; end if;
  return new;
end;
$$;
create trigger membership_prevent_erasure before update of anonymized_at on public.users
  for each row execute function public.block_erasure_with_membership();

create or replace function public.membership_require_active_user() returns trigger language plpgsql security definer set search_path = public as $$
declare customer public.users%rowtype;
begin
  select * into customer from public.users where id = new.user_id for share;
  if not found or not customer.is_active or customer.deleted_at is not null or customer.anonymized_at is not null then
    raise exception 'MEMBERSHIP_ACCOUNT_UNAVAILABLE';
  end if;
  return new;
end;
$$;
create trigger membership_active_user before insert on public.membership_subscriptions
  for each row execute function public.membership_require_active_user();

create table public.membership_payments (
  id uuid primary key default gen_random_uuid(),
  subscription_id uuid not null references public.membership_subscriptions(id) on delete restrict,
  provider_payment_id text not null unique,
  amount_paise integer not null check (amount_paise > 0),
  currency text not null default 'INR' check (currency = 'INR'),
  status text not null check (status in ('captured', 'refunded')),
  period_start timestamptz not null,
  period_end timestamptz not null,
  created_at timestamptz not null default now(),
  check (period_end > period_start)
);
create index membership_payments_subscription on public.membership_payments(subscription_id, created_at desc);

-- One captured payment is recorded only once, even if a webhook is retried or arrives out of order.
-- This function is only callable by the server after it has verified the provider webhook.
create or replace function public.record_membership_charge(
  p_provider_subscription_id text, p_provider_plan_id text, p_provider_payment_id text,
  p_amount_paise integer, p_period_start timestamptz, p_period_end timestamptz, p_event_at timestamptz
) returns text language plpgsql security definer set search_path = public as $$
declare
  s public.membership_subscriptions%rowtype;
  prior public.membership_payments%rowtype;
begin
  select * into s from public.membership_subscriptions where provider_subscription_id = p_provider_subscription_id for update;
  if not found then return 'unknown_subscription'; end if;
  if s.provider_plan_id <> p_provider_plan_id or s.price_paise <> p_amount_paise
     or p_period_start is null or p_period_end is null or p_event_at is null
     or p_period_end <= p_period_start or p_period_end - p_period_start < interval '350 days'
     or p_period_end - p_period_start > interval '370 days' then
    raise exception 'MEMBERSHIP_CHARGE_MISMATCH';
  end if;
  select * into prior from public.membership_payments where provider_payment_id = p_provider_payment_id;
  if found then
    if prior.subscription_id <> s.id or prior.amount_paise <> p_amount_paise
       or prior.period_start <> p_period_start or prior.period_end <> p_period_end then
      raise exception 'MEMBERSHIP_PAYMENT_CONFLICT';
    end if;
    return 'already_recorded';
  end if;
  insert into public.membership_payments(subscription_id, provider_payment_id, amount_paise, status, period_start, period_end)
    values (s.id, p_provider_payment_id, p_amount_paise, 'captured', p_period_start, p_period_end);
  update public.membership_subscriptions set
    current_period_start = case when current_period_end is null or current_period_end < p_period_end then p_period_start else current_period_start end,
    current_period_end = greatest(current_period_end, p_period_end),
    status = case when status in ('cancelled', 'cancel_scheduled', 'completed') or (last_provider_event_at is not null and last_provider_event_at > p_event_at) then status else 'active' end,
    last_provider_event_at = greatest(last_provider_event_at, p_event_at)
    where id = s.id;
  return 'recorded';
end;
$$;
revoke all on function public.record_membership_charge(text, text, text, integer, timestamptz, timestamptz, timestamptz) from public, anon, authenticated;
grant execute on function public.record_membership_charge(text, text, text, integer, timestamptz, timestamptz, timestamptz) to service_role;

create or replace function public.record_membership_lifecycle(p_provider_subscription_id text, p_status text, p_event_at timestamptz)
returns text language plpgsql security definer set search_path = public as $$
declare s public.membership_subscriptions%rowtype;
begin
  if p_status not in ('pending', 'halted', 'cancelled', 'completed') or p_event_at is null then raise exception 'INVALID_MEMBERSHIP_EVENT'; end if;
  select * into s from public.membership_subscriptions where provider_subscription_id = p_provider_subscription_id for update;
  if not found then return 'unknown_subscription'; end if;
  if s.last_provider_event_at is not null and s.last_provider_event_at > p_event_at then return 'stale'; end if;
  update public.membership_subscriptions set
    status = case when status in ('cancelled', 'completed') then status else p_status end,
    cancel_at_period_end = cancel_at_period_end or p_status in ('cancelled', 'completed'),
    last_provider_event_at = p_event_at where id = s.id;
  return 'recorded';
end;
$$;
revoke all on function public.record_membership_lifecycle(text, text, timestamptz) from public, anon, authenticated;
grant execute on function public.record_membership_lifecycle(text, text, timestamptz) to service_role;

alter table public.membership_subscriptions enable row level security;
alter table public.membership_payments enable row level security;
create policy membership_subscriptions_read_own_or_admin on public.membership_subscriptions for select
  to authenticated using (user_id = auth.uid() or public.is_admin());
create policy membership_payments_read_own_or_admin on public.membership_payments for select
  to authenticated using (public.is_admin() or exists (select 1 from public.membership_subscriptions s where s.id = subscription_id and s.user_id = auth.uid()));
