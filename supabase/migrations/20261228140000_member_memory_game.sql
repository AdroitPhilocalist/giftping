-- Game assignment, hidden cards, progress and rewards are server-owned.
alter table public.member_game_sessions drop constraint member_game_sessions_game_check;
alter table public.member_game_sessions add constraint member_game_sessions_game_check check (game in ('robin','memory'));
alter table public.member_game_sessions alter column reward_percent drop not null;
alter table public.member_game_sessions alter column envelope drop not null;
alter table public.member_game_sessions add column game_secret jsonb not null default '{}'::jsonb;
alter table public.member_game_sessions add column game_progress jsonb not null default '{}'::jsonb;

-- Never return the hidden card order or Robin's undisclosed reward to the browser.
create function public.member_game_view(s public.member_game_sessions) returns jsonb
language plpgsql stable set search_path = '' as $$
declare cards jsonb := '[]'::jsonb; i integer; found_cards jsonb; pending integer; v integer;
begin
  if s.game = 'memory' then
    found_cards := coalesce(s.game_progress->'found','[]'::jsonb);
    pending := (s.game_progress->>'pending')::integer;
    for i in 0..5 loop
      if found_cards @> to_jsonb(i) or i = pending then
        v := (s.game_secret->'board'->>i)::integer;
        cards := cards || jsonb_build_array(v);
      else cards := cards || '[null]'::jsonb; end if;
    end loop;
    return jsonb_build_object('id',s.id,'game',s.game,'reward_percent',s.reward_percent,'envelope',null,
      'memory',jsonb_build_object('cards',cards,'found',found_cards,'pending',pending,'attempts',coalesce((s.game_progress->>'attempts')::integer,0),'limit',(s.game_secret->>'limit')::integer));
  end if;
  return jsonb_build_object('id',s.id,'game',s.game,'reward_percent',s.reward_percent,'envelope',s.envelope,'memory',null,'odds',s.game_secret->'odds');
end $$;
revoke all on function public.member_game_view(public.member_game_sessions) from public, anon, authenticated;

