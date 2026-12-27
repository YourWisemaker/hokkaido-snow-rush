import type { NpcState, YetiState } from './types';
import { clamp, lerp } from './math';
import { clear, glide, runner } from './npc';
import { heeds } from './share';
import type { Sim } from './sim';

export const YETI_TIME = 30; // seconds to get past him
const RIVAL_TIME = 20; // shorter for a rival: the player's next danger may be waiting for him
export const YETI_R = 1.1;
const LEAD = 17; // m ahead of the skier when the clock starts

const body = (): NpcState => ({ x: 0, y: 0, z: 0, yaw: 0, lean: 0, speed: 0, variant: 0, phase: 0, laneBias: 0, active: false });
export const createYeti = (): YetiState => ({ ...body(), who: null, onna: false, mode: 'off', left: 0 });

/** He starts out of sight behind whoever he races, on the roomier side. The Yuki-onna plays by the same rules. */
export function callYeti(sim: Sim, onna: boolean, who: NpcState | null): void {
  const y = sim.yeti, t = sim.terrain, k = runner(sim, who), s = -k.z - 32, side = k.x > t.center(-k.z) ? -1 : 1;
  Object.assign(y, body(), { who, onna, mode: 'coming', active: true, left: who ? RIVAL_TIME : YETI_TIME, laneBias: side, x: t.center(s) + side * t.halfWidth(s) * 0.6, z: -s });
  y.y = t.height(y.x, y.z);
}

/** Storms past, then sways down the piste ahead until he is overtaken or time is up. Says how it ended, in the step it does. */
export function stepYeti(sim: Sim, dt: number): 'passed' | 'late' | null {
  const y = sim.yeti, k = runner(sim, y.who), t = sim.terrain;
  if (y.mode === 'off') return null;
  const s = -y.z, lead = s + k.z, w = t.halfWidth(s), c = t.center(s);
  // Against a rival their skill decides. Against the player he tires, so one fall is not the end of it.
  const chase = y.who ? k.speed + (heeds(y.who, sim) ? -3.5 : 1) : 16 + 5 * t.loc.terrain.groom - (y.left < 15 ? 4 : 0);
  const want = { coming: k.speed + 10, chase, won: 30, beaten: 8 }[y.mode];
  y.speed = lerp(y.speed || want, want, dt * 1.5);
  y.phase += dt * 0.8;
  // Always near the skier's line, where the camera sees him: he aims where they will be, or a turn leaves him far off to the side.
  // Coming through, once caught, and close enough to pass, he keeps to his own line.
  let x = clamp(y.mode === 'chase' ? lead < 7 ? y.x : k.x + k.vx * 0.55 + 4 * Math.sin(y.phase) : k.x + y.laneBias * 5, c - w * 0.8, c + w * 0.8);
  if (y.mode !== 'chase' && Math.abs(lead) < 12 && Math.abs(x - k.x) < 3.2) x = k.x + y.laneBias * 3.2;
  glide(y, clear(x, sim.near(x, y.z - 7, 8), 2.4), y.speed, t, dt, y.mode === 'chase' ? 13 : 6);
  if (y.mode === 'coming') { if (lead > LEAD) y.mode = 'chase'; return null; }
  if (y.mode !== 'chase') { if (lead < -45 || lead > 260) { y.mode = 'off'; y.active = false; } return null; }
  y.left = Math.max(0, y.left - dt);
  if (lead < -1.5 && k.mode !== 'crash') { y.mode = 'beaten'; y.laneBias = y.x > k.x ? 1 : -1; return 'passed'; }
  return y.left === 0 ? 'late' : null;
}

export const yetiHits = (sim: Sim): boolean => {
  const y = sim.yeti, k = sim.skier;
  return y.active && Math.hypot(y.x - k.x, y.z - k.z) < (y.onna ? 0.6 : YETI_R) + 0.35 && clamp(k.y - y.y, 0, 9) < 2.3;
};
