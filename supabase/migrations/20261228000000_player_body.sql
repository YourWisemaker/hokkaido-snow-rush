-- Whether a player's skier is a man or a woman. Read from the save by the database itself, so it is there for everybody at once and never behind.
begin;
-- A save is text from a browser: one that cannot be read, or an old one without the choice, is the man everybody had before.
create function public.save_body(p_save text) returns text
language plpgsql immutable set search_path = '' as $$
begin
  return case when p_save::jsonb ->> 'body' = 'woman' then 'woman' else 'man' end;
exception when others then return 'man';
end $$;
revoke execute on function public.save_body(text) from public, anon, authenticated;
grant execute on function public.save_body(text) to service_role;
alter table public.players add column body text not null generated always as (public.save_body(save)) stored;
commit;
