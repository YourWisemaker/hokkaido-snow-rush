import type { NpcState, Pickup, RivalNews } from './types';
import { clamp, hash } from './math';
import { trip } from './race';
import { MOST_LEFT, SHIELD_TIME, type Sim } from './sim';
import { bearHits } from './wild';
import { CHUNK } from './worldgen';

export const RIVAL_BOOST = 4; // seconds a full bar lasts them
const WANTS = 0.25; // how likely a rival goes out of their way for a find, so some are left for the player
const REACH = 0.7; // m to a coin, half of the player's, who has to live on them
const NEWS = 80; // m from the player where it is worth telling

/** On their skis and still in it. Friends meet their dangers on their own machine. */
export const upright = (p: NpcState): boolean => !!p.rival && !p.rival.friend && !p.rival.fell && !p.rival.time;
/** Whether a rival sees this danger coming. The better ones mostly do. */
export const heeds = (p: NpcState, sim: Sim): boolean => hash(sim.dangers, 120 + p.variant, sim.terrain.seed) < 0.3 + 0.4 * p.rival!.skill;

export function tell(sim: Sim, p: NpcState, what: RivalNews): void {
  const duel = what === 'won' || what === 'lost'; // its start was told, so its end is too
  if (duel || Math.abs(p.z - sim.skier.z) < NEWS) sim.events.emit('rival', { name: p.rival!.name, what, x: p.x, y: p.y, z: p.z });
}

/** A danger got them. A shield, or having just stood up, saves them like it saves the player. */
export function knock(sim: Sim, p: NpcState): void {
  if (!upright(p) || p.rival!.shield || p.rival!.invuln) return;
  p.rival!.facing = false;
  trip(p, sim.terrain);
  tell(sim, p, 'down');
}

/** Everybody close enough is in it together. Whoever is still up at the end gets a boost, as the player does. */
export function face(sim: Sim, from: number): void { for (const p of sim.npcs) if (p.rival) p.rival.facing = upright(p) && -p.z > from; }
export function outlast(sim: Sim): void {
  for (const p of sim.npcs) if (p.rival?.facing) { if (upright(p)) p.rival.boost = RIVAL_BOOST; p.rival.facing = false; }
}

const wanted = (f: Pickup, p: NpcState, seed: number): boolean => !f.taken && (f.kind !== 'heart' || p.rival!.hearts < MOST_LEFT) && hash(Math.floor(-f.z), 130 + p.variant, seed) < WANTS;

/** Coins, hearts, shields and boosts: whoever gets there first has them. */
export function gather(sim: Sim, p: NpcState, dt: number): void {
  const r = p.rival!, c = sim.chunks.get(Math.floor(-p.z / CHUNK));
  r.shield = Math.max(0, r.shield - dt); r.boost = Math.max(0, r.boost - dt); r.invuln = Math.max(0, r.invuln - dt);
  if (!c || r.time) return;
  for (const o of c.coins) if (!o.taken && Math.abs(o.z - p.z) < 0.8 && Math.abs(o.x - p.x) < REACH && o.y - p.y < 2.4) { o.taken = true; r.coins += o.value; tell(sim, p, 'coin'); }
  for (const f of c.pickups) {
    if (f.taken || Math.hypot(f.x - p.x, f.z - p.z) > 1.3) continue;
    f.taken = true;
    if (f.kind === 'shield') r.shield = SHIELD_TIME; else if (f.kind === 'boost') r.boost = RIVAL_BOOST; else r.hearts = Math.min(MOST_LEFT, r.hearts + 1);
    tell(sim, p, f.kind);
  }
}

/** Where a rival would rather be than on the line at x: at a find, or out of the way of what is coming. */
export function steer(sim: Sim, p: NpcState, x: number): number {
  const i = Math.floor(-p.z / CHUNK), sees = heeds(p, sim), b = sim.bear, y = sim.yeti;
  for (let j = i; j <= i + 1; j++) {
    const c = sim.chunks.get(j);
    for (const f of c?.pickups ?? []) if (p.z - f.z > 0 && p.z - f.z < 35 && wanted(f, p, sim.terrain.seed)) x = f.x;
    if (sees) for (const m of c?.snowmen ?? []) if (m.active && p.z - m.z > -1 && p.z - m.z < 14) x = aside(x, m.x, m.r + 1.6);
  }
  if (sees) for (const o of sim.avalanche.blocks) if (o.active && o.landed && p.z - o.z > -1 && p.z - o.z < 18) x = aside(x, o.x, o.r + 1.5);
  if (sees && b.mode === 'dash' && (b.prey === p || (b.kind === 'huri' && Math.hypot(b.toX - p.x, b.toZ - p.z) < 12))) x = b.toX + (p.x < b.toX ? -5 : 5);
  if (y.active && Math.abs(y.z - p.z) < 10) x = aside(x, y.x, 3);
  return x;
}
const aside = (x: number, from: number, room: number): number => (Math.abs(x - from) < room ? from + (x < from ? -room : room) : x);

/** Everything on the hill that knocks the player down knocks them down too. The Yeti and the Yuki-onna only race one person at a time. */
export function befall(sim: Sim, p: NpcState): void {
  const a = sim.avalanche, b = sim.bear;
  if (a.active && a.time < 24 && p.rival!.facing && -p.z - a.s < 3) knock(sim, p);
  for (const o of a.blocks) if (o.active && o.landed && Math.hypot(o.x - p.x, o.z - p.z) < o.r + 0.35) { o.active = false; burst(sim, o.x, o.y, o.z, o.r); knock(sim, p); }
  if (bearHits(b, p)) knock(sim, p);
  for (const m of sim.chunks.get(Math.floor(-p.z / CHUNK))?.snowmen ?? []) if (m.active && Math.hypot(m.x - p.x, m.z - p.z) < m.r + 0.35) { m.active = false; burst(sim, m.x, m.y, m.z, 1.2); knock(sim, p); }
}
function burst(sim: Sim, x: number, y: number, z: number, r: number): void { if (Math.abs(z - sim.skier.z) < NEWS) sim.events.emit('blockLand', { x, y, z, r }); }

/** How much faster than usual: on a boost, or with the snow right behind them. */
export const haste = (sim: Sim, p: NpcState): number => (p.rival!.boost ? 1.35 : sim.avalanche.active && p.rival!.facing && heeds(p, sim) ? 1 + 0.25 * clamp(1 - (-p.z - sim.avalanche.s) / 40, 0, 1) : 1);
