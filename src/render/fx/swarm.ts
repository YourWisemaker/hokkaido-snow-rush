import * as THREE from 'three';
import { Fn, attribute, cameraPosition, cameraViewMatrix, cos, cross, dot, exp, float, floor, fract, length, max, min, mix, mrt, normalize, positionGeometry, positionPrevious, positionView, select, sin, smoothstep, texture, texture3D, varying, vec2, vec3, vec4 } from 'three/tsl';
import { MeshBasicNodeMaterial } from 'three/webgpu';
import type { Atmosphere } from '../../contracts';
import type { Terrain } from '../../sim/terrain';
import { powder, sixWay, type Behind, type F, type V2, type V3, type V4 } from './shading';
import { FRAMES, type Puffs } from './textures';

const STRIDE = 16;

/** The snow surface near an emitter as a plane, so hundreds of particles cost one terrain lookup. */
export class Ground {
  x = 0; z = 0; y = 0; gx = 0; gz = 0;
  lit = 1; // share of the sun that gets here past the trees
  private n = { x: 0, y: 1, z: 0 };
  constructor(private terrain: Terrain) {}
  at(x: number, z: number): this {
    this.terrain.normal(x, z, this.n);
    this.x = x; this.z = z; this.y = this.terrain.height(x, z);
    this.gx = -this.n.x / this.n.y; this.gz = -this.n.z / this.n.y;
    return this;
  }
  height(x: number, z: number): number { return this.y + this.gx * (x - this.x) + this.gz * (z - this.z); }
}

/** What every sprite shader gets: shared light, baked pictures, scene depth, and the time since the last drawn frame for motion vectors. */
export interface Kit { atmos: Atmosphere; puffs: Puffs; noise: THREE.Data3DTexture; behind: Behind; uStep: Atmosphere['uTime']; uPixel: Atmosphere['uTime']; uCamVel: Atmosphere['uWind'] }

export const quad = () => {
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  return g;
};
/** Post weighs motion by opacity through normal blending, so sprites must not be premultiplied. */
export const veiled = () => new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide });
/** Fast, thin things keep the motion of what is behind them: they draw their own streak. */
export const still = mrt({ velocity: vec4(0) });

export const eye = (row: 0 | 1 | 2): V3 => { const m = cameraViewMatrix as unknown as Record<'0' | '1' | '2', V4>; const k = (['x', 'y', 'z'] as const)[row]; return vec3(m[0][k], m[1][k], m[2][k]) as unknown as V3; };

