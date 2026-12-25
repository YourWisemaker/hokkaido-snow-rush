import * as THREE from 'three';
import { lerp, rng } from '../../core/math';
import { ATLAS_SIZE, BARE, BOULDERS, HEAVY, MEDIUM, SIDE, SPRAY, type Tile } from './textures';

/** What a vertex is made of, read by the shader from aData.z. FROND lies flat, SPRIG and TWIG stand up. The rest have no cut-outs. */
export const FROND = 0, SPRIG = 1, TWIG = 2, BIRCH_BARK = 3, FIR_BARK = 4, SNOW = 5, ROCK = 6;

type V3 = [number, number, number];
const TAU = Math.PI * 2;
/** Atlas position of a point in a tile, both 0..1 from its top left. */
const inTile = (t: Tile, u: number, v: number): [number, number] => [lerp(t[0], t[2], u) / ATLAS_SIZE, lerp(t[1], t[3], v) / ATLAS_SIZE];

/** Collects parts into one indexed geometry. aData = (snow or thinness 0..1, occlusion 0..1, material), aTan = direction of +u. */
class Mesh3 {
  private pos: number[] = [];
  private nor: number[] = [];
  private data: number[] = [];
  private uv: number[] = [];
  private tan: number[] = [];
  private idx: number[] = [];

  v(p: V3, snow: number, ao: number, type: number, n: V3 = [0, 0, 0], u = 0, w = 0, t: V3 = [1, 0, 0]): number {
    this.pos.push(...p); this.nor.push(...n); this.data.push(snow, ao, type); this.uv.push(u, w); this.tan.push(...t);
    return this.pos.length / 3 - 1;
  }
  tri(a: number, b: number, c: number): void { this.idx.push(a, b, c); }
  quad(a: number, b: number, c: number, d: number): void { this.idx.push(a, b, c, a, c, d); }
  /** Join two rings of equal length. */
  band(a: number[], b: number[], closed = true): void {
    for (let i = 0; i < a.length - (closed ? 0 : 1); i++) { const j = (i + 1) % a.length; this.quad(a[i], a[j], b[j], b[i]); }
  }
  fan(ring: number[], tip: number): void { for (let i = 0; i < ring.length; i++) this.tri(ring[i], ring[(i + 1) % ring.length], tip); }

