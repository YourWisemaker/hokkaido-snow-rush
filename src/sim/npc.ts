import type { NpcState, Obstacle, SkierState } from '../contracts';
import { clamp, wrapAngle } from '../core/math';
import type { Sim } from './sim';
import type { Terrain } from './terrain';

type Runner = Pick<SkierState, 'x' | 'y' | 'z' | 'vx' | 'vz' | 'speed' | 'mode'>;
const other: Runner = { x: 0, y: 0, z: 0, vx: 0, vz: 0, speed: 0, mode: 'ground' };
/** Whoever a danger is after, null = the player. Rivals share one object, so use it before asking again. */
export function runner(sim: Sim, who: NpcState | null): Runner {
  if (!who) return sim.skier;
  const { x, y, z, yaw, speed } = who;
  return Object.assign(other, { x, y, z, speed, vx: Math.sin(yaw) * speed, vz: -Math.cos(yaw) * speed, mode: who.rival?.fell ? 'crash' : 'ground' });
}

/** Moves a wish line sideways until it clears everything solid. */
export function clear(x: number, near: Obstacle[], room: number): number {
  for (const o of near) {
    const dx = x - o.x;
    if (Math.abs(dx) < o.r + room) x += (dx < 0 ? -1 : 1) * (o.r + room - Math.abs(dx));
  }
  return x;
}

export const LAG = 1.8; // 1/s, how quickly they close in on their line
/** One step of somebody who follows a line instead of physics: slides towards x, looks where they go. */
export function glide(p: NpcState, x: number, speed: number, terrain: Terrain, dt: number, agile = 6): void {
  const vx = p.x === 0 ? 0 : clamp((x - p.x) * LAG, -agile, agile);
  p.x = p.x === 0 ? x : p.x + vx * dt;
  p.z -= speed * dt;
  p.y = terrain.height(p.x, p.z);
  p.yaw += wrapAngle(Math.atan2(vx, Math.max(3, speed)) - p.yaw) * dt * 4;
  p.lean += (clamp(-Math.sin(p.phase) * 0.45, -0.5, 0.5) - p.lean) * dt * 4;
}
