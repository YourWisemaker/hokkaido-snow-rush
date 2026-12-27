import * as THREE from 'three';
import { Fn, If, Loop, exp, float, length, max, mix, mrt, property, smoothstep, texture3D, uv, vec2, vec3, vec4 } from 'three/tsl';
import { NodeMaterial, QuadMesh, RenderTarget, RendererUtils, type Node, type WebGPURenderer } from 'three/webgpu';
import { hash } from '@snow/sim/math';

const N = 64;
let noiseData: Uint8Array<ArrayBuffer> | undefined; // about 80 ms to make, so kept between runs

/** Tiling volume. r: nested round billows, g: soft noise for bending things. */
function volume(): Uint8Array<ArrayBuffer> {
  const out = new Uint8Array(N * N * N * 2), octaves = [4, 8, 16].map((cells) => {
    const pts = new Float32Array(cells ** 3 * 3);
    for (let i = 0; i < pts.length; i++) pts[i] = hash(i, cells, 7);
    return { cells, pts };
  });
  const lattice = new Float32Array(8 ** 3).map((_, i) => hash(i, 3, 11)), fade = (t: number) => t * t * (3 - 2 * t);
  const soft = (x: number, y: number, z: number, f: number) => {
    const px = (x / N) * f, py = (y / N) * f, pz = (z / N) * f, ix = Math.floor(px), iy = Math.floor(py), iz = Math.floor(pz);
    const fx = fade(px - ix), fy = fade(py - iy), fz = fade(pz - iz);
    let v = 0;
    for (let k = 0; k < 8; k++) {
      const a = k & 1, b = (k >> 1) & 1, c = k >> 2;
      v += lattice[(((iz + c) % f) * 8 + ((iy + b) % f)) * 8 + ((ix + a) % f)] * (a ? fx : 1 - fx) * (b ? fy : 1 - fy) * (c ? fz : 1 - fz);
    }
    return v;
  };
  for (let z = 0, i = 0; z < N; z++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++, i += 2) {
    let v = 0, amp = 0.58;
    for (const { cells, pts } of octaves) {
      const px = (x / N) * cells, py = (y / N) * cells, pz = (z / N) * cells, cx = Math.floor(px), cy = Math.floor(py), cz = Math.floor(pz);
      let best = 1;
      for (let c = -1; c <= 1; c++) for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) {
        const j = ((((cz + c + cells) % cells) * cells + ((cy + b + cells) % cells)) * cells + ((cx + a + cells) % cells)) * 3;
        const dx = cx + a + pts[j] - px, dy = cy + b + pts[j + 1] - py, dz = cz + c + pts[j + 2] - pz, d = dx * dx + dy * dy + dz * dz;
        if (d < best) best = d;
      }
      v += amp * Math.sqrt(1 - best);
      amp *= 0.5;
    }
    out[i] = Math.min(255, (v / 1.015) * 255);
    out[i + 1] = (soft(x, y, z, 4) * 0.65 + soft(x, y, z, 8) * 0.35) * 255;
  }
  return out;
}

export function createNoise(): THREE.Data3DTexture {
  const t = new THREE.Data3DTexture((noiseData ??= volume()), N, N, N);
  t.format = THREE.RGFormat; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping;
  t.minFilter = t.magFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true;
  return t;
}

/** Four puffs, each a film of 16 frames from fresh to torn. light: how much sun arrives from the right, left, above, below. form: from the front, from behind, opacity. */
export interface Puffs { light: THREE.Texture; form: THREE.Texture }
export const FRAMES = 16;
const baked = new WeakMap<WebGPURenderer, Map<number, Puffs>>();

