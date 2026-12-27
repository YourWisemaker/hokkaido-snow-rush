import { Color, Vector3 } from 'three';
import { BAND, KASA, TIE } from './kasa';
import { CORD, KNOT, SHAVED } from './chonmage';
import { GRIP, SAYA, STRAW, TORN } from './drifter';
import { CORE, LAMP, PLATE, SHELL_WHITE } from './mecha';
import type { GearLook } from '../../contracts';
import { GLASS, SHELL, TUBE } from './visor';
import { BEAD, LONG, NAVY, RIBBON, TRIM, VELVET } from './woman';
import { CLIP, LOCKS, SCARF } from './yukihair';

const PARTS = 128;
const SKIS = [12, 41, 42, 43, 44, 46, 52, 53, 101], LENSES = [10, 49, 55, 58, 60, 61, 63, 64];
const FIXED: [ids: number[], r: number, g: number, b: number][] = [
  [[2, 3, 15, 17, SHELL_WHITE, TRIM, CORD], 0.55, 0.57, 0.6], [[4, 9, 11, 13, 14, 16, 40, 45, 54, 57, 59, 62, SHELL, GLASS, PLATE, GRIP, BAND], 0.03, 0.03, 0.04], [[5], 0.6, 0.36, 0.25],
  [[6, SHAVED, KNOT, LONG], 0.03, 0.02, 0.016], [[KASA, TORN, STRAW, 56], 0.4, 0.29, 0.14], [[LOCKS], 0.5, 0.58, 0.82], [[CLIP, SCARF, RIBBON, VELVET, TIE], 0.45, 0.02, 0.035],
  [[SAYA], 0.05, 0.018, 0.012], [[NAVY], 0.014, 0.022, 0.062], [[BEAD, TUBE, LAMP], 0.05, 0.4, 0.5], [[CORE], 0.6, 0.05, 0.25], [[65], 0.7, 0.75, 0.8],
];

/** One flat colour for every part number, for the lowest quality: the real paint takes a processor seven seconds a costume to get ready. */
export function plainColours(look: GearLook): Vector3[] {
  const of = (hex: string) => { const c = new Color(hex); return new Vector3(c.r, c.g, c.b).multiplyScalar(0.8); };
  const all = Array.from({ length: PARTS }, (_, id) => of(id === 0 ? look.jacket : id === 1 ? look.pants : id > 17 && id < 40 ? look.jacketAccent : look.hat)); // 18 to 39: a costume's own parts. The rest are hats
  for (const id of SKIS) all[id] = of(look.skis);
  for (const id of LENSES) all[id] = of(look.goggles);
  for (const [ids, r, g, b] of FIXED) for (const id of ids) all[id] = new Vector3(r, g, b);
  return all;
}
