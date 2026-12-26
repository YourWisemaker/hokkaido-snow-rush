import * as THREE from 'three';
import { lerp, smoothstep } from '../../core/math';
import { pack } from './chonmage';
import { skin, type Mesh } from './kasa';
import { BONES } from './model';
import { tube } from './yukihair';

/** Part numbers, painted by gearpaint.ts: old bamboo, loose straw, sword grips, scabbards. */
export const TORN = 93, STRAW = 94, GRIP = 95, SAYA = 96;
/** The hat from the peak to the brim: distance from the middle and height, in metres. */
const BELL = [[0.012, 0.172], [0.045, 0.165], [0.085, 0.138], [0.125, 0.1], [0.17, 0.062], [0.215, 0.028], [0.25, 0.008], [0.262, 0]];
const HAT = { y: 1.7, dip: 0.13 };
/** How far the robe reaches from the middle of the body, every 15 degrees from the breast round to the spine, at these heights. It never narrows downwards: straw hangs. */
const HIGH = [1.52, 1.46, 1.4, 1.32, 1.24, 1.16];
const ROBE = [[0.09, 0.1, 0.11, 0.125, 0.126, 0.126], [0.095, 0.105, 0.12, 0.132, 0.146, 0.146], [0.1, 0.116, 0.132, 0.141, 0.143, 0.143], [0.105, 0.126, 0.142, 0.154, 0.154, 0.154], [0.118, 0.171, 0.2, 0.206, 0.206, 0.21], [0.145, 0.244, 0.276, 0.31, 0.33, 0.34], [0.145, 0.255, 0.286, 0.32, 0.34, 0.35],
  [0.145, 0.251, 0.274, 0.279, 0.28, 0.28], [0.136, 0.192, 0.215, 0.219, 0.219, 0.219], [0.117, 0.154, 0.172, 0.179, 0.18, 0.187], [0.103, 0.127, 0.147, 0.159, 0.174, 0.186], [0.099, 0.118, 0.133, 0.149, 0.165, 0.176], [0.097, 0.115, 0.129, 0.145, 0.164, 0.174]];
function robe(a: number, y: number): number {
  const u = Math.min(11.999, (Math.abs(a) / Math.PI) * 12), i = Math.floor(u), k = Math.min(4, Math.max(0, HIGH.findIndex((h) => h <= y) - 1)), v = Math.min(1, Math.max(0, (HIGH[k] - y) / (HIGH[k] - HIGH[k + 1])));
  return lerp(lerp(ROBE[i][k], ROBE[i][k + 1], v), lerp(ROBE[i + 1][k], ROBE[i + 1][k + 1], v), u - i);
}
const rnd = (n: number) => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5; return s - Math.floor(s); };

