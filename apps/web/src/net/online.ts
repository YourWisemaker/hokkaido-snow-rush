import type { BoardRow, Card, Claimed, Friend, Tally } from '@snow/sim/wire';
import type { LocationId } from '../contracts';
import { createStore } from '../core/store';
import { game } from '../state/game';
import { parseProfile, profile, type Profile } from '../state/profile';
import { awake, SERVER } from './server';

const KEY = 'hokkaido-snow-rush/online';
const CALM = 5000; // ms without a change before progress is sent

/** token: proves to the server that this device is the player. Null: not linked. google: an account is linked too. */
export interface Online { token: string | null; country: string | null; guessed: boolean; moved: boolean; google: boolean; uid: number | null; btc: number; code: boolean; tally: Tally }
export const NO_RACES: Tally = { exp: 0, wins: 0, losses: 0 };

const names = new Intl.DisplayNames(['en'], { type: 'region', fallback: 'none' });
const GROUPS = ['EU', 'EZ', 'UN', 'QO', 'XA', 'XB', 'ZZ']; // the browser has names for these, but nobody lives there
const A = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'];
/** Every region the browser can name, by name. Old codes turn into another one and drop out. */
export const REGIONS = A.flatMap((a) => A.map((b) => a + b))
  .filter((c) => !GROUPS.includes(c) && names.of(c) && Intl.getCanonicalLocales(`und-${c}`)[0] === `und-${c}`)
  .map((id) => ({ id, name: names.of(id)! })).sort((a, b) => a.name.localeCompare(b.name));
const isRegion = (c: unknown): c is string => REGIONS.some((r) => r.id === c);
export const regionName = (id: string) => names.of(id) ?? id;

export function parseOnline(raw: string | null): Online {
  try {
    const o = JSON.parse(raw ?? '{}') as Partial<Online>;
    return { token: typeof o.token === 'string' && o.token ? o.token : null, country: isRegion(o.country) ? o.country : null, guessed: o.guessed === true, moved: o.moved === true, google: o.google === true, uid: Number.isInteger(o.uid) ? o.uid! : null, btc: Number.isInteger(o.btc) ? o.btc! : 0, code: o.code === true, tally: Object.values({ ...NO_RACES, ...o.tally }).every(Number.isInteger) ? { ...NO_RACES, ...o.tally } : NO_RACES };
  } catch { return parseOnline(null); }
}
const read = () => { try { return localStorage.getItem(KEY); } catch { return null; } };
export const online = createStore<Online>(parseOnline(read()));
online.subscribe(() => { try { localStorage.setItem(KEY, JSON.stringify(online.get())); } catch { /* storage blocked: the session still works */ } });

/** Once, when the game is opened for the first time: where the address says the player is, or else the language. */
export async function guessRegion(): Promise<void> {
  if (online.get().guessed) return;
  let country: unknown;
  try { country = (await (await fetch('/api/region', { signal: AbortSignal.timeout(5000) })).json()).country; } catch { /* offline, or not on Vercel */ }
  if (!isRegion(country)) country = new Intl.Locale(navigator.language).region;
  if (!online.get().guessed) online.set({ guessed: true, country: isRegion(country) ? country : null }); // the player may have chosen meanwhile
}
/** Every result on the boards moves along: they read the region from the player. */
export const setRegion = (country: string | null): Promise<void> => { online.set({ country, guessed: true }); return sync(); };

export class Refused extends Error { constructor(readonly status: number) { super(`refused ${status}`); } }
async function call<T>(method: string, path: string, body?: unknown, token = online.get().token, leaving = false): Promise<T> {
  if (!leaving && !(await awake())) throw new Refused(0);
  const r = await fetch(`${SERVER}/online/${path}`, {
    method, keepalive: leaving, signal: AbortSignal.timeout(20_000), body: body === undefined ? undefined : JSON.stringify(body),
    headers: { ...(body === undefined ? {} : { 'content-type': 'application/json' }), ...(token ? { authorization: `Bearer ${token}` } : {}) },
  });
  if (r.status === 401 && token === online.get().token) online.set({ token: null, moved: true, google: false });
  if (!r.ok) throw new Refused(r.status);
  return r.json() as Promise<T>;
}

/** The best run of every mountain, by points and by time to the finish line. */
export function bestsOf(p: Pick<Profile, 'leaderboard' | 'races'>): { loc: LocationId; kind: 'score' | 'time'; value: number }[] {
  const best = new Map<string, { loc: LocationId; kind: 'score' | 'time'; value: number }>();
  const all = [...p.leaderboard.map((r) => ({ loc: r.loc, kind: 'score' as const, value: Math.round(r.score) })), ...p.races.map((r) => ({ loc: r.loc, kind: 'time' as const, value: Math.round(r.time * 1000) }))];
  for (const r of all) {
    const old = best.get(r.kind + r.loc);
    if (r.value > 0 && (!old || (r.kind === 'time' ? r.value < old.value : r.value > old.value))) best.set(r.kind + r.loc, r);
  }
  return [...best.values()];
}

