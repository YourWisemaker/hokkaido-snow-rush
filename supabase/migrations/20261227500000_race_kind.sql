-- Casual or ranked. Races from before stay null: ranks came with v0.1.45.
alter table public.race_results add column ranked boolean;
-- A casual race pays through race_paid without a win, a ranked one through race_ranked.
