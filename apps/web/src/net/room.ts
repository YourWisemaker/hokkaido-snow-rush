import type { LocationId } from '../contracts';
import { BUSY, GONE, SHUT, type FromPlayer, type Guest, type ToPlayer } from '@snow/sim/wire';
import { createStore } from '../core/store';
import { gearIds, profile } from '../state/profile';
import { Trail } from './trail';

const SERVER = import.meta.env.DEV ? 'http://localhost:3000' : 'https://hokkaido-snow-rush-server.onrender.com';
const PATIENCE = 90_000; // ms. A sleeping server needs about a minute
const SLOW = 2500; // ms after which the wait gets an explanation

export type Trouble = 'asleep' | 'gone' | 'shut' | 'busy' | 'lost';
export interface Race { seed: number; loc: LocationId; you: number; players: Guest[] }
export interface RoomState {
  stage: 'out' | 'waking' | 'in'; slow: boolean; trouble: Trouble | null;
  code: string; you: number; host: number; loc: LocationId; players: Guest[];
  call: Race | null; // a race to go to, until the game takes it
  goAt: number; // performance.now() of the start, 0 = somebody is still loading
  times: Record<number, number>; // ms over the line, by player
  over: boolean; // everybody is down
}
const OUT: RoomState = { stage: 'out', slow: false, trouble: null, code: '', you: 0, host: 0, loc: 'hirafu', players: [], call: null, goAt: 0, times: {}, over: true };
export const room = createStore<RoomState>(OUT);
/** Where the friends of the running race are, by player. */
export const trails = new Map<number, Trail>();

/** The code in the link somebody was sent. */
export const invited = new URLSearchParams(location.search).get('room')?.toUpperCase().match(/^[A-Z0-9]{6}$/)?.[0] ?? '';
export const inviteLink = (code: string): string => `${location.origin}${location.pathname}?room=${code}`;

let socket: WebSocket | null = null;
let attempt = 0; // counts them: whatever an older one still says is ignored

export const say = (m: FromPlayer): void => { if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify(m)); };

function drop(): void { attempt++; const old = socket; socket = null; old?.close(); }
export function leave(): void { drop(); trails.clear(); room.set(OUT); }

const visible = () => new Promise<void>((done) => {
  if (!document.hidden) { done(); return; }
  const look = () => { if (!document.hidden) { document.removeEventListener('visibilitychange', look); done(); } };
  document.addEventListener('visibilitychange', look);
});

async function awake(mine: number): Promise<boolean> {
  for (const from = performance.now(); mine === attempt && performance.now() - from < PATIENCE;) {
    try { if ((await fetch(`${SERVER}/health`, { signal: AbortSignal.timeout(15_000) })).ok) return true; } catch { /* still asleep */ }
    await new Promise((done) => setTimeout(done, 2000));
  }
  return false;
}

/** Joins friends by code, or opens a room on a mountain. */
export async function connect(to: { code: string } | { loc: LocationId }): Promise<void> {
  drop();
  const mine = attempt, slow = setTimeout(() => { if (mine === attempt) room.set({ slow: true }); }, SLOW);
  room.set({ ...OUT, stage: 'waking', code: 'code' in to ? to.code : '' });
  const up = await awake(mine);
  clearTimeout(slow);
  if (mine !== attempt) return;
  if (!up) { room.set({ stage: 'out', trouble: 'asleep' }); return; }
  const p = profile.get(), ask = new URLSearchParams({ name: p.name.trim(), gear: gearIds(p), ...('code' in to ? { room: to.code } : to) });
  const ws = socket = new WebSocket(`${SERVER.replace('http', 'ws')}/play?${ask}`);
  ws.onmessage = (e) => { if (ws === socket) hear(JSON.parse(e.data as string) as ToPlayer); };
  ws.onclose = (e) => { if (ws === socket) { socket = null; closed(e.code); } };
}

const REFUSED: Record<number, Trouble> = { [BUSY]: 'busy', [GONE]: 'gone', [SHUT]: 'shut' };
function closed(code: number): void {
  const { stage, over, code: here } = room.get(), why = REFUSED[code];
  if (why) { room.set({ ...OUT, trouble: why }); return; }
  if (stage !== 'in') { room.set({ stage: 'out', trouble: 'asleep' }); return; }
  room.set({ stage: 'out', trouble: 'lost' });
  // A phone cuts the line while its owner sends the link in another app. The room waits, so go back in.
  if (over) { const mine = attempt; void visible().then(() => { if (mine === attempt) void connect({ code: here }); }); }
}

function hear(m: ToPlayer): void {
  const s = room.get(), now = performance.now();
  if (m.t === 'room') room.set({ stage: 'in', slow: false, trouble: null, code: m.code, you: m.you, host: m.host, loc: m.loc, players: m.players });
  else if (m.t === 'start') {
    trails.clear();
    for (const p of s.players) if (p.id !== s.you) trails.set(p.id, new Trail());
    room.set({ call: { seed: m.seed, loc: s.loc, you: s.you, players: s.players }, goAt: 0, times: {}, over: false });
  } else if (m.t === 'go') room.set({ goAt: now + m.in });
  else if (m.t === 'at') { for (const [id, trail] of trails) if (m.at[id]) trail.push(m.at[id], now); }
  else if (m.t === 'finish') room.set({ times: { ...s.times, [m.id]: m.time } });
  else room.set({ over: true });
}
