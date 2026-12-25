import type { Obstacle, SkierState } from '../contracts';
import { clamp, lerp } from '../core/math';
import type { Terrain } from './terrain';

/** Particle order. Render code reads positions by these names. */
export const JOINTS = ['pelvis', 'chest', 'head', 'shoulderL', 'shoulderR', 'elbowL', 'elbowR', 'handL', 'handR', 'hipL', 'hipR', 'kneeL', 'kneeR', 'footL', 'footR'] as const;
export type Joint = (typeof JOINTS)[number];
/** Rest pose in skier space: +x right, +y up, -z forward, metres. Same numbers as tools/blender/skier_shapes.py, `foot` is the ankle. */
export const REST: Record<Joint, [number, number, number]> = {
  pelvis: [0, 0.995, 0.05], chest: [0, 1.27, 0.02], head: [0, 1.635, -0.02],
  shoulderL: [-0.19, 1.43, 0.01], shoulderR: [0.19, 1.43, 0.01], elbowL: [-0.35, 1.205, -0.05], elbowR: [0.35, 1.205, -0.05],
  handL: [-0.425, 1.045, -0.25], handR: [0.425, 1.045, -0.25], hipL: [-0.095, 0.975, 0.055], hipR: [0.095, 0.975, 0.055],
  kneeL: [-0.13, 0.555, -0.07], kneeR: [0.13, 0.555, -0.07], footL: [-0.13, 0.15, 0.04], footR: [0.13, 0.15, 0.04],
};
const N = JOINTS.length;
const at = (j: Joint) => JOINTS.indexOf(j) * 3;
const RADIUS: Record<Joint, number> = {
  pelvis: 0.14, chest: 0.14, head: 0.13, shoulderL: 0.09, shoulderR: 0.09, elbowL: 0.07, elbowR: 0.07, handL: 0.06, handR: 0.06,
  hipL: 0.11, hipR: 0.11, kneeL: 0.08, kneeR: 0.08, footL: 0.11, footR: 0.11,
};
/** Inverse mass: the trunk leads, the limbs follow. */
const LIGHT: Record<Joint, number> = {
  pelvis: 0.45, chest: 0.45, head: 0.9, shoulderL: 0.7, shoulderR: 0.7, elbowL: 1.2, elbowR: 1.2, handL: 1.5, handR: 1.5,
  hipL: 0.6, hipR: 0.6, kneeL: 0.9, kneeR: 0.9, footL: 1, footR: 1,
};
/** Bones. These never stretch. */
export const BONES: [Joint, Joint][] = [
  ['pelvis', 'chest'], ['chest', 'head'], ['pelvis', 'hipL'], ['pelvis', 'hipR'], ['hipL', 'hipR'],
  ['chest', 'shoulderL'], ['chest', 'shoulderR'], ['shoulderL', 'shoulderR'],
  ['shoulderL', 'elbowL'], ['shoulderR', 'elbowR'], ['elbowL', 'handL'], ['elbowR', 'handR'],
  ['hipL', 'kneeL'], ['hipR', 'kneeR'], ['kneeL', 'footL'], ['kneeR', 'footR'],
];
/**
 * Allowed distance range between joints: how far the body folds, arches and twists. Knee to chest and knee to shoulder are what stop
 * the trunk from lying down on the thighs (hips open to about 85 degrees), head to hip stops the spine from curling up.
 */
