import * as THREE from 'three';
import { ConvexGeometry } from 'three/examples/jsm/geometries/ConvexGeometry.js';
import { mergeGeometries, mergeVertices, toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { S, TILE } from './textures';

export const C = {
  snow: '#fbfaf8', wood: '#5a3a2a', woodLight: '#96633f', dark: '#3a2a20', roof: '#3c3c48', plaster: '#ddcdb0',
  stone: '#737884', stoneDark: '#565b68', vermilion: '#d93a26', black: '#201d21', amber: '#ffb45a', paper: '#ffd796',
  indigo: '#26407a', steel: '#46566a', ice: '#d8ecff', water: '#1f8f98', bamboo: '#b9a35e', fur: '#8d8074', face: '#d9786a', white: '#f2efe8',
};
/** What a colour is made of, unless a part says otherwise. */
const SURF: Record<string, number> = {
  [C.snow]: S.snow, [C.wood]: S.wood, [C.woodLight]: S.wood, [C.dark]: S.wood, [C.roof]: S.tile, [C.plaster]: S.plaster,
  [C.stone]: S.rock, [C.stoneDark]: S.ashlar, [C.vermilion]: S.lacquer, [C.black]: S.steel, [C.amber]: S.glass, [C.paper]: S.washi,
  [C.indigo]: S.cloth, [C.steel]: S.steel, [C.ice]: S.ice, [C.water]: S.water, [C.bamboo]: S.wood, [C.fur]: S.fur, [C.face]: S.paint, [C.white]: S.cloth,
};

/** glow lights up with night, paint keeps a colour saturated in shade (not both), sway flutters. uv 'roof' runs rows along the ridge, 'keep' leaves the geometry's own. */
export interface Fx { glow?: number; paint?: number; sway?: number; surf?: number; uv?: 'roof' | 'keep' }
type V3 = [number, number, number];

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), ONE = new THREE.Vector3(1, 1, 1);
const A = new THREE.Vector3(), B = new THREE.Vector3(), N = new THREE.Vector3(), SIZE = new THREE.Vector3(), MIN = new THREE.Vector3();

/** Smooth 3D value noise, -1..1. */
export function lump(x: number, y: number, z: number): number {
  return (Math.sin(x * 2.1 + Math.sin(z * 1.7) * 1.3) + Math.sin(y * 2.7 + Math.sin(x * 1.3) * 1.7) + Math.sin(z * 2.3 + Math.sin(y * 1.9))) / 3;
}

/** Texture coordinates in repeats, projected per triangle, u along the part's longest side so grain follows beams. */
function project(g: THREE.BufferGeometry, surf: number, roof: boolean, seed: number): THREE.BufferAttribute {
  const p = g.attributes.position, uv = new Float32Array(p.count * 2);
  g.computeBoundingBox();
  g.boundingBox!.getSize(SIZE);
  MIN.copy(g.boundingBox!.min);
  const size = [SIZE.x, SIZE.y, SIZE.z], min = [MIN.x, MIN.y, MIN.z], tile = TILE[surf];
  const off = Math.abs(Math.sin(seed * 12.9898) * 43758.5) % 1;
  for (let i = 0; i < p.count; i += 3) {
    A.fromBufferAttribute(p, i + 1).sub(N.fromBufferAttribute(p, i));
    B.fromBufferAttribute(p, i + 2).sub(N);
    A.cross(B);
    const ax = Math.abs(A.x), ay = Math.abs(A.y), az = Math.abs(A.z), n = ax > ay && ax > az ? 0 : ay > az ? 1 : 2;
    let u = n === 0 ? 1 : 0, v = n === 2 ? 1 : 2;
    if (surf === S.glass) { if (n === 0) { u = 2; v = 1; } } // panes stay upright
    else if (size[v] > size[u] * 1.01) { const t = u; u = v; v = t; }
    if (roof) { u = 2; v = 1; }
    for (let j = i; j < i + 3; j++) {
      const cu = p.getComponent(j, u), cv = p.getComponent(j, v);
      // Glass: 0..1 across the pane, plus a whole even number that seeds what is behind it.
      if (surf === S.glass) uv.set([(cu - min[u]) / (size[u] || 1) * 0.999 + 2 * Math.floor(off * 50), (cv - min[v]) / (size[v] || 1)], j * 2);
      else uv.set([cu / tile + off, cv / tile + off * 7.3], j * 2);
    }
  }
  return new THREE.BufferAttribute(uv, 2);
}

