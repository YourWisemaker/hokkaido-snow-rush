import * as THREE from 'three';
import { Discard, Fn, attribute, cameraPosition, dot, float, floor, fract, fwidth, mix, mx_noise_float, normalViewGeometry, normalWorldGeometry, normalize, positionLocal, positionPrevious, positionWorld, property, sin, smoothstep, varying, vec3, vec4 } from 'three/tsl';
import { MeshStandardNodeMaterial, type Node, type NodeBuilder } from 'three/webgpu';
import type { Atmosphere } from '../../contracts';

/** Big animals: a baked hide from tools/blender, a coat grown on it here, and the light both share. */
export type F = Node<'float'>;
export type V3 = Node<'vec3'>;
export type V4 = Node<'vec4'>;
const LONGEST = 0.16; // metres of fur, as packed by yeti.py

interface Header { lods: { v: number; i: number; lo: number[]; hi: number[] }[] }
export interface Hide { geometry: THREE.BufferGeometry; comb: Float32Array; pos: Float32Array; nor: Float32Array; meta: Uint8Array; bone: Uint8Array; weight: Uint8Array; index: Uint16Array }

/** Reads what yeti.py packs: [near, far]. */
export function loadHides(data: string): Hide[] {
  const bytes = Uint8Array.from(atob(data.slice(data.indexOf(',') + 1)), (c) => c.charCodeAt(0));
  const size = new DataView(bytes.buffer).getUint32(0, true);
  const head: Header = JSON.parse(new TextDecoder().decode(bytes.subarray(4, 4 + size)));
  let at = 4 + size;
  const take = (n: number) => { const b = bytes.slice(at, at + n); at += n; return b; };
  return head.lods.map(({ v, i, lo, hi }) => {
    const q = new Uint16Array(take(v * 6).buffer), pos = new Float32Array(v * 3);
    for (let k = 0; k < pos.length; k++) pos[k] = lo[k % 3] + (q[k] / 65535) * (hi[k % 3] - lo[k % 3]);
    const index = new Uint16Array(take(i * 2).buffer), signed = () => Float32Array.from(new Int8Array(take(v * 3).buffer), (x) => x / 127);
    const nor = signed(), comb = signed(), meta = take(v * 4), bone = take(v * 4), weight = take(v * 4);
    at += -at & 3;
    return { geometry: solid(pos, nor, meta, bone, weight, index), comb, pos, nor, meta, bone, weight, index };
  });
}
function solid(pos: Float32Array, nor: Float32Array, meta: Uint8Array, bone: Uint8Array, weight: Uint8Array, index: ArrayLike<number> & (Uint16Array | Uint32Array)): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setIndex(new THREE.BufferAttribute(index, 1));
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('aMeta', new THREE.BufferAttribute(meta, 4, true));
  g.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint32Array(bone), 4)); // the type Three turns it into on upload: a change of type there rebuilds the shader
  g.setAttribute('skinWeight', new THREE.BufferAttribute(weight, 4, true));
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.9, 0), 3);
  return g;
}