const who = () => ({ name: profile.get().name.trim(), country: online.get().country });
const send = (leaving = false) => call('PUT', 'me', { ...who(), save: JSON.stringify(profile.get()), bests: bestsOf(profile.get()) }, undefined, leaving);

/** Sends name, region, best results and progress. Whatever does not arrive goes along the next time. */
export async function sync(leaving = false): Promise<void> {
  if (online.get().token) try { await send(leaving); } catch { /* next time */ }
}
let timer: ReturnType<typeof setTimeout> | undefined;
const later = () => {
  clearTimeout(timer);
  if (online.get().token) timer = setTimeout(() => { timer = undefined; if (game.get().screen === 'playing') later(); else void sync(); }, CALM); // never during a run
};
profile.subscribe(later);
// Leaving with something unsent: it goes out now, or the next device would get old progress.
globalThis.document?.addEventListener('visibilitychange', () => { if (document.hidden && timer !== undefined) void sync(true); });

/** A new player. Never for a device that was logged out: it would put a second copy of the same person on the board. */
async function join(): Promise<void> {
  const { token } = await call<{ token: string }>('POST', 'me', who(), null);
  online.set({ token, moved: false, google: false, tally: NO_RACES });
  await send();
}
export async function quit(): Promise<void> { await call('DELETE', 'me'); online.set({ token: null, google: false, uid: null, btc: 0, code: false, tally: NO_RACES }); }
export const board = async (loc: LocationId, kind: 'score' | 'time' | 'wins', country: string | null): Promise<BoardRow[]> =>
  (await call<{ rows: BoardRow[] }>('GET', kind === 'wins' ? `ranks${country ? `?country=${country}` : ''}` : `board?${new URLSearchParams({ loc, kind, ...(country ? { country } : {}) })}`)).rows;

/** UID, Bitcoin, rank and what is linked, which only the server knows. Keeps the last known ones when it does not answer. */
export async function me(): Promise<void> { try { const { uid, btc, google, code, exp = 0, wins = 0, losses = 0 } = await call<Card>('GET', 'me'); online.set({ uid, btc, google, code, tally: { exp, wins, losses } }); } catch { /* next time */ } }
export const friends = async (): Promise<Friend[]> => (await call<{ friends: Friend[] }>('GET', 'friends')).friends;
/** Asks somebody, or says yes to who asked. */
export const addFriend = (uid: number) => call('POST', 'friends', { uid });
export const dropFriend = (uid: number) => call('DELETE', `friends/${uid}`);

/** A code that brings this progress to another device, once. */
export async function transferCode(): Promise<string> {
  if (online.get().moved) throw new Refused(401);
  if (!online.get().token) await join(); else await send();
  const { code } = await call<{ code: string }>('POST', 'code');
  online.set({ code: true });
  return code;
}
/** What leads to progress on the server: a transfer code, or a Google login. */
export type Way = { code: string } | { google: string };
/** Null when nothing is there. */
export const look = (way: Way): Promise<Claimed | null> =>
  call<Claimed>('POST', 'claim', { ...way, take: false }, null).catch((e: unknown) => { if (e instanceof Refused && e.status === 404) return null; throw e; });
/** Links this progress to a Google account that has none yet. */
export async function linkGoogle(google: string): Promise<void> {
  if (!online.get().token) await join(); else await send();
  await call('POST', 'google', { google });
  online.set({ google: true });
}
/** The progress stays online, reached by this device or a transfer code: get one first. */
export async function unlinkGoogle(): Promise<void> { await call('DELETE', 'google'); online.set({ google: false }); }
/** Replaces the progress on this device. Sound and quality belong to the device and stay. */
export async function take(way: Way): Promise<void> {
  const { token: old, google } = online.get(), got = await call<Claimed>('POST', 'claim', { ...way, take: true }, null);
  // In this order: the new token must never go with the old progress.
  profile.set({ ...parseProfile(got.save), name: got.name, settings: profile.get().settings });
  online.set({ token: got.token, country: got.country, guessed: true, moved: false, google: got.google, uid: null, btc: 0, code: false, tally: NO_RACES });
  if (old && !google) await call('DELETE', 'me', undefined, old).catch(() => {}); // nobody could reach that player any more
}
