import * as THREE from 'three';
import { lerp, smoothstep } from '../../core/math';
import { pack } from './chonmage';
import { skin, type Mesh } from './kasa';
import { BONES } from './model';

/** Part numbers, painted by gearpaint.ts: Yuki's hair, her red hair clips, her knitted scarf. */
export const LOCKS = 90, CLIP = 91, SCARF = 92;
const OPEN = 235;
/** How far the robe reaches behind and in front of the body: rows from 1.0 m up to 1.48 m in steps of 8 cm, columns every 4 cm from the spine. Hair lies on it. */
const BACK = [[0.213, 0.203, 0.196, 0.18, 0.15], [0.197, 0.192, 0.186, 0.168, 0.145], [0.181, 0.176, 0.171, 0.155, 0.118], [0.163, 0.16, 0.152, 0.138, 0.105], [0.144, 0.143, 0.134, 0.12, 0.1], [0.131, 0.13, 0.12, 0.11, 0.103], [0.114, 0.109, 0.103, 0.092, 0.08]];
function behind(x: number, y: number): number {
  const v = Math.min(5.999, Math.max(0, (y - 1) / 0.08)), u = Math.min(3.999, Math.abs(x) / 0.04), i = Math.floor(v), k = Math.floor(u);
  return lerp(lerp(BACK[i][k], BACK[i][k + 1], u - k), lerp(BACK[i + 1][k], BACK[i + 1][k + 1], u - k), v - i);
}
const HEAD = { y: 1.655, z: -0.003, rx: 0.099, top: 0.13, front: 0.114, back: 0.112 };
/** A point on the hair of the head at angle `a` from the nose. Below the widest place it hangs straight down. */
function scalp(a: number, y: number, out = 0): number[] {
  const up = Math.max(0, (y - HEAD.y) / (HEAD.top + out)), r = Math.sqrt(Math.max(0, 1 - up * up)), c = Math.cos(a);
  return [Math.sin(a) * (HEAD.rx + out) * r, y, HEAD.z - c * ((c > 0 ? HEAD.front : HEAD.back) + out) * r];
}
const saw = (v: number) => Math.abs(((v % 1) + 1) % 1 - 0.5) * 2;
const tube = (m: Mesh, line: number[][], along: number, around: number, size: (t: number) => [number, number]) => {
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
  // The long fall, from ear to ear down past the waist, in two layers: outside, round the tips, and back up inside.
  const wide = fine ? 96 : 18, long = fine ? 26 : 8;
  for (const [layer, end] of [[0, 0.985], [1, 1.1]]) {
    const fall = (u: number, t: number, out: number) => {
      const c = u * 3.1 + layer * 0.37, r = 0.5 + 0.5 * Math.sin(Math.floor(c) * 7.7 + layer), tip = end + 0.075 * r * saw(c) ** 1.5 + 0.05 * (1 - saw(c)) ** 2 + 0.02 * saw(u * 11) + 0.05 * u * u, y = lerp(1.66, tip, t), a = Math.PI + u * 1.72, top = scalp(a, 1.66, 0.004);
      const x = lerp(top[0], u * (0.2 - layer * 0.03), smoothstep(0, 0.6, t)) + 0.007 * Math.sin(t * 6 + Math.floor(c) * 2.1) * t, neck = 0.026 * smoothstep(1.66, 1.56, y) * smoothstep(1.38, 1.5, y), rest = Math.max(behind(x, y), lerp(0.112, 0.1, Math.abs(u))) + 0.01 + neck + layer * 0.009;
      const thick = out * (0.005 + 0.009 * Math.sqrt(Math.max(0, 1 - u * u)) + 0.012 * (1 - saw(c)) ** 0.7 + 0.003 * saw(u * 13)) * (1 - 0.75 * smoothstep(0.75, 1, t));
      return [x, y, lerp(top[2], rest, smoothstep(0.02, 0.3, t)) + thick * smoothstep(0, 0.2, t)];
    };
    const ts = Array.from({ length: long + 1 }, (_, i) => i / long);
    skin(m, [...ts.map((t) => [t, 1]), ...ts.slice().reverse().map((t) => [t, -0.3])].map(([t, out]) => Array.from({ length: wide + 1 }, (_, k) => fall(1 - (k / wide) * 2, t, out))));
  }
  // Two locks in front of the ears.
  for (const s of [-1, 1]) tube(m, [[0.09 * s, 1.63, -0.045], [0.101 * s, 1.58, -0.066], [0.114 * s, 1.5, -0.1], [0.116 * s, 1.43, -0.135], [0.12 * s, 1.35, -0.142]], fine ? 20 : 6, fine ? 8 : 4, (t) => [0.017 * (0.6 + 0.4 * smoothstep(0, 0.3, t)) * (1 - 0.92 * smoothstep(0.45, 1, t)), 0.0055 * (1 - 0.8 * smoothstep(0.6, 1, t))]);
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
  fill(LOCKS);
  // Two clips over the fringe, and the band that holds the braid.
  for (const [y, a0] of [[1.735, -1.02], [1.716, -0.96]]) skin(m, [[-1, 0], [-1, 1], [1, 1], [1, 0]].map(([v, o]) => Array.from({ length: 6 }, (_, k) => scalp(a0 + (k / 5) * 0.46, y - v * 0.0055 + (k / 5) * 0.006, 0.006 + o * 0.012))));
  tube(m, [[-0.115, 1.187, -0.1655], [-0.115, 1.18, -0.166], [-0.115, 1.172, -0.1665]], 2, fine ? 10 : 5, () => [0.0105, 0.0095]);
  fill(CLIP);
  // The scarf: twice round the neck, one end hanging down in front.
  const loops = fine ? 56 : 16, sides = fine ? 12 : 6;
  for (const [y, tilt, rx, rz, tall, fat, turn] of [[1.472, 0.034, 0.11, 0.142, 0.048, 0.04, 0], [1.532, -0.01, 0.094, 0.106, 0.031, 0.028, 2]]) skin(m, Array.from({ length: loops + 1 }, (_, i) => {
    const a = (i / loops) * Math.PI * 2, fold = 1 + 0.1 * Math.sin(a * 3 + turn) , cx = Math.sin(a), cz = -Math.cos(a);
    return Array.from({ length: sides + 1 }, (_, k) => { const b = (-k / sides) * Math.PI * 2, r = Math.cos(b) * fat * fold; return [cx * (rx + r), y + cz * tilt + 0.006 * Math.sin(a * 2 + turn) + Math.sin(b) * tall * fold, cz * (rz + r) - 0.006]; });
  }));
  tube(m, [[0.035, 1.5, -0.16], [0.042, 1.42, -0.203], [0.046, 1.33, -0.212], [0.046, 1.19, -0.214]], fine ? 24 : 7, sides, (t) => [0.036 + 0.004 * t, 0.015]);
  fill(SCARF);

  const g = pack(m.place, part, m.index, 'head', OPEN), bone = g.getAttribute('skinIndex').array, weight = g.getAttribute('skinWeight').array, [head, neck, chest, spine, pelvis] = ['head', 'neck', 'chest', 'spine', 'pelvis'].map((n) => BONES.indexOf(n));
  for (let i = 0; i < part.length; i++) { // what hangs down lies on the body, whichever way the head turns
    const y = m.place[i * 3 + 1];
    if (part[i] === CLIP && y > 1.5) continue;
    const [up, low, k] = part[i] === SCARF ? [neck, chest, smoothstep(1.47, 1.56, y) * 0.6] : y > 1.4 ? [head, chest, smoothstep(1.42, 1.62, y)] : y > 1.22 ? [chest, spine, smoothstep(1.2, 1.3, y)] : [spine, pelvis, smoothstep(1.02, 1.16, y)];
    bone[i * 4] = up; bone[i * 4 + 1] = low; weight[i * 4] = Math.round(k * 255); weight[i * 4 + 1] = 255 - weight[i * 4];
  }
  return g;
}
