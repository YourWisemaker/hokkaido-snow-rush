import { CHALLENGES, TOUR } from '../config/challenges';
import { draw, PITY, POOL, PULL_COST, type PullCount, type Pulled } from '../config/gacha';
import { DEFAULT_EQUIPPED, forSale, GEAR, gearById, type GearSlot } from '../config/gear';
import { LOCATION_IDS } from '@snow/sim/locations';
import type { GearLook, LocationId, RunSetup } from '../contracts';
import { createStore } from '../core/store';
import { MAX_RIVALS } from '@snow/sim/race';
import type { RunStats } from '@snow/sim/sim';

const KEY = 'hokkaido-snow-rush/v1';
export interface RunRecord { name: string; loc: LocationId; score: number; distance: number; topSpeed: number; at: number }
/** A race over the line. Times are not comparable with scores, so they have a board of their own. */
export interface RaceRecord { name: string; loc: LocationId; time: number; place: number; of: number; at: number }
export interface Settings { music: number; sfx: number; bright: number; quality: 'auto' | 'lowest' | 'low' | 'medium' | 'high'; yuki: boolean }
export interface Profile {
  name: string; coins: number; owned: string[]; equipped: Record<GearSlot, string>;
  challenges: Record<string, { best: number; done: boolean }>; leaderboard: RunRecord[]; settings: Settings; runs: number;
  races: RaceRecord[]; wins: { line: number; free: number }; // finish line and unlimited, against rivals
  playTime: number; // seconds on the snow
  setup: RunSetup; // how the next run is played
  played: LocationId[]; // mountains with a finished run
  pity: number; // pulls since the last SSR
  body: 'man' | 'woman'; // the skier's, and the cut of everything they wear
}
const fresh = (): Profile => ({
  name: 'Skier', coins: 0, owned: Object.values(DEFAULT_EQUIPPED), equipped: { ...DEFAULT_EQUIPPED },
  challenges: {}, leaderboard: [], settings: { music: 0.6, sfx: 0.8, bright: 1, quality: 'auto', yuki: true }, runs: 0, races: [], wins: { line: 0, free: 0 }, playTime: 0, setup: { finish: false, rivals: 0 }, played: [], pity: 0, body: 'man',
});

/** Best ten per location, best first. */
function top<T extends { loc: LocationId }>(board: T[], order: (a: T, b: T) => number): T[] {
  const seen: Record<string, number> = {};
  return [...board].sort(order).filter((r) => (seen[r.loc] = (seen[r.loc] ?? 0) + 1) <= 10);
}
const trim = (board: RunRecord[]) => top(board, (a, b) => b.score - a.score), fastest = (races: RaceRecord[]) => top(races, (a, b) => a.time - b.time);
const num = (v: unknown, d = 0) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(1e9, Math.max(0, v)) : d);
const text = (v: unknown, d: string) => (typeof v === 'string' && v.trim() ? v.slice(0, 16) : d);

