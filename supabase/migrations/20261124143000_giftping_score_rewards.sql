-- GiftPing Score is a platform-wide, deliberately hard-to-earn measure of thoughtful
-- gifting. It is calculated from durable, server-held records only; page views and
-- other low-intent activity never affect it. Tiers are platform-funded and editable
-- by admins without a deployment.

create table public.gift_score_tiers (
  id uuid primary key default gen_random_uuid(),
  min_score integer not null unique check (min_score between 0 and 100),
  discount_percent numeric(5,2) not null check (discount_percent >= 0 and discount_percent <= 25),
  max_discount_amount numeric(10,2) not null check (max_discount_amount >= 0 and max_discount_amount <= 100000),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger set_gift_score_tiers_updated_at before update on public.gift_score_tiers
  for each row execute function public.set_updated_at();

insert into public.gift_score_tiers (min_score, discount_percent, max_discount_amount) values
  (25, 2, 100), (45, 3, 200), (65, 5, 350), (85, 7, 500)
on conflict (min_score) do nothing;

alter table public.gift_score_tiers enable row level security;
create policy gift_score_tiers_select_authenticated on public.gift_score_tiers
  for select using (auth.role() = 'authenticated');
create policy gift_score_tiers_admin_manage on public.gift_score_tiers
  for all using (public.is_admin()) with check (public.is_admin());

-- Helpful query paths for the score service. The score only considers the last 12
-- months for purchases, reviews and gifting history so it reflects current care,
-- not a number someone earned years ago and never maintained.
create index orders_customer_status_placed_idx on public.orders (customer_id, status, placed_at desc);
create index reviews_user_created_idx on public.reviews (user_id, created_at desc);
create index gift_history_user_gifted_idx on public.gift_history (user_id, gifted_at desc);
