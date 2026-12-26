import { createBear, LUNGES } from './wild';
import type { Sim } from './sim';

export const DIVE = 1.05; // seconds from folding the wings to the snow
const BETWEEN = 2.6, WARN = 1.1; // seconds: circling ahead, and hanging in the air above her shadow
const HIGH = 14, BEYOND = 15, WAIT = 26; // m: above the snow, how far past the mark she starts a dive, and ahead of the skier while circling
const PASS = 13; // m/s, up the hill as she sweeps through
const CHEST = 1.2; // m above the snow at the lowest point of a dive

/** Huri, the red giant bird. She comes from behind, over the skier's head. The state is the bear's: she attacks three times too, but from the sky. */
export function callHuri(sim: Sim): void {
  const k = sim.skier, side = k.x > sim.terrain.center(sim.s) ? -1 : 1;
  Object.assign(sim.bear, createBear(), { kind: 'huri', mode: 'beside', left: LUNGES, side, x: k.x + side * 5, y: k.y + 15, z: k.z + 34, vx: 0, vy: 0, vz: k.vz - 26 });
}

/** Circles, hangs over the place the skier is heading for, then drops on it without aiming again. Whoever turns or changes speed is missed. True once she gives up. */
export function stepHuri(sim: Sim, dt: number): boolean {
  const b = sim.bear, k = sim.skier, t = sim.terrain;
  if (b.mode === 'off') return false;
  b.time += dt;
  if (b.mode === 'dash') {
    // The curve that ends on the mark at the end of the dive, sweeping up the hill.
    const left = Math.max(dt * 4, DIVE - b.time), rise = (t.height(b.toX, b.toZ + 2) - t.height(b.toX, b.toZ)) / 2;
    const pull = (to: number, at: number, v: number, end: number) => (6 * (to - at) - left * (4 * v + 2 * end)) / (left * left);
    b.vx += pull(b.toX, b.x, b.vx, 0) * dt; b.vz += pull(b.toZ, b.z, b.vz, PASS) * dt;
    b.vy += pull(t.height(b.toX, b.toZ) + CHEST, b.y, b.vy, PASS * rise) * dt;
  } else {
    const rear = b.mode === 'rear', gone = b.mode === 'leaving';
    if (rear) { b.toX = k.x + k.vx * DIVE; b.toZ = k.z + k.vz * DIVE; }
    const x = rear ? b.toX : k.x + b.side * (gone ? 60 : 8), z = rear ? b.toZ - BEYOND : k.z - (gone ? 90 : WAIT), y = t.height(x, z) + (gone ? 55 : HIGH);
    // Flies along with the skier, and makes up for the distance.
    let vx = (x - b.x) * 1.2, vy = (y - b.y) * 1.2, vz = (z - b.z) * 1.2;
    const fast = Math.max(1, Math.hypot(vx, vy, vz) / 26), ease = Math.min(1, dt * (rear ? 4 : 2.4));
    vx /= fast; vy /= fast; vz /= fast;
    b.vx += (vx - b.vx) * ease; b.vy += (vy + k.vy - b.vy) * ease; b.vz += (vz + k.vz - b.vz) * ease;
  }
  b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
  b.y = Math.max(b.y, t.height(b.x, b.z) + CHEST);
  b.speed = Math.hypot(b.vx, b.vy, b.vz);
  if (b.mode === 'beside' && b.time > BETWEEN) { b.mode = 'rear'; b.time = 0; sim.events.emit('bearRoar', { kind: b.kind }); }
  else if (b.mode === 'rear' && b.time > WARN) { b.mode = 'dash'; b.time = 0; }
  else if (b.mode === 'dash' && b.time > DIVE) {
    b.side = -b.side; b.time = 0; b.left--;
    b.mode = b.left ? 'beside' : 'leaving';
    return b.left === 0;
  } else if (b.mode === 'leaving' && b.time > 5) b.mode = 'off';
  return false;
}
