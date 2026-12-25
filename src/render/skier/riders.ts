import * as THREE from 'three';
import {
  abs, attribute, cameraPosition, dot, float, floor,  fwidth, int, length, max, mix, mx_noise_float, normalWorld, normalize, positionWorld, reflect, sin, smoothstep, step, varying, vec3, vec4,
} from 'three/tsl';
import { MeshStandardNodeMaterial, type Node } from 'three/webgpu';
import data from '../../assets/riders.bin?url&inline';
import type { Atmosphere } from '../../contracts';

/**
 * People sitting on the chairlift, baked by tools/blender/skier_riders.py. Static: no bones, no textures.
 * The origin is where they touch the seat, they face -z, in metres.
 */
export const RIDER_LOOK = 'aLook'; // per instance, 3 floats: see riderLook

/** [person][near, middle, far]. The caller owns and disposes them. */
export function riderGeometries(): THREE.BufferGeometry[][] {
  const bytes = Uint8Array.from(atob(data.slice(data.indexOf(',') + 1)), (c) => c.charCodeAt(0));
  const size = new DataView(bytes.buffer).getUint32(0, true);
  const head: { box: [number[], number[]]; levels: [number, number][] } = JSON.parse(new TextDecoder().decode(bytes.subarray(4, 4 + size)));
  let at = 4 + size;
  const take = (n: number) => { const b = bytes.slice(at, at + n); at += n; return b; };
  const metres = (v: number, lo: number[], hi: number[]) => {
    const raw = new Uint16Array(take(v * 6).buffer), out = new Float32Array(v * 3);
    for (let i = 0; i < raw.length; i++) out[i] = lo[i % 3] + (raw[i] / 65535) * (hi[i % 3] - lo[i % 3]);
    return new THREE.BufferAttribute(out, 3);
  };
  const all = head.levels.map(([v, i]) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', metres(v, ...head.box));
    g.setAttribute('aBind', metres(v, [-0.6, -0.1, -1.2], [0.6, 2, 1.2])); // the same point on the standing skier, where the paint is defined
    g.setIndex(new THREE.BufferAttribute(new Uint16Array(take(i * 2).buffer), 1));
    const nor = new Int8Array(take(v * 3).buffer), part = take(v), open = take(v), n = new Float32Array(v * 3), meta = new Float32Array(v * 2);
    nor.forEach((x, k) => { n[k] = x / 127; });
    for (let k = 0; k < v; k++) { meta[k * 2] = part[k]; meta[k * 2 + 1] = open[k] / 255; }
    g.setAttribute('normal', new THREE.BufferAttribute(n, 3));
    g.setAttribute('aPart', new THREE.BufferAttribute(meta, 2));
    at += -at & 3;
    return g;
  });
  return [0, 1, 2].map((p) => all.slice(p * 3, p * 3 + 3));
}

const pack = new THREE.Color();
/** Colours of one rider for the instanced attribute `aLook`: jacket, trousers, hat, each squeezed into one float to save vertex buffers. */
export const riderLook = (jacket: string, trousers: string, hat: string): [number, number, number] =>
  [jacket, trousers, hat].map((c) => pack.set(c).getHex()) as [number, number, number];

type F = Node<'float'>;
type V3 = Node<'vec3'>;

