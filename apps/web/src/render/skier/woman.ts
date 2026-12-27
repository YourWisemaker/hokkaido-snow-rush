import * as THREE from 'three';
import { lerp, smoothstep } from '@snow/sim/math';
import type { Costume, GearShape } from '../../contracts';
import { pack } from './chonmage';
import { BACK, BRAID, BRAID_R, hang, restAt } from './hair';
import { skin, type Mesh } from './kasa';
import { LAMP } from './mecha';
import { BONES, PIVOT } from './model';
import { scalp, tube } from './yukihair';

/** Part numbers, painted by gearpaint.ts: her long hair, silk ribbon, navy wool, white trim, glass beads, red velvet. */
export const LONG = 102, RIBBON = 103, NAVY = 104, TRIM = 105, BEAD = 106, VELVET = 107;
const GOLD = 59, OPEN = 230;

// ---------- the cut ----------
const at = (...names: string[]) => names.map((n) => BONES.indexOf(n));
const TRUNK = new Set(at('pelvis', 'spine', 'chest', 'hem', 'zip', 'pass'));
const [LEG, ARM] = [0.13, 0.18];
const LIMB = new Map((['L', 'R'] as const).flatMap((s) => ([[['hip', 'thigh', 'knee'], 'hip', 'knee', LEG], [['shin'], 'knee', 'foot', LEG], [['arm', 'upper', 'elbow'], 'shoulder', 'elbow', ARM], [['fore'], 'elbow', 'hand', ARM]] as const)
  .flatMap(([bones, from, to, slim]) => bones.map((b): [number, { a: THREE.Vector3; way: THREE.Vector3; slim: number; from: string }] => {
    const side = s === 'L' ? -1 : 1, end = (j: string) => new THREE.Vector3(PIVOT[`${j}R`][0] * side, PIVOT[`${j}R`][1], PIVOT[`${j}R`][2]), a = end(from);
    return [BONES.indexOf(b + s), { a, way: end(to).sub(a), slim, from }];
  }))));