/** Raymarches the puffs once per page, on the GPU, so every sprite later shows real light through a real volume. plain: flat ones, because a processor needs minutes for that. */
export function bakePuffs(renderer: WebGPURenderer, noise: THREE.Data3DTexture, size: number, plain = false): Puffs {
  const mine = baked.get(renderer) ?? new Map<number, Puffs>();
  baked.set(renderer, mine);
  const done = mine.get(size);
  if (done) return done;

  type F = Node<'float'>; type V = Node<'vec3'>;
  const n = (p: V) => texture3D(noise, p, 0);
  const cell = uv().mul(8), tile = cell.floor().toVar(), q = cell.fract().mul(2).sub(1).mul(vec2(1, -1)).toVar();
  const kind = tile.y.div(2).floor(), age = tile.x.add(tile.y.mod(2).mul(8)).div(FRAMES - 1).toVar();
  const off = vec3(0.37, 0.71, 0.13).mul(kind.add(2.3)).toVar();
  // A real shader function, not inlined at its twenty call sites, or WebGL takes seconds to compile it.
  const inside = Fn(([p, age, off, fine]: [V, F, V, F]) => {
    const roll = vec3(0, age.mul(-0.16), 0); // it keeps turning over as it hangs
    const a = n(p.mul(0.2).add(off).add(roll)).g, b = n(p.yzx.mul(0.2).add(off.zxy).sub(roll)).g, c = n(p.zxy.mul(0.2).add(off.yzx)).g;
    const w = p.add(vec3(a, b, c).sub(0.5).mul(age.mul(0.7).add(0.9)));
    const lump = n(w.mul(0.3).add(off).add(roll)).r.mul(0.5).add(n(w.mul(0.74).add(off.yzx).add(roll.mul(1.7))).r.mul(0.32)).toVar();
    If(fine.greaterThan(0), () => { lump.addAssign(n(w.mul(1.9).add(off.zxy).add(roll.mul(3))).r.mul(0.18)); }).Else(() => { lump.mulAssign(1.22); });
    const d = float(0.52).sub(length(w).mul(1.05)).add(lump.sub(0.7).mul(age.mul(0.7).add(2.8))).sub(age.mul(0.1));
    return d.mul(mix(2.6, 1.5, age)).clamp(0, 1).mul(smoothstep(1, 0.6, length(p)));
  }).setLayout({ name: 'puffDensity', type: 'float', inputs: [{ name: 'p', type: 'vec3' }, { name: 'age', type: 'float' }, { name: 'off', type: 'vec3' }, { name: 'fine', type: 'float' }] });
  const density = (p: V, fine: boolean): F => inside(p, age as unknown as F, off as unknown as V, float(fine ? 1 : 0) as unknown as F) as unknown as F;
  const light = property('vec4', 'puffLight');
  const film = Fn(() => {
    const STEPS = 26, thick = mix(5, 2.2, age).toVar();
    const through = float(1).toVar(), sides = vec4(0).toVar(), ends = vec3(0).toVar();
    const reach = (p: V, dir: V) => {
      const depth = density(p.add(dir.mul(0.1)) as unknown as V, false).mul(0.14).add(density(p.add(dir.mul(0.27)) as unknown as V, false).mul(0.2)).add(density(p.add(dir.mul(0.55)) as unknown as V, false).mul(0.34)).mul(thick);
      return exp(depth.mul(-1.1)).mul(0.62).add(exp(depth.mul(-0.3)).mul(0.38)); // the second part is light that has bounced around inside
    };
    Loop(STEPS, ({ i }) => {
      const p = vec3(q, float(i).add(0.5).mul(-2 / STEPS).add(1)).toVar() as unknown as V, d = density(p, true).toVar();
      If(d.greaterThan(0.01).and(through.greaterThan(0.01)), () => {
        const hold = exp(d.mul(thick).mul(-2 / STEPS)).toVar(), gain = through.mul(hold.oneMinus()).toVar();
        sides.addAssign(vec4(reach(p, vec3(1, 0, 0)), reach(p, vec3(-1, 0, 0)), reach(p, vec3(0, 1, 0)), reach(p, vec3(0, -1, 0))).mul(gain));
        ends.addAssign(vec3(reach(p, vec3(0, 0, 1)), reach(p, vec3(0, 0, -1)), 1).mul(gain));
        through.mulAssign(hold);
      });
    });
    const a = ends.z.toVar(), bare = smoothstep(0.03, 0, a);
    // Empty parts count as fully lit, so filtering does not draw a dark outline.
    light.assign(mix(sides.div(max(a, 1e-3)), vec4(1), bare));
    return vec4(mix(ends.xy.div(max(a, 1e-3)), vec2(1), bare), a, 1);
  });
  const sketch = Fn(() => {
    const torn = n(vec3(q.mul(0.3), age.mul(0.3)).add(off) as unknown as V).r, a = smoothstep(1, 0.3, length(q)).mul(smoothstep(0.3, 0.75, torn)).mul(age.mul(-0.5).add(1)).toVar();
    light.assign(vec4(q.x, q.x.negate(), q.y, q.y.negate()).mul(0.25).add(0.75));
    return vec4(0.75, 0.75, a, 1);
  });
  const mat = new NodeMaterial(), target = new RenderTarget(size, size, { count: 2, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  target.textures[0].name = 'form'; target.textures[1].name = 'light';
  mat.fragmentNode = mrt({ form: plain ? sketch() : film(), light }) as unknown as Node<'vec4'>;
  mat.depthTest = mat.depthWrite = false;
  const state = RendererUtils.resetRendererState(renderer, undefined as never);
  renderer.setRenderTarget(target); new QuadMesh(mat).render(renderer);
  RendererUtils.restoreRendererState(renderer, state);
  mat.dispose();
  const puffs = { form: target.textures[0], light: target.textures[1] };
  mine.set(size, puffs);
  return puffs;
}