create or replace function public.current_member_game(p_user_id uuid, p_mode text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare s public.member_game_sessions%rowtype;
begin
  perform 1 from public.users where id = p_user_id for update;
  if not found then return null; end if;
  perform 1 from public.orders o join public.member_game_sessions g on g.order_id = o.id
    where g.user_id = p_user_id and g.provider_mode = p_mode and g.closed_at is null for update of o;
  update public.member_game_sessions g set closed_at = now() where g.user_id = p_user_id and g.provider_mode = p_mode and g.closed_at is null and g.order_id is not null
    and (exists(select 1 from public.orders o where o.id = g.order_id and o.placed_at is not null) or exists(select 1 from public.payments p where p.order_id = g.order_id and p.status in ('captured','refunded')));
  select * into s from public.member_game_sessions where user_id = p_user_id and provider_mode = p_mode and closed_at is null;
  if not found then return null; end if;
  return public.member_game_view(s);
end $$;

create function public.start_member_game(p_user_id uuid, p_mode text, p_game text, p_secret jsonb, p_limit integer)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare s public.member_game_sessions%rowtype; current_game jsonb;
begin
  if p_mode not in ('test','live') or p_game not in ('robin','memory') or p_limit not between 3 and 12 then raise exception 'INVALID_GAME'; end if;
  perform 1 from public.users where id = p_user_id and is_active and deleted_at is null for update;
  if not found or not exists(select 1 from public.membership_subscriptions where user_id=p_user_id and provider_mode=p_mode and current_period_start <= now() and current_period_end > now()) then raise exception 'GAME_MEMBERSHIP_REQUIRED'; end if;
  current_game := public.current_member_game(p_user_id,p_mode);
  if current_game is not null then return current_game; end if;
  if p_game = 'memory' then
    if jsonb_typeof(p_secret->'board') <> 'array' or jsonb_array_length(p_secret->'board') <> 6 then raise exception 'INVALID_GAME'; end if;
    p_secret := p_secret || jsonb_build_object('limit',p_limit);
  elsif (p_secret->>'reward')::integer not in (5,10,15) then raise exception 'INVALID_GAME'; end if;
  insert into public.member_game_sessions(user_id,provider_mode,game,game_secret,game_progress)
  values(p_user_id,p_mode,p_game,p_secret,'{"found":[],"pending":null,"attempts":0}'::jsonb) returning * into s;
  return public.member_game_view(s);
end $$;
revoke all on function public.start_member_game(uuid,text,text,jsonb,integer) from public, anon, authenticated;
grant execute on function public.start_member_game(uuid,text,text,jsonb,integer) to service_role;

create function public.play_member_game(p_user_id uuid, p_mode text, p_index integer)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare s public.member_game_sessions%rowtype; progress jsonb; found_cards jsonb; pending integer; attempts integer; matched boolean; result jsonb; pairs integer;
begin
  if p_index is null or p_index not between 0 and 5 then raise exception 'INVALID_GAME'; end if;
  perform 1 from public.users where id=p_user_id and is_active and deleted_at is null for update;
  if not found or not exists(select 1 from public.membership_subscriptions where user_id=p_user_id and provider_mode=p_mode and current_period_start <= now() and current_period_end > now()) then raise exception 'GAME_MEMBERSHIP_REQUIRED'; end if;
  perform public.current_member_game(p_user_id,p_mode);
  select * into s from public.member_game_sessions where user_id=p_user_id and provider_mode=p_mode and closed_at is null for update;
  if not found then raise exception 'GAME_NOT_AVAILABLE'; end if;
  if s.reward_percent is not null then return public.member_game_view(s); end if;
  if s.game = 'robin' then
    if p_index > 2 then raise exception 'INVALID_GAME'; end if;
    update public.member_game_sessions set envelope=p_index,reward_percent=(game_secret->>'reward')::integer where id=s.id returning * into s;
    return public.member_game_view(s);
  end if;
  progress := s.game_progress; found_cards := coalesce(progress->'found','[]'::jsonb); pending := (progress->>'pending')::integer;
  attempts := coalesce((progress->>'attempts')::integer,0);
  if found_cards @> to_jsonb(p_index) or pending = p_index then return public.member_game_view(s); end if;
  if pending is null then
    progress := jsonb_set(progress,'{pending}',to_jsonb(p_index));
    update public.member_game_sessions set game_progress=progress where id=s.id returning * into s;
    return public.member_game_view(s);
  end if;
  attempts := attempts+1;
  matched := s.game_secret->'board'->>pending = s.game_secret->'board'->>p_index;
  if matched then found_cards := found_cards || jsonb_build_array(pending,p_index); end if;
  progress := jsonb_build_object('found',found_cards,'pending',null,'attempts',attempts);
  pairs := jsonb_array_length(found_cards)/2;
  update public.member_game_sessions set game_progress=progress,
    reward_percent=case when pairs=3 then 15 when attempts >= (game_secret->>'limit')::integer then case when pairs>=2 then 10 else 5 end else null end
    where id=s.id returning * into s;
  result := public.member_game_view(s);
  -- The two revealed faces are transient; the stored state hides non-matches again.
  return result || jsonb_build_object('reveal',jsonb_build_object('indices',jsonb_build_array(pending,p_index),'values',jsonb_build_array((s.game_secret->'board'->>pending)::integer,(s.game_secret->'board'->>p_index)::integer),'matched',matched));
end $$;
revoke all on function public.play_member_game(uuid,text,integer) from public, anon, authenticated;
grant execute on function public.play_member_game(uuid,text,integer) to service_role;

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
    if not existing or p_game_id is distinct from s.id or s.reward_percent is null then raise exception 'GAME_NOT_AVAILABLE'; end if;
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
