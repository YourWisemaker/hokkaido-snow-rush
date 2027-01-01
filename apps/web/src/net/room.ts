import './google'; // first: back from Google it puts the invitation into the address again
import type { LocationId } from '../contracts';
import { ACCOUNT, BANNED, BUSY, GONE, KICKED, MOVED, SHUT, TWICE, type FromPlayer, type Guest, type Here, type OpenRoom, type ToPlayer } from '@snow/sim/wire';
import { createStore } from '../core/store';
import { gearIds, profile } from '../state/profile';
import { online } from './online';
import { awake, HOME, onPlayerTwo, SERVER } from './server';
import { Trail } from './trail';

const SLOW = 2500; // ms after which the wait gets an explanation

export type Trouble = 'asleep' | 'gone' | 'shut' | 'busy' | 'lost' | 'twice' | 'moved' | 'kicked' | 'account' | 'banned';
export interface Said { id: number; name: string; text: string; line?: number } // id: the player, line: its number on the server
export interface Race { seed: number; loc: LocationId; you: number; players: Guest[] }
export interface RoomState {
  match: boolean; startAt: number; // match: the server put these players together. code stays that of the own room. startAt: performance.now() of its start, 0 = too few players
  stage: 'out' | 'waking' | 'in'; slow: boolean; trouble: Trouble | null;
  code: string; you: number; host: number; loc: LocationId; players: Guest[]; listed: boolean; title: string; ranked: boolean; // listed: strangers can find the room. ranked: its races count for the rank
  call: Race | null; // a race to go to, until the game takes it
  goAt: number; // performance.now() of the start, 0 = somebody is still loading
  times: Record<number, number>; // ms over the line, by player
  over: boolean; // everybody is down
  lines: Said[]; // what was said in the room
  hidden: number[]; // players whose lines are not shown
  refused: 'link' | 'muted' | null; // why the last line was not passed on
  reported: 'sent' | 'guest' | null; // what became of a report. guest: they have no account to silence
  won: number; // Bitcoin the last race paid
  gain: number | null; // EXP it brought or took. Null: not known yet, or it did not count
}
const KEEP = 50; // lines
const OUT: RoomState = { match: false, startAt: 0, stage: 'out', slow: false, trouble: null, code: '', you: 0, host: 0, loc: 'hirafu', players: [], listed: false, title: '', ranked: false, call: null, goAt: 0, times: {}, over: true, lines: [], hidden: [], refused: null, reported: null, won: 0, gain: null };
export const room = createStore<RoomState>(OUT);
/** Where the friends of the running race are, by player. */
export const trails = new Map<number, Trail>();

/** The code in the link somebody was sent. */
const codeIn = (search: string) => new URLSearchParams(search).get('room')?.toUpperCase().match(/^[A-Z0-9]{6}$/)?.[0] ?? '';
export let invited = codeIn(location.search);
/** An invitation that came another way than in the address. */
export function inviteTo(code: string): void { history.replaceState(null, '', `${location.pathname}?${new URLSearchParams({ room: code })}`); invited = codeIn(location.search); }
/** True until that code was used. */
export const waiting = (): boolean => !!invited && location.search.includes('room=');
export const inviteLink = (code: string): string => `${onPlayerTwo ? `${HOME}/` : location.origin + location.pathname}?room=${code}`;
/** Where the game runs inside another site, that one makes the link. */
export const links: { make(code: string): Promise<string> } = { make: async (code) => inviteLink(code) };

/** Rooms whose host sent this player away. The server knows accounts only, a guest is kept out here. */
export const barred = new Set<string>();

let socket: WebSocket | null = null;
let attempt = 0; // counts them: whatever an older one still says is ignored

export const say = (m: FromPlayer): void => { if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify(m)); };

function drop(): void { attempt++; const old = socket; socket = null; old?.close(); }
export function leave(): void { say({ t: 'bye' }); drop(); trails.clear(); room.set(OUT); }

const visible = () => new Promise<void>((done) => {
  if (!document.hidden) { done(); return; }
  const look = () => { if (!document.hidden) { document.removeEventListener('visibilitychange', look); done(); } };
  document.addEventListener('visibilitychange', look);
});

/** The rooms of one kind that anybody may join. Throws when the server does not answer. */
export async function openRooms(ranked: boolean): Promise<OpenRoom[]> {
  const r = await fetch(`${SERVER}/rooms?ranked=${Number(ranked)}`, { signal: AbortSignal.timeout(15_000) });
  if (!r.ok) throw new Error(`rooms ${r.status}`);
  return r.json() as Promise<OpenRoom[]>;
}

/** How many players are in casual and ranked. */
export async function here(): Promise<Here> {
  const r = await fetch(`${SERVER}/here`, { signal: AbortSignal.timeout(15_000) });
  if (!r.ok) throw new Error(`here ${r.status}`);
  return r.json() as Promise<Here>;
}

