import * as THREE from 'three';
import { lerp, smoothstep } from '@snow/sim/math';
import { pack } from './chonmage';
import { skin, type Mesh } from './kasa';
import { BACK, BRAID, hang, LOCK, restAt } from './hair';
import { BONES } from './model';

/** Part numbers, painted by gearpaint.ts: Yuki's hair, her red hair clips, her knitted scarf. */
export const LOCKS = 90, CLIP = 91, SCARF = 92;
const OPEN = 235;
const HEAD = { y: 1.655, z: -0.003, rx: 0.099, top: 0.13, front: 0.114, back: 0.112 };
/** A point on the hair of the head at angle `a` from the nose. Below the widest place it hangs straight down. */
export function scalp(a: number, y: number, out = 0): number[] {
  const up = Math.max(0, (y - HEAD.y) / (HEAD.top + out)), r = Math.sqrt(Math.max(0, 1 - up * up)), c = Math.cos(a);
  return [Math.sin(a) * (HEAD.rx + out) * r, y, HEAD.z - c * ((c > 0 ? HEAD.front : HEAD.back) + out) * r];
}
const rnd = (n: number) => { const s = Math.sin(n * 91.7 + 3.1) * 43758.5; return s - Math.floor(s); };
const saw = (v: number) => Math.abs(((v % 1) + 1) % 1 - 0.5) * 2;
/** A skin round a line, `size` giving half its width and half its depth along the way. */
export const tube = (m: Mesh, line: number[][], along: number, around: number, size: (t: number) => [number, number]) => {
  const curve = new THREE.CatmullRomCurve3(line.map((p) => new THREE.Vector3(...p))), at = new THREE.Vector3(), way = new THREE.Vector3(), side = new THREE.Vector3(), over = new THREE.Vector3();
  skin(m, Array.from({ length: along + 1 }, (_, i) => {
    curve.getPoint(i / along, at); curve.getTangent(i / along, way); side.set(1, 0, 0).addScaledVector(way, -way.x).normalize(); over.crossVectors(side, way).normalize();
    const [w, d] = size(i / along);
    return Array.from({ length: around + 1 }, (_, k) => { const a = (k / around) * Math.PI * 2; return at.clone().addScaledVector(side, Math.cos(a) * w).addScaledVector(over, Math.sin(a) * d).toArray(); });
  }));
};

