import { LOCATIONS } from '@snow/sim/locations';
import { finishLine } from '@snow/sim/race';
import { Terrain } from '@snow/sim/terrain';
import type { LocationId } from '@snow/sim/types';
import type { Guest, Pose, Result, ToPlayer } from '@snow/sim/wire';

export const MAX_PLAYERS = 4;
const COUNTDOWN = 3000; // ms from "go" to the moment everybody may ski
const PATIENCE = 20_000; // ms the others wait for somebody whose hill is still loading
const GRACE = 60_000; // ms the rest have once the first one is over the line
const LIMIT = 10 * 60_000; // ms after which any race ends

export type Race = { loc: LocationId; seed: number; finish: number; results: Result[] };

interface Player extends Guest { send(m: ToPlayer): void; pose: Pose | null; time: number; place: number; ready: boolean; out: boolean }

/** Two to four friends on one hill. Everybody skis on their own machine, the room passes positions on and keeps the time. */
export class Room {
  readonly players: Player[] = [];
  emptySince: number;
  private nextId = 1;
  private phase: 'lobby' | 'loading' | 'racing' = 'lobby';
  private since = 0; // when the phase began, for a race the start signal
  private firstIn = 0; // when the winner crossed the line
  private seed = 0;
  private finish = 0;

  constructor(readonly code: string, private loc: LocationId, private done: (race: Race) => void = () => {}, private now: () => number = Date.now) { this.emptySince = now(); }

  get open(): boolean { return this.phase === 'lobby' && this.players.length < MAX_PLAYERS; }

  join(name: string, gear: string, send: Player['send']): number {
    const id = this.nextId++;
    this.players.push({ id, name, gear, send, pose: null, time: 0, place: 0, ready: false, out: false });
    this.roll();
    return id;
  }

  leave(id: number): void {
    const i = this.players.findIndex((p) => p.id === id);
    if (i < 0) return;
    this.players.splice(i, 1);
    if (!this.players.length) { this.phase = 'lobby'; this.emptySince = this.now(); return; }
    this.roll();
    this.settle();
  }

  /** Only the host, who has been here longest, picks the mountain and starts a race, and not while one is on. */
  goto(id: number, loc: LocationId): void {
    if (this.phase !== 'lobby' || this.players[0]!.id !== id) return;
    this.loc = loc;
    this.roll();
  }
  start(id: number, seed: number): void {
    if (this.phase !== 'lobby' || this.players.length < 2 || this.players[0]!.id !== id) return;
    this.seed = seed;
    this.finish = finishLine(new Terrain(LOCATIONS[this.loc], seed));
    this.phase = 'loading'; this.since = this.now(); this.firstIn = 0;
    for (const p of this.players) { p.pose = null; p.time = p.place = 0; p.ready = p.out = false; }
    this.tell({ t: 'start', seed, finish: this.finish });
  }
  /** The hill is built and on screen. */
  ready(id: number): void {
    const p = this.players.find((q) => q.id === id);
    if (p) p.ready = true;
    this.settle();
  }

  // shortcut: trusts the position a player sends, check it against the hill before anything of value hangs on a result
  move(id: number, pose: Pose): void {
    const p = this.players.find((q) => q.id === id), time = this.now() - this.since;
    if (!p || this.phase === 'lobby' || p.time || p.out) return;
    if (pose[6] <= 0) { p.out = p.ready = true; p.pose = pose; this.settle(); return; }
    if (this.phase === 'loading' || time <= 0) return;
    p.pose = pose;
    if (-pose[3] < this.finish) return;
    p.time = time; p.place = this.players.filter((q) => q.time).length;
    this.firstIn ||= this.now();
    this.tell({ t: 'finish', id, place: p.place, time });
    this.settle();
  }

  /** Passes the latest positions on, and waits for nobody forever. */
  tick(): void {
    if (this.phase === 'lobby') return;
    const now = this.now();
    if (this.phase === 'loading') { if (now - this.since > PATIENCE) this.go(); return; }
    const at: Record<number, Pose> = {};
    for (const p of this.players) if (p.pose) at[p.id] = p.pose;
    if (Object.keys(at).length) this.tell({ t: 'at', at });
    if (now - this.since > LIMIT || (this.firstIn && now - this.firstIn > GRACE)) this.end();
  }

  private settle(): void {
    if (this.phase === 'loading' && this.players.every((p) => p.ready)) this.go();
    if (this.phase === 'racing' && this.players.every((p) => p.time || p.out)) this.end();
  }
  private go(): void {
    this.phase = 'racing'; this.since = this.now() + COUNTDOWN;
    this.tell({ t: 'go', in: COUNTDOWN });
  }

  private end(): void {
    this.phase = 'lobby';
    const far = (p: Player) => (p.pose ? -p.pose[3] : 0);
    const results = [...this.players].sort((a, b) => (a.place || 9) - (b.place || 9) || far(b) - far(a)).map(({ id, name, time }) => ({ id, name, time }));
    this.tell({ t: 'over', results });
    this.done({ loc: this.loc, seed: this.seed, finish: this.finish, results });
  }

  private roll(): void {
    const players = this.players.map(({ id, name, gear }) => ({ id, name, gear }));
    for (const p of this.players) p.send({ t: 'room', code: this.code, you: p.id, host: players[0]!.id, loc: this.loc, players });
  }

  private tell(m: ToPlayer): void { for (const p of this.players) p.send(m); }
}
