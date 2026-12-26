import { randomUUID } from 'node:crypto';
import type { Race } from './room';

const TOP_SPEED = 60; // m/s. Nobody in the game keeps this up, so a faster race was not skied
const PATIENCE = 5000; // ms

export type Row = { race_id: string; loc: string; seed: number; name: string; place: number; time_ms: number | null; ranked: boolean };

/** One row a player. Null for a race that nobody finished, or that cannot have happened. */
export function rows({ loc, seed, finish, results, ranked }: Race, race_id: string): Row[] | null {
  const times = results.filter((r) => r.time).map((r) => r.time / 1000);
  if (!times.length || finish / Math.min(...times) > TOP_SPEED) return null;
  return results.map((r, i) => ({ race_id, loc, seed, name: r.name, place: i + 1, time_ms: r.time || null, ranked }));
}

/** Writes a finished race to Supabase. All rows go in one request, so a race is there whole or not at all. The game never waits for it. */
export const saver = (url: string, key: string, send: typeof fetch = fetch) => async (race: Race): Promise<void> => {
  const body = rows(race, randomUUID());
  if (!body) return;
  try {
    // The secret keys are no JWTs: they go in this header only.
    const r = await send(`${url}/rest/v1/race_results`, { method: 'POST', headers: { apikey: key, 'content-type': 'application/json', prefer: 'return=minimal' }, body: JSON.stringify(body), signal: AbortSignal.timeout(PATIENCE) });
    if (!r.ok) console.error('race not saved', r.status, await r.text());
  } catch (e) { console.error('race not saved', e); }
};
