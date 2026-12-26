-- Where a linked player registered from and when they were last here, and the addresses that are kept out of multiplayer.
-- Players from before get the address of their next visit: none was stored until now. Their last login is when they last saved.
alter table public.players add column register_ip inet, add column last_login timestamptz not null default now();
update public.players set last_login = seen_at;

create table public.ip_ban_list (
  ip inet primary key, -- one address, or a network: 2001:db8:1:2::/64 is one home
  reason text,
  created_at timestamptz not null default now()
);
alter table public.ip_ban_list enable row level security; -- no policies: nobody with a public key gets in
revoke all on public.ip_ban_list from anon, authenticated;
grant select, insert, update, delete on public.ip_ban_list to service_role;

-- A player shows up. Banned when the address they come from or the one they registered from is on the list.
create function public.player_seen(p_token text, p_ip inet) returns table (id uuid, muted boolean, banned boolean)
language sql set search_path = '' as $$
  update public.players p set last_login = now(), register_ip = coalesce(p.register_ip, p_ip) where p.token_hash = p_token
  returning p.id, coalesce(p.muted_until > now(), false), exists (select from public.ip_ban_list b where p_ip operator(pg_catalog.<<=) b.ip or p.register_ip operator(pg_catalog.<<=) b.ip);
$$;
revoke execute on function public.player_seen from public, anon, authenticated;
grant execute on function public.player_seen to service_role;
