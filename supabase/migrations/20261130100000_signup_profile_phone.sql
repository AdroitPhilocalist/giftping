-- Save the phone supplied during email sign-up in the existing profile, even
-- when email confirmation means there is no authenticated session yet.
-- OAuth and existing users may legitimately have no phone; never mark it verified.
create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_phone text := new.raw_user_meta_data->>'signup_phone';
begin
  insert into public.users (id, email, full_name, phone)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1)),
    case when v_phone ~ '^[6-9][0-9]{9}$' then v_phone else null end
  );
  return new;
end;
$$;
