import type { SantaState } from '../contracts';
import { hash, lerp } from '../core/math';
import type { Sim } from './sim';

export const SANTA_EVERY = 10000; // m of an endless run between two flights
export const FLIGHT = 40; // seconds from one side of the sky to the other
const SWEEP = 0.95, NEAR = 85, UP = 8; // radians to either side, and metres ahead of and above the skier: just over the horizon, where the camera looks

export const createSanta = (): SantaState => ({ time: 0, side: 1, aim: 0, x: 0, y: 0, z: 0, yaw: 0 });

/** Which way the hill runs from here, + to the right. */
const downhill = (sim: Sim) => Math.atan2(sim.terrain.center(sim.s + 80) - sim.terrain.center(sim.s), 80);

export function callSanta(sim: Sim): void {
  Object.assign(sim.santa, { time: 1 / 120, side: hash(Math.floor(sim.s / SANTA_EVERY), 120, sim.terrain.seed) < 0.5 ? -1 : 1, aim: downhill(sim) });
  sim.santa.y = sim.terrain.height(sim.terrain.center(sim.s), -sim.s) + UP;
}

/** The sleigh crosses the sky in front of the skier, always about as far away, so there is time to stop and aim a camera. */
export function stepSanta(sim: Sim, dt: number): void {
  const f = sim.santa, k = sim.skier, t = sim.terrain;
  if (!f.time) return;
  f.time += dt;
  if (f.time > FLIGHT) { f.time = 0; return; }
  f.aim = lerp(f.aim, downhill(sim), dt * 0.5);
  const u = (f.time / FLIGHT) * 2 - 1, angle = f.aim + f.side * u * SWEEP, far = NEAR + 50 * u * u;
  f.x = k.x + Math.sin(angle) * far;
  f.z = k.z - Math.cos(angle) * far;
  f.y = lerp(f.y, t.height(t.center(sim.s), -sim.s) + UP + 2 * Math.sin(f.time * 0.5), dt * 1.5);
  f.yaw = angle + (f.side * Math.PI) / 2;
}
