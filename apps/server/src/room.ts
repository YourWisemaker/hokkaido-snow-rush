import { LOCATIONS } from '@snow/sim/locations';
import { bitcoins, finishLine } from '@snow/sim/race';
import { expFor } from '@snow/sim/rank';
import { Terrain } from '@snow/sim/terrain';
import type { LocationId } from '@snow/sim/types';
import { roomTitle, type Guest, type OpenRoom, type Pose, type Result, type Tally, type ToPlayer } from '@snow/sim/wire';

const FASTEST = 0.05; // m per ms on average. The best skis with endless boost make 0.039
export const MAX_PLAYERS = 6;
const COUNTDOWN = 3000; // ms from "go" to the moment everybody may ski
const PATIENCE = 20_000; // ms the others wait for somebody whose hill is still loading
const GRACE = 60_000; // ms the rest have once the first one is over the line
const KEEP = 50; // lines somebody can still report
const LIMIT = 10 * 60_000; // ms after which any race ends

/** What a race brings an account. */
export type Score = { account: string; btc: number; exp: number; win: boolean };
/** scores: every account that was at the start, first one first. Empty unless there were two and somebody got down. */
export type Race = { loc: LocationId; seed: number; finish: number; results: Result[]; ranked: boolean; scores: Score[] };

interface Player extends Guest { account?: string; send(m: ToPlayer): void; pose: Pose | null; time: number; place: number; ready: boolean; out: boolean }

/** Two to six friends on one hill. Everybody skis on their own machine, the room passes positions on and keeps the time. */
export class Room {
  readonly players: Player[] = [];
  emptySince: number;
  private nextId = 1;
  private readonly lines: { line: number; account?: string; text: string }[] = [];
  private nextLine = 1;
  /** Accounts the host sent away. A guest has none, their own game keeps them out. */
  readonly barred = new Set<string>();
  private phase: 'lobby' | 'loading' | 'racing' = 'lobby';
  private since = 0; // when the phase began, for a race the start signal
  private firstIn = 0; // when the winner crossed the line
  private seed = 0;
  private finish = 0;
  private linked: string[] = []; // accounts at the start. Leaving does not save anybody from a defeat
  private home: string[] = []; // those of them over the line, in order

  /** listed: strangers find it in the list. Otherwise only the code opens it. ranked: a race brings and takes EXP, for as long as the room is there. */
  constructor(readonly code: string, private loc: LocationId, private done: (race: Race) => void = () => {}, private now: () => number = Date.now, readonly listed = false, private title = '', readonly ranked = false) { this.emptySince = now(); }

  get open(): boolean { return this.phase === 'lobby' && this.players.length < MAX_PLAYERS; }

  /** What the list says about it. Null: private, racing, full or empty. */
  get offer(): OpenRoom | null { return this.listed && this.open && this.players[0] ? { code: this.code, title: this.title, host: this.players[0].name, loc: this.loc, players: this.players.length, ranked: this.ranked } : null; }

  join(name: string, gear: string, send: Player['send'], account?: string, country?: string, tally?: Tally): number {
    const id = this.nextId++;
    this.title ||= roomTitle(name);
    this.players.push({ id, name, gear, country, tally, send, account, pose: null, time: 0, place: 0, ready: false, out: false });
    this.roll();
    return id;
  }

  leave(id: number): void {
    const i = this.players.findIndex((p) => p.id === id);
    if (i < 0) return;
    this.players.splice(i, 1);
    if (!this.players.length) { if (this.phase === 'racing') this.end(); this.phase = 'lobby'; this.emptySince = this.now(); return; }
    this.roll();
    this.settle();
  }

  say(id: number, text: string): void {
    const p = this.players.find((q) => q.id === id);
    if (!p) return;
    const line = this.nextLine++;
    this.lines.push({ line, account: p.account, text });
    if (this.lines.length > KEEP) this.lines.shift();
    this.tell({ t: 'say', id, name: p.name, text, line });
  }
  /** A line as the server remembers it, whoever says something else about it. */
  written(line: number) { return this.lines.find((l) => l.line === line); }

  /** True when the host may send this player away, who then cannot come back. */
  kick(host: number, id: number): boolean {
    const p = this.players.find((q) => q.id === id);
    if (!p || host === id || this.phase !== 'lobby' || this.players[0]!.id !== host) return false;
    if (p.account) this.barred.add(p.account);
    this.leave(id);
    return true;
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
    this.linked = this.players.flatMap((p) => p.account || []); this.home = [];
    for (const p of this.players) { p.pose = null; p.time = p.place = 0; p.ready = p.out = false; }
    this.tell({ t: 'start', seed, finish: this.finish });
  }
  /** The hill is built and on screen. */
  ready(id: number): void {
    const p = this.players.find((q) => q.id === id);
    if (p) p.ready = true;
    this.settle();
  }

  // shortcut: apart from the pace it trusts the position a player sends, check it against the hill once Bitcoin buys something
  move(id: number, pose: Pose): void {
    const p = this.players.find((q) => q.id === id), time = this.now() - this.since;
    if (!p || this.phase === 'lobby' || p.time || p.out) return;
    if (pose[6] <= 0) { p.out = p.ready = true; p.pose = pose; this.settle(); return; }
    if (this.phase === 'loading' || time <= 0) return;
    p.pose = pose;
    if (-pose[3] < this.finish) return;
    if (time * FASTEST < this.finish) { p.out = true; this.settle(); return; } // nobody skis like that
    p.time = time; p.place = this.players.filter((q) => q.time).length;
    this.firstIn ||= this.now();
    if (p.account) this.home.push(p.account);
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
    this.done({ loc: this.loc, seed: this.seed, finish: this.finish, results, ranked: this.ranked, scores: this.scores() });
  }
  private scores(): Score[] {
    const { linked, home } = this, others = linked.length - 1;
    if (others < 1 || !home.length) return [];
    return [...home, ...linked.filter((a) => !home.includes(a))].map((account, i) => {
      const beaten = i < home.length ? others - i : 0; // whoever is not down has beaten nobody
      return { account, btc: i < home.length ? bitcoins(beaten) : 0, exp: expFor(beaten, others - beaten), win: i === 0 };
    });
  }
  /** After a race, so that the others see the new rank. */
  rank(account: string, tally: Tally): void {
    for (const p of this.players) if (p.account === account) p.tally = tally;
    this.roll();
  }

  private roll(): void {
    const players = this.players.map(({ id, name, gear, country, tally }) => ({ id, name, gear, country, tally }));
    for (const p of this.players) p.send({ t: 'room', code: this.code, you: p.id, host: players[0]!.id, loc: this.loc, players, listed: this.listed, title: this.title, ranked: this.ranked });
  }

  private tell(m: ToPlayer): void { for (const p of this.players) p.send(m); }
}