/** Saved data is untrusted: it may be old, hand edited or truncated. Anything malformed falls back to a default. */
export function parseProfile(raw: string | null): Profile {
  const base = fresh();
  if (!raw) return base;
  try {
    const p = JSON.parse(raw) as Partial<Profile>;
    const vol = (v: unknown, d: number) => Math.min(1, num(v, d));
    const owned = [...new Set([...base.owned, ...(Array.isArray(p.owned) ? p.owned.filter((id) => gearById(id)) : [])])];
    const quality = p.settings?.quality;
    const challenges: Profile['challenges'] = {};
    for (const c of CHALLENGES) {
      const got = p.challenges?.[c.id];
      if (!got) continue;
      const done = got.done === true;
      // Unfinished stays below the goal, so a goal that got easier can still be reached.
      challenges[c.id] = { best: Math.min(done ? c.goal : c.goal - 1, num(got.best)), done };
      if (done) for (const g of GEAR) if (g.challenge === c.id && !owned.includes(g.id)) owned.push(g.id);
    }
    const leaderboard = (Array.isArray(p.leaderboard) ? p.leaderboard : [])
      .filter((r) => r && LOCATION_IDS.includes(r.loc) && [r.score, r.distance, r.topSpeed].every(Number.isFinite))
      .map((r) => ({ name: text(r.name, base.name), loc: r.loc, score: num(r.score), distance: num(r.distance), topSpeed: num(r.topSpeed), at: num(r.at) }));
    const races = (Array.isArray(p.races) ? p.races : [])
      .filter((r) => r && LOCATION_IDS.includes(r.loc) && [r.time, r.place, r.of].every((v) => Number.isFinite(v) && v > 0))
      .map((r) => ({ name: text(r.name, base.name), loc: r.loc, time: num(r.time), place: num(r.place), of: num(r.of), at: num(r.at) }));
    const equipped = { ...base.equipped };
    for (const slot of Object.keys(equipped) as GearSlot[]) {
      const id = p.equipped?.[slot];
      if (id && owned.includes(id) && gearById(id)?.slot === slot) equipped[slot] = id;
    }
    return {
      name: text(p.name, base.name),
      coins: num(p.coins), owned, equipped, challenges,
      leaderboard: trim(leaderboard),
      settings: { music: vol(p.settings?.music, 0.6), sfx: vol(p.settings?.sfx, 0.8), bright: Math.min(1.5, Math.max(0.5, num(p.settings?.bright, 1))), quality: quality === 'lowest' || quality === 'low' || quality === 'medium' || quality === 'high' ? quality : 'auto', yuki: p.settings?.yuki !== false },
      setup: { finish: p.setup?.finish === true, rivals: Math.min(MAX_RIVALS, Math.floor(num(p.setup?.rivals))) },
      played: LOCATION_IDS.filter((id) => (Array.isArray(p.played) && p.played.includes(id)) || leaderboard.some((r) => r.loc === id)), // older saves only have the board
      runs: num(p.runs), races: fastest(races), wins: { line: num(p.wins?.line), free: num(p.wins?.free) }, playTime: num(p.playTime), pity: Math.min(PITY - 1, Math.floor(num(p.pity))), body: p.body === 'woman' ? 'woman' : 'man',
    };
  } catch { return base; }
}
const read = () => { try { return localStorage.getItem(KEY); } catch { return null; } };
export const profile = createStore<Profile>(parseProfile(read()));
profile.subscribe(() => { try { localStorage.setItem(KEY, JSON.stringify(profile.get())); } catch { /* storage blocked: the session still works */ } });

export function buy(id: string): boolean {
  const g = gearById(id), p = profile.get();
  if (!g || !forSale(g) || p.owned.includes(id) || p.coins < g.price) return false;
  profile.set({ coins: p.coins - g.price, owned: [...p.owned, id] });
  return true;
}
/** Every outfit in the gacha is owned: there is nothing left to pay for. */
export const poolComplete = (p: Profile) => POOL.every((g) => p.owned.includes(g.id));
/** Pays, draws and saves in one step, so closing the page during the animation loses nothing. Null if it cannot be paid. */
export function pull(count: PullCount, rand: () => number = Math.random): Pulled[] | null {
  const p = profile.get(), cost = PULL_COST[count];
  if (p.coins < cost || poolComplete(p)) return null;
  const { pulled, pity } = draw(count, p.pity, p.owned, rand);
  const back = pulled.reduce((sum, x) => sum + x.refund, 0);
  profile.set({ coins: p.coins - cost + back, pity, owned: [...new Set([...p.owned, ...pulled.map((x) => x.item.id)])] });
  return pulled;
}
export function equip(id: string): boolean {
  const g = gearById(id), p = profile.get();
  if (!g || !p.owned.includes(id)) return false;
  profile.set({ equipped: { ...p.equipped, [g.slot]: id } });
  return true;
}
type Worn = Pick<Profile, 'equipped'> & Partial<Pick<Profile, 'body'>>;
export function gearLook(p: Worn): GearLook {
  const c = (s: GearSlot) => gearById(p.equipped[s])!.colors;
  const outfit = gearById(p.equipped.outfit)!;
  const [jacket, jacketAccent, pants] = c('outfit'), [skis, skisAccent] = c('skis');
  const hat = outfit.shape ?? (outfit.ownHat ? 'pom' : gearById(p.equipped.hat)!.shape!); // under a costume's own headgear only the plain hat comes off cleanly
  return { jacket, jacketAccent, pants, skis, skisAccent, goggles: c('goggles')[0], hat: c('hat')[0], pattern: outfit.pattern, costume: outfit.costume, body: p.body === 'woman' && outfit.costume !== 'yuki' ? 'woman' : undefined, // Yuki is Yuki on everybody
   
    shapes: (['skis', 'hat', 'goggles'] as const).map((s) => s === 'hat' ? hat : gearById(p.equipped[s])!.shape!) };
}
/** What somebody wears, short enough to send along, and back again. Unknown pieces turn into the plain ones. */
export const gearIds = (p: Worn): string => [...Object.values(p.equipped), ...(p.body === 'woman' ? ['woman'] : [])].join('.');
export function lookOf(ids: string): GearLook {
  const equipped = { ...DEFAULT_EQUIPPED };
  for (const g of ids.split('.').map(gearById)) if (g) equipped[g.slot] = g.id;
  return gearLook({ equipped, body: ids.split('.').includes('woman') ? 'woman' : 'man' });
}
export const skiStats = (p: Profile) => gearById(p.equipped.skis)!.stats!;

