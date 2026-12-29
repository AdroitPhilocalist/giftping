-- WhatsApp settings and one-time-code attempts are server controlled; no customer can write a verification flag directly.
create table public.whatsapp_preferences (
  user_id uuid primary key references public.users(id) on delete cascade,
  phone text not null check (phone ~ '^\+[1-9][0-9]{7,14}$'),
  verified_at timestamptz not null,
  diary_opt_in boolean not null default false,
  diary_consent_at timestamptz,
  updated_at timestamptz not null default now()
);
create index whatsapp_preferences_phone_idx on public.whatsapp_preferences(phone);
alter table public.whatsapp_preferences enable row level security;

create table public.whatsapp_verification_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  phone text not null check (phone ~ '^\+[1-9][0-9]{7,14}$'),
  code_digest text not null,
  expires_at timestamptz not null,
  attempts integer not null default 0,
  consumed_at timestamptz,
  created_at timestamptz not null default now()
);
create index whatsapp_verification_user_time on public.whatsapp_verification_requests(user_id, created_at desc);
create index whatsapp_verification_phone_time on public.whatsapp_verification_requests(phone, created_at desc);
alter table public.whatsapp_verification_requests enable row level security;

create table public.whatsapp_consent_log (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  action text not null check (action in ('granted', 'withdrawn')),
  source text not null check (source in ('settings', 'whatsapp', 'number_changed')),
  notice_version text not null,
  created_at timestamptz not null default now()
);
alter table public.whatsapp_consent_log enable row level security;
revoke all on public.whatsapp_preferences, public.whatsapp_verification_requests, public.whatsapp_consent_log from anon, authenticated;
grant select, insert, update, delete on public.whatsapp_preferences, public.whatsapp_verification_requests, public.whatsapp_consent_log to service_role;

create or replace function public.start_whatsapp_verification(p_user_id uuid, p_phone text, p_digest text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare new_id uuid;
begin
  if p_user_id is null or p_phone is null or p_digest is null or p_phone !~ '^\+[1-9][0-9]{7,14}$' or p_digest !~ '^[0-9a-f]{64}$' then raise exception 'INVALID_REQUEST'; end if;
  perform pg_advisory_xact_lock(hashtextextended('wa-user:' || p_user_id::text, 0));
  perform pg_advisory_xact_lock(hashtextextended('wa-phone:' || p_phone, 0));
  if (select count(*) from public.whatsapp_verification_requests where user_id = p_user_id and created_at > now() - interval '1 hour') >= 3
     or (select count(*) from public.whatsapp_verification_requests where phone = p_phone and created_at > now() - interval '1 hour') >= 5 then
    raise exception 'VERIFICATION_RATE_LIMIT';
  end if;
  update public.whatsapp_verification_requests set consumed_at = now() where user_id = p_user_id and consumed_at is null;
  insert into public.whatsapp_verification_requests(user_id, phone, code_digest, expires_at)
    values (p_user_id, p_phone, p_digest, now() + interval '10 minutes') returning id into new_id;
  return new_id;
end $$;

create or replace function public.verify_whatsapp_code(p_user_id uuid, p_digest text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare req public.whatsapp_verification_requests%rowtype;
begin
  if p_user_id is null or p_digest is null or p_digest !~ '^[0-9a-f]{64}$' then return false; end if;
  select * into req from public.whatsapp_verification_requests where user_id = p_user_id and consumed_at is null order by created_at desc limit 1 for update;
  if not found or req.expires_at <= now() or req.attempts >= 5 then return false; end if;
  update public.whatsapp_verification_requests set attempts = attempts + 1 where id = req.id;
  if req.code_digest <> p_digest then return false; end if;
  update public.whatsapp_verification_requests set consumed_at = now() where id = req.id;
  insert into public.whatsapp_consent_log(user_id, action, source, notice_version)
    select p_user_id, 'withdrawn', 'number_changed', 'whatsapp-diary-v1' from public.whatsapp_preferences where user_id = p_user_id and diary_opt_in;
  insert into public.whatsapp_preferences(user_id, phone, verified_at, diary_opt_in, diary_consent_at)
    values (p_user_id, req.phone, now(), false, null)
    on conflict (user_id) do update set phone = excluded.phone, verified_at = now(), diary_opt_in = false, diary_consent_at = null, updated_at = now();
  return true;
end $$;

create or replace function public.set_whatsapp_diary_consent(p_user_id uuid, p_enabled boolean)
returns boolean language plpgsql security definer set search_path = '' as $$
declare old_enabled boolean;
begin
  if p_user_id is null or p_enabled is null then return false; end if;
  select diary_opt_in into old_enabled from public.whatsapp_preferences where user_id = p_user_id for update;
  if not found then return false; end if;
  if old_enabled is distinct from p_enabled then
    update public.whatsapp_preferences set diary_opt_in = p_enabled, diary_consent_at = case when p_enabled then now() else null end, updated_at = now() where user_id = p_user_id;
    insert into public.whatsapp_consent_log(user_id, action, source, notice_version) values (p_user_id, case when p_enabled then 'granted' else 'withdrawn' end, 'settings', 'whatsapp-diary-v1');
  end if;
  return true;
end $$;

create or replace function public.withdraw_whatsapp_by_phone(p_phone text)
returns integer language plpgsql security definer set search_path = '' as $$
declare changed integer;
begin
  with withdrawn as (
    update public.whatsapp_preferences set diary_opt_in = false, diary_consent_at = null, updated_at = now()
    where phone = p_phone and diary_opt_in returning user_id
  ) insert into public.whatsapp_consent_log(user_id, action, source, notice_version)
    select user_id, 'withdrawn', 'whatsapp', 'whatsapp-diary-v1' from withdrawn;
  get diagnostics changed = row_count;
  return changed;
end $$;

revoke all on function public.start_whatsapp_verification(uuid, text, text) from public, anon, authenticated;
revoke all on function public.verify_whatsapp_code(uuid, text) from public, anon, authenticated;
revoke all on function public.set_whatsapp_diary_consent(uuid, boolean) from public, anon, authenticated;
revoke all on function public.withdraw_whatsapp_by_phone(text) from public, anon, authenticated;
grant execute on function public.start_whatsapp_verification(uuid, text, text) to service_role;
grant execute on function public.verify_whatsapp_code(uuid, text) to service_role;
grant execute on function public.set_whatsapp_diary_consent(uuid, boolean) to service_role;
grant execute on function public.withdraw_whatsapp_by_phone(text) to service_role;

alter table public.diary_reminder_log drop constraint diary_reminder_log_channel_check;
alter table public.diary_reminder_log add constraint diary_reminder_log_channel_check check (channel in ('in_app', 'email', 'push', 'whatsapp'));

-- Account anonymisation preserves the users row; remove WhatsApp data with the account.
create or replace function public.erase_whatsapp_data() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.anonymized_at is not null and old.anonymized_at is null then
    delete from public.whatsapp_verification_requests where user_id = new.id;
    delete from public.whatsapp_preferences where user_id = new.id;
    delete from public.whatsapp_consent_log where user_id = new.id;
  end if;
  return new;
end $$;
create trigger erase_whatsapp_data_on_anonymize after update of anonymized_at on public.users for each row execute function public.erase_whatsapp_data();
