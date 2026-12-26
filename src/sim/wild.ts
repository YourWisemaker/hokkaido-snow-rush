import type { BearState, Charger, GhostState, NpcState, Snowman } from '../contracts';
import { clamp, lerp } from '../core/math';
import { hash } from '../core/math';
import { clear, glide, runner } from './npc';
import { upright } from './share';
import type { Sim } from './sim';

export const LUNGES = 3;
export const DASH = 0.75;
const WARN = 1, BETWEEN = 3.2; // seconds: rearing up, crossing over, running beside the skier
const BESIDE = 4.5, AHEAD = 9; // m from the skier, where the camera sees him
export const SNOWMAN_H = 1.9;

export const createBear = (): BearState => ({ prey: null, kind: 'bear', mode: 'off', left: 0, side: 1, time: 0, x: 0, y: 0, z: 0, yaw: 0, speed: 0, lunge: 0, toX: 0, toZ: 0, vx: 0, vy: 0, vz: 0 });

/** He breaks out of the forest beside the skier. The oni and the wolf play by the same rules. */
export function callBear(sim: Sim, kind: Charger): void {
  const k = sim.skier, t = sim.terrain, side = k.x > t.center(sim.s) ? -1 : 1;
  Object.assign(sim.bear, createBear(), { kind, mode: 'beside', left: LUNGES, side, x: k.x + side * 24, z: k.z - 16, speed: k.speed });
}

/** Between two charges at the player he may go for a rival close by. */
function nextPrey(sim: Sim): NpcState | null {
  if (sim.bear.prey) return null;
  return sim.npcs.find((p) => upright(p) && sim.skier.z - p.z > -10 && sim.skier.z - p.z < 45) ?? null;
}

/** Runs beside his prey, rears up, then charges at where they are heading. Whoever turns or changes speed is missed. True once he gives up. */
export function stepBear(sim: Sim, dt: number): boolean {
  const b = sim.bear, t = sim.terrain;
  if (b.mode === 'off') return false;
  if (b.prey && !upright(b.prey)) b.prey = null;
  const k = runner(sim, b.prey);
  b.time += dt;
  const x0 = b.x, z0 = b.z;
  if (b.mode === 'dash') {
    const left = Math.max(dt, DASH - b.time + dt);
    b.x += ((b.toX - b.x) / left) * dt; b.z += ((b.toZ - b.z) / left) * dt;
  } else {
    const s = -b.z, w = t.halfWidth(s) + 1, gone = b.mode === 'leaving';
    const x = gone ? t.center(s) + b.side * (w + 40) : clear(clamp(k.x + b.side * BESIDE, t.center(s) - w, t.center(s) + w), sim.near(b.x, b.z - 5, 7), 1.6);
    b.x += clamp((x - b.x) * 2.5, -11, 11) * dt;
    b.z += gone ? -9 * dt : (k.vz + clamp((k.z - AHEAD - b.z) * 1.6, -9, 9)) * dt;
  }
  b.y = t.height(b.x, b.z);
  const vx = (b.x - x0) / dt, vz = (b.z - z0) / dt;
  b.speed = Math.hypot(vx, vz);
  if (b.speed > 1) b.yaw = lerp(b.yaw, clamp(Math.atan2(vx, -vz), -1.5, 1.5), dt * 7);
  b.lunge = lerp(b.lunge, b.mode === 'rear' || b.mode === 'dash' ? 1 : 0, dt * 5);
  if (b.mode === 'beside' && b.time > BETWEEN) { b.mode = 'rear'; b.time = 0; sim.events.emit('bearRoar', { kind: b.kind }); }
  else if (b.mode === 'rear' && b.time > WARN) { b.mode = 'dash'; b.time = 0; b.toX = k.x + k.vx * DASH; b.toZ = k.z + k.vz * DASH; }
  else if (b.mode === 'dash' && b.time > DASH) {
    b.side = b.x > k.x ? 1 : -1; b.time = 0;
    if (!b.prey) b.left--;
    b.mode = b.left ? 'beside' : 'leaving';
    b.prey = nextPrey(sim);
    return b.left === 0;
  } else if (b.mode === 'leaving' && b.time > 5) b.mode = 'off';
  return false;
}
/** How far they reach, in metres along the snow and up or down. Huri is measured from her chest. */
const REACH: Record<Charger, [number, number]> = { bear: [1.35, 1.5], oni: [1.35, 1.5], wolf: [1.35, 1.5], huri: [1.7, 2.4] };
export const bearHits = (b: BearState, k: { x: number; y: number; z: number }): boolean => b.mode === 'dash' && Math.hypot(b.x - k.x, b.z - k.z) < REACH[b.kind][0] && Math.abs(k.y - b.y) < REACH[b.kind][1];