/** Yuki's hair, clips and scarf. */
export function yukihair(lod: number): THREE.BufferGeometry {
  const m: Mesh = { place: [], index: [] }, part: number[] = [], fine = !lod;
  const fill = (id: number) => { while (part.length < m.place.length / 3) part.push(id); };
  const uv: number[] = [];
  /** What was just added hangs from this chain below `from`: which chain and how far down it, and a number of its own for the lock. */
  const flow = (chain: number, from: number, own: number) => { for (let i = uv.length / 2; i < m.place.length / 3; i++) { const y = m.place[i * 3 + 1]; uv.push(chain + (y < from ? hang(chain, y) : 0), own); } };
  // The cap: from the crown down to a fringe in points, over the ears, to the nape.
  const around = fine ? 120 : 28, down = fine ? 16 : 6;
  const edge = (a: number) => { const f = Math.abs(a); return lerp(1.672 - 0.02 * saw(a * 2.6 + 0.2) - 0.012 * saw(a * 1.1), 1.575, smoothstep(0.75, 1.15, f)); };
  const rows = [...Array.from({ length: down + 1 }, (_, i) => i / down), 1.0001];
  skin(m, rows.map((t) => Array.from({ length: around + 1 }, (_, k) => {
    const a = (k / around) * Math.PI * 2 - Math.PI, low = edge(a), y = lerp(HEAD.y + HEAD.top, low, 1 - Math.cos(Math.min(1, t) * Math.PI / 2) * 1), tuft = 0.004 * saw(a * 2.6 + 0.7) * smoothstep(0.2, 0.8, t);
    return scalp(a, Math.min(HEAD.y + HEAD.top - 1e-4, y), t > 1 ? -0.012 : tuft);
  })));
  // Locks combed out from the crown: they break the round outline, and the ones in front fall over the rim of the goggles.
  for (let n = 0; n < (fine ? 34 : 14); n++) {
    const a = -Math.PI + ((n + 0.5) / (fine ? 34 : 14)) * Math.PI * 2, f = Math.abs(a), front = f < 0.95, r = 0.5 + 0.5 * Math.sin(n * 12.9), w = (fine ? 0.0135 : 0.024) * (0.8 + 0.4 * r), at = (y: number, o: number, twist = 0) => scalp(a + twist, y, o);
    const bang = (y: number, o: number) => [Math.sin(a) * (0.108 + o), y, -Math.cos(a) * (0.139 + o) - 0.003];
    tube(m, front ? [at(1.783, 0.001), at(1.755, 0.006), at(1.72, 0.012), bang(1.692, 0.005), bang(1.668 - 0.01 * r, 0.004)]
      : [at(1.783, 0.001), at(1.75, 0.005), at(1.7, 0.006), at(1.65, 0.004), at(1.6, 0.008, 0.03), at(1.555 - 0.03 * r, 0.014 + 0.008 * r, 0.05)], fine ? 14 : 5, fine ? 8 : 4, (t) => [w * (0.25 + 0.75 * smoothstep(0, 0.35, t)) * (1 - 0.92 * smoothstep(0.62, 1, t)), 0.0055 * (1 - 0.7 * smoothstep(0.6, 1, t))]);
  }
  while (uv.length < (m.place.length / 3) * 2) uv.push(0);
  // The long hair: tapered locks in three layers, drawn together below the nape and loose again at the ends.
  const locks = fine ? 84 : 24;
  for (let n = 0; n < locks; n++) {
    const layer = n % 3, u = ((n + 0.5) / locks) * 2 - 1, r = rnd(n), r2 = rnd(n + 0.5), end = 1.0 + 0.1 * u * u + 0.13 * r + 0.03 * layer, root = scalp(Math.PI - u * 1.5, 1.665, 0.002 - layer * 0.003), wide = (fine ? 0.019 : 0.034) * (0.8 + 0.45 * r2);
    const line = Array.from({ length: 9 }, (_, i) => {
      const t = i / 8, y = lerp(1.665, end, t), c = restAt(BACK + 1, y), low = smoothstep(0, 0.32, t), half = lerp(0.115, 0.145, Math.sin(Math.min(1, t * 1.25) * Math.PI)) - 0.012 * t;
      return [lerp(root[0], u * half, low) + (0.004 + 0.009 * r) * Math.sin(t * 5.5 + r2 * 6) * low, y, lerp(root[2], c.z - 0.045 * u * u + 0.012 * Math.sqrt(1 - u * u) - layer * 0.008 + 0.005 * Math.sin(t * 7 + r * 6), low)];
    });
    tube(m, line, fine ? 20 : 7, fine ? 7 : 4, (t) => [wide * (0.55 + 0.45 * smoothstep(0, 0.25, t)) * (1 - 0.95 * smoothstep(0.6, 1, t) ** 1.3), 0.0068 * (1 - 0.85 * smoothstep(0.55, 1, t))]);
    flow(BACK + Math.min(2, Math.max(0, Math.floor((u + 1) * 1.5 + (r - 0.5) * 0.7))), 1.62, r2);
  }
  // Two locks in front of the ears.
  for (const s of [-1, 1]) { tube(m, [[0.09 * s, 1.63, -0.045], [0.101 * s, 1.58, -0.066], [0.114 * s, 1.5, -0.1], [0.116 * s, 1.43, -0.135], [0.12 * s, 1.35, -0.142]], fine ? 20 : 6, fine ? 8 : 4, (t) => [0.017 * (0.6 + 0.4 * smoothstep(0, 0.3, t)) * (1 - 0.92 * smoothstep(0.45, 1, t)), 0.0055 * (1 - 0.8 * smoothstep(0.6, 1, t))]); flow(s < 0 ? BRAID : LOCK, 1.63, 0.5); }
  // The braid on her left: fat strands that lie over each other in turn, then a loose end.
  const braid = new THREE.CatmullRomCurve3([[-0.1, 1.635, -0.022], [-0.126, 1.56, -0.066], [-0.137, 1.47, -0.122], [-0.13, 1.38, -0.156], [-0.122, 1.28, -0.162], [-0.115, 1.17, -0.166]].map((p) => new THREE.Vector3(...p))), knots = fine ? 22 : 11, at = new THREE.Vector3(), way = new THREE.Vector3(), side = new THREE.Vector3(), out = new THREE.Vector3(), q = new THREE.Vector3();
  const [ring, belt] = fine ? [7, 10] : [3, 5];
  for (let n = 0; n < knots; n++) {
    const t = (n + 0.5) / knots, s = n % 2 ? 1 : -1, big = 1 - 0.3 * t;
    braid.getPoint(t, at); braid.getTangent(t, way); out.set(at.x * 0.8, 0, at.z).normalize(); side.crossVectors(way, out).normalize(); out.crossVectors(side, way).normalize();
    const lean = way.clone().addScaledVector(side, -0.62 * s).normalize(), flat = new THREE.Vector3().crossVectors(lean, out).normalize();
    at.addScaledVector(side, 0.0085 * s * big);
    skin(m, Array.from({ length: ring + 1 }, (_, i) => { const v = (i / ring) * Math.PI; return Array.from({ length: belt + 1 }, (_, k) => { const a = (-k / belt) * Math.PI * 2; return q.copy(at).addScaledVector(lean, Math.cos(v) * (fine ? 0.0235 : 0.036) * big).addScaledVector(flat, Math.sin(v) * Math.cos(a) * 0.0145 * big).addScaledVector(out, Math.sin(v) * Math.sin(a) * 0.0145 * big).toArray(); }); }));
  }
  tube(m, [[-0.115, 1.18, -0.166], [-0.114, 1.13, -0.17], [-0.112, 1.07, -0.176]], fine ? 12 : 4, fine ? 10 : 5, (t) => [0.007 + 0.009 * Math.sin(Math.min(1, t * 1.25) * Math.PI) * (1 - t * 0.3), 0.005 + 0.006 * Math.sin(Math.min(1, t * 1.25) * Math.PI)]);
  flow(BRAID, 1.635, 0.5);
  fill(LOCKS);
  // Two clips over the fringe, and the band that holds the braid.
  for (const [y, a0] of [[1.735, -1.02], [1.716, -0.96]]) skin(m, [[-1, 0], [-1, 1], [1, 1], [1, 0]].map(([v, o]) => Array.from({ length: 6 }, (_, k) => scalp(a0 + (k / 5) * 0.46, y - v * 0.0055 + (k / 5) * 0.006, 0.006 + o * 0.012))));
  while (uv.length < (m.place.length / 3) * 2) uv.push(0);
  tube(m, [[-0.115, 1.187, -0.1655], [-0.115, 1.18, -0.166], [-0.115, 1.172, -0.1665]], 2, fine ? 10 : 5, () => [0.0105, 0.0095]);
  flow(BRAID, 1.2, 0.5);
  fill(CLIP);
  // The scarf: twice round the neck, one end hanging down in front.
  const loops = fine ? 56 : 16, sides = fine ? 12 : 6;
  for (const [y, tilt, rx, rz, tall, fat, turn] of [[1.472, 0.034, 0.11, 0.142, 0.048, 0.04, 0], [1.532, -0.01, 0.094, 0.106, 0.031, 0.028, 2]]) skin(m, Array.from({ length: loops + 1 }, (_, i) => {
    const a = (i / loops) * Math.PI * 2, fold = 1 + 0.1 * Math.sin(a * 3 + turn) , cx = Math.sin(a), cz = -Math.cos(a);
    return Array.from({ length: sides + 1 }, (_, k) => { const b = (-k / sides) * Math.PI * 2, r = Math.cos(b) * fat * fold; return [cx * (rx + r), y + cz * tilt + 0.006 * Math.sin(a * 2 + turn) + Math.sin(b) * tall * fold, cz * (rz + r) - 0.006]; });
  }));
  tube(m, [[0.035, 1.5, -0.16], [0.042, 1.42, -0.203], [0.046, 1.33, -0.212], [0.046, 1.19, -0.214]], fine ? 24 : 7, sides, (t) => [0.036 + 0.004 * t, 0.015]);
  fill(SCARF);

  const g = pack(m.place, part, m.index, 'head', OPEN), bone = g.getAttribute('skinIndex').array, weight = g.getAttribute('skinWeight').array, [neck, chest] = ['neck', 'chest'].map((n) => BONES.indexOf(n));
  g.getAttribute('uv').array.set(uv);
  for (let i = 0; i < part.length; i++) { // the scarf lies on the shoulders, whichever way the head turns
    if (part[i] !== SCARF) continue;
    const k = smoothstep(1.47, 1.56, m.place[i * 3 + 1]) * 0.6;
    bone[i * 4] = neck; bone[i * 4 + 1] = chest; weight[i * 4] = Math.round(k * 255); weight[i * 4 + 1] = 255 - weight[i * 4];
  }
  return g;
}
