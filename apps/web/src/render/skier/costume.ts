import * as THREE from 'three';
import santa from '../../assets/costume-santa.bin?url';
import samurai from '../../assets/costume-samurai.bin?url';
import reindeer from '../../assets/costume-reindeer.bin?url';
import haori from '../../assets/costume-haori.bin?url';
import gakuran from '../../assets/costume-gakuran.bin?url';
import ainu from '../../assets/costume-ainu.bin?url';
import type { Costume } from '../../contracts';
import { BONES, decode } from './model';
import { PUMPKIN_PART } from './pumpkin';

const FILES: Record<Costume, string> = { santa, samurai, reindeer, haori, gakuran, attus: ainu, ruunpe: ainu, kaparamip: ainu, chikarkarpe: ainu, yuki: haori, drifter: haori }; // the last two are the haori in colours of their own
/** Costumes whose headgear stays on in a fall. */
export const TIED = new Set<Costume | undefined>(['samurai', 'reindeer', 'yuki', 'drifter']);
/** Fur is drawn as a stack of thin sheets, each with fewer hairs left in it. */
const SHEETS = 9;

interface Header { v: number; i: number; cloth: number; lo: number[]; hi: number[]; reach: number; drop: (number | string)[]; fur: number[]; cuts: [number, number, number, number, number, number, number?, number?][]; map: number; maps: [number, number] }
export type Fields = Record<'position' | 'uv' | 'normal' | 'aMeta' | 'skinIndex' | 'skinWeight' | 'tangent' | 'aTuck', { array: ArrayLike<number>; size: number }>;

/** The near skier, dressed in the equipped gear, without the parts the costume replaces, and the costume on top: one mesh in the skier's own vertex layout. */
export function mergeCostume(bytes: Uint8Array, base: THREE.BufferGeometry): { geometry: THREE.BufferGeometry; maps: Uint8Array<ArrayBuffer>[] } {
  const size = new DataView(bytes.buffer, bytes.byteOffset).getUint32(0, true);
  const h: Header = JSON.parse(new TextDecoder().decode(bytes.subarray(4, 4 + size)));
  if (h.drop.includes(7)) h.drop.push(PUMPKIN_PART); // headgear of its own takes the place of every hat
  let at = 4 + size;
  const take = (n: number) => { const b = bytes.slice(at, at + n); at += n; return b; };
  const pad = () => { at += -at & 3; };
  const { v, cloth, lo, hi } = h;
  const position = Float32Array.from(new Uint16Array(take(v * 6).buffer), (n, k) => lo[k % 3] + (n / 65535) * (hi[k % 3] - lo[k % 3]));
  const faces = new Uint16Array(take(h.i * 2).buffer);
  const uv = Float32Array.from(new Uint16Array(take(v * 4).buffer), (n) => n / 65535);
  const aTuck = Float32Array.from(new Int16Array(take(v * 6).buffer), (n) => (n / 32767) * h.reach);
  const normal = Float32Array.from(new Int8Array(take(v * 3).buffer), (n) => n / 127), meta = take(v * 4), skinIndex = take(v * 4), skinWeight = take(v * 4);
  const tangent = new Float32Array(v * 4), flat = new Int8Array(take(cloth * 4).buffer);
  for (let k = 0; k < v * 4; k++) tangent[k] = k < flat.length ? flat[k] / 127 : +(k % 4 === 0 || k % 4 === 3);
  pad();
  const maps = h.maps.map((n) => { const f = take(n); pad(); return f; });

  // Sheets of fur, each a copy of the backing moved out along the hairs. uv.x is how far out, uv.y the length of the hair in units of 5 cm.
  const furry: number[] = [], copy = new Map<number, number>(), tufts: number[] = [];
  for (let k = 0; k < faces.length; k += 3) if (h.fur.includes(meta[faces[k] * 4])) furry.push(faces[k], faces[k + 1], faces[k + 2]);
  for (const k of furry) if (!copy.has(k)) { copy.set(k, tufts.length); tufts.push(k); }

  const old = base.getAttribute('position').count, total = old + v + tufts.length * SHEETS;
  const own: Fields = {
    position: { array: position, size: 3 }, uv: { array: uv, size: 2 }, normal: { array: normal, size: 3 }, aMeta: { array: meta, size: 4 },
    skinIndex: { array: skinIndex, size: 4 }, skinWeight: { array: skinWeight, size: 4 }, tangent: { array: tangent, size: 4 }, aTuck: { array: aTuck, size: 3 },
  };
  const g = new THREE.BufferGeometry();
  for (const [name, { array, size: n }] of Object.entries(own)) {
    const from = base.getAttribute(name) as THREE.BufferAttribute;
    const out = new (from.array.constructor as Float32ArrayConstructor)(total * n);
    out.set(from.array); out.set(array, old * n);
    for (let s = 0; s < SHEETS; s++) tufts.forEach((src, i) => {
      const to = (old + v + s * tufts.length + i) * n, out_ = (s + 1) / SHEETS;
      for (let a = 0; a < n; a++) out[to + a] = array[src * n + a] + (name === 'position' ? normal[src * 3 + a] * uv[src * 2 + 1] * 0.05 * out_ : 0);
      if (name === 'uv') out[to] = out_;
    });
    g.setAttribute(name, new THREE.BufferAttribute(out, n, from.normalized));
  }
  const parts = base.getAttribute('aMeta').array, bones = base.getAttribute('skinIndex').array, zip = h.drop.includes('zip') ? BONES.indexOf('zip') : -1, index: number[] = [];
  const kept = base.index!.array;
  const at3 = base.getAttribute('position').array;
  /** Skin or cloth of the skier that this costume always covers: the point lies between two planes and between two distances from the middle, on either side of the body. */
  const covered = (i: number) => h.cuts.some(([part, x, y, z, d, out, to = 9, near = 9]) => {
    const side = Math.abs(at3[i * 3]), k = side * x + at3[i * 3 + 1] * y + at3[i * 3 + 2] * z;
    return parts[i * 4] === part && side > out && side < near && k > d && k < to;
  });
  for (let k = 0; k < kept.length; k += 3) if (!h.drop.includes(parts[kept[k] * 4]) && bones[kept[k] * 4] !== zip && !(covered(kept[k]) && covered(kept[k + 1]) && covered(kept[k + 2]))) index.push(kept[k], kept[k + 1], kept[k + 2]);
  for (const k of faces) index.push(old + k);
  for (let s = 0; s < SHEETS; s++) for (const k of furry) index.push(old + v + s * tufts.length + copy.get(k)!);
  g.setIndex(index);
  g.boundingSphere = base.boundingSphere;
  return { geometry: g, maps };
}

/** Fetches a costume and fills its two cloth maps. The caller owns the geometry. */
export async function loadCostume(name: Costume, body: THREE.BufferGeometry, folds: THREE.DataTexture, shade: THREE.DataTexture): Promise<THREE.BufferGeometry> {
  const res = await fetch(FILES[name]);
  if (!res.ok) throw new Error(`${FILES[name]} ${res.status}`);
  const { geometry, maps } = mergeCostume(new Uint8Array(await res.arrayBuffer()), body);
  await Promise.all([decode(maps[0], 4, folds), decode(maps[1], 2, shade)]);
  return geometry;
}
