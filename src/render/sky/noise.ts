import * as THREE from 'three';
import { Fn, Loop, dot, exp, float, floor, fract, int, max, mix, sin, vec2, vec3 } from 'three/tsl';
import type { Node } from 'three/webgpu';
import { hash } from '../../core/math';

const N = 256;
let bytes: Uint8Array<ArrayBuffer> | undefined; // always the same, and the sky is rebuilt on every gear change in the menu

/** r and g: soft fbm, b: ridged fbm, a: fine grain fbm. */
function paint(): Uint8Array<ArrayBuffer> {
  const data = new Uint8Array(N * N * 4);
  const sm = (t: number) => t * t * (3 - 2 * t);
  const val = (x: number, y: number, period: number, seed: number) => {
    const f = period / N, xi = Math.floor(x * f), yi = Math.floor(y * f), u = sm(x * f - xi), v = sm(y * f - yi), x1 = (xi + 1) % period, y1 = (yi + 1) % period;
    const a = hash(xi, yi, seed), b = hash(x1, yi, seed), c = hash(xi, y1, seed), d = hash(x1, y1, seed);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  };
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    let r = 0, g = 0, b = 0, a = 0, amp = 0.5;
    for (let o = 0; o < 5; o++, amp *= 0.5) {
      const p = 4 << o;
      r += amp * val(x, y, p, o + 1); g += amp * val(x, y, p, o + 11);
      b += amp * (1 - Math.abs(val(x, y, p, o + 21) * 2 - 1));
      if (o < 3) a += amp * val(x, y, p * 8, o + 31);
    }
    data.set([r * 263, g * 263, b * 263, a * 291], (y * N + x) * 4);
  }
  return data;
}

/** Tileable noise shared by the sky shaders. */
export function noiseTexture(): THREE.DataTexture {
  const t = new THREE.DataTexture(bytes ??= paint(), N, N);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true; t.needsUpdate = true;
  return t;
}

type Vec2 = Node<'vec2'>; type Vec3 = Node<'vec3'>; type Float = Node<'float'>;
const hash2 = (p: Vec2) => fract(sin(vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)))).mul(43758.5453));
const hash1 = (p: Vec2) => fract(sin(dot(p, vec2(127.1, 311.7))).mul(43758.5453));

/** Smooth value noise 0..1. */
export const value2 = Fn(([p]: [Vec2]) => {
  const i = floor(p).toVar(), f = fract(p).toVar(), u = f.mul(f).mul(f).mul(f.mul(f.mul(6).sub(15)).add(10)).toVar();
  return mix(mix(hash1(i), hash1(i.add(vec2(1, 0))), u.x), mix(hash1(i.add(vec2(0, 1))), hash1(i.add(vec2(1, 1))), u.x), u.y);
}) as unknown as (p: Vec2) => Float;

const hash3 = (p: Vec3) => { const q = fract(p.mul(0.1031)).toVar(); q.addAssign(dot(q, q.zyx.add(31.32))); return fract(q.x.add(q.y).mul(q.z)); };
export const value3 = Fn(([p]: [Vec3]) => {
  const i = floor(p).toVar(), f = fract(p).toVar(), u = f.mul(f).mul(f.mul(-2).add(3)).toVar(), at = (x: number, y: number, z: number) => hash3(i.add(vec3(x, y, z)));
  const near = mix(mix(at(0, 0, 0), at(1, 0, 0), u.x), mix(at(0, 1, 0), at(1, 1, 0), u.x), u.y), far = mix(mix(at(0, 0, 1), at(1, 0, 1), u.x), mix(at(0, 1, 1), at(1, 1, 1), u.x), u.y);
  return mix(near, far, u.z);
}) as unknown as (p: Vec3) => Float;

/** Turned between octaves, so the lattice never lines up. */
export function fbm2(p: Vec2, octaves: number, gain = 0.5): Float {
  return Fn(() => {
    const q = p.toVar(), sum = float(0).toVar(), a = float(0.5).toVar(), all = float(0).toVar();
    Loop(octaves as unknown as Node<'int'>, () => {
      sum.addAssign(value2(q).mul(a)); all.addAssign(a); a.mulAssign(gain);
      q.assign(vec2(q.x.mul(0.8).sub(q.y.mul(0.6)), q.x.mul(0.6).add(q.y.mul(0.8))).mul(2.03).add(17.3));
    });
    return sum.div(all);
  })() as unknown as Float;
}

/** One scale of gullies: waves whose crests run along the fall line, blended between random cells. x = height, yz = its slope. `side` points across the fall line. */
export const gullies = Fn(([p, side]: [Vec2, Vec2]) => {
  const ip = floor(p).toVar(), fp = fract(p).toVar(), sum = vec3(0).toVar(), weight = float(0).toVar();
  Loop(9, ({ i }) => {
    const k = int(i), o = vec2(float(k.mod(3)), float(k.div(3))).sub(1), away = fp.sub(o).sub(hash2(ip.add(o)).mul(0.7).add(0.15)).toVar();
    const w = max(exp(dot(away, away).mul(-2.6)).sub(0.02), 0), phase = dot(away, side).mul(6.2832).toVar();
    sum.addAssign(vec3(phase.cos(), phase.sin().negate().mul(side)).mul(w)); weight.addAssign(w);
  });
  return sum.div(max(weight, 1e-3));
}) as unknown as (p: Vec2, side: Vec2) => Node<'vec3'>;
