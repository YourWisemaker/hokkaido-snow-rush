-- When a friend was last there. last_login is written when somebody comes, now also when they leave.
begin;
create function public.player_left(p_id uuid) returns boolean
language sql set search_path = '' as $$
  with p as (update public.players set last_login = now() where id = p_id returning 1) select exists (select from p);
$$;
-- ago: seconds since a friend was there. Null for whoever is no friend yet.
drop function public.friend_list(text);
create function public.friend_list(p_token text) returns table (uid integer, name text, state text, ago integer)
language sql stable set search_path = '' as $$
  select o.uid, o.name, case when f.yes then 'friend' when f.b = me.id then 'asks' else 'asked' end,
    case when f.yes then greatest(0, extract(epoch from now() - o.last_login))::integer end
  from public.players me join public.friends f on me.id in (f.a, f.b) join public.players o on o.id = case when f.a = me.id then f.b else f.a end
  where me.token_hash = p_token order by f.yes, f.at desc limit 200;
$$;
revoke execute on function public.player_left, public.friend_list from public, anon, authenticated;
grant execute on function public.player_left, public.friend_list to service_role;
commit;
