import * as THREE from 'three';
import type { FrameCtx, LocationDef, Obstacle } from '../../contracts';
import { clamp, hash, lerp, noise2, smoothstep } from '../../core/math';
import type { Terrain } from '../../sim/terrain';
import { FAR_BACK, FAR_LEN, NEAR_SIZE, STRIDE, TAPER } from './tracks';

export const BLOCK = 64; // metres of hill whose old tracks share one buffer
const GAP = 0.8; // metres between nodes
const CAP = 5000; // nodes in a block
const BUDGET_MS = 1;

export interface Mark { u: number; skid: number; press: number }

/** How many people have skied each place since it was last groomed or snowed in. Rusutsu is late in the day. */
export const visitors = ({ density, terrain: { groom }, weather }: LocationDef) =>
  Math.round(22 * density.npc + (groom > 0 ? 90 * (1 - groom) * (1 - 2 * weather.snow) : 0));

/**
 * Where visitor j passed at s, or null between two of their runs. A pure function, so any stretch of the endless hill can be
 * drawn at any time and never repeats: each run has its own line, turn size and habit of skidding.
 */
export function mark(terrain: Terrain, j: number, s: number, out: Mark): Mark | null {
  const { seed } = terrain, r = (n: number) => hash(j, k, seed + n);
  const len = lerp(90, 260, hash(j, 0, seed + 500)), at = s / len + hash(j, 1, seed + 500), k = Math.floor(at), t = (at - k) * len;
  const style = r(501), braking = style > 0.86, straight = style > 0.68 && !braking;
  const from = braking ? len * 0.8 * r(502) : 0, to = braking ? from + lerp(5, 14, r(503)) : len * lerp(0.6, 0.97, r(503)); // a skid mark is short
  if (t < from || t > to) return null;
  const wave = lerp(16, 62, r(504) ** 1.5), amp = straight ? 0.4 : braking ? 1 : wave * lerp(0.05, 0.12, r(505)) * (0.75 + 0.35 * noise2(s / 45, j, seed + 9));
  const ph = (t / wave) * Math.PI * 2 + r(506) * 6.28 + 0.9 * noise2(s / 38, j, seed + 8), hw = terrain.halfWidth(s);
  // Most people keep to the middle, so that is where the ribs go first.
  const lane = (r(507) + r(508) - 1) * hw * 1.05 + noise2(s / 70, j, seed + 7) * 2.5;
  const steep = smoothstep(1.05, 1.5, (terrain.profile(s - 3) - terrain.profile(s + 3)) / (6 * terrain.loc.terrain.grade));
  out.u = (hw + 1) * Math.tanh((lane + amp * Math.sin(ph)) / (hw + 1)); // turns back before the edge, without a corner
  out.skid = braking ? lerp(0.45, 0.8, r(509)) : clamp(Math.abs(Math.sin(ph)) ** 3 * (straight ? 0.05 : lerp(-0.1, 0.5, r(509)) + 0.35 * steep), 0, 0.8);
  out.press = lerp(-1.05, -0.45, r(510)); // old and half filled in again
  return out;
}

interface Block { index: number; next: number; count: number; data: Float32Array; views: THREE.InstancedInterleavedBuffer[]; geo: THREE.InstancedBufferGeometry; meshes: THREE.Mesh[] }

/** Tracks of everyone who skied here before, in blocks along the hill, drawn into both track maps. */
export class Visitors {
  private blocks: Block[];
  private count: number;
  private a: Mark = { u: 0, skid: 0, press: 0 };
  private b: Mark = { u: 0, skid: 0, press: 0 };

  constructor(ctx: FrameCtx, corners: THREE.InstancedBufferGeometry, mats: THREE.Material[], scenes: THREE.Scene[]) {
    this.count = visitors(ctx.loc);
    this.blocks = Array.from({ length: Math.ceil(FAR_LEN / BLOCK) + 1 }, () => {
      const data = new Float32Array((CAP + 1) * STRIDE), views = [data, data.subarray(STRIDE)].map((d) => new THREE.InstancedInterleavedBuffer(d, STRIDE, 1).setUsage(THREE.DynamicDrawUsage));
      const geo = new THREE.InstancedBufferGeometry();
      geo.setAttribute('position', corners.attributes.position); geo.setIndex(corners.index);
      views.forEach((v, i) => { for (let k = 0; k < 3; k++) geo.setAttribute(`${'ab'[i]}${k}`, new THREE.InterleavedBufferAttribute(v, 4, k * 4)); });
      geo.instanceCount = 0;
      const meshes = mats.map((m, i) => { const mesh = new THREE.Mesh(geo, m); mesh.frustumCulled = false; mesh.visible = false; scenes[i].add(mesh); return mesh; });
      return { index: NaN, next: 0, count: 0, data, views, geo, meshes };
    });
  }

