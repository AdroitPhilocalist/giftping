-- Six individually scored drops. The database owns the lane sequence, deadline,
-- progress and discount. A stale retry can never count twice.
alter table public.member_game_sessions drop constraint member_game_sessions_game_check;
alter table public.member_game_sessions add constraint member_game_sessions_game_check check (game in ('robin','memory','catch'));

create or replace function public.member_game_view(s public.member_game_sessions) returns jsonb
language plpgsql stable set search_path = '' as $$
declare cards jsonb := '[]'::jsonb; i integer; found_cards jsonb; pending integer; v integer;
begin
  if s.game = 'catch' then
    return jsonb_build_object('id',s.id,'game',s.game,'reward_percent',s.reward_percent,'envelope',null,'memory',null,
      'catch',jsonb_build_object('round',coalesce((s.game_progress->>'round')::integer,0),'caught',coalesce((s.game_progress->>'caught')::integer,0),
        'lane',case when s.reward_percent is null and s.game_progress->>'started_at' is not null then (s.game_secret->'lanes'->>(coalesce((s.game_progress->>'round')::integer,0)))::integer else null end,
        'started_at',s.game_progress->>'started_at','server_now',clock_timestamp()));
  end if;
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

create function public.start_member_catch(p_user_id uuid, p_mode text, p_lanes jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare s public.member_game_sessions%rowtype; current_game jsonb; v jsonb;
begin
  if p_mode is null or p_mode not in ('test','live') or jsonb_typeof(p_lanes) <> 'array' or jsonb_array_length(p_lanes) <> 6 then raise exception 'INVALID_GAME'; end if;
  for v in select value from jsonb_array_elements(p_lanes) loop
    if jsonb_typeof(v) <> 'number' or v::text not in ('0','1','2') then raise exception 'INVALID_GAME'; end if;
  end loop;
  perform 1 from public.users where id=p_user_id and is_active and deleted_at is null for update;
  if not found or not exists(select 1 from public.membership_subscriptions where user_id=p_user_id and provider_mode=p_mode and current_period_start <= now() and current_period_end > now()) then raise exception 'GAME_MEMBERSHIP_REQUIRED'; end if;
  current_game := public.current_member_game(p_user_id,p_mode);
  if current_game is not null then return current_game; end if;
  insert into public.member_game_sessions(user_id,provider_mode,game,game_secret,game_progress)
  values(p_user_id,p_mode,'catch',jsonb_build_object('lanes',p_lanes),'{"round":0,"caught":0,"started_at":null}'::jsonb) returning * into s;
  return public.member_game_view(s);
end $$;
revoke all on function public.start_member_catch(uuid,text,jsonb) from public, anon, authenticated;
grant execute on function public.start_member_catch(uuid,text,jsonb) to service_role;

create function public.play_member_catch(p_user_id uuid,p_mode text,p_round integer,p_lane integer)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare s public.member_game_sessions%rowtype; r integer; hits integer; started timestamptz; t timestamptz := clock_timestamp();
begin
  if p_mode is null or p_mode not in ('test','live') or p_round is null or p_round not between 0 and 6 or (p_lane is not null and p_lane not between -1 and 2) then raise exception 'INVALID_GAME'; end if;
  perform 1 from public.users where id=p_user_id and is_active and deleted_at is null for update;
  if not found or not exists(select 1 from public.membership_subscriptions where user_id=p_user_id and provider_mode=p_mode and current_period_start <= now() and current_period_end > now()) then raise exception 'GAME_MEMBERSHIP_REQUIRED'; end if;
  perform public.current_member_game(p_user_id,p_mode);
  select * into s from public.member_game_sessions where user_id=p_user_id and provider_mode=p_mode and closed_at is null for update;
  if not found or s.game <> 'catch' then raise exception 'GAME_NOT_AVAILABLE'; end if;
  if s.reward_percent is not null then return public.member_game_view(s); end if;
  r := coalesce((s.game_progress->>'round')::integer,0); hits := coalesce((s.game_progress->>'caught')::integer,0);
  started := (s.game_progress->>'started_at')::timestamptz;
  if p_round <> r then return public.member_game_view(s); end if;
  if started is null then
    if p_lane is not null then raise exception 'GAME_NOT_STARTED'; end if;
    update public.member_game_sessions set game_progress=jsonb_build_object('round',r,'caught',hits,'started_at',t) where id=s.id returning * into s;
    return public.member_game_view(s);
  end if;
  if p_lane is null then return public.member_game_view(s); end if;
  if p_lane = -1 and t < started + interval '8 seconds' then return public.member_game_view(s); end if;
  if p_lane >= 0 and t <= started + interval '8 seconds' and p_lane=(s.game_secret->'lanes'->>r)::integer then hits := hits+1; end if;
  r := r+1;
  update public.member_game_sessions set game_progress=jsonb_build_object('round',r,'caught',hits,'started_at',case when r<6 then t else null end),
    reward_percent=case when r=6 then case when hits>=4 then 15 when hits>=2 then 10 else 5 end else null end
    where id=s.id returning * into s;
  return public.member_game_view(s);
end $$;
revoke all on function public.play_member_catch(uuid,text,integer,integer) from public, anon, authenticated;
grant execute on function public.play_member_catch(uuid,text,integer,integer) to service_role;

create or replace function public.play_member_game(p_user_id uuid, p_mode text, p_index integer)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare s public.member_game_sessions%rowtype; progress jsonb; found_cards jsonb; pending integer; attempts integer; matched boolean; result jsonb; pairs integer;
begin
  if p_index is null or p_index not between 0 and 5 then raise exception 'INVALID_GAME'; end if;
  perform 1 from public.users where id=p_user_id and is_active and deleted_at is null for update;
  if not found or not exists(select 1 from public.membership_subscriptions where user_id=p_user_id and provider_mode=p_mode and current_period_start <= now() and current_period_end > now()) then raise exception 'GAME_MEMBERSHIP_REQUIRED'; end if;
  perform public.current_member_game(p_user_id,p_mode);
  select * into s from public.member_game_sessions where user_id=p_user_id and provider_mode=p_mode and closed_at is null for update;
  if not found then raise exception 'GAME_NOT_AVAILABLE'; end if;
  if s.game = 'catch' then raise exception 'INVALID_GAME'; end if;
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
