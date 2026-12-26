import * as THREE from 'three';
import { lerp } from '../../core/math';
import { pack } from './chonmage';

/** Part numbers, painted by gearpaint.ts: the woven hat, its chin cord, and the embroidered headband. */
export const KASA = 75, TIE = 76, BAND = 77;
/** Middle of the brim, its radius, the height of the peak over it, and how far it dips in front. */
export const BRIM = { y: 1.705, z: 0.0, r: 0.232, high: 0.155, dip: 0.16 };

export type Mesh = { place: number[]; index: number[] };
/** Rows of `n` points joined into a skin. */
export function skin(m: Mesh, rows: number[][][]): void {
  for (const [r, row] of rows.entries()) for (const [k, p] of row.entries()) {
    const o = m.place.length / 3, w = row.length;
    m.place.push(...p);
    if (r && k) m.index.push(o - w - 1, o - w, o, o - w - 1, o, o - 1);
  }
}

/** Roningasa: split bamboo woven into a wide low cone, worn pulled down in front. */
export function kasa(lod: number): THREE.BufferGeometry {
  const around = lod ? 20 : 72, m: Mesh = { place: [], index: [] }, c = Math.cos(BRIM.dip), s = Math.sin(BRIM.dip);
  const outer = [0.004, 0.1, 0.25, 0.42, 0.6, 0.78, 0.92, 1], up = (t: number) => BRIM.high * (1 - t ** 1.25);
  const profile = [...outer.map((t) => [t * BRIM.r, up(t)]), [BRIM.r * 1.008, -0.004], [BRIM.r * 0.985, -0.007], ...outer.slice(0, -1).reverse().map((t) => [t * BRIM.r * 0.97, up(t) - 0.009])];
  skin(m, profile.map(([r, y]) => Array.from({ length: around + 1 }, (_, k) => {
    const a = (k / around) * Math.PI * 2, x = Math.sin(a) * r, z = -Math.cos(a) * r;
    return [x, BRIM.y + y * c + z * s, BRIM.z + z * c - y * s];
  })));
  const woven = m.place.length / 3, sides = lod ? 4 : 8, along = lod ? 6 : 20, at = new THREE.Vector3(), way = new THREE.Vector3(), side = new THREE.Vector3(), over = new THREE.Vector3();
  const chin = new THREE.CatmullRomCurve3([[-0.093, 1.735, 0.012], [-0.097, 1.655, -0.012], [-0.074, 1.565, -0.05], [0, 1.523, -0.096], [0.074, 1.565, -0.05], [0.097, 1.655, -0.012], [0.093, 1.735, 0.012]].map((p) => new THREE.Vector3(...p)));
  skin(m, Array.from({ length: along + 1 }, (_, i) => {
    chin.getPoint(i / along, at); chin.getTangent(i / along, way); side.set(at.x, 0, at.z).normalize(); over.crossVectors(way, side).normalize();
    return Array.from({ length: sides + 1 }, (_, k) => { const a = (k / sides) * Math.PI * 2; return at.clone().addScaledVector(side, Math.cos(a) * 0.0042).addScaledVector(over, Math.sin(a) * 0.0042).toArray(); });
  }));
  return pack(m.place, Array.from({ length: m.place.length / 3 }, (_, i) => (i < woven ? KASA : TIE)), m.index, 'hat', 235);
}

/** Distance from the axis of the head at the foot and the top of the band, from the middle of the brow round to the back. */
const BROW = [[0.099, 0.098, 0.094, 0.0885, 0.086, 0.085, 0.0845, 0.084, 0.0865, 0.0885, 0.0895, 0.0915, 0.09], [0.087, 0.086, 0.081, 0.0745, 0.073, 0.071, 0.068, 0.069, 0.069, 0.072, 0.074, 0.074, 0.075]];

/** Matanpushi: an embroidered band round the brow, tied behind. */
export function headband(lod: number): THREE.BufferGeometry {
  const around = lod ? 16 : 64, m: Mesh = { place: [], index: [] };
  skin(m, [[0, -0.002], [0, 0.003], [0.5, 0.0045], [1, 0.003], [1, -0.002]].map(([t, out]) => Array.from({ length: around + 1 }, (_, k) => {
    const a = (k / around) * Math.PI * 2, at = (Math.abs(a > Math.PI ? a - Math.PI * 2 : a) / Math.PI) * 12, n = Math.min(11, Math.floor(at)), [low, high] = BROW.map((b) => lerp(b[n], b[n + 1], at - n)), r = lerp(low, high, t) + out;
    return [Math.sin(a) * r, 1.696 + 0.034 * t, -Math.cos(a) * r];
  })));
  for (const x of [-1, 1]) skin(m, [0, 0.35, 0.7, 1].map((t) => [-1, 0, 1].map((w) => [x * (0.006 + 0.022 * t) + w * 0.011, 1.7 - 0.1 * t, 0.092 + 0.014 * Math.sin(t * 2.4) + 0.002 * (1 - w * w)]))); // its two ends
  return pack(m.place, new Array(m.place.length / 3).fill(BAND), m.index.reverse(), 'head', 235);
}