/** Collects coloured primitives and merges them into one geometry. */
export class Builder {
  private parts: THREE.BufferGeometry[] = [];
  /** `grounded` darkens the foot of everything, where it meets the snow. `far` builds the distant version: bold parts only, coarse. */
  constructor(private grounded = false, readonly far = false) {}

  add(geo: THREE.BufferGeometry, color: string, at: V3 = [0, 0, 0], rot: V3 = [0, 0, 0], fx: Fx = {}): this {
    const g = geo.index ? geo.toNonIndexed() : geo;
    if (this.far) {
      // Slivers and small fittings are under a pixel by the time the far level shows.
      g.computeBoundingBox();
      const s = g.boundingBox!.getSize(SIZE), mid = s.x + s.y + s.z - Math.max(s.x, s.y, s.z) - Math.min(s.x, s.y, s.z);
      if (Math.max(s.x, s.y, s.z) < 0.55 || mid < 0.08) { g.dispose(); return this; }
    }
    const surf = fx.surf ?? SURF[color] ?? S.paint;
    if (fx.uv !== 'keep') g.setAttribute('uv', project(g, surf, fx.uv === 'roof', this.parts.length + at[0] * 3.1 + at[1] * 5.7 + at[2]));
    g.applyMatrix4(M.compose(P.set(...at), Q.setFromEuler(E.set(...rot)), ONE));
    const n = g.attributes.position.count, col = new Float32Array(n * 3), f = new Float32Array(n * 4), c = new THREE.Color(color);
    for (let i = 0; i < n; i++) { col.set([c.r, c.g, c.b], i * 3); f.set([fx.glow ?? -(fx.paint ?? 0), surf, fx.sway ?? 0, this.grounded ? 1 : 0], i * 4); }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.setAttribute('aFx', new THREE.BufferAttribute(f, 4));
    g.clearGroups();
    this.parts.push(g);
    return this;
  }
  /** Timbers thick enough to show it get chamfered edges that catch the light. */
  box(w: number, h: number, d: number, color: string, at: V3, rot?: V3, fx?: Fx): this {
    const thin = Math.min(w, h, d), long = Math.max(w, h, d);
    if (this.far || thin < 0.1 || long < 0.6 || long > 8 || color === C.amber) return this.add(new THREE.BoxGeometry(w, h, d), color, at, rot, fx);
    const c = Math.min(0.045, thin * 0.2), pts: THREE.Vector3[] = [];
    for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) {
      const X = (x * w) / 2, Y = (y * h) / 2, Z = (z * d) / 2;
      pts.push(new THREE.Vector3(X, Y - y * c, Z - z * c), new THREE.Vector3(X - x * c, Y, Z - z * c), new THREE.Vector3(X - x * c, Y - y * c, Z));
    }
    return this.add(new ConvexGeometry(pts), color, at, rot, fx);
  }
  cyl(r0: number, r1: number, h: number, color: string, at: V3, rot?: V3, fx?: Fx, seg = 10): this { return this.add(new THREE.CylinderGeometry(r0, r1, h, this.far ? Math.min(seg, 5) : seg), color, at, rot, fx); }
  /** A soft, slightly irregular mound of snow (or a plain ellipsoid of anything else). */
  blob(rx: number, ry: number, rz: number, at: V3, color = C.snow, fx?: Fx): this {
    const r = Math.max(rx, rz), g = this.far ? new THREE.SphereGeometry(1, 5, 3) : new THREE.SphereGeometry(1, r > 0.6 ? 14 : r > 0.35 ? 10 : 7, r > 0.6 ? 8 : r > 0.35 ? 6 : 5);
    if (color === C.snow && !this.far) {
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        A.fromBufferAttribute(p, i);
        const k = 1 + lump(A.x * 2 + at[0], A.y * 2 + at[1], A.z * 2 + at[2]) * 0.14;
        p.setXYZ(i, A.x * k, A.y * (A.y < 0 ? 0.7 : k), A.z * k);
      }
      g.computeVertexNormals();
    }
    return this.add(g.scale(rx, ry, rz), color, at, [0, 0, 0], fx);
  }
  rock(r: number, at: V3, color = C.stoneDark, squash = 0.7): this {
    const raw = new THREE.IcosahedronGeometry(r, this.far ? 0 : 2);
    raw.deleteAttribute('uv'); raw.deleteAttribute('normal');
    const g = mergeVertices(raw, 1e-3), p = g.attributes.position;
    raw.dispose();
    for (let i = 0; i < p.count; i++) {
      A.fromBufferAttribute(p, i).multiplyScalar(1 + lump(p.getX(i) * 5 + at[0], p.getY(i) * 5, p.getZ(i) * 5 + at[2]) * 0.24);
      p.setXYZ(i, A.x, A.y * squash, A.z);
    }
    g.computeVertexNormals();
    return this.add(g, color, at, [0, at[2] * 3, 0], { surf: S.rock });
  }
  icicles(from: V3, to: V3, n: number, len = 0.45): this {
    if (this.far) return this;
    for (let i = 0; i < n; i++) {
      const h = Math.abs(Math.sin(i * 12.9 + from[0] * 7 + from[2] * 3)), t = (i + 0.2 + 0.6 * Math.abs(Math.sin(i * 7.7))) / n;
      // Clustered: most are stubs, a few hang long.
      const l = len * (0.15 + 1.15 * h ** 3);
      this.add(new THREE.ConeGeometry(0.018 + h * 0.028, l, 5, 1, true), C.ice, [from[0] + (to[0] - from[0]) * t, from[1] - l / 2, from[2] + (to[2] - from[2]) * t], [Math.PI, 0, 0], { glow: 0.03 });
    }
    return this;
  }
  build(): THREE.BufferGeometry {
    const g = mergeGeometries(this.parts)!;
    for (const p of this.parts) p.dispose();
    this.parts = [];
    return g;
  }
}

