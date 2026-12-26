import { LOCATIONS } from '@snow/sim/locations';
import { finishLine } from '@snow/sim/race';
import { Terrain } from '@snow/sim/terrain';
import type { LocationId } from '@snow/sim/types';

export const MAX_PLAYERS = 4;
const COUNTDOWN = 3000; // ms from "start" to the moment everybody may go
const LIMIT = 10 * 60_000; // ms after which a race ends without the ones still up the hill

/** x, y, z, yaw, lean. The same axes as the game: downhill is -z. */
export type Pose = [number, number, number, number, number];
export type Result = { id: number; name: string; time: number }; // ms, 0 = did not finish

export type ToPlayer =
  | { t: 'room'; code: string; you: number; host: number; loc: LocationId; players: { id: number; name: string }[] }
  | { t: 'start'; seed: number; finish: number; in: number }
  | { t: 'at'; at: Record<number, Pose> }
  | { t: 'finish'; id: number; place: number; time: number }
  | { t: 'over'; results: Result[] };

interface Player { id: number; name: string; send(m: ToPlayer): void; pose: Pose | null; time: number }

/** Two to four friends on one hill. Everybody skis on their own machine, the room passes positions on and keeps the time. */
export class Room {
  readonly players: Player[] = [];
  private nextId = 1;
  private startsAt = 0; // 0 = nobody is racing
  private finish = 0;

  constructor(readonly code: string, readonly loc: LocationId, private now: () => number = Date.now) {}

  get open(): boolean { return !this.startsAt && this.players.length < MAX_PLAYERS; }

  join(name: string, send: Player['send']): number {
    const id = this.nextId++;
    this.players.push({ id, name, send, pose: null, time: 0 });
    this.roll();
    return id;
  }

  leave(id: number): void {
    const i = this.players.findIndex((p) => p.id === id);
    if (i < 0) return;
    this.players.splice(i, 1);
    this.roll();
    this.settle();
  }

  /** Only the host, who has been here longest, starts a race, and not while one is on. */
  start(id: number, seed: number): void {
    if (this.startsAt || this.players.length < 2 || this.players[0]!.id !== id) return;
    this.finish = finishLine(new Terrain(LOCATIONS[this.loc], seed));
    this.startsAt = this.now() + COUNTDOWN;
    for (const p of this.players) { p.pose = null; p.time = 0; }
    this.tell({ t: 'start', seed, finish: this.finish, in: COUNTDOWN });
  }

  // shortcut: trusts the position a player sends, check it against the hill before anything of value hangs on a result
  move(id: number, pose: Pose): void {
    const p = this.players.find((q) => q.id === id), time = this.now() - this.startsAt;
    if (!p || !this.startsAt || time <= 0) return;
    p.pose = pose;
    if (p.time || -pose[2] < this.finish) return;
    p.time = time;
    this.tell({ t: 'finish', id, place: this.players.filter((q) => q.time).length, time });
    this.settle();
  }

  /** Passes the latest positions on. */
  tick(): void {
    if (!this.startsAt) return;
    const at: Record<number, Pose> = {};
    for (const p of this.players) if (p.pose) at[p.id] = p.pose;
    if (Object.keys(at).length) this.tell({ t: 'at', at });
    if (this.now() - this.startsAt > LIMIT) this.end();
  }

  private settle(): void { if (this.startsAt && this.players.every((p) => p.time)) this.end(); }

  private end(): void {
    this.startsAt = 0;
    const results = this.players.map(({ id, name, time }) => ({ id, name, time }));
    this.tell({ t: 'over', results: results.sort((a, b) => (a.time || Infinity) - (b.time || Infinity) || a.id - b.id) });
  }

  private roll(): void {
    const players = this.players.map(({ id, name }) => ({ id, name }));
    for (const p of this.players) p.send({ t: 'room', code: this.code, you: p.id, host: players[0]!.id, loc: this.loc, players });
  }

  private tell(m: ToPlayer): void { for (const p of this.players) p.send(m); }
}
