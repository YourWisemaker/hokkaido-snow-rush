import type { NpcState, Obstacle } from '../contracts';
import { clamp, wrapAngle } from '../core/math';
import type { Terrain } from './terrain';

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