/** How wide and how deep the trunk is next to the man's, at these heights. */
const TRIM_AT = [[0.86, 1.03, 1], [0.99, 1, 1], [1.1, 0.83, 0.88], [1.26, 0.85, 0.93], [1.38, 0.88, 0.97], [1.48, 0.94, 0.985], [1.54, 1, 1]];
function trunk(y: number): [number, number] {
  const i = Math.min(TRIM_AT.length - 1, Math.max(1, TRIM_AT.findIndex(([h]) => h > y) < 0 ? TRIM_AT.length - 1 : TRIM_AT.findIndex(([h]) => h > y))), [a, b] = [TRIM_AT[i - 1], TRIM_AT[i]], t = smoothstep(a[0], b[0], y);
  return [lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
}

/** Recuts whatever is worn for a woman: narrower shoulders and waist, slimmer sleeves and trousers. By place alone, never by garment, so that layers stay in layers. Hands, boots, head and kit keep their size. */
export function fit(g: THREE.BufferGeometry): THREE.BufferGeometry {
  const pos = g.getAttribute('position'), bone = g.getAttribute('skinIndex').array, weight = g.getAttribute('skinWeight').array, p = new THREE.Vector3(), d = new THREE.Vector3(), q = new THREE.Vector3();
  const narrow = (w: number) => { const [x, z] = trunk(p.y); d.x += w * p.x * (x - 1); d.z += w * (p.z - 0.035) * (z - 1); };
  for (let i = 0; i < pos.count; i++) {
    p.fromBufferAttribute(pos, i); d.set(0, 0, 0);
    for (let k = 0; k < 4; k++) {
      const w = weight[i * 4 + k] / 255, b = bone[i * 4 + k];
      if (!w) continue;
      const l = LIMB.get(b);
      if (l) {
        const t = THREE.MathUtils.clamp(q.subVectors(p, l.a).dot(l.way) / l.way.lengthSq(), 0, 1);
        const keep = l.from === 'elbow' ? smoothstep(0.4, 0, t) : l.from === 'shoulder' ? smoothstep(0.15, 0.6, t) : l.from === 'knee' ? smoothstep(0.42, 0.53, p.y) : 1; // full width again where the glove and the boot begin
        d.addScaledVector(q.addScaledVector(l.way, -t), -w * l.slim * keep);
        if (l.from === 'shoulder') narrow(w * (1 - keep)); // the top of a sleeve goes with the trunk
      } else if (TRUNK.has(b)) narrow(w);
    }
    pos.setXYZ(i, p.x + d.x, p.y, p.z + d.z);
  }
  return g;
}

// ---------- hair and trimmings ----------
const rnd = (n: number) => { const s = Math.sin(n * 91.7 + 3.1) * 43758.5; return s - Math.floor(s); };
type Weigh = (x: number, y: number, z: number) => [string, number][];

/** Collects pieces, each with its part number and the bones it moves with. */
class Workbox {
  private m: Mesh = { place: [], index: [] }; private part: number[] = []; private uv: number[] = []; private on: [string, number][][] = [];
  constructor(readonly fine: boolean) {}
  /** What was drawn since the last call. chain: the hair chain it hangs from, own: a number of its own for the lock. */
  private done(part: number, weigh: Weigh, chain = -1, own = 0.5): void {
    for (let i = this.part.length; i < this.m.place.length / 3; i++) {
      const [x, y, z] = this.m.place.slice(i * 3, i * 3 + 3);
      this.part.push(part); this.on.push(weigh(x, y, z)); this.uv.push(chain < 0 ? 0 : chain + hang(chain, y), chain < 0 ? 0 : own);
    }
  }
  tube(part: number, on: string | Weigh, line: number[][], along: number, around: number, size: (t: number) => [number, number], chain?: number, own?: number): void {
    tube(this.m, line, this.fine ? along : Math.max(3, Math.round(along / 3)), this.fine ? around : 4, size); this.done(part, typeof on === 'string' ? () => [[on, 1]] : on, chain, own);
  }
  /** Cloth that is seen from both sides. */
  sheet(part: number, on: string | Weigh, rows: number[][][]): void {
    skin(this.m, rows); skin(this.m, rows.slice().reverse()); this.done(part, typeof on === 'string' ? () => [[on, 1]] : on);
  }
  sew(): THREE.BufferGeometry {
    const g = pack(this.m.place, this.part, this.m.index, 'head', OPEN), bone = g.getAttribute('skinIndex').array, weight = g.getAttribute('skinWeight').array;
    g.getAttribute('uv').array.set(this.uv);
    this.on.forEach((list, i) => { let left = 255; list.forEach(([b, w], k) => { bone[i * 4 + k] = BONES.indexOf(b); left -= weight[i * 4 + k] = k === list.length - 1 ? left : Math.round(w * 255); }); });
    return g;
  }
}

/** Long hair down the back, in tapered locks. spread: half its width. */
function flowing(b: Workbox, low: number, spread: number): void {
  const count = b.fine ? 66 : 18;
  for (let n = 0; n < count; n++) {
    const layer = n % 3, u = ((n + 0.5) / count) * 2 - 1, r = rnd(n), r2 = rnd(n + 0.5), end = low + 0.07 * u * u + 0.09 * r, root = scalp(Math.PI - u * 1.45, 1.655, 0.001 - layer * 0.003), wide = (b.fine ? 0.018 : 0.034) * (0.8 + 0.4 * r2);
    const line = Array.from({ length: 8 }, (_, i) => {
      const t = i / 7, y = lerp(1.655, end, t), c = restAt(BACK + 1, y), k = smoothstep(0, 0.36, t), half = spread * (1 - 0.25 * t);
      return [lerp(root[0], u * half, k) + 0.006 * Math.sin(t * 5 + r2 * 6) * k, y, lerp(root[2], c.z - 0.04 * u * u - layer * 0.008, k)];
    });
    b.tube(LONG, 'head', line, 18, 6, (t) => [wide * (0.6 + 0.4 * smoothstep(0, 0.25, t)) * (1 - 0.94 * smoothstep(0.62, 1, t)), 0.0066 * (1 - 0.8 * smoothstep(0.55, 1, t))], BACK + Math.min(2, Math.floor((u + 1) * 1.5)), r2);
  }
}
/** Two locks before the ears. */
function sidelocks(b: Workbox): void {
  for (const s of [-1, 1]) b.tube(LONG, 'head', [[0.088 * s, 1.64, -0.04], [0.098 * s, 1.6, -0.062], [0.1 * s, 1.55, -0.082], [0.094 * s, 1.5, -0.1]], 12, 7, (t) => [0.013 * (1 - 0.9 * smoothstep(0.4, 1, t)), 0.005 * (1 - 0.7 * t)]);
}
/** A ponytail: tied high on a bare head, or at the nape under a hat. out: how far it stands off the back, over a cape. tied: with a bow. */
function ponytail(b: Workbox, high: boolean, low: number, out = 0, tied = true): void {
  const knot = high ? [0, 1.752, 0.088] : [0, 1.6, 0.112], count = b.fine ? 30 : 9;
  for (let n = 0; n < count; n++) {
    const a = n * 2.4, r = Math.sqrt((n + 0.5) / count), x = Math.cos(a) * r, z = Math.sin(a) * r, end = low + 0.12 * rnd(n), from = high ? 1.66 : 1.57;
    const line = [[knot[0] + x * 0.012, knot[1] + z * 0.012, knot[2] - 0.012], [x * 0.02, knot[1] + (high ? 0.022 : 0) + z * 0.012, knot[2] + (high ? 0.05 : 0.02)],
      ...Array.from({ length: 6 }, (_, i) => { const t = i / 5, y = lerp(from, end, t), c = restAt(BACK + 1, y), fat = 0.034 * Math.sin(Math.min(1, 0.3 + t) * 2.2); return [x * fat * 1.3, y, c.z + out * smoothstep(0, 0.4, t) + (high ? 0.03 * (1 - t) : 0) + z * fat * 0.7]; })];
    b.tube(LONG, 'head', line, 20, 6, (t) => [0.0135 * (0.6 + 0.6 * Math.sin(Math.min(1, t * 1.2) * Math.PI * 0.8)) * (1 - 0.9 * smoothstep(0.7, 1, t)), 0.008 * (1 - 0.7 * smoothstep(0.6, 1, t))], BACK + 1, rnd(n + 0.5));
  }
  b.tube(RIBBON, 'head', [[0, knot[1] - (high ? 0.004 : 0.012), knot[2] - 0.004], [0, knot[1] + (high ? 0.012 : -0.004), knot[2] + 0.014]], 3, 12, () => (high ? [0.021, 0.021] : [0.026, 0.02]));
  if (tied) bow(b, 'head', [knot[0], knot[1] + (high ? 0.006 : 0), knot[2] + (high ? 0.03 : 0.026)], high ? 0.042 : 0.07, 1);
}
/** Two plaits over the shoulders: three strands that pass over each other in turn. glow: loose tails held by rings of light. */
function plaits(b: Workbox, glow = false): void {
  for (const chain of [BRAID, BRAID_R]) {
    const top = 1.635, end = 1.16, centre = (y: number) => restAt(chain, y);
    for (let n = 0; n < (glow ? 9 : 3); n++) {
      const turn = (n / (glow ? 9 : 3)) * Math.PI * 2, line = Array.from({ length: glow ? 8 : 34 }, (_, i) => {
        const t = i / (glow ? 7 : 33), y = lerp(top, glow ? end - 0.06 * rnd(n) : end, t), c = centre(y), a = turn + t * Math.PI * 9, fat = glow ? 0.016 * Math.sin(0.5 + t * 2.4) : 0.0135 * (1 - 0.25 * t);
        return glow ? [c.x + Math.cos(turn) * fat, y, c.z + Math.sin(turn) * fat] : [c.x + Math.sin(a) * fat, y, c.z + Math.sin(a * 2) * fat * 0.55];
      });
      b.tube(LONG, 'head', line, glow ? 18 : 60, 7, (t) => (glow ? [0.013 * (1 - 0.85 * smoothstep(0.6, 1, t)), 0.01 * (1 - 0.8 * smoothstep(0.6, 1, t))] : [0.0125 * (1 - 0.2 * t), 0.0105 * (1 - 0.2 * t)]), chain, 0.5);
    }
    const tie = glow ? [1.52, 1.32] : [end + 0.012];
    for (const y of tie) { const a = centre(y + 0.009), c = centre(y - 0.009); b.tube(glow ? LAMP : RIBBON, 'head', [a.toArray(), c.toArray()], 3, 12, () => (glow ? [0.036, 0.032] : [0.0195, 0.0175]), chain, 0.5); }
    if (!glow) { const c = centre(end); for (let n = 0; n < 5; n++) b.tube(LONG, 'head', [[c.x, end + 0.01, c.z], [c.x + 0.012 * Math.cos(n * 1.26), end - 0.035, c.z + 0.012 * Math.sin(n * 1.26)], [c.x + 0.005 * Math.cos(n * 1.26), end - 0.075 - 0.012 * rnd(n), c.z]], 6, 6, (t) => [0.009 * (1 - 0.85 * t), 0.007 * (1 - 0.85 * t)], chain, 0.5); }
  }
}
/** Hair cut straight at the shoulders. */
function bob(b: Workbox): void {
  const count = b.fine ? 58 : 18;
  for (let n = 0; n < count; n++) {
    const u = ((n + 0.5) / count) * 2 - 1, a = Math.PI + u * 2.25, r = rnd(n), p = (y: number, out: number) => scalp(a, y, out), end = 1.475 + 0.012 * r;
    b.tube(LONG, 'head', [p(1.765, -0.012), p(1.73, -0.009), p(1.68, -0.007), p(1.62, 0.002), p(1.55, 0.014 + 0.006 * r), p(end, 0.012)], 14, 6, (t) => [(b.fine ? 0.0135 : 0.036) * (0.5 + 0.5 * smoothstep(0, 0.3, t)) * (1 - 0.3 * smoothstep(0.85, 1, t)), 0.0062]);
  }
}
/** A ribbon tied in a bow. way: 1 it faces backwards, -1 forwards. */
function bow(b: Workbox, on: string, [x, y, z]: number[], size: number, way: 1 | -1, part = RIBBON): void {
  const strip = (line: number[][], wide: (t: number) => number) => {
    const c = new THREE.CatmullRomCurve3(line.map((p) => new THREE.Vector3(x + p[0] * size, y + p[1] * size, z + p[2] * size * way))), n = b.fine ? 16 : 6;
    b.sheet(part, on, Array.from({ length: n + 1 }, (_, i) => { const p = c.getPoint(i / n), t = c.getTangent(i / n), up = new THREE.Vector3(-t.y, t.x, 0).normalize().multiplyScalar(wide(i / n) * size); return [-1, 0, 1].map((k) => p.clone().addScaledVector(up, k).toArray()); }));
  };
  for (const s of [-1, 1]) {
    strip([[0, 0, 0.05], [0.45 * s, 0.24, 0.24], [0.95 * s, 0.2, 0.2], [1.02 * s, 0.02, 0.08], [0.55 * s, 0.0, -0.02], [0, 0, 0]], (t) => 0.1 + 0.2 * Math.sin(t * Math.PI));
    strip([[0, 0, 0.05], [0.2 * s, -0.4, 0.14], [0.4 * s, -0.9, 0.16], [0.44 * s, -1.35, 0.12]], (t) => 0.1 + 0.1 * t);
  }
  b.tube(part, on, [[x, y + size * 0.15, z + 0.004 * way], [x, y, z + size * 0.12 * way], [x, y - size * 0.15, z + 0.004 * way]], 5, 8, () => [size * 0.13, size * 0.09]);
}

const TURN = Math.PI * 2;
/** The jacket under a skirt is worn tucked in. */
export function tuckIn(g: THREE.BufferGeometry): void {
  const pos = g.getAttribute('position'), part = g.getAttribute('aMeta').array;
  for (let i = 0; i < pos.count; i++) if (part[i * 4] === 0 && Math.abs(pos.getX(i)) < 0.27) { const k = 1 - 0.3 * smoothstep(1.02, 0.95, pos.getY(i)); pos.setX(i, pos.getX(i) * k); pos.setZ(i, 0.04 + (pos.getZ(i) - 0.04) * k); }
}
/** A pleated skirt over the ski trousers. It goes with the thighs. */
function skirt(b: Workbox): void {
  const pleats = 22, around = b.fine ? pleats * 4 : pleats * 2, rows = b.fine ? 12 : 4;
  const point = (a: number, t: number, out = 0): number[] => { const saw = ((a / TURN) * pleats % 1 + 1) % 1, deep = 0.018 * t * (saw < 0.72 ? saw / 0.72 : (1 - saw) / 0.28), wide = lerp(0.185, 0.3, t ** 0.8) + deep + out; return [Math.sin(a) * wide, lerp(1.03, 0.64, t), 0.03 - Math.cos(a) * (wide - (Math.cos(a) > 0 ? -0.006 : 0.012))]; };
  const on: Weigh = (x, y) => { const k = 0.86 * smoothstep(0.95, 0.74, y), r = smoothstep(-0.13, 0.13, x); return [['thighL', k * (1 - r)], ['thighR', k * r], ['pelvis', 1 - k]]; };
  const ring = (t: number, out?: number) => Array.from({ length: around + 1 }, (_, i) => point((i / around) * TURN, t, out));
  b.sheet(NAVY, on, Array.from({ length: rows + 1 }, (_, i) => ring(i / rows)));
  for (const t of [0.86, 0.93]) b.sheet(TRIM, on, [ring(t, 0.0022), ring(t + 0.022, 0.0022)]);
}
/** Height by angle and distance from the neck, lying on the shoulders. a: 0 is the breast. */
const mantle = (a: number, t: number, front: number, side: number, back: number, out: number): number[] => {
  const s = Math.abs(Math.sin(a)), c = Math.cos(a), low = c > 0 ? front : back, long = lerp(low, side, s ** 2), rx = lerp(0.094, 0.255, Math.min(1, t * 1.15)), rz = c > 0 ? lerp(0.1, 0.152, Math.min(1, t * 2)) : lerp(0.09, 0.178, Math.min(1, t * 2));
  return [Math.sin(a) * (rx + out), 1.525 - long * t - 0.035 * s * t, -c * (rz + out) + 0.018 * t];
};
const shoulders: Weigh = (x) => { const k = smoothstep(0.17, 0.29, Math.abs(x)) * 0.75; return [['chest', 1 - k], [x > 0 ? 'upperR' : 'upperL', k]]; };
/** The square collar and scarf of a school sailor suit. */
function sailor(b: Workbox): void {
  const n = b.fine ? 40 : 14, open = 0.42, line = (t: number, out: number) => Array.from({ length: n + 1 }, (_, i) => mantle(open + (i / n) * (TURN - open * 2), t, 0.17, 0.1, 0.25, out)), rows = b.fine ? 9 : 4;
  b.sheet(NAVY, shoulders, Array.from({ length: rows + 1 }, (_, i) => line(i / rows, 0.016)));
  for (const t of [0.8, 0.89]) b.sheet(TRIM, shoulders, [line(t, 0.0185), line(t + 0.035, 0.0185)]);
  bow(b, 'chest', [0, 1.375, -0.166], 0.1, -1);
}
/** A short red cape with a white edge. */
function capelet(b: Workbox): void {
  const n = b.fine ? 56 : 18, line = (t: number, out = 0.03) => Array.from({ length: n + 1 }, (_, i) => { const a = (i / n) * TURN; return mantle(a, t, 0.21, 0.17, 0.25, out + 0.007 * Math.sin(a * 9) * t); }), rows = b.fine ? 10 : 4;
  b.sheet(VELVET, shoulders, Array.from({ length: rows + 1 }, (_, i) => line(i / rows)));
  b.tube(TRIM, shoulders, line(1), 96, 8, () => [0.023, 0.023]);
  bow(b, 'chest', [0, 1.475, -0.165], 0.07, -1, TRIM);
}
/** Tamasay: a necklace of glass beads with a round metal plate, worn by Ainu women. */
function beads(b: Workbox): void {
  const count = b.fine ? 27 : 11;
  for (const [low, wide] of [[1.29, 0.098], [1.335, 0.086]]) for (let i = 0; i < count; i++) {
    const u = (i / (count - 1)) * 2 - 1, y = lerp(low, 1.5, u * u), x = u * wide * 1.05, z = -0.163 + 0.075 * smoothstep(1.36, 1.5, y), r = 0.0085 + 0.003 * (1 - Math.abs(u));
    b.tube(BEAD, 'chest', [[x, y + r, z], [x, y, z], [x, y - r, z]], 6, 8, (t) => { const k = r * Math.sqrt(Math.max(0.02, 1 - (t * 2 - 1) ** 2)); return [k, k]; });
  }
  b.tube(GOLD, 'chest', [[0, 1.262, -0.164], [0, 1.262, -0.17], [0, 1.262, -0.174]], 6, 20, (t) => [0.027 * (t > 0.99 ? 0.05 : 1), 0.027 * (t > 0.99 ? 0.05 : 1)]);
}

/** A red sash over the kimono, tied in front where the haori stands open. */
function obi(b: Workbox): void { bow(b, 'pelvis', [0, 1.075, -0.155], 0.085, -1); }

/** Her hair, by what is on the head. */
const HAIR_UNDER: Partial<Record<GearShape, (b: Workbox) => void>> = { chonmage: (b) => ponytail(b, true, 1.16), kasa: (b) => ponytail(b, false, 1.1), yaregasa: (b) => ponytail(b, false, 1.0, 0.115), matanpushi: bob, mecha: (b) => plaits(b, true), pumpkin: (b) => ponytail(b, false, 1.15) };
/** What a costume has only for her. */
const HERS: Partial<Record<Costume, (b: Workbox) => void>> = {
  santa: (b) => { plaits(b); capelet(b); }, gakuran: (b) => { plaits(b); sailor(b); skirt(b); },
  samurai: (b) => { ponytail(b, false, 1.08, 0.02, false); bow(b, 'pelvis', [0, 1.09, 0.235], 0.15, 1); },
  reindeer: (b) => bow(b, 'head', [0.085, 1.85, -0.06], 0.1, -1),
  haori: obi, drifter: obi,
  attus: beads, ruunpe: beads, kaparamip: beads, chikarkarpe: beads,
};
const OWN_HAIR: (Costume | undefined)[] = ['gakuran', 'santa', 'samurai', 'reindeer'];

/** What a woman wears on top of the same gear. */
export function trimmings(lod: number, shapes: GearShape[], costume?: Costume): THREE.BufferGeometry {
  const b = new Workbox(!lod), head = shapes.find((s) => HAIR_UNDER[s]);
  if (!OWN_HAIR.includes(costume)) { if (head) HAIR_UNDER[head]!(b); else { flowing(b, 1.14, 0.1); sidelocks(b); } }
  if (costume) HERS[costume]?.(b);
  return b.sew();
}
