-- Three accounts are free, three homes are not: reports from one address count as one, so nobody silences somebody alone.
create or replace function public.chat_report(p_by uuid, p_about uuid, p_text text) returns boolean
language plpgsql set search_path = '' as $$
begin
  insert into public.reports (by_id, about_id, text) values (p_by, p_about, p_text);
  if (
    select count(distinct coalesce(pg_catalog.network(pg_catalog.set_masklen(p.register_ip, case pg_catalog.family(p.register_ip) when 6 then 64 else 32 end))::text, p.id::text))
    from public.reports r join public.players p on p.id = r.by_id where r.about_id = p_about and r.at > now() - interval '1 day'
  ) < 3 then return false; end if;
  update public.players set muted_until = now() + interval '1 day' where id = p_about;
  return true;
end $$;
