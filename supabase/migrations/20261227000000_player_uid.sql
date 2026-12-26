-- A public number for every player, nine digits, to be found by friends. It proves nothing and opens nothing.
-- The default runs once for each row, so players who are already here get theirs now.
alter table public.players add column uid integer not null unique default 100000000 + floor(random() * 900000000)::integer;
