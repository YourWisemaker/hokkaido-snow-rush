-- Bitcoin is play money of this game: one for each multiplayer win, given by the race server and never by the browser.
alter table public.players add column btc integer not null default 0 check (btc >= 0), add column wins integer not null default 0, add column muted_until timestamptz;
create index on public.players (wins desc) where wins > 0;

alter table public.race_results drop constraint race_results_place_check, add constraint race_results_place_check check (place between 1 and 6);

-- a asked b. Friends once b said yes.
create table public.friends (
  a uuid not null references public.players on delete cascade,
  b uuid not null references public.players on delete cascade,
  yes boolean not null default false,
  at timestamptz not null default now(),
  primary key (a, b), check (a <> b)
);
create index on public.friends (b);
-- What somebody reported in the chat. The only chat lines that are kept.
create table public.reports (
  by_id uuid not null references public.players on delete cascade,
  about_id uuid not null references public.players on delete cascade,
  text text not null,
  at timestamptz not null default now()
);
create index on public.reports (about_id, at);
create index on public.reports (by_id);
alter table public.friends enable row level security;
alter table public.reports enable row level security;
revoke all on public.friends, public.reports from anon, authenticated;
grant select, insert, update, delete on public.friends, public.reports to service_role;

create function public.player_me(p_token text) returns table (id uuid, uid integer, name text, country text, btc integer, wins integer, muted boolean, google boolean, code boolean)
language sql stable set search_path = '' as $$
  select id, uid, name, country, btc, wins, coalesce(muted_until > now(), false), google_hash is not null, code_hash is not null from public.players where token_hash = p_token;
$$;
-- Only with a transfer code as the other way back: otherwise a lost device is a lost account.
create function public.player_unlink(p_token text) returns boolean
language sql set search_path = '' as $$
  with u as (update public.players set google_hash = null where token_hash = p_token and code_hash is not null returning 1) select exists (select from u);
$$;
create function public.race_won(p_id uuid) returns integer
language sql set search_path = '' as $$
  update public.players set btc = btc + 1, wins = wins + 1 where id = p_id returning btc;
$$;
create function public.ranks(p_country text, p_token text) returns table (place bigint, name text, country text, value integer, you boolean)
language sql stable set search_path = '' as $$
  select * from (
    select row_number() over (order by wins desc, created_at) as place, name, country, wins as value, coalesce(token_hash = p_token, false) as you
    from public.players where wins > 0 and (p_country is null or country = p_country)
  ) r where r.place <= 50 or r.you order by r.place;
$$;

-- sent, friends, nobody, full, moved. Asking somebody who has asked already makes friends.
create function public.friend_add(p_token text, p_uid integer) returns text
language plpgsql set search_path = '' as $$
declare me uuid; other uuid;
begin
  select id into me from public.players where token_hash = p_token;
  if me is null then return 'moved'; end if;
  select id into other from public.players where uid = p_uid;
  if other is null or other = me then return 'nobody'; end if;
  update public.friends set yes = true where a = other and b = me;
  if found then return 'friends'; end if;
  if (select count(*) from public.friends where a = me) >= 100 or (select count(*) from public.friends where b = other and not yes) >= 100 then return 'full'; end if;
  insert into public.friends (a, b) values (me, other) on conflict do nothing;
  return 'sent';
end $$;
-- state: friend, asks (waits for me), asked (waits for them).
create function public.friend_list(p_token text) returns table (uid integer, name text, state text)
language sql stable set search_path = '' as $$
  select o.uid, o.name, case when f.yes then 'friend' when f.b = me.id then 'asks' else 'asked' end
  from public.players me join public.friends f on me.id in (f.a, f.b) join public.players o on o.id = case when f.a = me.id then f.b else f.a end
  where me.token_hash = p_token order by f.yes, f.at desc limit 200;
$$;
create function public.friend_drop(p_token text, p_uid integer) returns boolean
language sql set search_path = '' as $$
  with me as (select id from public.players where token_hash = p_token), o as (select id from public.players where uid = p_uid),
  d as (delete from public.friends f using me, o where (f.a = me.id and f.b = o.id) or (f.a = o.id and f.b = me.id))
  select exists (select from me);
$$;
-- Three different players within a day silence somebody for a day.
create function public.chat_report(p_by uuid, p_about uuid, p_text text) returns boolean
language plpgsql set search_path = '' as $$
begin
  insert into public.reports (by_id, about_id, text) values (p_by, p_about, p_text);
  if (select count(distinct by_id) from public.reports where about_id = p_about and at > now() - interval '1 day') < 3 then return false; end if;
  update public.players set muted_until = now() + interval '1 day' where id = p_about;
  return true;
end $$;

revoke execute on function public.player_me, public.player_unlink, public.race_won, public.ranks, public.friend_add, public.friend_list, public.friend_drop, public.chat_report from public, anon, authenticated;
grant execute on function public.player_me, public.player_unlink, public.race_won, public.ranks, public.friend_add, public.friend_list, public.friend_drop, public.chat_report to service_role;