/** One soft sprite from the baked films. Shared by thrown powder and the avalanche, which only differ in how they move. */
export function puffSprite({ atmos, puffs, noise, behind }: Kit, opts: { drift: number; thick?: boolean }) {
  const vA = varying(vec4(0), 'vPuffA'), vB = varying(vec4(0), 'vPuffB'), vSun = varying(vec3(0), 'vPuffSun'), vAt = varying(vec2(0), 'vPuffAt');
  return {
    /** Vertex half: turns a centre into a corner, now and one frame ago. */
    place(p: V3, before: V3, size: F, seed: F, age: F, alpha: F, above: F, open: F, lit: F, spin: F): V3 {
      const c = cos(spin), s = sin(spin), flip = select(fract(seed.mul(57)).greaterThan(0.5), 1, -1), corner = positionGeometry.xy;
      const right = eye(0).mul(c).add(eye(1).mul(s)).mul(flip).toVar(), up = eye(1).mul(c).sub(eye(0).mul(s)).toVar();
      const offset = right.mul(corner.x).add(up.mul(corner.y)).mul(size).toVar();
      vA.assign(vec4(age, alpha, seed, size)); vB.assign(vec4(above.add(offset.y), open, lit, 0));
      // No light comes straight through a thick cloud: it reaches round from above.
      const sun = opts.thick ? normalize(atmos.uSunDir.add(eye(2).mul(max(dot(atmos.uSunDir, eye(2)).negate(), 0).mul(1.2))).add(vec3(0, 0.35, 0))) : atmos.uSunDir;
      vSun.assign(vec3(dot(sun, right), dot(sun, up), dot(sun, eye(2)))); vAt.assign(corner);
      positionPrevious.assign(before.add(offset));
      return p.add(offset) as unknown as V3;
    },
    color: Fn(() => {
      const age = vA.x, seed = vA.z, size = vA.w;
      const film = age.clamp(0, 0.999).mul(FRAMES - 1), first = floor(film), kind = floor(fract(seed.mul(13)).mul(4));
      const inner = vec2(vAt.x, vAt.y.negate()).mul(0.49).add(0.5);
      const at = (f: F): V2 => vec2(f.mod(8), kind.mul(2).add(floor(f.div(8)))).add(inner).div(8) as unknown as V2;
      const a = at(first as unknown as F), b = at(first.add(1) as unknown as F), k = film.fract();
      const form = mix(texture(puffs.form, a), texture(puffs.form, b), k).toVar(), side = mix(texture(puffs.light, a), texture(puffs.light, b), k);
      // Finer curls than the film can hold. They eat into the thin parts first, the way smoke tears apart.
      const curl = texture3D(noise, vec3(vAt.mul(size).mul(0.17), seed.mul(9).add(age.mul(opts.drift)))).r;
      const torn = curl.oneMinus().mul(0.5).add(age.mul(age).mul(0.3));
      const dens = form.z.sub(torn.mul(form.z.oneMinus().add(0.12))).clamp(0, 1).toVar();
      let alpha = dens.mul(vA.y).mul(smoothstep(-0.02, size.mul(0.35).add(0.05), vB.x)) as unknown as F;
      if (behind) alpha = alpha.mul(smoothstep(0, size.mul(0.45).add(0.1), behind.add(positionView.z))) as unknown as F;
      // Inside a thick cloud there is more cloud behind every edge, so its edges do not glow.
      const sun = sixWay(vSun as unknown as V3, side as unknown as V4, form.xy as unknown as V2).pow(opts.thick ? 1.8 : 1.9).mul(opts.thick ? smoothstep(-0.3, 0.9, form.z) : 1).mul(vB.y).mul(curl.mul(1.9).sub(0.5).max(0.05)).add(opts.thick ? 0 : smoothstep(0.75, 0.2, vA.y).mul(atmos.uNight.mul(0.12).add(0.26)).add(0.04)).mul(vB.z) as unknown as F; // plus sun thrown back up by the snow, which a thin spray lets through
      const sky = mix(0.72, 1.15, side.z.mul(vB.y.mul(0.6).add(0.4))) as unknown as F;
      return vec4(powder(atmos, sun, sky), alpha);
    })(),
  };
}

type Look = 'puff' | 'grain' | 'veil' | 'glint';
const ORDER: Record<Look, number> = { veil: 14, puff: 16, grain: 17, glint: 18 }; // over the stars and town lights, under falling snow