/** Kogarashi Ronin: a bamboo hat torn by many winters, a straw cape over the shoulders and two swords in the sash. */
export function drifter(lod: number): THREE.BufferGeometry {
  const m: Mesh = { place: [], index: [] }, part: number[] = [], open: number[] = [], bone: string[] = [], fine = !lod;
  const fill = (id: number, on: string, light = 235) => { while (part.length < m.place.length / 3) { part.push(id); open.push(light); bone.push(on); } };
  const c = Math.cos(HAT.dip), s = Math.sin(HAT.dip);
  const hat = (a: number, t: number, out = 0): number[] => {
    const u = Math.min(BELL.length - 1.001, t * (BELL.length - 1)), i = Math.floor(u), r = lerp(BELL[i][0], BELL[i + 1][0], u - i) + out * 0.4, y = lerp(BELL[i][1], BELL[i + 1][1], u - i) + out + 0.006 * Math.sin(a * 3 + 1) * t * t, z = -Math.cos(a) * r;
    return [Math.sin(a) * r, HAT.y + y * c + z * s, z * c - y * s];
  };
  // Woven strips fill the squares between ribs and rings, but for those the years have taken: most over one eye, some elsewhere.
  const ribs = fine ? 44 : 18, rings = fine ? 17 : 8, turn = (Math.PI * 2) / ribs;
  const worn = (i: number, k: number) => {
    const a = (k + 0.5) * turn, t = (i + 0.5) / rings;
    const hole = (at: number, high: number, wide: number, tall: number) => 1 - Math.hypot(Math.atan2(Math.sin(a - at), Math.cos(a - at)) / wide, (t - high) / tall);
    return Math.max(hole(0.5, 0.86, 0.62, 0.42), hole(-1.1, 0.72, 0.24, 0.16), hole(2.5, 0.8, 0.42, 0.24), hole(-2.5, 0.55, 0.2, 0.13)) + (rnd(i * 57 + k) - 0.5) * 0.35;
  };
  for (const [out, light] of [[0, 235], [-0.007, 95]]) {
    for (let i = 0; i < rings; i++) for (let k = 0; k < ribs; k++) {
      if (worn(i, k) > 0.12) continue;
      const row = (t: number) => [k, k + 1].map((n) => hat(n * turn, t / rings, out));
      skin(m, out ? [row(i + 1), row(i)] : [row(i), row(i + 1)]);
    }
    fill(TORN, 'hat', light);
  }
  // The ribs stay longest, but over the eye some have snapped, and so has the brim.
  const gone = (a: number) => Math.abs(a - 0.62) < 0.27;
  for (let k = 0; k < ribs; k++) {
    const a = k * turn, end = gone(a) ? 0.72 + 0.26 * rnd(k) : 1, along = fine ? 12 : 5;
    tube(m, Array.from({ length: 6 }, (_, i) => hat(a, lerp(0.02, end, i / 5), 0.001)), along, 4, () => (fine ? [0.0026, 0.0022] : [0.005, 0.003]));
  }
  for (let i = 1; i <= rings; i += fine ? 1 : 2) { // rings, broken where nothing holds them
    const t = i / rings, fat = i === rings ? 0.005 : 0.0019, start = t > 0.8 ? 0.9 : 0.62, sweep = t > 0.8 ? Math.PI * 2 - 0.56 : Math.PI * 2;
    tube(m, Array.from({ length: 25 }, (_, k) => hat(start + (k / 24) * sweep, t, 0.0015)), fine ? 64 : 20, 4, () => [fat, fat]);
  }
  fill(TORN, 'hat');
  // Straw that has come loose round the brim, in tufts, and the knot at the peak.
  const stalk = (from: number[], way: number[], long: number, n: number, wide: number) => {
    const d = new THREE.Vector3(...way).add(new THREE.Vector3(rnd(n) - 0.5, rnd(n + 0.3) - 0.5, rnd(n + 0.6) - 0.5).multiplyScalar(0.9)).normalize().multiplyScalar(long);
    tube(m, [from, [from[0] + d.x * 0.5, from[1] + d.y * 0.5 + 0.003, from[2] + d.z * 0.5], [from[0] + d.x, from[1] + d.y - long * 0.12, from[2] + d.z]], 3, 3, (t) => [wide * (1 - 0.8 * t), wide * (1 - 0.8 * t)]);
  };
  const tufts = fine ? 210 : 40;
  for (let n = 0; n < tufts; n++) {
    const a = rnd(n * 3.1) * Math.PI * 2, thick = Math.max(0, Math.sin(a * 2 + 0.9)) ** 2; // it frays in two places most of all
    if (gone(a) || rnd(n * 5.3) > 0.25 + thick) continue;
    stalk(hat(a, 0.94 + 0.06 * rnd(n)), [Math.sin(a) * 0.9, 0.1 + 0.8 * thick * rnd(n * 7.7) - 0.45 * (1 - thick), -Math.cos(a) * 0.9], 0.03 + 0.045 * rnd(n * 9.1), n, fine ? 0.0019 : 0.004);
  }
  const peak = hat(0, 0); peak[2] += 0.012;
  for (let n = 0; n < (fine ? 34 : 8); n++) stalk([peak[0] + (rnd(n) - 0.5) * 0.014, peak[1] - 0.006, peak[2] + (rnd(n + 9) - 0.5) * 0.014], [0, 2.2, 0], 0.034 + 0.012 * rnd(n * 2.2), n + 500, fine ? 0.0034 : 0.007);
  tube(m, Array.from({ length: 9 }, (_, k) => [peak[0] + Math.sin(k * Math.PI / 4) * 0.012, peak[1] + 0.009, peak[2] + Math.cos(k * Math.PI / 4) * 0.012]), fine ? 16 : 8, 4, () => [0.0035, 0.004]);
  fill(STRAW, 'hat');

  // The straw cape: a mat over the shoulders, open at the breast, with three layers of blades on it.
  const from = 0.5, around = fine ? 56 : 20, over = (a: number, y: number, out: number) => { const r = robe(a, y) + out; return [Math.sin(a) * r, y, -Math.cos(a) * r]; };
  const hem = (a: number) => lerp(1.33, 1.25, smoothstep(0.6, 2.4, Math.abs(a)));
  const mat = Array.from({ length: 8 }, (_, i) => i / 7);
  for (const side of [-1, 1]) skin(m, (side < 0 ? mat : mat.slice().reverse()).map((t) => Array.from({ length: around / 2 + 1 }, (_, k) => { const a = side * lerp(from, Math.PI, k / (around / 2)); return over(a, lerp(1.525, hem(a), t), 0.02); })));
  fill(STRAW, 'chest', 120);
  for (const [tier, top, long] of [[0, 1.43, 0.27], [1, 1.485, 0.22], [2, 1.535, 0.17]]) {
    const blades = fine ? 124 : 30;
    for (let n = 0; n < blades; n++) {
      const id = tier * 211 + n, a = lerp(-Math.PI, Math.PI, (n + rnd(id)) / blades);
      if (Math.abs(a) < from - 0.06 * rnd(id + 0.4)) continue;
      const drop = long * (0.75 + 0.5 * rnd(id + 0.2)), sway = (rnd(id + 0.7) - 0.5) * 0.22, lift = 0.024 + 0.03 * smoothstep(1.7, 2.6, Math.abs(a)) + tier * 0.007 + 0.008 * rnd(id + 0.1), wide = fine ? 0.0064 : 0.022;
      tube(m, [0, 0.33, 0.66, 1].map((t) => over(a + sway * t, top - drop * t, lift + (0.008 + 0.03 * rnd(id + 0.9)) * t * t * t)), fine ? 5 : 3, 4, (t) => [wide * (0.6 + 0.6 * Math.sin(Math.min(1, t * 1.4) * Math.PI * 0.6)) * (1 - 0.9 * smoothstep(0.55, 1, t)), 0.0022]);
    }
  }
  tube(m, [-0.6, -0.25, 0, 0.25, 0.6].map((a) => { const p = over(a, 1.42 - 0.018 * Math.cos(a * 2.4), 0.032); return p; }), fine ? 16 : 6, fine ? 6 : 4, () => [0.0055, 0.0055]); // the cord that holds it
  fill(STRAW, 'chest');

  // Long and short sword at the left hip, edge up.
  for (const [ahead, back, dx, dy] of [[0.27, 0.6, 0, 0], [0.2, 0.36, 0.028, 0.042]]) {
    const at = (z: number): number[] => [-0.222 + dx + z * (z < 0 ? -0.22 : -0.1), 1.045 + dy - z * 0.34 + z * z * 0.12, 0.0 + z], way = fine ? 10 : 4, sides = fine ? 10 : 5, guard = -ahead + (back > 0.5 ? 0.2 : 0.14);
    const line = (a: number, b: number) => Array.from({ length: 5 }, (_, i) => at(lerp(a, b, i / 4)));
    tube(m, line(-ahead, guard), way, sides, (t) => [t === 0 ? 0.004 : 0.0125, t === 0 ? 0.005 : 0.0165]);
    tube(m, line(guard - 0.0035, guard + 0.0035), 3, fine ? 18 : 8, (t) => (t === 0 || t === 1 ? [0.004, 0.004] : [0.036, 0.039]));
    fill(GRIP, 'pelvis');
    tube(m, line(guard + 0.003, back), fine ? 18 : 6, sides, (t) => [t === 1 ? 0.004 : 0.0135, t === 1 ? 0.006 : 0.0185]);
    fill(SAYA, 'pelvis');
  }

  const g = pack(m.place, part, m.index, 'hat', 235), meta = g.getAttribute('aMeta').array, on = g.getAttribute('skinIndex').array, weight = g.getAttribute('skinWeight').array;
  for (let i = 0; i < part.length; i++) {
    meta[i * 4 + 1] = meta[i * 4 + 2] = open[i];
    on[i * 4] = BONES.indexOf(bone[i]);
    if (bone[i] !== 'chest') continue;
    const x = m.place[i * 3], k = Math.round(smoothstep(0.19, 0.29, Math.abs(x)) * 255); // over the arm it goes where the arm goes
    on[i * 4 + 1] = BONES.indexOf(x > 0 ? 'upperR' : 'upperL'); weight[i * 4] = 255 - k; weight[i * 4 + 1] = k;
  }
  return g;
}
