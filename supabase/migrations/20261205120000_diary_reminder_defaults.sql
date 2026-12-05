-- Preserve customers who previously chose no reminder days or paused the occasion.
-- Run this conversion only when the column is first added, even if the script is rerun.
do $$
begin
  if not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'diary_events' and column_name = 'reminders_enabled') then
    alter table public.diary_events add column reminders_enabled boolean not null default true;
    update public.diary_events set reminders_enabled = false where cardinality(reminder_days) = 0 or not is_active;
  end if;
end $$;
alter table public.diary_events alter column reminder_days set default '{}';
