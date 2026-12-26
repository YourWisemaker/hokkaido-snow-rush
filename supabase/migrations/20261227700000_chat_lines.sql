-- The chat is saved: world, region and private lines. Room chat goes with its room.
begin;
-- talk: 'world', 'region JP', or the accounts of two friends. to_id: only in private lines.
create table public.chat_lines (
  id bigint generated always as identity primary key,
  talk text not null,
  by_id uuid not null references public.players on delete cascade,
  to_id uuid references public.players on delete cascade,
  text text not null check (length(text) between 1 and 200),
  at timestamptz not null default now()
);
create index on public.chat_lines (talk, id);
create index on public.chat_lines (by_id);
create index on public.chat_lines (to_id);
alter table public.chat_lines enable row level security;
revoke all on public.chat_lines from public, anon, authenticated;
grant select, insert, update, delete on public.chat_lines to service_role;

-- The last private line each of the two has read.
alter table public.friends add column a_read bigint not null default 0, add column b_read bigint not null default 0;

create function public.chat_pair(p_one uuid, p_two uuid) returns text
language sql immutable set search_path = '' as $$ select least(p_one, p_two) || ' ' || greatest(p_one, p_two); $$;
-- The account of a friend. Null when they have not both said yes.
create function public.chat_friend(p_me uuid, p_uid integer) returns uuid
language sql stable set search_path = '' as $$
  select o.id from public.players o join public.friends f on f.yes and ((f.a = p_me and f.b = o.id) or (f.b = p_me and f.a = o.id)) where o.uid = p_uid;
$$;

-- p_hall: a hall, or null for a private line to p_uid. The id of the line, or null when p_uid is no friend.
create function public.chat_save(p_by uuid, p_hall text, p_uid integer, p_text text) returns bigint
language plpgsql set search_path = '' as $$
declare friend uuid; k text := p_hall; line bigint;
begin
  if p_hall is null then
    friend := public.chat_friend(p_by, p_uid);
    if friend is null then return null; end if;
    k := public.chat_pair(p_by, friend);
  end if;
  insert into public.chat_lines (talk, by_id, to_id, text) values (k, p_by, friend, p_text) returning id into line;
  -- The newest 1000 of each talk stay, or one script could fill the database.
  delete from public.chat_lines c where c.talk = k and c.id <= (select x.id from public.chat_lines x where x.talk = k order by x.id desc offset 1000 limit 1);
  return line;
end $$;
-- The 50 lines before p_before, the newest without it. Oldest first.
create function public.chat_past(p_me uuid, p_hall text, p_uid integer, p_before bigint) returns table (id bigint, uid integer, name text, text text, at bigint)
language sql stable set search_path = '' as $$
  select * from (
    select c.id, p.uid, p.name, c.text, extract(epoch from c.at)::bigint from public.chat_lines c join public.players p on p.id = c.by_id
    where c.talk = coalesce(p_hall, public.chat_pair(p_me, public.chat_friend(p_me, p_uid))) and (p_before is null or c.id < p_before) order by c.id desc limit 50
  ) l order by 1;
$$;
-- The last lines with every friend. fresh: not read yet.
create function public.chat_mates(p_me uuid) returns table (mate integer, fresh boolean, id bigint, uid integer, name text, text text, at bigint)
language sql stable set search_path = '' as $$
  select o.uid, l.by_id = o.id and l.id > case when f.a = p_me then f.a_read else f.b_read end, l.id, w.uid, w.name, l.text, extract(epoch from l.at)::bigint
  from public.friends f join public.players o on o.id = case when f.a = p_me then f.b else f.a end
  cross join lateral (select c.* from public.chat_lines c where c.talk = public.chat_pair(p_me, o.id) order by c.id desc limit 20) l
  join public.players w on w.id = l.by_id
  where p_me in (f.a, f.b) and f.yes order by l.id;
$$;
create function public.chat_read(p_me uuid, p_uid integer) returns boolean
language plpgsql set search_path = '' as $$
declare friend uuid := public.chat_friend(p_me, p_uid); last bigint;
begin
  select max(id) into last from public.chat_lines where talk = public.chat_pair(p_me, friend);
  update public.friends set a_read = case when a = p_me then last else a_read end, b_read = case when b = p_me then last else b_read end
  where last is not null and ((a = p_me and b = friend) or (a = friend and b = p_me));
  return found;
end $$;
-- A line of somebody else that p_me can see, to be reported.
create function public.chat_line(p_me uuid, p_region text, p_id bigint) returns table (by_id uuid, text text)
language sql stable set search_path = '' as $$
  select c.by_id, c.text from public.chat_lines c where c.id = p_id and c.by_id <> p_me and (c.talk in ('world', p_region) or c.to_id = p_me);
$$;
revoke execute on function public.chat_pair, public.chat_friend, public.chat_save, public.chat_past, public.chat_mates, public.chat_read, public.chat_line from public, anon, authenticated;
grant execute on function public.chat_pair, public.chat_friend, public.chat_save, public.chat_past, public.chat_mates, public.chat_read, public.chat_line to service_role;
commit;