const LOOKS: Record<Look, (kit: Kit) => MeshBasicNodeMaterial> = {
  /** Soft billows of powder smoke. */
  puff(kit) {
    const mat = veiled(), s = spawned(1.5, 0.5, kit), sprite = puffSprite(kit, { drift: 0.35 });
    mat.positionNode = Fn(() => {
      const size = mix(s.size.x, s.size.y, s.age.oneMinus().clamp(0, 1).pow(2.4).oneMinus()).toVar() as unknown as F;
      const at = (t: F) => {
        const p = s.flight(t).add(sin(vec3(1.7, 1.3, 1.9).mul(t).add(vec3(37, 91, 53).mul(s.seed))).mul(size).mul(0.14).mul(s.age)).toVar();
        return vec3(p.x, max(p.y, s.ground(p as unknown as V3).add(size.mul(0.3))), p.z) as unknown as V3;
      };
      const p = at(s.t).toVar() as unknown as V3, above = p.y.sub(s.ground(p)).toVar() as unknown as F, dist = p.sub(cameraPosition).length();
      const alpha = s.alpha.mul(smoothstep(size.mul(0.45).add(0.8), size.add(3.5), dist)).mul(smoothstep(0, 0.06, s.age)).mul(smoothstep(1, 0.45, s.age));
      const live = select(s.age.greaterThanEqual(0).and(s.age.lessThan(1)).and(alpha.greaterThan(0.004)), size, 0) as unknown as F;
      // The heart of a thick plume, low and freshly thrown, sits in its own shade. Its top and its tail are in the sun, and so is a thin spray.
      const open = mix(0.7, smoothstep(0, 3.2, above.add(fract(s.seed.mul(31)).mul(0.9)).add(s.age.mul(0.5))).mul(0.95).add(0.05), smoothstep(0.35, 0.85, s.alpha)) as unknown as F;
      return sprite.place(p, at(s.t.sub(kit.uStep) as unknown as F), live, s.seed, s.age, alpha as unknown as F, above, open, s.lit, s.seed.mul(40).add(fract(s.seed.mul(17)).sub(0.5).mul(s.t)) as unknown as F);
    })();
    mat.colorNode = sprite.color;
    return mat;
  },

  /** Single crystals and crumbs, drawn as short streaks. */
  grain(kit) {
    const mat = veiled(), { atmos, uPixel, uCamVel } = kit, s = spawned(0.9, 0.25, kit);
    const vG = varying(vec3(0), 'vGrain');
    mat.positionNode = Fn(() => {
      const p = s.flight(s.t).toVar(), before = s.flight(s.t.sub(0.006) as unknown as F).add(uCamVel.mul(0.006)).toVar(); // streaks follow the speed the camera sees
      const floorY = s.ground(p as unknown as V3).add(0.015), landed = p.y.lessThan(floorY).toVar();
      p.y.assign(max(p.y, floorY)); before.assign(select(landed, p.add(uCamVel.mul(0.002)), before));
      const dist = p.sub(cameraPosition).length().toVar(), look = p.sub(cameraPosition).div(dist).toVar();
      const least = dist.mul(uPixel), size = s.size.x.clamp(least, dist.mul(0.0032).add(0.002)).toVar(); // never thinner than about a pixel, faded instead
      const move = p.sub(before).toVar(); move.subAssign(look.mul(dot(move, look)));
      const len = length(move).toVar(), side = select(len.greaterThan(1e-4), move.div(max(len, 1e-4)), normalize(cross(look, vec3(0, 1, 0)))).toVar();
      const alpha = s.alpha.mul(min(s.size.x.div(least), 1)).mul(smoothstep(0.6, 2.2, dist)).mul(s.age.mul(s.age).oneMinus());
      const live = select(s.age.greaterThanEqual(0).and(s.age.lessThan(1)), 1, 0), corner = positionGeometry.xy;
      vG.assign(vec3(corner, alpha));
      return p.add(side.mul(corner.x).mul(size.add(min(len, 0.16).mul(0.5))).add(cross(look, side).mul(corner.y).mul(size)).mul(live));
    })();
    const seed = varying(s.seed, 'vGrainSeed'), lit = varying(s.lit, 'vGrainLit'), glint = sin(atmos.uTime.mul(23).add(seed.mul(400))).mul(0.5).add(0.5).pow(12);
    const sun = fract(seed.mul(31)).mul(0.8).add(0.15).add(glint.mul(1.3)).mul(lit) as unknown as F;
    mat.colorNode = vec4(powder(atmos, sun, float(1) as unknown as F), smoothstep(1, 0.4, vG.xy.dot(vG.xy)).mul(vG.z));
    mat.mrtNode = still;
    return mat;
  },

  /** Spindrift: long veils lying on the snow, sliding downwind. */
  veil(kit) {
    const mat = veiled(), s = spawned(1, 0, kit), vV = varying(vec4(0), 'vVeil');
    mat.positionNode = Fn(() => {
      const d = normalize(s.speed.xz.add(vec2(1e-4, 0))), corner = positionGeometry.xy;
      const live = select(s.age.greaterThanEqual(0).and(s.age.lessThan(1)), 1, 0);
      const o = d.mul(corner.x).mul(s.size.x).add(vec2(d.y.negate(), d.x).mul(corner.y).mul(s.size.y)).mul(live);
      const p = s.from.add(s.speed.mul(s.t)).add(vec3(o.x, 0, o.y)).toVar();
      vV.assign(vec4(corner, s.seed, s.alpha.mul(sin(s.age.clamp(0, 1).mul(Math.PI))).mul(smoothstep(3, 9, p.sub(cameraPosition).length()))));
      return vec3(p.x, s.ground(p as unknown as V3).add(0.12), p.z);
    })();
    const e = vV.xy, flow = kit.atmos.uTime.mul(0.12);
    const q = vec3(e.x.mul(0.35).sub(flow), e.y.mul(0.22).add(sin(e.x.mul(2).add(vV.z.mul(50))).mul(0.05)), vV.z.mul(7).add(flow.mul(0.4)));
    const smoke = texture3D(kit.noise, q).g.mul(0.6).add(texture3D(kit.noise, q.mul(vec3(1.7, 3.1, 1))).r.mul(0.4));
    const edge = e.x.mul(e.x).oneMinus().mul(e.y.mul(e.y).oneMinus());
    mat.colorNode = vec4(powder(kit.atmos, float(0.6) as unknown as F, float(1) as unknown as F), smoothstep(0.42, 0.78, smoke).mul(edge).mul(vV.w));
    mat.mrtNode = still;
    return mat;
  },

  /** A lens catching a bright spark: soft core, faint cross. Gravity carries the tint instead: 0 gold, 1 ice. */
  glint(kit) {
    const mat = veiled(), s = spawned(0.5, 0, kit), vS = varying(vec4(0), 'vGlint');
    mat.positionNode = Fn(() => {
      const drag = exp(s.t.mul(-0.5)).oneMinus().div(0.5), p = s.from.add(s.speed.mul(drag)).sub(vec3(0, s.t.mul(s.t).mul(2.2), 0));
      const twinkle = sin(kit.atmos.uTime.mul(31).add(s.seed.mul(60))).mul(0.35).add(0.65), corner = positionGeometry.xy;
      const live = select(s.age.greaterThanEqual(0).and(s.age.lessThan(1)), s.age.oneMinus().mul(smoothstep(0, 0.08, s.age)).mul(twinkle), 0).mul(s.size.x);
      vS.assign(vec4(corner, s.gravity, s.alpha));
      return p.add(eye(0).mul(corner.x).add(eye(1).mul(corner.y)).mul(live));
    })();
    const q = vS.xy.abs(), core = exp(vS.xy.dot(vS.xy).mul(-30)), cross4 = max(q.x.add(q.y).add(q.x.mul(q.y).mul(30)).oneMinus(), 0).pow(2);
    const tint = mix(vec3(1, 0.5, 0.08), vec3(0.45, 0.75, 1), vS.z);
    mat.colorNode = vec4(mix(tint.mul(1.6), vec3(3), core), core.add(cross4.mul(0.55)).clamp(0, 1).mul(vS.w));
    mat.mrtNode = still;
    return mat;
  },
};