const RANGES: [Joint, Joint, number, number][] = [
  ['hipL', 'footL', 0.42, 9], ['hipR', 'footR', 0.42, 9], ['shoulderL', 'handL', 0.24, 9], ['shoulderR', 'handR', 0.24, 9],
  ['head', 'pelvis', 0.6, 9], ['head', 'hipL', 0.6, 9], ['head', 'hipR', 0.6, 9], ['head', 'shoulderL', 0.24, 0.32], ['head', 'shoulderR', 0.24, 0.32],
  ['hipL', 'shoulderL', 0.42, 0.53], ['hipR', 'shoulderR', 0.42, 0.53], ['hipL', 'shoulderR', 0.49, 0.62], ['hipR', 'shoulderL', 0.49, 0.62],
  ['pelvis', 'shoulderL', 0.43, 0.53], ['pelvis', 'shoulderR', 0.43, 0.53], ['chest', 'hipL', 0.27, 0.35], ['chest', 'hipR', 0.27, 0.35],
  ['kneeL', 'chest', 0.5, 9], ['kneeR', 'chest', 0.5, 9], ['kneeL', 'shoulderL', 0.57, 9], ['kneeR', 'shoulderR', 0.57, 9],
  ['kneeL', 'kneeR', 0.17, 0.7], ['footL', 'footR', 0.2, 1.0], ['footL', 'chest', 0.55, 9], ['footR', 'chest', 0.55, 9],
  ['elbowL', 'chest', 0.27, 9], ['elbowR', 'chest', 0.27, 9], ['handL', 'pelvis', 0.24, 9], ['handR', 'pelvis', 0.24, 9], ['handL', 'head', 0.2, 9], ['handR', 'head', 0.2, 9],
];
const LIMP = 0.45; // seconds for a tuck to unfold to those limits, so the start is not a spring
const THIGH = 0.44, SHIN = 0.42;
const G = 9.81;
const ITERATIONS = 20;
const SETTLE = 8; // last passes skip collision, so bones end at their true length
const SINK = 0.035; // loose snow gives this much under a body
const GRIP = 0.6; // snow friction, enough to stop on every piste grade
const PLOUGH = 1.9; // 1/s, a body ploughs snow while it moves
const HIPS = 0.95; // flips turn about this height
const MAX_NEAR = 12;