  /** True when a block was finished, so the long map needs a redraw. */
  update(c: FrameCtx): boolean {
    const s = -c.camera.position.z, first = Math.floor((s - FAR_BACK) / BLOCK), here = Math.floor(s / BLOCK), n = this.blocks.length;
    let done = false;
    const jumped = !this.blocks.some((b) => b.index === here), until = jumped ? Infinity : performance.now() + BUDGET_MS;
    for (let d = 0; d < n; d++) {
      const i = here + (d % 2 ? (d + 1) / 2 : -d / 2); // nearest first
      const want = i < first ? i + n : i >= first + n ? i - n : i, b = this.blocks[((want % n) + n) % n];
      if (b.index !== want) { b.index = want; b.next = b.count = 0; b.meshes.forEach((m) => { m.visible = false; }); }
      while (b.next < this.count && performance.now() < until) {
        this.trace(c, b, b.next++);
        if (b.next === this.count) { this.finish(b); done = true; }
      }
      if (performance.now() >= until) break;
    }
    const reach = NEAR_SIZE / 2 + 8;
    for (const b of this.blocks) b.meshes[0].visible = b.meshes[1].visible && (b.index + 1) * BLOCK > s - reach && b.index * BLOCK < s + reach;
    return done;
  }

  private finish(b: Block): void {
    b.data.fill(0, b.count * STRIDE, (b.count + 1) * STRIDE);
    b.geo.instanceCount = Math.max(0, b.count - 1);
    for (const v of b.views) { v.clearUpdateRanges(); v.addUpdateRange(0, b.count * STRIDE); v.needsUpdate = true; }
    b.meshes[1].visible = b.count > 1;
  }

  private trace({ terrain, sim }: FrameCtx, b: Block, j: number): void {
    const s0 = b.index * BLOCK, D = b.data, near: { o: Obstacle; u: number; side: number }[] = [];
    for (let i = b.index - 1; i <= b.index + 1; i++) for (const o of sim.chunks.get(i)?.obstacles ?? []) {
      if (terrain.offPiste(o.x, -o.z) >= 1) continue;
      const u = o.x - terrain.center(-o.z), at = mark(terrain, j, -o.z, this.b);
      if (at) near.push({ o, u, side: at.u < u ? -1 : 1 }); // one side for the whole bend, or the track would jump across
    }
    const kickers = terrain.kickersIn(s0 - 12, s0 + BLOCK + 12);
    const line = (s: number): Mark | null => {
      const m = mark(terrain, j, s, this.a);
      if (!m) return null;
      // Nobody skis through a tree: bend around it.
      for (const { o, u, side } of near) {
        const ds = s + o.z, short = o.r + 1.3 - (m.u - u) * side;
        if (Math.abs(ds) < 18 && short > 0) m.u += side * short * Math.exp(-ds * ds / 40);
      }
      return m;
    };
    for (let q = 0; q <= Math.ceil(BLOCK / GAP) && b.count < CAP; q++) {
      const s = s0 + Math.min(BLOCK, q * GAP), ahead = line(s + GAP)?.u, behind = line(s - GAP)?.u, m = line(s);
      if (!m) continue;
      // Everyone brakes before a kicker and after its landing, which chops the snow up.
      for (const k of kickers) if (Math.abs(terrain.center(s) + m.u - k.x) < k.w + 2) m.skid = Math.max(m.skid, 0.55 * smoothstep(12, 3, Math.max(k.s - k.len - s, s - k.s)) * hash(j, k.s, 3));
      const cs = terrain.center(s + 0.5) - terrain.center(s - 0.5), du = ((ahead ?? m.u) - (behind ?? m.u)) / (ahead === undefined || behind === undefined ? GAP : 2 * GAP);
      const dx = du + cs, l = Math.hypot(dx, 1), o = b.count++ * STRIDE, x = terrain.center(s) + m.u, end = ahead === undefined || behind === undefined;
      D[o] = x; D[o + 1] = -s; D[o + 2] = m.u; D[o + 3] = j + 1; // nodes more than 5 m apart are never joined, so two runs of one visitor stay separate
      D[o + 4] = 1 / l; D[o + 5] = dx / l; D[o + 6] = terrain.powder(x, -s); D[o + 7] = m.skid;
      D[o + 8] = clamp(du, -0.4, 0.4); D[o + 9] = 0; D[o + 10] = end ? TAPER : m.press; D[o + 11] = cs;
    }
  }

  dispose(): void { for (const b of this.blocks) b.geo.dispose(); }
}