/** The sixteen numbers written at birth, and the flight worked out from them, so a particle then costs the CPU nothing. */
function spawned(drag: number, wind: number, { atmos }: Kit) {
  const a0 = attribute<'vec4'>('a0', 'vec4'), a1 = attribute<'vec4'>('a1', 'vec4'), a2 = attribute<'vec4'>('a2', 'vec4'), a3 = attribute<'vec4'>('a3', 'vec4'); // pos+birth, vel+life, size0 size1 (eighths of sunlight + seed) alpha, ground y gx gz + gravity
  const t = atmos.uTime.sub(a0.w) as unknown as F, w = atmos.uWind.mul(wind);
  return {
    t, age: t.div(a1.w) as unknown as F, from: a0.xyz as unknown as V3, speed: a1.xyz as unknown as V3, size: a2.xy as unknown as V2, seed: a2.z.fract() as unknown as F, lit: a2.z.floor().div(8) as unknown as F, alpha: a2.w as unknown as F, gravity: a3.w as unknown as F,
    ground: (p: V3) => a3.x.add(dot(a3.yz, p.xz.sub(a0.xz))) as unknown as F,
    flight(at: F): V3 {
      const e = exp(at.mul(-drag)).oneMinus().div(drag);
      return a0.xyz.add(w.mul(at)).add(a1.xyz.sub(w).mul(e)).sub(vec3(0, a3.w.div(drag).mul(at.sub(e)), 0)) as unknown as V3;
    },
  };
}

