import type { Friends, NpcState } from './types';
import { clamp, hash, lerp } from './math';
import { Ragdoll } from './ragdoll';
import { createSkier } from './skier';
import type { Terrain } from './terrain';

export const MAX_RIVALS = 5;
export const MAX_FALLS = 3; // for the player and for every rival
export const CRASH_SECONDS = 2.8;
export const EDGE = 1; // m the other skiers keep from the edge of the piste
const STRETCH = 150, SLIP = 0.06; // metres between chances to fall, and how likely each is for somebody of skill 1
const REST_AFTER = 6; // seconds until a body lies still
/** Yen for finishing, by how many rivals were beaten: last of six earns the first, a win over five the last, which is one gacha pull. Two kilometres of coins are worth about 6,700. */
export const PRIZE = [3000, 6000, 12000, 20000, 32000, 50000];
/** The same against linked players, in Bitcoin. */
export const bitcoins = (beaten: number): number => PRIZE[beaten]! / 100;
const LENGTH = 2000;
const NAMES = [
  'Haru', 'Sota', 'Kaito', 'Ren', 'Yuto', 'Riku', 'Takumi', 'Minato', 'Daiki', 'Shota', 'Hayato', 'Tsubasa', 'Kenta', 'Naoki', 'Ryota', 'Itsuki', 'Kazuki', 'Taiga', 'Makoto', 'Haruto', 'Hiroto', 'Yuma', 'Sosuke',
  'Kota', 'Ryusei', 'Shun', 'Kenji', 'Takeru', 'Koki', 'Daisuke', 'Yusuke', 'Tomoya', 'Shinji', 'Ryo', 'Akira', 'Hiroki', 'Tatsuya', 'Masato', 'Keita', 'Jun', 'Michael', 'Lucas', 'Daniel', 'Oliver',
];
const YETI_CHANCE = 0.05; // that one of them turns out to be a Yeti

/** Colour of each rival's arrow on the hill and name on the leaderboard. No red: that one means danger. */
export const MARKS = ['#12d66b', '#2f7bff', '#ffd21f', '#a24bff', '#12d8ec'];
export interface Standing { name: string; you: boolean; s: number; time: number; hearts: number; coins: number; mark: string; country?: string } // time over the line, 0 = still skiing

/** About two kilometres down, where no jump throws anybody over the line. */
export function finishLine(t: Terrain): number {
  let s = 8 + LENGTH;
  while (t.kickersIn(s - 45, s + 15).length) s += 10;
  return s;
}

/** Side by side at the top, the player in the middle. The best rival is a little faster than a clean run, the weakest clearly slower. */
export function lineUp(t: Terrain, count: number): NpcState[] {
  const odd = hash(0, 140, t.seed) < YETI_CHANCE ? Math.floor(hash(1, 140, t.seed) * count) : -1;
  const drawn = NAMES.map((name, i) => ({ name, at: hash(i, 141, t.seed) })).sort((a, b) => a.at - b.at);
  return drawn.slice(0, count).map(({ name }, i) => {
    const lane = (i % 2 ? 1 : -1) * (Math.floor(i / 2) + 1), s = 8 + (i % 2) * 3, x = t.center(s) + lane * Math.min(2.6, (t.halfWidth(s) - 1.5) / 3);
    return {
      x, z: -s, y: t.height(x, -s), yaw: 0, lean: 0, speed: 5, variant: i, phase: hash(i, 72, t.seed) * 6.28, laneBias: hash(i, 73, t.seed) * 1.4 - 0.7, active: true,
      rival: { name: i === odd ? 'YETI' : name, yeti: i === odd, skill: lerp(0.88, 1.12, (i + 1) / (count + 1)), time: 0, hearts: MAX_FALLS, fell: 0, body: new Ragdoll(), coins: 0, shield: 0, boost: 0, invuln: 0, facing: false },
    };
  });
}

