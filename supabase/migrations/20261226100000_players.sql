-- Players who joined the online board: their best results, and a copy of their progress.
-- Only the race server gets in, with its secret key. It stores hashes: neither a token, a transfer code nor a Google account can be read here.
create table public.players (
  id uuid primary key default gen_random_uuid(),
  token_hash text not null unique, -- the device that holds the token is the player
  code_hash text unique, -- transfer code, works once
  google_hash text unique, -- the linked Google account
  name text not null check (char_length(name) between 1 and 16),
  country text check (country ~ '^[A-Z]{2}$'),
  save text check (char_length(save) <= 60000),
  created_at timestamptz not null default now(),
  seen_at timestamptz not null default now()
);
create table public.bests (
  player_id uuid not null references public.players on delete cascade,
  loc text not null,
  kind text not null check (kind in ('score', 'time')), -- points, or ms to the finish line
  value integer not null check (value > 0),
  at timestamptz not null default now(),
  primary key (player_id, loc, kind)
);
create index on public.bests (loc, kind, value);

alter table public.players enable row level security; -- no policies: nobody with a public key gets in
alter table public.bests enable row level security;
revoke all on public.players, public.bests from anon, authenticated;
grant select, insert, update, delete on public.players, public.bests to service_role;

create function public.player_new(p_token text, p_name text, p_country text) returns boolean
language sql set search_path = '' as $$
  insert into public.players (token_hash, name, country) values (p_token, p_name, p_country) returning true;
$$;

-- Safe to repeat: a best only ever gets better. False when the token is no longer valid.
create function public.player_sync(p_token text, p_name text, p_country text, p_save text, p_bests jsonb) returns boolean
language plpgsql set search_path = '' as $$
declare me uuid;
begin
  update public.players set name = p_name, country = p_country, save = p_save, seen_at = now() where token_hash = p_token returning id into me;
  if me is null then return false; end if;
  insert into public.bests as b (player_id, loc, kind, value)
    select me, x.loc, x.kind, x.value from jsonb_to_recordset(p_bests) as x(loc text, kind text, value integer)
    on conflict (player_id, loc, kind) do update set value = excluded.value, at = now()
    where case when b.kind = 'time' then excluded.value < b.value else excluded.value > b.value end;
  return true;
end $$;

create function public.player_code(p_token text, p_code text) returns boolean
language sql set search_path = '' as $$
  with u as (update public.players set code_hash = p_code where token_hash = p_token returning 1) select exists (select from u);
$$;

-- False when the token is no longer valid, or the Google account already has other progress.
create function public.player_link(p_token text, p_google text) returns boolean
language plpgsql set search_path = '' as $$
begin
  update public.players set google_hash = p_google where token_hash = p_token;
  return found;
exception when unique_violation then return false;
end $$;

-- What a code or a Google account leads to. Taking it hands the player over: the old device's token and the code stop working.
create function public.player_claim(p_code text, p_google text, p_token text, p_take boolean) returns table (name text, country text, save text, google boolean)
language plpgsql set search_path = '' as $$
begin
  if p_take then
    return query update public.players p set token_hash = p_token, code_hash = null, seen_at = now() where p.code_hash = p_code or p.google_hash = p_google returning p.name, p.country, p.save, p.google_hash is not null;
  else
    return query select p.name, p.country, p.save, p.google_hash is not null from public.players p where p.code_hash = p_code or p.google_hash = p_google;
  end if;
end $$;

create function public.player_gone(p_token text) returns boolean
language sql set search_path = '' as $$
  with d as (delete from public.players where token_hash = p_token returning 1) select exists (select from d);
$$;

-- The best 50 of the world or of one country, and the asking player wherever they stand.
create function public.board(p_loc text, p_kind text, p_country text, p_token text) returns table (place bigint, name text, country text, value integer, you boolean)
language sql stable set search_path = '' as $$
  select * from (
    select row_number() over (order by case when p_kind = 'time' then b.value else -b.value end, b.at) as place, p.name, p.country, b.value, coalesce(p.token_hash = p_token, false) as you
    from public.bests b join public.players p on p.id = b.player_id
    where b.loc = p_loc and b.kind = p_kind and (p_country is null or p.country = p_country)
  ) r where r.place <= 50 or r.you order by r.place;
$$;

-- Postgres lets everybody call a new function, Supabase its public roles too.
revoke execute on function public.player_new, public.player_sync, public.player_code, public.player_link, public.player_claim, public.player_gone, public.board from public, anon, authenticated;
grant execute on function public.player_new, public.player_sync, public.player_code, public.player_link, public.player_claim, public.player_gone, public.board to service_role;
