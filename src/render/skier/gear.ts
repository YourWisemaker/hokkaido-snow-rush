import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import data from '../../assets/gear.bin?url&inline';
import { KNIT_NAMES } from '../../config/knits';
import type { GearShape } from '../../contracts';
import { HAIR, SHAVED, shave, tighten, topknot } from './chonmage';
import { CHART } from './gearpaint';
import { headband, kasa } from './kasa';
import { BONES, PIVOT } from './model';
import { pumpkin } from './pumpkin';

/** Baked by tools/blender/gear.py: every ski, hat and goggle that is not already part of the body in skier.bin. */
type Slot = 'skis' | 'hat' | 'goggles';
/** Height and z of a ski's ends, and half its width under the foot, in metres. */
export interface SkiSize { tip: [number, number]; tail: [number, number]; half: number }
interface Lod { at: number; v: number; i: number; lo: number[]; hi: number[] }
type Entry = { slot: Slot; lods: Lod[] } & Partial<SkiSize>;

const bytes = Uint8Array.from(atob(data.slice(data.indexOf(',') + 1)), (c) => c.charCodeAt(0));
const start = 4 + new DataView(bytes.buffer).getUint32(0, true);
const baked: Record<string, Entry> = JSON.parse(new TextDecoder().decode(bytes.subarray(4, start)));
/** Skis and beanies from another's mould, in their own paint. Ids as in gearpaint.ts. */
const REPAINT: Partial<Record<GearShape, { mould: GearShape; from: number; to: number }>> = { sakura: { mould: 'carver', from: 41, to: 52 }, reindeer: { mould: 'powder', from: 42, to: 53 }, snowflake: { mould: 'cuff', from: 46, to: 73 }, enaga: { mould: 'cuff', from: 46, to: 74 },
  ...Object.fromEntries(KNIT_NAMES.map((name, i) => [name, { mould: 'cuff', from: 46, to: CHART + i }])) };
for (const [shape, { mould }] of Object.entries(REPAINT)) baked[shape] = baked[mould];
/** Hats built in code. */
const BUILT: Partial<Record<GearShape, (lod: number) => THREE.BufferGeometry>> = { pumpkin, chonmage: topknot, kasa, matanpushi: headband };
/** Shapes the body comes with. */
const OWN: GearShape[] = ['allround', 'pom', 'classic'];
const OWN_SKI: SkiSize = { tip: [0.1, -0.96], tail: [0.022, 0.81], half: 0.041 };

export const hasShape = (s: GearShape) => OWN.includes(s) || s in BUILT || s in baked;
export const skiSize = (shapes: GearShape[]): SkiSize => shapes.map((s) => baked[s]).find((e): e is Entry & SkiSize => e?.slot === 'skis') ?? OWN_SKI;

function unpack({ at, v, i, lo, hi }: Lod, repaint?: { from: number; to: number }): THREE.BufferGeometry {
  let o = start + at;
  const take = (n: number) => { const b = bytes.slice(o, o + n); o += n; return b; };
  const g = new THREE.BufferGeometry();
  const q = new Uint16Array(take(v * 6).buffer), pos = new Float32Array(v * 3), tangent = new Float32Array(v * 4), index = new Uint16Array(take(i * 2).buffer);
  for (let k = 0; k < pos.length; k++) pos[k] = lo[k % 3] + (q[k] / 65535) * (hi[k % 3] - lo[k % 3]);
  const normal = Float32Array.from(new Int8Array(take(v * 3).buffer), (n) => n / 127), paint = take(v * 2).map((n, k) => (k % 2 === 0 && n === repaint?.from ? repaint.to : n)), bone = take(v);
  const meta = new Uint8Array(v * 4), skin = new Uint8Array(v * 4), weight = new Uint8Array(v * 4);
  for (let k = 0; k < v; k++) { meta.set([paint[k * 2], paint[k * 2 + 1], paint[k * 2 + 1], 0], k * 4); skin[k * 4] = bone[k]; weight[k * 4] = 255; tangent[k * 4] = tangent[k * 4 + 3] = 1; }
  g.setIndex(new THREE.BufferAttribute(index, 1));
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(v * 2), 2));
  g.setAttribute('aMeta', new THREE.BufferAttribute(meta, 4, true));
  g.setAttribute('skinIndex', new THREE.BufferAttribute(skin, 4));
  g.setAttribute('skinWeight', new THREE.BufferAttribute(weight, 4, true));
  g.setAttribute('tangent', new THREE.BufferAttribute(tangent, 4));
  g.setAttribute('aTuck', new THREE.BufferAttribute(new Float32Array(v * 3), 3));
  return g;
}

const METAL = 3;
/** Which of the body's own parts each slot takes off. The bindings stay: every ski carries them. */
const OFF: Record<Slot, number[]> = { skis: [12, 13], hat: [7, 8], goggles: [9, 10] };

/** These leave skin and hat bare that the first goggles, or the hat, covered when the shade in their folds was baked. */
const OPEN: GearShape[] = ['night', 'coin', 'chonmage', 'kasa', 'matanpushi'];
const SKIN = 5, HAT = 7, LIT = 215;

/** The body wearing these shapes, as one geometry of its own. The caller disposes it. */
export function dress(body: THREE.BufferGeometry, lod: number, shapes: GearShape[]): THREE.BufferGeometry {
  const head = shapes.includes('pumpkin'), built = shapes.find((s) => s in BUILT), bare = !!built && !head;
  const worn = shapes.flatMap((s) => (baked[s] && !(head && baked[s].slot === 'goggles') ? { ...baked[s], repaint: REPAINT[s] } : [])), // the pumpkin hides the body's own goggles, longer ones would stick out
    off = new Set([...worn.flatMap((e) => OFF[e.slot]), ...(built ? OFF.hat : [])]);
  const base = body.clone(), meta = base.getAttribute('aMeta').array, skin = base.getAttribute('skinIndex').array, pos = base.getAttribute('position');
  base.setIndex(new THREE.BufferAttribute(body.index!.array.filter((_, k, all) => !off.has(meta[all[k - (k % 3)] * 4])), 1));
  if (shapes.some((s) => OPEN.includes(s))) for (let k = 0; k < pos.count; k++) {
    if (meta[k * 4] < SKIN || meta[k * 4] > HAT || Math.abs(pos.getY(k) - PIVOT.head[1] - 0.015) > 0.06) continue;
    for (const n of [1, 2]) meta[k * 4 + n] = Math.max(meta[k * 4 + n], LIT);
  }
  // Brake arms fold up beside the ski, however wide it is.
  const wider = skiSize(shapes).half - OWN_SKI.half, skis = [BONES.indexOf('skiL'), BONES.indexOf('skiR')];
  for (let k = 0; wider && k < pos.count; k++) {
    if (meta[k * 4] !== METAL || !skis.includes(skin[k * 4])) continue;
    const x = pos.getX(k), side = Math.sign(x), out = Math.abs(x) - 0.13;
    pos.setX(k, x + side * Math.sign(out) * wider * THREE.MathUtils.smoothstep(Math.abs(out), 0.034, 0.048));
  }
  const extra = worn.map((e) => { const g = unpack(e.lods[lod], e.repaint); if (bare && e.slot === 'goggles') tighten(g, () => true); return g; });
  if (bare) { shave(base, built === 'chonmage' ? SHAVED : HAIR); tighten(base, (n) => OFF.goggles.includes(n)); }
  const g = mergeGeometries([base, ...extra, ...(built ? [BUILT[built]!(lod)] : [])])!;
  g.boundingSphere = body.boundingSphere;
  return g;
}
