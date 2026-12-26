-- One row for each player of a finished race. Only the race server writes and reads it, with its secret key.
create table public.race_results (
  id bigint generated always as identity primary key,
  race_id uuid not null,
  finished_at timestamptz not null default now(),
  loc text not null,
  seed bigint not null,
  name text not null check (char_length(name) between 1 and 16),
  place smallint not null check (place between 1 and 4),
  time_ms integer check (time_ms > 0), -- null: did not finish
  unique (race_id, place)
);

alter table public.race_results enable row level security; -- no policies: nobody with a public key gets in
revoke all on public.race_results from anon, authenticated;
grant select, insert on public.race_results to service_role;
