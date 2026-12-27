-- The list of items, and who owns what. For looking things up: the game reads neither, it has the items in apps/web/src/config/gear.ts.
-- Run supabase/items.sql after this, and again whenever an item changes.
begin;
create table public.items (
  id text primary key,
  slot text not null check (slot in ('skis', 'outfit', 'goggles', 'hat')),
  name_en text not null,
  name_jp text not null,
  price integer check (price >= 0), -- null: not for sale, it comes from the gacha or a challenge
  currency text not null default 'yen' check (currency in ('yen', 'btc')),
  rarity text check (rarity in ('r', 'sr', 'ssr')) -- null: common
);
alter table public.items enable row level security; -- no policies: nobody with a public key gets in
revoke all on public.items from anon, authenticated;
grant select, insert, update, delete on public.items to service_role;

-- A save is text from a browser: one that cannot be read owns nothing, and must not break the view for the others.
create function public.save_owned(p_save text) returns setof text
language plpgsql immutable set search_path = '' as $$
begin
  return query select distinct o from pg_catalog.jsonb_array_elements_text(p_save::jsonb -> 'owned') as o;
exception when others then return;
end $$;
revoke execute on function public.save_owned(text) from public, anon, authenticated;
grant execute on function public.save_owned(text) to service_role;

-- Read from the saves each time, so it is never behind. A save can be edited by its player: this is no proof of a purchase.
create view public.owned_items with (security_invoker = true) as
  select p.id as player_id, p.uid, p.name as player, i.id as item_id, i.slot, i.name_en, i.rarity
  from public.players p cross join lateral public.save_owned(p.save) as o(id) join public.items i on i.id = o.id;
revoke all on public.owned_items from anon, authenticated;
grant select on public.owned_items to service_role;
commit;