/** x at the top of the hill for one of up to six friends. The same on every machine. */
export const seat = (t: Terrain, i: number, of: number): number => t.center(8) + (i - (of - 1) / 2) * Math.min(2.6, (t.halfWidth(8) - 1.5) / Math.max(2, (of - 1) / 2));
/** The friends who play elsewhere. They stand still until follow() moves them. */
export function friendsOf(t: Terrain, { names, you }: Friends): NpcState[] {
  return names.map((name, i): NpcState => {
    const x = seat(t, i, names.length);
    return {
      x, z: -8, y: t.height(x, -8), yaw: 0, lean: 0, speed: 0, variant: i, phase: 0, laneBias: 0, active: true,
      rival: { name, yeti: false, skill: 1, time: 0, hearts: MAX_FALLS, fell: 0, body: new Ragdoll(), coins: 0, shield: 0, boost: 0, invuln: 0, facing: false, friend: true },
    };
  }).filter((_, i) => i !== you);
}
export interface Seen { x: number; y: number; z: number; yaw: number; lean: number; speed: number; hearts: number; down: boolean }
/** Puts a friend where their own machine says they are. Only the tumble is worked out here. */
export function follow(p: NpcState, at: Seen, t: Terrain): void {
  const r = p.rival!;
  if (at.down && !r.fell) trip(p, t);
  r.hearts = at.hearts;
  if (at.down) return;
  r.fell = 0;
  p.x = at.x; p.y = at.y; p.z = at.z; p.yaw = at.yaw; p.lean = at.lean; p.speed = at.speed;
}

/** What a rival is aiming for right now. `lead` is metres ahead of the player, `leash` how much they wait or hurry for them. */
export function rivalPace(p: NpcState, lead: number, leash: number, t: Terrain): number {
  const { grade, groom } = t.loc.terrain, s = -p.z;
  const steep = (t.height(p.x, p.z) - t.height(t.center(s + 25), p.z - 25)) / 25 / grade;
  const mood = 1 + 0.06 * Math.sin(p.phase * 0.23 + p.variant * 2);
  return (15.4 + 6.6 * groom) * p.rival!.skill * mood * clamp(0.7 + 0.3 * steep, 0.8, 1.2) * (1 - clamp(lead / 160, -1, 1) * leash);
}

export function trip(p: NpcState, t: Terrain): void {
  const r = p.rival!, n = { x: 0, y: 1, z: 0 };
  t.normal(p.x, p.z, n);
  const vx = Math.sin(p.yaw) * p.speed, vz = -Math.cos(p.yaw) * p.speed;
  r.body.start(Object.assign(createSkier(), { x: p.x, y: p.y, z: p.z, vx, vz, vy: -(vx * n.x + vz * n.z) / n.y, yaw: p.yaw, lean: p.lean, nx: n.x, ny: n.y, nz: n.z, speed: p.speed }), 1 / 120, clamp(p.speed / 5, 0.8, 3.2));
  r.hearts--; r.fell = 1 / 120;
}

/** One step of somebody rolling down the hill. */
export function tumble(p: NpcState, t: Terrain, dt: number): void {
  const r = p.rival!;
  r.fell += dt;
  if (r.fell > REST_AFTER) { p.speed = 0; return; }
  const { x, z } = p;
  r.body.step(dt, t);
  r.body.get('pelvis', p);
  p.y = t.height(p.x, p.z);
  p.speed = r.fell < 3 * dt ? p.speed : Math.hypot(p.x - x, p.z - z) / dt; // the first step jumps from the feet to the pelvis
}

/** Rivals catch an edge now and then, the weaker ones more often. True while they are on the snow. */
export function stumble(p: NpcState, t: Terrain, dt: number): boolean {
  const r = p.rival!, s = -p.z;
  if (!r.fell) {
    const at = Math.floor(s / STRETCH);
    if (at > 0 && !r.time && !r.shield && !r.invuln && Math.floor((s - p.speed * dt) / STRETCH) < at && hash(at, 110 + p.variant, t.seed) < SLIP * (1 + 5 * (1 - r.skill))) trip(p, t);
    return r.fell > 0;
  }
  tumble(p, t, dt);
  if (r.fell < CRASH_SECONDS || !r.hearts) return true;
  const c = t.center(-p.z), w = t.halfWidth(-p.z) - EDGE;
  r.fell = 0; r.invuln = 3; p.x = clamp(p.x, c - w, c + w); p.y = t.height(p.x, p.z); p.yaw = p.lean = 0; p.speed = 7;
  return false;
}

export const WIN_FROM = 1000; // m an endless run needs before leading the rivals counts as a win
/** An endless run has no line, so it is won by being the farthest down when it ends. */
export const outran = (list: Standing[], distance: number): boolean => { const me = list.find((r) => r.you); return !!me && list.length > 1 && distance >= WIN_FROM && list.every((r) => r.you || r.s < me.s); };
/** Over the line first, then by distance. Whoever is out of hearts comes last. */
export const ranked = (list: Standing[]): Standing[] => list.sort((a, b) => (a.time && b.time ? a.time - b.time : a.time ? -1 : b.time ? 1 : Number(!a.hearts) - Number(!b.hearts) || b.s - a.s));