/** Snowmen wake when somebody comes near and hop sideways into their way, but stop aiming at the last moment. */
export function stepSnowman(m: Snowman, sim: Sim, dt: number): void {
  let k: { x: number; z: number } = sim.skier;
  for (const p of sim.npcs) if (upright(p) && p.z > m.z && (k.z < m.z || p.z < k.z)) k = p; // the next one to come by
  const t = sim.terrain, ahead = k.z - m.z;
  if (!m.active || ahead > 48 || ahead < -30) return;
  m.wake = Math.min(1, m.wake + dt * 1.6);
  m.beat += dt * 1.25 * m.wake;
  const up = Math.sin((m.beat % 1) * Math.PI);
  m.hop = m.beat % 2 < 1 ? 0 : up;
  if (m.hop > 0 && ahead > 10) {
    const c = t.center(-m.z), w = t.halfWidth(-m.z) - 1, step = clamp(k.x - m.x, -1, 1) * 3 * dt, x = clamp(m.x + step, Math.max(c - w, m.home - 5), Math.min(c + w, m.home + 5));
    if (!sim.near(x, m.z, 3).some((o) => Math.hypot(o.x - x, o.z - m.z) < o.r + m.r)) m.x = x;
  }
  m.y = t.height(m.x, m.z);
  m.yaw = lerp(m.yaw, clamp(Math.atan2(k.x - m.x, Math.abs(ahead) + 0.1), -1.2, 1.2), dt * 4);
}
export const snowmanHits = (m: Snowman, { skier: k }: Sim): boolean => m.active && Math.hypot(m.x - k.x, m.z - k.z) < m.r + 0.35 && k.y < m.y + (SNOWMAN_H * m.r) / 0.75;

const GHOST_EVERY = 400, GHOST_CHANCE = 0.85, GHOST_STAYS = 9; // metres between tries, and seconds: met about as often as the other skiers
export const createGhost = (): GhostState => ({ x: 0, y: 0, z: 0, yaw: 0, lean: 0, speed: 0, variant: 0, phase: 0, laneBias: 0, active: false, time: 0, fade: 0 });

/** Somebody white skis just ahead for a while, then is gone. Nothing touches them. */
export function stepGhost(sim: Sim, dt: number): void {
  const g = sim.phantom, k = sim.skier, t = sim.terrain, s = sim.s;
  if (!g.active) {
    const at = Math.floor(s / GHOST_EVERY);
    if (at <= g.variant || k.mode === 'crash') return;
    g.variant = at; // one try for each stretch of the hill
    if (hash(at, 102, t.seed) >= GHOST_CHANCE) return;
    const side = k.x > t.center(s) ? -1 : 1;
    Object.assign(g, { active: true, time: 0, fade: 0, laneBias: side, x: k.x + side * 9, z: k.z - 16, yaw: 0, speed: k.speed, phase: 0 });
  }
  g.time += dt; g.phase += dt * 1.1;
  g.fade = clamp(Math.min(g.time / 1.5, (GHOST_STAYS - g.time) / 2), 0, 1);
  glide(g, k.x + g.laneBias * (4 + 3 * Math.sin(g.phase)), Math.max(6, k.speed + (11 - (k.z - g.z)) * 0.6), t, dt);
  if (g.time > GHOST_STAYS) g.active = false;
}
