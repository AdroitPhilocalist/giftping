-- An open return must block both payout totals and settlement creation. A payout
-- also cannot become due while the customer's return window is still open.
create or replace function public.settlement_items_all(p_vendor_id uuid)
returns table (
  order_item_id uuid, order_id uuid, order_number text, product_name text, quantity integer,
  customer_paid numeric, commission numeric, payout numeric, delivered_at timestamptz, due_at timestamptz, is_due boolean
)
language sql security definer set search_path = public stable
as $$
  with hold as (
    select greatest(
      coalesce((select (value #>> '{}')::integer from public.platform_settings where key = 'payout_hold_days'), 7),
      coalesce((select (value #>> '{}')::integer from public.platform_settings where key = 'return_window_days'), 7)
    ) as days
  )
  select oi.id, o.id, o.order_number, oi.product_name, oi.quantity,
         oi.total_price - oi.discount_amount - oi.refunded_amount,
         f.commission_amount - f.refunded_commission, f.vendor_payout - f.refunded_payout,
         s.delivered_at, s.delivered_at + make_interval(days => (select days from hold)),
         (s.delivered_at + make_interval(days => (select days from hold))) < now()
  from public.order_items oi
  join public.order_item_financials f on f.order_item_id = oi.id
  join public.orders o on o.id = oi.order_id
  join lateral (
    select sh.delivered_at from public.shipments sh
    where sh.order_id = oi.order_id and sh.vendor_id = oi.vendor_id and sh.is_return = false
      and sh.status = 'delivered' and sh.delivered_at is not null
    order by sh.delivered_at desc limit 1
  ) s on true
  where oi.vendor_id = p_vendor_id
    and oi.fulfilment_status = 'delivered'
    and f.settlement_id is null
    and f.vendor_payout - f.refunded_payout > 0
    and o.status not in ('cancelled', 'refunded')
    and not exists (select 1 from public.return_requests r where r.order_item_id = oi.id and r.status in ('requested', 'approved'));
$$;

-- Settlement creation locks the same vendor row, serialising a return request
-- against the settlement's eligibility check and line snapshot.
create or replace function public.lock_vendor_for_return_payout() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  perform 1 from public.vendors where id = new.vendor_id for update;
  return new;
end;
$$;
create trigger lock_vendor_for_return_payout before insert on public.return_requests
for each row execute function public.lock_vendor_for_return_payout();
