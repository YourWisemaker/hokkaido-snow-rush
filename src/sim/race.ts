import type { NpcState } from '../contracts';
import { clamp, hash, lerp } from '../core/math';
import type { Terrain } from './terrain';

export const MAX_RIVALS = 5;
/** Yen for finishing, by how many rivals were beaten: last of six earns the first, a win over five the last. Two kilometres of coins are worth about 6,700. */
export const PRIZE = [500, 1200, 2200, 3500, 5500, 9000];
const LENGTH = 2000;
const NAMES = ['Haru', 'Mio', 'Sota', 'Rin', 'Kaito'];

export interface Standing { name: string; you: boolean; s: number; time: number } // time over the line, 0 = still skiing

/** About two kilometres down, where no jump throws anybody over the line. */
export function finishLine(t: Terrain): number {
  let s = 8 + LENGTH;
  while (t.kickersIn(s - 45, s + 15).length) s += 10;
  return s;
}

/** Side by side at the top, the player in the middle. The best rival is a little faster than a clean run, the weakest clearly slower. */
export function lineUp(t: Terrain, count: number): NpcState[] {
  return NAMES.slice(0, count).map((name, i) => {
    const lane = (i % 2 ? 1 : -1) * (Math.floor(i / 2) + 1), s = 8 + (i % 2) * 3, x = t.center(s) + lane * Math.min(2.6, (t.halfWidth(s) - 1.5) / 3);
    return {
      x, z: -s, y: t.height(x, -s), yaw: 0, lean: 0, speed: 5, variant: i, phase: hash(i, 72, t.seed) * 6.28, laneBias: hash(i, 73, t.seed) * 1.4 - 0.7, active: true,
      rival: { name, skill: lerp(0.88, 1.12, (i + 1) / (count + 1)), time: 0 },
    };
  });
}

/** What a rival is aiming for right now. `lead` is metres ahead of the player, `leash` how much they wait or hurry for them. */
export function rivalPace(p: NpcState, lead: number, leash: number, t: Terrain): number {
  const { grade, groom } = t.loc.terrain, s = -p.z;
  const steep = (t.height(p.x, p.z) - t.height(t.center(s + 25), p.z - 25)) / 25 / grade;
  const mood = 1 + 0.06 * Math.sin(p.phase * 0.23 + p.variant * 2);
  return (14 + 6 * groom) * p.rival!.skill * mood * clamp(0.7 + 0.3 * steep, 0.8, 1.2) * (1 - clamp(lead / 160, -1, 1) * leash);
}

export const ranked = (list: Standing[]): Standing[] => list.sort((a, b) => (a.time && b.time ? a.time - b.time : a.time ? -1 : b.time ? 1 : b.s - a.s));
