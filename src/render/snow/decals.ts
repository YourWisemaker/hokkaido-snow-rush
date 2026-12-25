import * as THREE from 'three';
import { Fn, attribute, dot, max, min, normalize, positionGeometry, pow, select, smoothstep, step, varying, vec2, vec4 } from 'three/tsl';
import { NodeMaterial } from 'three/webgpu';
import type { FrameCtx, Obstacle } from '../../contracts';
import { MAX_BLEND, place, type MapUniforms } from './tracks';

const MAX = 8192;
const LANTERN = 3;
/** Kind id and shadow half width for a unit-scale tree. */
const TREE: Partial<Record<Obstacle['kind'], [number, number]>> = { pine: [1, 1.5], birch: [2, 1.3] };

function decalMaterial(ctx: FrameCtx, maps: MapUniforms): NodeMaterial {
  const mat = new NodeMaterial();
  Object.assign(mat, MAX_BLEND);
  const { uSunDir } = ctx.atmos, grade = ctx.loc.terrain.grade;
  const at = attribute<'vec4'>('aPos', 'vec4'), shape = attribute<'vec3'>('aShape', 'vec3'), corner = positionGeometry.xy; // x z u centreSlope | kind height halfWidth
  const isLamp = shape.x.greaterThan(2.5), disc = corner.mul(vec2(1, 2)).sub(vec2(0, 1));
  // Where the tip of the tree throws its shadow on a slope that falls towards -z.
  const reach = uSunDir.xz.negate().mul(min(shape.y.div(max(uSunDir.y.sub(uSunDir.z.mul(grade)), 0.12)), shape.y.mul(4.5)));
  const cast = reach.mul(corner.y).add(normalize(vec2(reach.y.negate(), reach.x).add(1e-5)).mul(corner.x).mul(shape.z).mul(1.15));
  const off = select(isLamp, disc.mul(shape.z), cast);
  mat.vertexNode = place(maps, true, at.xy.add(off), at.z.add(off.x).add(at.w.mul(off.y)));

  const p = varying(select(isLamp, disc, corner)), kind = varying(shape.x), wide = varying(shape.z);
  mat.fragmentNode = Fn(() => {
    // Lantern pool: light falling from a 2 m post.
    const d2 = dot(p, p), pool = pow(d2.mul(wide).mul(wide).mul(0.22).add(1), -1.5).mul(smoothstep(0.45, 1, d2).oneMinus());
    const q = p.x.abs().mul(wide).mul(1.15), t = p.y, soft = t.mul(0.5).add(0.12);
    const trunk = smoothstep(0.1, soft.mul(0.6).add(0.1), q).oneMinus();
    const w = wide.mul(t.oneMinus()).mul(smoothstep(0, 0.09, t)).add(0.05);
    const pine = max(trunk.mul(step(t, 0.12)), smoothstep(w.sub(soft), w.add(0.1), q).oneMinus());
    const crown = smoothstep(0.3, 0.55, t).mul(smoothstep(wide.mul(0.35), wide, q).oneMinus());
    const birch = max(trunk.mul(0.9).mul(t.mul(0.5).oneMinus()), crown.mul(0.4));
    const shadow = select(kind.lessThan(1.5), pine, birch).mul(smoothstep(0.8, 1, t).mul(0.6).oneMinus());
    return select(kind.greaterThan(2.5), vec4(0, 0, 0, pool), vec4(0, 0, shadow, 0));
  })();
  return mat;
}

/** Tree shadows past the reach of the shadow map, and pools of lantern light, painted from sim.chunks into the long map. */
export class Decals {
  readonly mesh: THREE.Mesh;
  private geo = new THREE.InstancedBufferGeometry();
  private pos = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4);
  private shape = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 3), 3);
  private last = NaN;

  constructor(ctx: FrameCtx, maps: MapUniforms) {
    this.geo.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, -1, 1, 0, 1, 1, 0], 3));
    this.geo.setIndex([0, 1, 2, 1, 3, 2]);
    this.geo.setAttribute('aPos', this.pos); this.geo.setAttribute('aShape', this.shape);
    this.mesh = new THREE.Mesh(this.geo, decalMaterial(ctx, maps));
    this.mesh.frustumCulled = false;
  }

  /** True when the set of things changed. */
  update({ sim, terrain }: FrameCtx): boolean {
    let newest = -Infinity;
    for (const k of sim.chunks.keys()) newest = Math.max(newest, k);
    if (newest === this.last) return false;
    this.last = newest;
    let n = 0;
    const put = (x: number, z: number, kind: number, h: number, w: number) => {
      if (n >= MAX) return;
      const s = -z;
      this.pos.setXYZW(n, x, z, x - terrain.center(s), terrain.center(s + 0.5) - terrain.center(s - 0.5));
      this.shape.setXYZ(n++, kind, h, w);
    };
    for (const [i, c] of sim.chunks) {
      if (i > newest - 9) continue; // past the end of the long map
      for (const l of c.landmarks) if (l.kind === 'lantern') put(l.x, l.z, LANTERN, 2, 8);
      for (const o of c.obstacles) { const t = TREE[o.kind]; if (t) put(o.x, o.z, t[0], o.h, t[1] * o.scale); }
    }
    this.geo.instanceCount = n;
    this.pos.needsUpdate = this.shape.needsUpdate = true;
    return true;
  }
  dispose(): void { this.geo.dispose(); (this.mesh.material as THREE.Material).dispose(); }
}