/** Extrude a 2D outline along z (centred), optionally bevelled for rounded lips and sliced `steps` times along z. */
export function prism(shape: THREE.Shape, depth: number, bevel = 0, steps = 1, far = false): THREE.BufferGeometry {
  const raw = new THREE.ExtrudeGeometry(shape, { depth, steps, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: far ? 1 : 3, bevelOffset: -bevel * 0.6, curveSegments: far ? 2 : 5 });
  raw.translate(0, 0, -depth / 2);
  if (!bevel) return raw;
  const g = toCreasedNormals(raw, 1);
  raw.dispose();
  return g;
}
export function poly(...pts: [number, number][]): THREE.Shape {
  return new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
}

/** Push a surface about with noise so settled snow is never ruled straight, then smooth it. */
export function ruffle(geo: THREE.BufferGeometry, amount: number, seed = 0): THREE.BufferGeometry {
  geo.deleteAttribute('uv'); geo.deleteAttribute('normal');
  const g = mergeVertices(geo, 1e-3), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    A.fromBufferAttribute(p, i);
    const x = A.x * 1.6 + seed, y = A.y * 1.6, z = A.z * 1.6;
    p.setXYZ(i, A.x + lump(x, y + 3, z) * amount * 0.6, A.y + (lump(x, y, z) + 0.5 * lump(x * 2.7, y * 2.7, z * 2.7)) * amount, A.z + lump(x + 5, y, z) * amount * 0.6);
  }
  g.computeVertexNormals();
  const out = g.toNonIndexed();
  geo.dispose(); g.dispose();
  return out;
}
