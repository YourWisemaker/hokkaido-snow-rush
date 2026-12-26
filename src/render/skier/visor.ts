import type * as THREE from 'three';
import { smoothstep } from '../../core/math';
import { pack } from './chonmage';
import { skin, type Mesh } from './kasa';
import { PIVOT } from './model';

/** Part numbers, painted by gearpaint.ts: the black shell, the glass with its display, the light tubes along its edges. */
export const SHELL = 66, GLASS = 67, TUBE = 68;
const [, HY, HZ] = PIVOT.head, ENDS = 1.95; // radians from the nose to where it stops behind the temples

/** Where the visor is at angle `a` from the nose, `out` metres off its surface: wrapped round the face with a slight prow. */
function wrap(a: number, y: number, out = 0): number[] {
  const prow = 0.007 * Math.exp(-((a / 0.3) ** 2));
  return [Math.sin(a) * (0.1035 + out), HY + y, HZ - 0.012 - Math.cos(a) * (0.112 + prow + out)];
}
/** Upper and lower edge, above the middle of the head: a straight brow, cut away over the nose, narrowing to the temples. */
const top = (a: number) => 0.041 - 0.013 * smoothstep(0.75, 1.5, Math.abs(a));
const low = (a: number) => -0.03 + 0.024 * Math.exp(-((a / 0.2) ** 2)) + 0.031 * smoothstep(0.6, 1.35, Math.abs(a));

/** Neo Susukino: a wraparound visor in one piece. */
export function visor(lod: number): THREE.BufferGeometry {
  const n = lod ? 16 : 72, m: Mesh = { place: [], index: [] }, part: number[] = [], angles = Array.from({ length: n + 1 }, (_, k) => (k / n * 2 - 1) * ENDS);
  const fill = (id: number) => { while (part.length < m.place.length / 3) part.push(id); };
  /** A band between two heights (0 = lower edge, 1 = upper edge) with a rounded front. */
  const band = (from: number, to: number, out: number, deep: number) => skin(m, [[from, -deep], [from, out * 0.6], [from + (to - from) * 0.12, out], [to - (to - from) * 0.12, out], [to, out * 0.6], [to, -deep]].map(([t, o]) => angles.map((a) => wrap(a, low(a) + (top(a) - low(a)) * t, o))));
  band(0.14, 0.84, 0, 0.003); fill(GLASS);
  band(0.8, 1, 0.0045, 0.006); band(0, 0.16, 0.003, 0.005);
  for (const s of [-1, 1]) skin(m, [0, 1].flatMap((end) => (end ? [0.0065] : [-0.004, 0.0065]).map((o) => Array.from({ length: 5 }, (_, k) => wrap(s * (end ? ENDS + 0.05 : 1.45), low(1.45) + (top(1.45) - low(1.45)) * (s > 0 ? k / 4 : 1 - k / 4), o)))));
  fill(SHELL);
  m.index.reverse(); // these rows run upwards: turn their faces out
  const sides = lod ? 4 : 8;
  for (const [t, r, o] of [[0.82, 0.0017, 0.0045], [0.13, 0.0014, 0.003]]) skin(m, Array.from({ length: sides + 1 }, (_, k) => { const w = (-k / sides) * Math.PI * 2; return angles.map((a) => wrap(a, low(a) + (top(a) - low(a)) * t + Math.sin(w) * r, o + Math.cos(w) * r)); }));
  fill(TUBE);
  return pack(m.place, part, m.index, 'head', 235);
}