/**
 * A pool of snow particles drawn in one call. Slots are reused in a ring, newest first in draw order:
 * the newest are at the skier, furthest from a camera that follows, so they blend back to front without sorting.
 */
export class Swarm {
  readonly mesh: THREE.Mesh<THREE.InstancedBufferGeometry, MeshBasicNodeMaterial>;
  private data: Float32Array;
  private buffer: THREE.InstancedInterleavedBuffer;
  private head: number;
  private written = 0;
  private ranges = [{ start: 0, count: 0 }, { start: 0, count: 0 }];

  constructor(look: Look, readonly capacity: number, kit: Kit) {
    this.data = new Float32Array(capacity * STRIDE);
    for (let i = 0; i < capacity; i++) { this.data[i * STRIDE + 3] = -1e5; this.data[i * STRIDE + 7] = 1; }
    this.buffer = new THREE.InstancedInterleavedBuffer(this.data, STRIDE);
    this.buffer.setUsage(THREE.DynamicDrawUsage);
    this.head = capacity;
    const g = quad();
    for (let i = 0; i < 4; i++) g.setAttribute(`a${i}`, new THREE.InterleavedBufferAttribute(this.buffer, 4, i * 4));
    g.instanceCount = capacity;
    this.mesh = new THREE.Mesh(g, LOOKS[look](kit));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = ORDER[look];
  }

  spawn(x: number, y: number, z: number, vx: number, vy: number, vz: number, birth: number, life: number, size0: number, size1: number, alpha: number, gravity: number, g: Ground): void {
    this.head = (this.head || this.capacity) - 1;
    this.written = Math.min(this.capacity, this.written + 1);
    const d = this.data, i = this.head * STRIDE;
    d[i] = x; d[i + 1] = y; d[i + 2] = z; d[i + 3] = birth;
    d[i + 4] = vx; d[i + 5] = vy; d[i + 6] = vz; d[i + 7] = life;
    d[i + 8] = size0; d[i + 9] = size1; d[i + 10] = Math.random() * 0.999 + Math.round(g.lit * 8); d[i + 11] = alpha;
    d[i + 12] = g.height(x, z); d[i + 13] = g.gx; d[i + 14] = g.gz; d[i + 15] = gravity;
  }

  /** Sends only this frame's new particles to the GPU. */
  flush(): void {
    if (!this.written) return;
    const [a, b] = this.ranges, end = this.head + this.written, list = this.buffer.updateRanges;
    list.length = 0;
    a.start = this.head * STRIDE; a.count = (Math.min(end, this.capacity) - this.head) * STRIDE;
    list.push(a);
    if (end > this.capacity) { b.start = 0; b.count = (end - this.capacity) * STRIDE; list.push(b); }
    this.buffer.needsUpdate = true;
    this.written = 0;
  }

  dispose(): void { this.mesh.removeFromParent(); this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}