/** For an InstancedMesh with an `aLook` attribute. Set `mrtNode` on it if the instances move. */
export function riderMaterial(a: Atmosphere): MeshStandardNodeMaterial {
  const mat = new MeshStandardNodeMaterial({ side: THREE.DoubleSide }); // hems and cuffs are open cloth
  const look = attribute<'vec3'>(RIDER_LOOK, 'vec3');
  const dye = (n: F) => { const c = vec3(floor(n.div(65536)), floor(n.div(256)).mod(256), n.mod(256)).div(255); return varying(c.pow(2.2).mul(0.8)) as unknown as V3; };
  const jacket = dye(look.x as unknown as F), trousers = dye(look.y as unknown as F), hat = dye(look.z as unknown as F);
  const meta = attribute<'vec2'>('aPart', 'vec2'), part = int(varying(meta.x).add(0.5)), open = varying(meta.y) as unknown as F;
  const p = varying(attribute<'vec3'>('aBind', 'vec3')) as unknown as V3, q = vec3(abs(p.x), p.y, p.z), px = max(length(fwidth(p)).mul(0.6), 1e-4);
  const over = (d: Node<'float'>) => smoothstep(px.negate(), px, d), is = (id: number) => part.equal(id);
  const dark = vec3(0.02, 0.022, 0.028), pale = vec3(0.62, 0.62, 0.6);

  const front = step(p.z, 0), sleeve = over(q.x.sub(0.2));
  const yoke = over(p.y.sub(q.x.mul(0.3).add(1.31))), zip = front.mul(over(float(0.009).sub(q.x)));
  const seam = max(over(float(0.0025).sub(abs(p.y.sub(q.x.mul(0.3).add(1.31))))), over(float(0.002).sub(abs(p.x))).mul(front.oneMinus()).mul(yoke.oneMinus())).mul(0.45);
  const shell = mix(mix(jacket, jacket.mul(0.42), max(yoke, over(float(0.034).sub(abs(p.z.sub(0.035)))).mul(sleeve.oneMinus()).mul(over(q.x.sub(0.1))))), dark, zip).mul(seam.oneMinus());
  const knee = step(p.z, -0.03).mul(over(float(0.1).sub(abs(p.y.sub(0.565))))), twill = mix(trousers, trousers.mul(0.55), knee);
  const band = over(float(0.016).sub(abs(p.y.sub(1.735)))), rib = sin(p.x.atan(p.z).mul(46)).mul(0.14).mul(smoothstep(0.006, 0.002, px)).add(0.93), knit = mix(hat, pale, band).mul(rib);
  const ski = mix(pale, hat, over(abs(p.z).sub(0.42)));
  const paint = is(0).select(shell, is(1).select(twill, is(7).select(knit, is(12).select(ski, is(5).select(vec3(0.62, 0.36, 0.26), is(6).select(vec3(0.05, 0.028, 0.016),
    is(8).select(pale, is(2).select(vec3(0.42, 0.43, 0.45), is(10).select(vec3(0.05, 0.03, 0.015), is(15).select(vec3(0.3), dark)))))))))) as unknown as V3;
  // Powder that stayed on boots, skis and laps after the last run.
  const clump = mx_noise_float(p.mul(16)).mul(0.5).add(mx_noise_float(p.mul(47)).mul(0.3));
  const snow = smoothstep(0.1, 0.4, normalWorld.y.mul(0.75).add(clump).sub(0.35).sub(smoothstep(0.1, 0.5, p.y).mul(0.9)));
  const c = mix(paint, vec3(0.86, 0.89, 0.93), snow).toVar();
  mat.colorNode = vec4(c.mul(mix(0.7, 1, open)), 1);
  mat.roughnessNode = mix(is(10).select(float(0.08), is(2).or(is(12)).select(float(0.35), float(0.78))), float(0.85), snow);
  mat.aoNode = open.pow(1.3);

  const V = normalize(cameraPosition.sub(positionWorld)), N = normalWorld, r = reflect(V.negate(), N), edge = float(1).sub(dot(N, V).clamp(0, 1)).pow(4);
  const world = mix((a.uShadowTint as unknown as V3).mul(0.6).add((a.uSunColor as unknown as V3).mul(0.35)), mix(a.uSkyHorizon as unknown as V3, a.uSkyZenith as unknown as V3, r.y.max(0).sqrt()), smoothstep(-0.15, 0.1, r.y));
  const gloss = is(10).select(vec3(1, 0.5, 0.18), is(2).or(is(12)).select(vec3(edge.mul(0.5).add(0.04)), vec3(edge.mul(0.12))));
  // Sunlit snow below lights them from underneath.
  const bounce = c.mul(a.uSunColor as unknown as V3).mul(N.y.mul(-0.5).add(0.6)).mul(0.24);
  mat.emissiveNode = world.mul(gloss).add(bounce).mul(open) as unknown as V3;
  return mat;
}
