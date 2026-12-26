-- Bitcoin by place, like the prize against rivals. race_won stays until no server calls it any more.
create function public.race_paid(p_id uuid, p_btc integer, p_win boolean) returns integer
language sql set search_path = '' as $$
  update public.players set btc = btc + p_btc, wins = wins + p_win::integer where id = p_id returning btc;
$$;
revoke execute on function public.race_paid from public, anon, authenticated;
grant execute on function public.race_paid to service_role;