/** Grows the coat: each lock is a curved, tapering ribbon rooted on the hide and skinned like the spot it grows from. `wild` is how far locks stray: 1 for fur, near 0 for combed hair. */
export function grow(h: Hide, locks: number, width: number, rows: number, wild = 1): THREE.BufferGeometry {
  let seed = 7;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const { pos, nor, comb, meta, index } = h, tris = index.length / 3, until = new Float32Array(tris);
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3(), way = new THREE.Vector3(), side = new THREE.Vector3(), root = new THREE.Vector3(), p = new THREE.Vector3();
  const longAt = (k: number) => (meta[k * 4 + 2] / 255) * LONGEST;
  let total = 0;
  for (let t = 0; t < tris; t++) {
    const [i, j, k] = [index[t * 3], index[t * 3 + 1], index[t * 3 + 2]];
    a.fromArray(pos, i * 3); b.fromArray(pos, j * 3).sub(a); c.fromArray(pos, k * 3).sub(a);
    const long = (longAt(i) + longAt(j) + longAt(k)) / 3;
    total += long < 0.012 ? 0 : b.cross(c).length() / (long + 0.045); // short fur is finer, so it needs more locks
    until[t] = total;
  }
  const per = rows * 2 + 1, v = locks * per;
  const P = new Float32Array(v * 3), N = new Float32Array(v * 3), M = new Uint8Array(v * 4), S = new Uint8Array(v * 4), W = new Uint8Array(v * 4), I = new Uint32Array(locks * (rows * 2 - 1) * 3);
  let o = 0;
  for (let q = 0; q < locks; q++) {
    const goal = ((q + rnd()) / locks) * total; // stratified, so no bald spots
    let lo = 0, hi = tris - 1;
    while (lo < hi) { const m = (lo + hi) >> 1; if (until[m] < goal) lo = m + 1; else hi = m; }
    let u = rnd(), w = rnd();
    if (u + w > 1) { u = 1 - u; w = 1 - w; }
    const id = [index[lo * 3], index[lo * 3 + 1], index[lo * 3 + 2]], k = [1 - u - w, u, w];
    root.set(0, 0, 0); n.set(0, 0, 0); way.set(0, 0, 0);
    let long = 0, ao = 0;
    id.forEach((x, i) => { root.addScaledVector(a.fromArray(pos, x * 3), k[i]); n.addScaledVector(a.fromArray(nor, x * 3), k[i]); way.addScaledVector(a.fromArray(comb, x * 3), k[i]); long += longAt(x) * k[i]; ao += meta[x * 4 + 1] * k[i]; });
    const own = id[k.indexOf(Math.max(...k))];
    n.normalize();
    long *= 0.7 + 0.6 * rnd();
    way.set(way.x + (rnd() - 0.5) * 0.55 * wild, way.y + (rnd() - 0.5) * 0.35 * wild, way.z + (rnd() - 0.5) * 0.55 * wild).normalize();
    // On top of the shoulders down means into the body: there it lies flat instead.
    const out = way.dot(n);
    if (out < 0.22 * wild) way.addScaledVector(n, 0.22 * wild - out).normalize();
    // Mostly flat on the hide, some turned on edge so the outline is ragged from every side.
    side.crossVectors(way, n).normalize().addScaledVector(n, (rnd() - 0.5) * 1.5 * wild).normalize();
    const wide = width * (0.7 + 0.6 * rnd()) * (0.45 + 0.55 * Math.min(1, long / 0.09)), lift = (0.35 + 0.35 * rnd()) * wild, curl = (rnd() - 0.5) * 0.35 * wild, tag = Math.floor(rnd() * 255);
    for (let r = 0; r <= rows; r++) {
      const f = r / rows, tip = r === rows;
      // Leaves along the normal, then lies over.
      p.copy(root).addScaledVector(n, long * (lift * f * (1 - 0.55 * f)) - 0.006).addScaledVector(way, long * f * (0.35 + 0.65 * f)).addScaledVector(side, long * curl * f * f);
      for (const s of tip ? [0] : [-1, 1]) {
        const at = q * per + r * 2 + (s > 0 ? 1 : 0), taper = wide * (1 - 0.55 * f * f) * 0.5 * s;
        P[at * 3] = p.x + side.x * taper; P[at * 3 + 1] = p.y + side.y * taper; P[at * 3 + 2] = p.z + side.z * taper;
        N[at * 3] = n.x; N[at * 3 + 1] = n.y; N[at * 3 + 2] = n.z;
        M[at * 4] = tip ? 128 : s > 0 ? 255 : 0; M[at * 4 + 1] = Math.round(f * 255); M[at * 4 + 2] = tag; M[at * 4 + 3] = Math.round(ao);
        for (let x = 0; x < 4; x++) { S[at * 4 + x] = h.bone[own * 4 + x]; W[at * 4 + x] = h.weight[own * 4 + x]; }
      }
      const e = q * per + r * 2;
      if (r < rows - 1) { I.set([e, e + 1, e + 2, e + 1, e + 3, e + 2], o); o += 6; } else if (r === rows - 1) { I.set([e, e + 1, e + 2], o); o += 3; }
    }
  }
  return solid(P, N, M, S, W, I);
}