/** What a running total stood at when a run began, so that the run's own count can be added again and again. */
const before = new WeakMap<RunStats, Profile['challenges']>();

/** Courses done, once for the finish line and once for a real run without one. The boards never lose a course, so they are the record. */
const toured = (p: Profile) => new Set(p.races.filter((r) => TOUR.includes(r.loc)).map((r) => r.loc)).size + new Set(p.leaderboard.filter((r) => TOUR.includes(r.loc) && r.distance >= 1000).map((r) => r.loc)).size;

/** Challenges this run has just completed. Pays out and unlocks gear at once, so quitting never loses them. */
export function updateChallenges(stats: RunStats, loc: LocationId): string[] {
  const p = profile.get();
  if (!before.has(stats)) before.set(stats, p.challenges);
  const next = { ...p.challenges }, start = before.get(stats)!;
  const done: string[] = [];
  let coins = p.coins, owned = p.owned, changed = false;
  for (const c of CHALLENGES) {
    if (c.loc && c.loc !== loc) continue;
    const value = c.every ? c.every.filter((id) => next[id]?.done).length : c.tour ? toured(p) : Math.floor(c.value(stats)) + (c.total ? start[c.id]?.best ?? 0 : 0), had = next[c.id];
    if (had?.done || value <= (had?.best ?? 0)) continue;
    const finished = value >= c.goal;
    next[c.id] = { best: Math.min(value, c.goal), done: finished };
    changed = true;
    if (finished) {
      done.push(c.id);
      coins += c.coins;
      owned = [...owned, ...GEAR.filter((g) => g.challenge === c.id).map((g) => g.id)];
    }
  }
  if (changed) profile.set({ challenges: next, coins, owned });
  return done;
}
const withPlayed = (p: Profile, loc: LocationId) => (p.played.includes(loc) ? p.played : [...p.played, loc]);
/** Mountains that open once these have been skied. */
export const LOCKED: Partial<Record<LocationId, LocationId[]>> = { teine: TOUR.filter((id) => id !== 'teine'), kurodake: ['teine'] };
export const toUnlock = (p: Pick<Profile, 'played'>, loc: LocationId) => (LOCKED[loc] ?? []).filter((id) => !p.played.includes(id));
export const isOpen = (p: Pick<Profile, 'played'>, loc: LocationId) => toUnlock(p, loc).length === 0;
/** Banks a finished run. Returns its place on the board for this location, 0 = first. */
export function recordRun(stats: RunStats, loc: LocationId, at: number, won = false): number {
  const p = profile.get();
  const rec: RunRecord = { name: p.name, loc, score: Math.round(stats.score), distance: Math.round(stats.distance), topSpeed: Math.round(stats.topSpeed * 3.6), at };
  const board = [...p.leaderboard, rec].sort((a, b) => b.score - a.score);
  const place = board.filter((r) => r.loc === loc).indexOf(rec);
  profile.set({ coins: p.coins + stats.coins, runs: p.runs + 1, played: withPlayed(p, loc), leaderboard: trim(board), wins: won ? { ...p.wins, free: p.wins.free + 1 } : p.wins });
  return place;
}
/** Banks a race. `result` is null for whoever did not reach the line. */
export function recordRace(stats: RunStats, loc: LocationId, prize: number, result: Pick<RaceRecord, 'time' | 'place' | 'of' | 'at'> | null): void {
  const p = profile.get(), won = result?.place === 1 && result.of > 1;
  profile.set({
    coins: p.coins + stats.coins + prize, runs: p.runs + 1, played: withPlayed(p, loc),
    races: result ? fastest([...p.races, { name: p.name, loc, ...result }]) : p.races, wins: won ? { ...p.wins, line: p.wins.line + 1 } : p.wins,
  });
}
export const addPlayTime = (seconds: number): void => { if (seconds > 0) profile.set({ playTime: profile.get().playTime + seconds }); };
