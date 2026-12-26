-- Ranked multiplayer: lost races and EXP beside the wins. The ranks themselves are in packages/sim/src/rank.ts.
begin;
alter table public.players add column losses integer not null default 0, add column exp integer not null default 0 check (exp >= 0);
create index on public.players (exp desc) where wins + losses > 0;

-- After a race. Nobody falls out of a rank they have reached: 300 EXP each, the seventh is the last. gain: what really came or went.
create function public.race_ranked(p_id uuid, p_btc integer, p_exp integer, p_win boolean) returns table (btc integer, exp integer, wins integer, losses integer, gain integer)
language sql set search_path = '' as $$
  with old as (select o.id, o.exp from public.players o where o.id = p_id for update)
  update public.players p set btc = p.btc + p_btc, wins = p.wins + p_win::integer, losses = p.losses + (not p_win)::integer, exp = greatest(old.exp + p_exp, least(old.exp / 300, 6) * 300)
  from old where p.id = old.id returning p.btc, p.exp, p.wins, p.losses, p.exp - old.exp;
$$;
-- The ranking. value stays the wins, for games that are open since before.
create function public.ladder(p_country text, p_token text) returns table (place bigint, name text, country text, value integer, losses integer, exp integer, you boolean)
language sql stable set search_path = '' as $$
  select * from (
    select row_number() over (order by p.exp desc, p.wins desc, p.created_at) as place, p.name, p.country, p.wins as value, p.losses, p.exp, coalesce(p.token_hash = p_token, false) as you
    from public.players p where p.wins + p.losses > 0 and (p_country is null or p.country = p_country)
  ) r where r.place <= 50 or r.you order by r.place;
$$;

-- These two only tell more than before.
drop function public.player_me(text);
create function public.player_me(p_token text) returns table (id uuid, uid integer, name text, country text, btc integer, wins integer, losses integer, exp integer, muted boolean, google boolean, code boolean)
language sql stable set search_path = '' as $$
  select id, uid, name, country, btc, wins, losses, exp, coalesce(muted_until > now(), false), google_hash is not null, code_hash is not null from public.players where token_hash = p_token;
$$;
drop function public.player_seen(text, inet);
create function public.player_seen(p_token text, p_ip inet) returns table (id uuid, muted boolean, banned boolean, exp integer, wins integer, losses integer)
language sql set search_path = '' as $$
  update public.players p set last_login = now(), register_ip = coalesce(p.register_ip, p_ip) where p.token_hash = p_token
  returning p.id, coalesce(p.muted_until > now(), false), exists (select from public.ip_ban_list b where p_ip operator(pg_catalog.<<=) b.ip or p.register_ip operator(pg_catalog.<<=) b.ip), p.exp, p.wins, p.losses;
$$;
revoke execute on function public.race_ranked, public.ladder, public.player_me, public.player_seen from public, anon, authenticated;
grant execute on function public.race_ranked, public.ladder, public.player_me, public.player_seen to service_role;
commit;