  /** Vertices without a given normal get the average of their faces. */
  build(): THREE.InstancedBufferGeometry {
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setIndex(this.idx);
    g.computeVertexNormals();
    const n = g.attributes.normal as THREE.BufferAttribute;
    const v = new THREE.Vector3();
    for (let i = 0; i < n.count; i++) {
      const given: V3 = [this.nor[i * 3], this.nor[i * 3 + 1], this.nor[i * 3 + 2]];
      if (given[0] || given[1] || given[2]) v.set(...given).normalize(); else v.fromBufferAttribute(n, i);
      n.setXYZ(i, v.x, v.y, v.z);
    }
    g.setAttribute('aData', new THREE.Float32BufferAttribute(this.data, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('aTan', new THREE.Float32BufferAttribute(this.tan, 3));
    return g;
  }
}

// ---------------------------------------------------------------- pines

interface PineShape { radius: number; tiers: number; lean: number; droop: number; taper: number }
const PINES: PineShape[] = [
  { radius: 1.4, tiers: 13, lean: 0, droop: 0.6, taper: 0.75 },
  { radius: 1.12, tiers: 14, lean: 0.18, droop: 0.75, taper: 0.58 },
  { radius: 1.62, tiers: 11, lean: -0.1, droop: 0.5, taper: 0.9 },
  { radius: 1.28, tiers: 12, lean: 0.06, droop: 0.66, taper: 0.66 },
];
const pineRadius = (s: PineShape, f: number) => s.radius * (1 - f) ** s.taper + 0.3;

/** Drift hiding where the trunk meets the hill, flat enough to run into it. It reaches below ground so the downhill side never floats. */
function skirt(m: Mesh3, radius: number, sides: number, r: () => number): void {
  const ring = (rad: number, y: number, ao: number, out: number, rim: number) => Array.from({ length: sides }, (_, i) => {
    const a = (i / sides) * TAU, q = rad * (0.85 + 0.3 * r());
    return m.v([Math.cos(a) * q, y, Math.sin(a) * q], 1, ao, SNOW, [Math.cos(a) * out, 1, Math.sin(a) * out], rim);
  });
  const low = ring(radius * 1.9, -0.9, 1, 0.04, 1), mid = ring(radius * 1.4, -0.06, 1, 0.04, 1), top = ring(radius * 0.6, 0.08, 0.85, 0.12, 0);
  m.band(mid, low); m.band(top, mid); m.fan(top.slice().reverse(), m.v([0, 0.12, 0], 1, 0.4, SNOW, [0, 1, 0]));
}

interface Bough { y: number; a: number; len: number; droop: number; lean: number; shade: number }
/** Point on a bough: `t` along it, `side` metres across, `up` metres above its spine. */
const onBough = (b: Bough, t: number, side: number, up: number): V3 => {
  const cx = Math.cos(b.a), cz = Math.sin(b.a);
  return [cx * b.len * t + cz * side + b.lean * (b.y / 9), b.y + b.len * (0.18 * t - b.droop * t * t) + up, cz * b.len * t - cx * side];
};
/** The way +u runs on a bough at `t`. */
const along = (b: Bough, t: number): V3 => {
  const dy = 0.18 - 2 * b.droop * t, k = 1 / Math.hypot(1, dy);
  return [Math.cos(b.a) * k, dy * k, Math.sin(b.a) * k];
};

/** One baked frond bent along the bough and folded down either side of its spine. */
function frond(m: Mesh3, b: Bough, tile: Tile, wid: number, segs: number, up: number, reach: number, thin: number): void {
  const rows = Array.from({ length: segs + 1 }, (_, i) => {
    const t = i / segs, ao = b.shade * lerp(0.3, 1, t ** 0.7), T = along(b, t);
    return [1, 0, -1].map((side) => m.v(
      onBough(b, t * reach, side * wid, up - Math.abs(side) * wid * 0.42), thin, side ? ao : ao * 0.9, FROND,
      // Leaning outwards and sideways, so a crown shades as one rounded volume.
      [T[0] * 0.55 + Math.sin(b.a) * side * 0.35, 0.75, T[2] * 0.55 - Math.cos(b.a) * side * 0.35], ...inTile(tile, t, 0.5 - side * 0.5), T));
  });
  for (let i = 1; i < rows.length; i++) m.band(rows[i - 1], rows[i], false);
}

/** The same bough seen edge-on: snow standing on top, needles hanging below. Gives fronds thickness from the side. */
function sprig(m: Mesh3, b: Bough, tile: Tile, segs: number, grow: number): void {
  const h = b.len * 0.25 * grow, rows = Array.from({ length: segs + 1 }, (_, i) => {
    const t = i / segs, ao = b.shade * lerp(0.3, 1, t ** 0.7), T = along(b, t);
    return [0, 1].map((v) => m.v(onBough(b, t, 0, h * (0.36 - v)), 0.8, ao * (v ? 0.6 : 1), SPRIG, [T[0] * 0.7, 0.6 - v * 0.5, T[2] * 0.7], ...inTile(tile, t, v), T));
  });
  for (let i = 1; i < rows.length; i++) m.quad(rows[i - 1][0], rows[i][0], rows[i][1], rows[i - 1][1]);
}

/** Where the boughs grow. */
function boughs(s: PineShape, r: () => number): Bough[] {
  const out: Bough[] = [], { tiers } = s;
  let turn = r() * TAU;
  for (let t = 0; t < tiers; t++) {
    const f = t / tiers, y = lerp(0.95, 8.7, f ** 0.95), n = Math.round(lerp(7.4, 5.4, f));
    turn += 2.4;
    for (let i = 0; i < n; i++) {
      const roll = r();
      if (roll < 0.07 && t < tiers - 3) continue; // now and then a bough is missing, or sticks out past the outline
      out.push({
        y: y + (r() - 0.5) * 0.5, a: turn + (i / n) * TAU + (r() - 0.5) * 0.7, len: pineRadius(s, f) * (roll > 0.9 ? 1.22 : 0.74 + 0.4 * r()),
        droop: s.droop * (0.7 + 0.6 * r()), lean: s.lean, shade: lerp(0.72, 1, f),
      });
    }
  }
  return out;
}

/** Trunk, the dark inside of the crown, and the leader. `near` adds sides to the trunk. */
function spine(m: Mesh3, s: PineShape, near: boolean, r: () => number): void {
  const at = (y: number): V3 => [s.lean * (y / 9), y, 0], ys = near ? [-0.4, 1.2, 3, 5.5, 8.3] : [-0.4, 3, 8.3];
  tube(m, ys.map(at), ys.map((y) => lerp(0.17, 0.02, Math.max(0, y) / 8.4)), near ? 7 : 3, FIR_BARK, (i) => (ys[i] < 1 ? 0.7 : 0.35));
  // Bare inner twigs. They keep the sky from showing straight through the middle.
  const levels = near ? 5 : 3;
  for (let i = 0; i < levels; i++) for (let k = 0; k < (near ? 3 : 2); k++) {
    const y = lerp(0.5, 7, i / levels), h = (7.6 / levels) * 1.15, w = pineRadius(s, (y + h / 2) / 9) * 0.5, a = (k / (near ? 3 : 2)) * Math.PI + i;
    const c: V3 = [Math.cos(a), 0, Math.sin(a)], q = (x: number, v: number) => m.v(
      [at(y)[0] + c[0] * x * w * (1 - v * 0.35), y + v * h, c[2] * x * w * (1 - v * 0.35)], 0, 0.2 + v * 0.1 + (i / levels) * 0.2, SPRIG, [c[0] * x, 0.2, c[2] * x], ...inTile(i > 1 ? BARE : MEDIUM, v, x * 0.5 + 0.5), [0, 1, 0]);
    m.quad(q(-1, 0), q(1, 0), q(1, 1), q(-1, 1));
  }
  for (let k = 0; k < 2; k++) {
    const a = k * 1.57 + r(), c: V3 = [Math.cos(a), 0, Math.sin(a)], q = (x: number, v: number) => m.v(
      [at(8.2 + v * 0.95)[0] + c[0] * x * 0.14, 8.2 + v * 0.95, c[2] * x * 0.14], 0.8, 0.9, SPRIG, [c[0] * x * 0.8, 0.6, c[2] * x * 0.8], ...inTile(k ? MEDIUM : HEAVY, v, x * 0.5 + 0.5), [0, 1, 0]);
    m.quad(q(-1, 0), q(1, 0), q(1, 1), q(-1, 1));
  }
}

/** Near pine, 9 m tall. */
export function pineNear(variant: number): THREE.InstancedBufferGeometry {
  const s = PINES[variant], m = new Mesh3(), r = rng(100 + variant);
  const all = boughs(s, r);
  spine(m, s, true, r);
  for (const b of all) {
    const wid = b.len * 0.3 + 0.06;
    frond(m, b, r() < 0.72 ? HEAVY : MEDIUM, wid, 3, 0, 1, 0.8);
    frond(m, { ...b, a: b.a + (r() - 0.5) * 0.3, shade: b.shade * 0.55 }, BARE, wid * 1.05, 2, -b.len * 0.07, 1.05, 0.4);
    sprig(m, b, SIDE[r() < 0.6 ? 0 : 1], 3, 1.35);
  }
  skirt(m, 1.0, 11, r);
  return m.build();
}

/** Every other bough of the near tree below the top, widened to cover for the missing ones, so the outline holds when levels swap. */
export function pineMid(variant: number): THREE.InstancedBufferGeometry {
  const s = PINES[variant], m = new Mesh3(), r = rng(100 + variant);
  const all = boughs(s, r);
  spine(m, s, false, r);
  for (const b of all.filter((b, i) => i % 2 === 0 || b.y > 6.4)) {
    frond(m, b, r() < 0.72 ? HEAVY : MEDIUM, b.len * 0.44 + 0.1, 1, 0, 1, 0.8);
    sprig(m, b, SIDE[r() < 0.6 ? 0 : 1], 1, 1.7);
  }
  skirt(m, 0.95, 6, r);
  return m.build();
}

// ---------------------------------------------------------------- birches

/** A tapering tube along points. The seam vertex is doubled so bark wraps cleanly. */
function tube(m: Mesh3, pts: V3[], radius: number[], sides: number, kind: number, ao: (i: number) => number, snow = 0): void {
  let prev: number[] | null = null;
  pts.forEach((p, i) => {
    const next = pts[Math.min(i + 1, pts.length - 1)], last = pts[Math.max(i - 1, 0)];
    const d = new THREE.Vector3(next[0] - last[0], next[1] - last[1], next[2] - last[2]).normalize();
    const u = new THREE.Vector3(1, 0, 0).addScaledVector(d, -d.x).normalize(), v = new THREE.Vector3().crossVectors(d, u);
    const ring = Array.from({ length: sides + 1 }, (_, k) => {
      const a = (k / sides) * TAU, n = u.clone().multiplyScalar(Math.cos(a)).addScaledVector(v, Math.sin(a));
      return m.v([p[0] + n.x * radius[i], p[1] + n.y * radius[i], p[2] + n.z * radius[i]], snow, ao(i), kind, [n.x, n.y, n.z], k / sides, p[1] / 2);
    });
    if (prev) m.band(prev, ring, false);
    prev = ring;
  });
}

/** One spray of frosted twigs, growing from `base` along `up`. Folded down the middle so it never vanishes edge-on. */
function spray(m: Mesh3, base: V3, up: THREE.Vector3, yaw: number, w: number, h: number, tile: Tile): void {
  const side = new THREE.Vector3(Math.cos(yaw), 0, Math.sin(yaw)).addScaledVector(up, -(Math.cos(yaw) * up.x + Math.sin(yaw) * up.z)).normalize();
  const face = new THREE.Vector3().crossVectors(side, up), out = Math.hypot(base[0], base[2]) || 1;
  const at = (sx: number, t: number) => {
    const p = new THREE.Vector3(...base).addScaledVector(side, sx * w).addScaledVector(up, t * h).addScaledVector(face, (0.25 - Math.abs(sx)) * 0.55 * w * t);
    return m.v([p.x, p.y, p.z], 1, lerp(0.6, 1, t), TWIG, [(base[0] / out) * 0.6 + side.x * sx, 0.6, (base[2] / out) * 0.6 + side.z * sx], ...inTile(tile, sx + 0.5, 1 - t), [side.x, side.y, side.z]);
  };
  for (const x of [-0.5, 0]) m.quad(at(x, 0), at(x + 0.5, 0), at(x + 0.5, 1), at(x, 1));
}

export function birch(variant: number, near: boolean): THREE.InstancedBufferGeometry {
  const m = new Mesh3(), r = rng(400 + variant);
  const stems = variant === 3 ? [-0.55, 0.55] : variant === 1 ? [0.12] : [0];
  for (const spread of stems) {
    const bend = (r() - 0.5) * 0.9 + spread * 1.4, bz = (r() - 0.5) * 0.7, height = stems.length > 1 ? 7.6 + r() : 8.6;
    const point = (t: number): V3 => [spread * 0.3 + bend * t * t + Math.sin(t * 7 + variant) * 0.07, t * height, bz * t * t + Math.sin(t * 5) * 0.06];
    const segs = near ? 10 : 4, base = stems.length > 1 ? 0.12 : 0.17;
    const ts = Array.from({ length: segs + 1 }, (_, i) => i / segs);
    tube(m, ts.map((t, i) => (i === 0 ? [point(0)[0], -0.8, point(0)[2]] : point(t))), ts.map((t) => base * (1 - t * 0.88)), near ? 9 : 4, BIRCH_BARK, (i) => (i < 2 ? 0.7 : 1));

    const limbs = Math.round((near ? 17 : 9) / stems.length);
    let a = r() * TAU;
    for (let i = 0; i < limbs; i++) {
      const t = lerp(0.3, 0.93, (i + r() * 0.6) / limbs);
      a += 2.4;
      const from = point(t), len = (1 - t) * 2.6 + 0.8 + r() * 0.5;
      const out = new THREE.Vector3(Math.cos(a), 0, Math.sin(a)), rise = 0.45 + t * 0.55 + r() * 0.3;
      const limb = (q: number): V3 => [from[0] + out.x * len * q * 0.75, from[1] + len * rise * (0.35 * q + 0.65 * q * q), from[2] + out.z * len * q * 0.75];
      if (near) tube(m, [from, limb(0.25), limb(0.5), limb(0.75)], [base * (1 - t) * 0.5 + 0.016, 0.026, 0.016, 0.004], 4, BIRCH_BARK, () => 0.85, 0.7);
      const up = new THREE.Vector3(out.x * 0.6, rise, out.z * 0.6).normalize(), tip = new THREE.Vector3(out.x * 0.25, 1, out.z * 0.25).normalize();
      const size = (near ? 1.5 : 2.1) * lerp(1.1, 0.8, t), pick = () => SPRAY[r() < 0.5 ? 0 : 1];
      spray(m, limb(near ? 0.15 : 0.1), up, a + 1.6, size, size, pick());
      spray(m, limb(near ? 0.5 : 0.45), up, a + 0.4 + r(), size, size, pick());
      if (near) {
        spray(m, limb(0.35), new THREE.Vector3(out.x, 0.45, out.z).normalize(), a + 1.2 + r(), size * 0.9, size * 0.9, pick());
        spray(m, limb(0.72), tip, a + 2.6, size * 0.8, size * 0.8, pick());
      }
    }
    for (let i = 0; i < 2; i++) spray(m, point(0.8), new THREE.Vector3(0, 1, 0), i * 1.7 + r(), 1.5, 2, SPRAY[i]);
  }
  skirt(m, 0.45, near ? 9 : 5, r);
  return m.build();
}

// ---------------------------------------------------------------- rocks and snowbanks

/** Baked basalt with its snow, 1.1 m high and 0.9 m in radius, sitting in a drift. */
export function rock(variant: number): THREE.InstancedBufferGeometry {
  const m = new Mesh3(), { verts, index } = BOULDERS[variant], first: number[] = [];
  for (let i = 0; i < verts.length; i += 5) {
    const y = verts[i + 1];
    first.push(m.v([verts[i], y, verts[i + 2]], 0, lerp(0.5, 1, Math.min(1, Math.max(0, y / 0.3))), ROCK, [0, 1, 0], verts[i + 3], verts[i + 4]));
  }
  for (let i = 0; i < index.length; i += 3) m.tri(first[index[i]], first[index[i + 1]], first[index[i + 2]]);
  drift(m, 1.75, 0.26, rng(500 + variant));
  return m.build();
}

/** A low apron stretched downwind (local +x). Its rim faces up like the ground it runs into. */
function drift(m: Mesh3, radius: number, height: number, r: () => number): void {
  const sides = 20, wob = Array.from({ length: 5 }, () => r() * TAU);
  const rings = ([[1.15, -0.7, 0.05, 1], [0.9, -0.03, 0.1, 1], [0.72, 0.3, 0.3, 0.4], [0.5, 1, 0.3, 0]] as const).map(([k, y, out, rim]) => Array.from({ length: sides }, (_, i) => {
    const a = (i / sides) * TAU, q = radius * k * (1 + 0.55 * Math.max(0, Math.cos(a)) ** 3) * (1 + 0.07 * Math.sin(a * 3 + wob[0]) + 0.04 * Math.sin(a * 5 + wob[1]));
    return m.v([Math.cos(a) * q, y > 0 ? y * height : y, Math.sin(a) * q], 1, y === 1 ? 0.6 : 1, SNOW, [Math.cos(a) * out, 1, Math.sin(a) * out], rim);
  }));
  for (let j = 1; j < rings.length; j++) m.band(rings[j], rings[j - 1]);
  m.fan(rings[3].slice().reverse(), m.v([0, height * 1.1, 0], 1, 0.5, SNOW));
}

/** A wind-sculpted drift 1.5 m in radius and 0.8 m high: long windward back, a curved sharp crest, a short steep lee. */
export function snowbank(variant: number): THREE.InstancedBufferGeometry {
  const m = new Mesh3(), r = rng(600 + variant), rows = 24;
  const ph = r() * TAU, skew = (r() - 0.5) * 0.5;
  const lines: number[][] = [];
  for (let j = 0; j <= rows; j++) {
    const u = (j / rows) * 2 - 1, w = Math.sqrt(Math.max(0, 1 - u * u));
    const z = u * 1.55, peak = 0.8 * w ** 1.1 * (1 + 0.1 * Math.sin(u * 5 + ph) * w);
    const back = -1.65 * w, crest = 0.75 - 0.75 * u * u + skew * u, toe = crest + 0.55 * w + 0.05;
    const at = (x: number, y: number, ao = 1) => m.v([x, y, z], 1, ao, SNOW, [0, 0, 0], y < 0 ? 1 : 0);
    const windward = [0.18, 0.4, 0.65, 0.85].map((t) => at(lerp(back, crest, t), peak * Math.sin((t * Math.PI) / 2) ** 1.6 + (t < 0.7 ? 0.025 * w * Math.sin(t * 17 + u * 3 + ph) : 0)));
    lines.push([
      at(back - 0.25, -0.7, 0.6), at(back, -0.02, 0.8), ...windward, at(crest, peak),
      // The crest is doubled so the lee face shades as a hard edge.
      at(crest, peak, 0.55), at(lerp(crest, toe, 0.45), peak * 0.45, 0.35), at(toe, -0.02, 0.6), at(toe + 0.1, -0.7, 0.6),
    ]);
  }
  for (let j = 1; j <= rows; j++) m.band(lines[j], lines[j - 1], false);
  return m.build();
}

/** A unit card standing on its lower edge, for pictures of far trees. */
export function card(): THREE.InstancedBufferGeometry {
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0], 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  return g;
}