/** A server without a database knows no accounts and lets everybody in. */
export const guestsWelcome = async (): Promise<boolean> => (await (await fetch(`${SERVER}/health`, { signal: AbortSignal.timeout(15_000) })).json() as { guests?: boolean }).guests === true;

/** Joins a room by code, or opens one on a mountain. open: it goes on the list. find: and straight on into a match. */
export async function connect(to: { code: string } | { loc: LocationId; open: boolean; title: string; ranked: boolean; find?: boolean }): Promise<void> {
  drop();
  if ('code' in to && barred.has(to.code)) { room.set({ ...OUT, trouble: 'kicked' }); return; }
  const mine = attempt, slow = setTimeout(() => { if (mine === attempt) room.set({ slow: true }); }, SLOW);
  room.set({ ...OUT, stage: 'waking', code: 'code' in to ? to.code : '' });
  const up = await awake(() => mine === attempt);
  clearTimeout(slow);
  if (mine !== attempt) return;
  if (!up) { room.set({ stage: 'out', trouble: 'asleep' }); return; }
  const p = profile.get(), { token, country } = online.get(), ask = new URLSearchParams({ name: p.name.trim(), gear: gearIds(p), ...('code' in to ? { room: to.code } : { loc: to.loc, title: to.title, ...(to.open ? { open: '1' } : {}), ...(to.ranked ? { ranked: '1' } : {}), ...(to.find ? { find: '1' } : {}) }), ...(country ? { country } : {}), ...(token ? { linked: '1' } : {}) });
  const ws = socket = new WebSocket(`${SERVER.replace('http', 'ws')}/play?${ask}`);
  // Not in the address, which ends up in logs.
  if (token) ws.onopen = () => ws.send(JSON.stringify({ t: 'me', token } satisfies FromPlayer));
  ws.onmessage = (e) => {
    if (ws !== socket) return;
    const m = JSON.parse(e.data as string) as ToPlayer;
    if (m.t === 'no') { socket = null; ws.close(); closed(m.code); } else hear(m);
  };
  ws.onclose = (e) => { if (ws === socket) { socket = null; closed(e.code); } };
}

const REFUSED: Record<number, Trouble> = { [BUSY]: 'busy', [GONE]: 'gone', [SHUT]: 'shut', [TWICE]: 'twice', [MOVED]: 'moved', [KICKED]: 'kicked', [ACCOUNT]: 'account', [BANNED]: 'banned' };
function closed(code: number): void {
  const { stage, over, code: here } = room.get(), why = REFUSED[code];
  if (why === 'kicked') barred.add(here);
  if (why === 'moved') online.set({ token: null, moved: true, google: false });
  if (why) { room.set({ ...OUT, trouble: why }); return; }
  if (stage !== 'in') { room.set({ stage: 'out', trouble: 'asleep' }); return; }
  room.set({ stage: 'out', trouble: 'lost' });
  // A phone cuts the line while its owner sends the link in another app. The room waits, so go back in.
  if (over) { const mine = attempt; void visible().then(() => { if (mine === attempt) void connect({ code: here }); }); }
}

function hear(m: Exclude<ToPlayer, { t: 'no' }>): void {
  const s = room.get(), now = performance.now();
  if (m.t === 'room') {
    const match = m.match === true;
    if (match !== s.match) room.set({ lines: [], hidden: [], refused: null, reported: null }); // other people, with numbers of their own
    room.set({ stage: 'in', slow: false, trouble: null, match, startAt: m.in === undefined ? 0 : now + m.in, code: match ? s.code : m.code, you: m.you, host: m.host, loc: m.loc, players: m.players, listed: m.listed === true, title: m.title ?? '', ranked: m.ranked === true });
  }
  else if (m.t === 'start') {
    trails.clear();
    for (const p of s.players) if (p.id !== s.you) trails.set(p.id, new Trail());
    room.set({ call: { seed: m.seed, loc: s.loc, you: s.you, players: s.players }, goAt: 0, times: {}, over: false, won: 0, gain: null });
  } else if (m.t === 'go') room.set({ goAt: now + m.in });
  else if (m.t === 'at') { for (const [id, trail] of trails) if (m.at[id]) trail.push(m.at[id], now); }
  else if (m.t === 'finish') room.set({ times: { ...s.times, [m.id]: m.time } });
  else if (m.t === 'say') room.set({ lines: [...s.lines, { id: m.id, name: m.name, text: m.text, line: m.line }].slice(-KEEP) });
  else if (m.t === 'link') room.set({ refused: 'link' });
  else if (m.t === 'muted') room.set({ refused: 'muted' });
  else if (m.t === 'report') room.set({ reported: m.ok ? 'sent' : 'guest' });
  else if (m.t === 'won') { online.set({ btc: m.btc, ...(m.tally && { tally: m.tally }) }); room.set({ won: m.got ?? 1, gain: m.gain ?? null }); }
  else room.set({ over: true });
}
