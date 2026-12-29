-- Keep existing diary data intact. Membership enforcement is deliberately restrictive:
-- the existing owner-only policies still apply in addition to these policies.
-- Switch this setting to JSON string "live" when the application uses live Razorpay keys.
insert into public.platform_settings (key, value, description)
values ('membership_entitlement_mode', '"test"'::jsonb, 'Razorpay mode used for diary membership access; must match the application keys.')
on conflict (key) do nothing;

create or replace function public.has_diary_membership()
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.membership_subscriptions s
    where s.user_id = (select auth.uid())
      and s.provider_mode = (select p.value #>> '{}' from public.platform_settings p where p.key = 'membership_entitlement_mode')
      and s.provider_mode in ('test', 'live')
      and s.current_period_start <= now() and s.current_period_end > now()
  );
$$;
revoke all on function public.has_diary_membership() from public, anon;
grant execute on function public.has_diary_membership() to authenticated;

create policy diary_contacts_member_only on public.diary_contacts as restrictive for all to authenticated
  using ((select public.has_diary_membership())) with check ((select public.has_diary_membership()));
create policy diary_events_member_only on public.diary_events as restrictive for all to authenticated
  using ((select public.has_diary_membership())) with check ((select public.has_diary_membership()));
create policy diary_plans_member_only on public.diary_gift_plans as restrictive for all to authenticated
  using ((select public.has_diary_membership())) with check ((select public.has_diary_membership()));
create policy diary_gifts_member_only on public.gift_history as restrictive for all to authenticated
  using ((select public.has_diary_membership())) with check ((select public.has_diary_membership()));
create policy diary_reminder_log_member_only on public.diary_reminder_log as restrictive for select to authenticated
  using ((select public.has_diary_membership()));