/** Verlet body: particles held together by distance constraints, bent only the way people bend, and thrown at the snow. */
export class Ragdoll {
  readonly pos = new Float64Array(N * 3);
  private prev = new Float64Array(N * 3);
  private near: Obstacle[] = [];
  private floor = new Float64Array(N);
  private radius = JOINTS.map((j) => RADIUS[j]);
  private light = JOINTS.map((j) => LIGHT[j]);
  private links = [
    ...RANGES.map(([a, b, min, max]) => ({ a: at(a), b: at(b), min, max, from: min })),
    ...BONES.map(([a, b]) => { const p = REST[a], q = REST[b], len = Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]); return { a: at(a), b: at(b), min: len, max: len, from: len }; }),
  ];
  private hinges = [
    { a: at('hipL'), m: at('kneeL'), b: at('footL'), dir: 1 }, { a: at('hipR'), m: at('kneeR'), b: at('footR'), dir: 1 },
    { a: at('shoulderL'), m: at('elbowL'), b: at('handL'), dir: -1 }, { a: at('shoulderR'), m: at('elbowR'), b: at('handR'), dir: -1 },
  ];
  private fwd = [0, 0, -1];
  private time = 0;

  /** Take over from the skier in the shape it was in, carrying its velocity plus a tumble. */
  start(k: SkierState, dt: number, tumble: number): void {
    const { pos, prev } = this;
    // Sit into the stance: hips drop, knees go forward, trunk folds over them.
    const low = clamp(Math.max(k.crouch, k.tuck * 0.9), 0, 1);
    const hipY = lerp(0.9, 0.71, low), hipZ = lerp(0.12, 0.2, low), fold = lerp(0.35, 0.95, low), cf = Math.cos(fold), sf = Math.sin(fold);
    const [, footY, footZ] = REST.footR;
    const dy = hipY - footY, dz = hipZ - footZ, d = Math.hypot(dy, dz);
    const along = (THIGH * THIGH - SHIN * SHIN + d * d) / (2 * d), out = Math.sqrt(Math.max(0, THIGH * THIGH - along * along - 0.035 * 0.035));
    const kneeY = hipY - (dy / d) * along - (dz / d) * out, kneeZ = hipZ - (dz / d) * along - (dy / d) * out;
    const cl = Math.cos(k.lean), sl = Math.sin(k.lean), cp = Math.cos(k.flip), sp = Math.sin(k.flip), cy = Math.cos(k.yaw), sy = Math.sin(k.yaw);
    // Slope frame: up is the ground normal, forward is the heading laid onto the slope.
    let fx = sy, fz = -cy, fy = -(fx * k.nx + fz * k.nz) / k.ny;
    const fl = Math.hypot(fx, fy, fz);
    fx /= fl; fy /= fl; fz /= fl;
    const rx = fy * k.nz - fz * k.ny, ry = fz * k.nx - fx * k.nz, rz = fx * k.ny - fy * k.nx;
    JOINTS.forEach((j, i) => {
      let [x, y, z] = REST[j];
      if (j.startsWith('knee')) { y = kneeY; z = kneeZ; }
      else if (!j.startsWith('foot')) {
        const ty = y - REST.hipR[1], tz = z - REST.hipR[2];
        const bend = j.startsWith('hip') ? 0 : 1;
        y = hipY + (bend ? ty * cf + tz * sf : ty); z = hipZ + (bend ? tz * cf - ty * sf : tz);
      }
      [x, y] = [x * cl + y * sl, y * cl - x * sl]; // lean into the turn
      const hy = y - HIPS;
      [y, z] = [HIPS + hy * cp - z * sp, hy * sp + z * cp];
      const o = i * 3;
      const wx = rx * x + k.nx * y - fx * z, wy = ry * x + k.ny * y - fy * z, wz = rz * x + k.nz * y - fz * z;
      pos[o] = k.x + wx; pos[o + 1] = k.y + wy; pos[o + 2] = k.z + wz;
      const over = (wy - 0.8) * tumble; // head goes over the skis
      prev[o] = pos[o] - (k.vx * (1 + over * 0.2) + wz * tumble * 0.7) * dt;
      prev[o + 1] = pos[o + 1] - (Math.max(k.vy, -4) + 1.4 + over + wx * tumble * 0.5) * dt;
      prev[o + 2] = pos[o + 2] - (k.vz * (1 + over * 0.2) - wx * tumble * 0.7) * dt;
    });
    this.loosen();
  }

  /** Links start no tighter than the pose they were given. */
  private loosen(): void {
    const { pos } = this;
    this.time = 0;
    for (const l of this.links) if (l.min < l.max) l.from = Math.min(l.min, Math.hypot(pos[l.b] - pos[l.a], pos[l.b + 1] - pos[l.a + 1], pos[l.b + 2] - pos[l.a + 2]));
  }

  /** `obstacles` near the body are optional: trees and rocks it should bounce off. */
  step(dt: number, terrain: Terrain, obstacles?: Iterable<Obstacle>): void {
    const { pos, prev, near } = this;
    near.length = 0;
    this.time += dt;
    if (obstacles) for (const o of obstacles) if (o.kind !== 'snowbank' && near.length < MAX_NEAR) near.push(o);
    for (let o = 0; o < pos.length; o += 3) {
      for (let a = 0; a < 3; a++) {
        const v = (pos[o + a] - prev[o + a]) * 0.9992;
        prev[o + a] = pos[o + a];
        pos[o + a] += v - (a === 1 ? G * dt * dt : 0);
      }
    }
    // One height sample per joint per step: the solver only moves them millimetres sideways.
    for (let i = 0; i < N; i++) this.floor[i] = terrain.height(pos[i * 3], pos[i * 3 + 2]) + this.radius[i] - SINK;
    for (let it = 0; it < ITERATIONS; it++) {
      this.bend();
      if (it < ITERATIONS - SETTLE) this.collide();
      this.hold();
    }
    this.drag(dt);
  }

  private hold(): void {
    const { pos, light } = this, limp = Math.min(1, this.time / LIMP);
    for (const l of this.links) {
      const { a, b } = l;
      const dx = pos[b] - pos[a], dy = pos[b + 1] - pos[a + 1], dz = pos[b + 2] - pos[a + 2];
      const d = Math.hypot(dx, dy, dz) || 1e-6, want = clamp(d, l.from + (l.min - l.from) * limp, l.max);
      if (want === d) continue;
      const wa = light[a / 3], wb = light[b / 3], f = (d - want) / d / (wa + wb);
      pos[a] += dx * f * wa; pos[a + 1] += dy * f * wa; pos[a + 2] += dz * f * wa;
      pos[b] -= dx * f * wb; pos[b + 1] -= dy * f * wb; pos[b + 2] -= dz * f * wb;
    }
  }

  /** Knees stay in front of the hip-ankle line, elbows behind the shoulder-hand line. */
  private bend(): void {
    const { pos, fwd } = this;
    for (const h of this.hinges) {
      this.facing(h.dir > 0 ? at('hipL') : at('shoulderL'), h.dir > 0 ? at('hipR') : at('shoulderR'));
      const { a, m, b } = h;
      let ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2];
      const ul = Math.hypot(ux, uy, uz) || 1e-6;
      ux /= ul; uy /= ul; uz /= ul;
      // Forward, square to the limb. When the limb itself points forward there is no wrong side to be on.
      const along = fwd[0] * ux + fwd[1] * uy + fwd[2] * uz;
      let nx = (fwd[0] - ux * along) * h.dir, ny = (fwd[1] - uy * along) * h.dir, nz = (fwd[2] - uz * along) * h.dir;
      const nl = Math.hypot(nx, ny, nz);
      if (nl < 0.35) continue;
      nx /= nl; ny /= nl; nz /= nl;
      const off = (pos[m] - pos[a]) * nx + (pos[m + 1] - pos[a + 1]) * ny + (pos[m + 2] - pos[a + 2]) * nz;
      const push = Math.min(0.02, 0.015 - off);
      if (push <= 0) continue;
      pos[m] += nx * push; pos[m + 1] += ny * push; pos[m + 2] += nz * push;
      for (const e of [a, b]) { pos[e] -= nx * push * 0.5; pos[e + 1] -= ny * push * 0.5; pos[e + 2] -= nz * push * 0.5; }
    }
  }

  /** Which way the body faces: up the spine crossed with left-to-right. */
  private facing(l: number, r: number): void {
    const { pos, fwd } = this, p = at('pelvis'), c = at('chest');
    const ux = pos[c] - pos[p], uy = pos[c + 1] - pos[p + 1], uz = pos[c + 2] - pos[p + 2];
    const rx = pos[r] - pos[l], ry = pos[r + 1] - pos[l + 1], rz = pos[r + 2] - pos[l + 2];
    const x = uy * rz - uz * ry, y = uz * rx - ux * rz, z = ux * ry - uy * rx, len = Math.hypot(x, y, z) || 1e-6;
    fwd[0] = x / len; fwd[1] = y / len; fwd[2] = z / len;
  }

  private collide(): void {
    const { pos, prev, near, floor } = this;
    for (let i = 0; i < N; i++) {
      const o = i * 3, r = this.radius[i];
      for (const t of near) {
        const dx = pos[o] - t.x, dz = pos[o + 2] - t.z, d = Math.hypot(dx, dz) || 1e-6, min = t.r + r;
        if (d >= min || pos[o + 1] > t.y + t.h) continue;
        // Take the joint out of the trunk and leave it a small bounce. Without touching `prev`, deep overlap would read as speed.
        const ux = dx / d, uz = dz / d, push = min - d, into = (pos[o] - prev[o]) * ux + (pos[o + 2] - prev[o + 2]) * uz;
        const undo = push + (into < 0 ? into * 1.2 : 0);
        pos[o] += ux * push; pos[o + 2] += uz * push;
        prev[o] += ux * undo; prev[o + 2] += uz * undo;
      }
      if (pos[o + 1] < floor[i]) pos[o + 1] = floor[i];
    }
  }

  private drag(dt: number): void {
    const { pos, prev, floor } = this;
    for (let i = 0; i < N; i++) {
      const o = i * 3;
      if (pos[o + 1] > floor[i] + 0.008) continue;
      const vx = pos[o] - prev[o], vy = pos[o + 1] - prev[o + 1], vz = pos[o + 2] - prev[o + 2], v = Math.hypot(vx, vy, vz);
      if (v < 1e-9) continue;
      const keep = Math.max(0, 1 - PLOUGH * dt - (GRIP * G * dt * dt) / v);
      prev[o] = pos[o] - vx * keep; prev[o + 1] = pos[o + 1] - vy * keep; prev[o + 2] = pos[o + 2] - vz * keep;
    }
  }

  get(j: Joint, out: { x: number; y: number; z: number }): void {
    const o = at(j);
    out.x = this.pos[o]; out.y = this.pos[o + 1]; out.z = this.pos[o + 2];
  }
}