/** Fur streams and sways in bind space, before the bones move it. */
export class CoatMaterial extends MeshStandardNodeMaterial {
  shift?: V3;
  override setupPosition(builder: NodeBuilder) {
    if (this.shift) { positionLocal.addAssign(this.shift); positionPrevious.addAssign(this.shift); }
    return super.setupPosition(builder);
  }
}
/** Light the snow all round throws back, sun through the thin outline, and at night a little sky on the edges so a dark animal still has a shape. */
export const bounce = (a: Atmosphere, c: V3, open: F, thin: F) => {
  const V = normalize(cameraPosition.sub(positionWorld)), N = normalWorldGeometry, nv = dot(N, V).abs().clamp(0, 1);
  const rim = dot(V, a.uSunDir).negate().max(0).pow(3).mul(nv.oneMinus().pow(2)).mul(thin);
  return c.mul(a.uSunColor).mul(N.y.mul(-0.4).add(0.6)).mul(0.26).mul(open).add(a.uSunColor.mul(rim).mul(0.9)).add(a.uShadowTint.mul(nv.oneMinus().pow(3)).mul(open).mul(a.uNight).mul(0.4)) as unknown as V3;
};

/** Fur for the locks from grow(). `paint` gets the place on the bind pose and how far along the hair, and gives the dry colour. `low` is where thrown snow starts to cling, in metres above the feet. */
export function createCoat(a: Atmosphere, sway: V3, paint: (p: V3, along: F) => V3, low: number, roughness: number): THREE.Material {
  const coat = new CoatMaterial({ side: THREE.DoubleSide }), bind = varying(attribute('position', 'vec3')) as unknown as V3;
  const lock = attribute('aMeta', 'vec4') as unknown as V4, vLock = varying(lock) as unknown as V4, along = lock.y;
  coat.shift = sway.mul(sin(lock.z.mul(40).add(a.uTime.mul(9)).add(attribute('position', 'vec3').y.mul(14))).mul(0.45).add(1)).mul(along.mul(along)) as unknown as V3;
  const shade = property('vec3', 'ytFur');
  coat.colorNode = Fn(() => {
    const u = vLock.x.mul(7).toVar(), v = vLock.y, seed = vLock.z, cell = floor(u).min(6), rnd = fract(sin(cell.mul(12.99).add(seed.mul(781.2))).mul(4375.5)).toVar();
    const x = u.sub(cell).mul(2).sub(1).abs(), px = fwidth(u), end = rnd.mul(0.45).add(0.55);
    // Strands part towards the tip. Too far away to see one, the lock itself is the strand.
    const strand = v.div(end).oneMinus().max(0).pow(0.6).mul(1.25).sub(x), whole = float(1);
    Discard(mix(strand, whole, smoothstep(0.45, 1.1, px)).lessThan(0));
    const c = paint(bind, v as unknown as F).mul(rnd.mul(0.28).add(0.84)).mul(fract(seed.mul(37)).mul(0.3).add(0.84)).toVar();
    // Snow hangs in it, in clumps, thickest where the skis throw it.
    const clump = mx_noise_float(bind.mul(13)).add(mx_noise_float(bind.mul(37)).mul(0.5)), thrown = smoothstep(low, low * 0.2, bind.y).mul(0.42), top = normalWorldGeometry.y.max(0).mul(0.3);
    const snow = smoothstep(0.38, 0.62, clump.mul(0.6).add(thrown).add(top)).mul(smoothstep(0.15, 0.6, v)).mul(0.9);
    c.assign(mix(c, vec3(0.86, 0.89, 0.94), snow));
    shade.assign(c);
    return vec4(c, 1);
  })() as unknown as V4;
  coat.roughness = roughness; coat.metalness = 0;
  const deep = mix(float(0.42), float(1), vLock.y).mul(mix(float(0.45), float(1), vLock.w)) as unknown as F;
  coat.aoNode = deep;
  // Lit as the hide below, with every lock tipped its own way. Ribbon normals would sparkle.
  coat.normalNode = normalize(normalViewGeometry.add(vec3(fract(vLock.z.mul(91)).sub(0.5), fract(vLock.z.mul(57)).sub(0.5), vLock.x.sub(0.5)).mul(0.6))) as unknown as V3;
  coat.emissiveNode = bounce(a, shade as unknown as V3, deep, vLock.y as unknown as F);
  return coat;
}

/** A skinned mesh whose bones hold finished "bind to now" transforms in figure space, so float precision holds however far down the hill it is. */
export function furred(g: THREE.BufferGeometry, m: THREE.Material, skeleton: THREE.Skeleton): THREE.SkinnedMesh {
  const s = new THREE.SkinnedMesh(g, m);
  s.bindMode = THREE.DetachedBindMode;
  s.bind(skeleton, new THREE.Matrix4());
  s.frustumCulled = false;
  s.receiveShadow = true;
  return s;
}
