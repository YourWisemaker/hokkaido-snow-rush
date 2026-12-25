import * as THREE from 'three';
import type { SkierState } from '../../contracts';
import { clamp, damp, lerp, smoothstep, wrapAngle } from '../../core/math';
import { JOINTS, REST } from '../../sim/ragdoll';
import type { Terrain } from '../../sim/terrain';
import { basis, HAND_BIND, LEN, NECK_AT, reach, SIDES, TURNS, type Shape } from './rig';

const V3 = THREE.Vector3, Q4 = THREE.Quaternion;
const UP = new V3(0, 1, 0), RIGHT = new V3(1, 0, 0);
const rest = (n: keyof typeof REST) => new V3(...REST[n]);
const PELVIS = rest('pelvis'), HIP = { L: rest('hipL').sub(PELVIS), R: rest('hipR').sub(PELVIS) };
const CHEST = rest('chest').sub(PELVIS), CHEST_AT = rest('chest');
const SHOULDER = { L: rest('shoulderL').sub(CHEST_AT), R: rest('shoulderR').sub(CHEST_AT) };
const NECK = NECK_AT.clone().sub(CHEST_AT), HEAD = rest('head').sub(NECK_AT);
const ANKLE = REST.footR[1]; // above the ski base
const POLE = 1.03;
const FLIP_AT = new V3(0, 0.95, 0);

/**
 * One stance as plain numbers. A stance is chosen fresh every frame and each number then chases its target on a critically
 * damped spring, so no change of mode can snap. Pitch + is forward, roll and yaw + are right, `out`/`fwd` are hand offsets from the chest.
 */
const STAND = {
  lean: 0, height: 0.915, back: 0.15, lift: 0, pelvisPitch: 0.25, pelvisRoll: 0, pelvisYaw: 0, chestPitch: 0.45, chestRoll: 0, chestYaw: 0,
  headPitch: 0.1, headYaw: 0, headRoll: 0, elbowOut: 0.7, grab: 0,
  outL: 0.38, upL: -0.13, fwdL: 0.38, trailL: 0.95, splayL: 0.25,
  outR: 0.38, upR: -0.13, fwdR: 0.38, trailR: 0.95, splayR: 0.25,
  footXL: 0.13, footZL: 0, toeL: 0, edgeL: 0, tipL: 0, footXR: 0.13, footZR: 0, toeR: 0, edgeR: 0, tipR: 0,
};
type Stance = typeof STAND;
type Key = keyof Stance;
const KEYS = Object.keys(STAND) as Key[];
const QUICK = new Set<Key>(['trailL', 'trailR', 'upL', 'upR', 'fwdL', 'fwdR', 'edgeL', 'edgeR', 'toeL', 'toeR', 'tipL', 'tipR', 'lean', 'lift']);

const e = new THREE.Euler(), q = new Q4(), qr = new Q4(), qf = new Q4(), qu = new Q4(), a = new V3(), b = new V3(), c = new V3(), f = new V3(), n = { x: 0, y: 1, z: 0 };
const turn = (out: THREE.Quaternion, pitch: number, yaw: number, roll: number) => out.setFromEuler(e.set(-pitch, -yaw, -roll, 'ZYX'));

/** Turns the simulation's state into a body: stance, balance, IK. No clips. */
export class Poser {
  readonly root = new Q4(); // slope and heading
  readonly hem = new Q4();
  readonly pom = new Q4();
  readonly dangle = new Q4(); // zip pull, lift pass, strap ends: light things that flap
  half = 0.045; // half the width of a ski: a tipped ski stands on its edge
  private now: Stance = { ...STAND };
  private vel: Stance = Object.fromEntries(KEYS.map((k) => [k, 0])) as Stance;
  private want: Stance = { ...STAND };
  private snow: Stance = { ...STAND };
  private pop = 0; // how hard the last takeoff was, 0..1
  private dt = 0;
  private land = 0; // 0..1 as touchdown nears
  private bed = { L: { y: 0, pitch: 0 }, R: { y: 0, pitch: 0 } }; // how the snow under each ski lifts and tilts it
  private up = new V3(0, 1, 0);
  private ground = 1; // 1 = skis on the snow
  private yaw = 0; private yawOff = 0; private flip = 0; private flipOff = 0;
  private spinRate = 0; private flipRate = 0;
  private wasAir = false;
  private vx = 0; private vy = 0; private vz = 0;
  private squash = 0; private squashV = 0;
  private plant = 9; private plantSide = 1; private lastLean = 0;
  private stroke = 0;
  private clock = 0;
  private swing = [0, 0, 0, 0]; private swingV = [0, 0, 0, 0]; // hem pitch, hem roll, pom pitch, pom roll
  private fresh = true;

  reset(): void { this.fresh = true; }

  update(k: SkierState, terrain: Terrain, dt: number, shape: Shape): void {
    const air = k.mode === 'air';
    this.clock += dt;
    if (this.fresh) { this.yaw = k.yaw; this.flip = k.flip; this.yawOff = this.flipOff = this.spinRate = this.flipRate = this.squash = this.squashV = 0; this.vx = k.vx; this.vy = k.vy; this.vz = k.vz; this.lastLean = k.lean; this.up.set(k.nx, k.ny, k.nz); }
    this.follow(k, air, dt);
    this.balance(k, terrain, air, dt);
    this.standOnSnow(k, dt, air);
    if (air) this.fly(k, terrain);
    this.dt = dt;
    this.chase(dt);
    this.secondary(k, dt);
    this.solve(k, terrain, shape);
    this.fresh = false; this.wasAir = air;
  }

  /** Heading and flip, with the jump the simulation makes on landing carried over as a remainder that fades. */
  private follow(k: SkierState, air: boolean, dt: number): void {
    const dy = k.yaw - this.yaw, df = k.flip - this.flip, landed = this.wasAir && !air;
    if (landed || Math.abs(dy) > 1.2) this.yawOff = wrapAngle(this.yawOff - dy);
    else if (dt > 0) this.spinRate = damp(this.spinRate, air ? dy / dt : 0, 10, dt);
    if (landed || Math.abs(df) > 1.2) this.flipOff = wrapAngle(this.flipOff - df);
    else if (dt > 0) this.flipRate = damp(this.flipRate, air ? df / dt : 0, 12, dt);
    this.yaw = k.yaw; this.flip = k.flip;
    this.yawOff = damp(this.yawOff, 0, 8, dt); this.flipOff = damp(this.flipOff, 0, 8, dt);
  }

  private balance(k: SkierState, terrain: Terrain, air: boolean, dt: number): void {
    if (air) { terrain.normal(k.x, k.z, n); b.set(n.x, n.y, n.z); } else b.set(k.nx, k.ny, k.nz);
    this.up.lerp(b, 1 - Math.exp(-(air ? lerp(2.2, 14, this.land) : 12) * dt)).normalize();
    this.ground = damp(this.ground, air ? 0 : 1, air ? 14 : 20, dt);
    const yaw = this.yaw + this.yawOff;
    a.set(Math.cos(yaw), 0, Math.sin(yaw));
    basis(this.up, a, this.root);
  }

  private standOnSnow(k: SkierState, dt: number, air: boolean): void {
    const w = Object.assign(this.want, STAND), speed = k.speed;
    // Straight up as the skis see it: standing across a slope already means leaning towards the hill.
    a.copy(UP).applyQuaternion(q.copy(this.root).invert());
    const travel = speed > 2 ? wrapAngle(Math.atan2(k.vx, -k.vz) - this.yaw - this.yawOff) : 0;
    const crouch = clamp(k.crouch, 0, 1);
    const push = smoothstep(7.4, 5, speed) * k.tuck, tuck = k.tuck * (1 - push);
    const lean = 1.02 * Math.tanh((k.lean + 0.8 * Math.atan2(a.x, a.y)) * 1.1) * (1 - 0.25 * k.brake), deep = Math.min(1, Math.abs(lean) / 0.85), side = clamp(lean / 0.5, -1, 1);
    const wedge = k.brake * (1 - Math.min(1, Math.abs(k.steer) * 1.6)) * smoothstep(0.5, 3, speed), slide = k.brake * (1 - wedge) + k.skid * 0.4 * (1 - k.brake);
    const loading = k.airTime === -1 ? 1 : 0;
    w.lean = lean;
    w.height = 0.94 - 0.13 * deep * (1 - tuck) - 0.215 * tuck - 0.21 * crouch - 0.07 * wedge - 0.04 * slide - 0.02 * k.powder;
    w.back = 0.15 + 0.05 * deep + 0.07 * tuck + 0.05 * crouch + 0.04 * wedge + 0.03 * k.powder;
    w.chestPitch = 0.5 + 0.66 * tuck + 0.32 * crouch + 0.3 * deep * (1 - tuck) - 0.1 * k.powder * (1 - tuck);
    w.pelvisPitch = w.chestPitch * (0.62 - 0.14 * tuck);
    // Upper body stays quiet and looks down the hill while the skis swing underneath it.
    const facing = clamp(-0.62 * k.yaw + 0.3 * travel, -0.85, 0.85) * (1 - 0.6 * tuck);
    w.chestYaw = facing; w.pelvisYaw = facing * 0.4;
    w.pelvisRoll = lean * 0.6; w.chestRoll = lean * 0.2;
    w.headYaw = clamp(-0.75 * k.yaw + 0.45 * travel, -1, 1) + 0.22 * k.steer; w.headPitch = 0.1 + 0.2 * tuck; w.headRoll = lean * 0.12;
    // Inside ski leads, outside leg carries the load.
    const stance = 0.13 + 0.02 * deep - 0.035 * k.powder - 0.02 * tuck + 0.16 * wedge;
    w.footXL = w.footXR = stance;
    w.footZL = 0.075 * side * deep; w.footZR = -0.075 * side * deep;
    w.toeL = 0.23 * wedge; w.toeR = -0.23 * wedge;
    w.edgeL = lean * 1.06 + 0.3 * wedge; w.edgeR = lean * 1.06 - 0.3 * wedge;
    w.tipL = w.tipR = 0.085 * k.powder;
    for (const s of SIDES) {
      const inside = (s === 'R' ? 1 : -1) * side; // 1 = this hand is on the inside of the turn
      w[`out${s}`] = 0.4 + (0.1 + 0.04 * inside) * deep + 0.08 * slide; w[`up${s}`] = -0.15 + (0.1 * inside - 0.05) * deep; w[`fwd${s}`] = 0.37 + 0.09 * inside * deep;
      w[`trail${s}`] = 1.02 + (0.12 - 0.22 * inside) * deep; w[`splay${s}`] = 0.3 + (0.1 - 0.08 * inside) * deep;
    }
    const both = (p: { out?: number; up?: number; fwd?: number; trail?: number; splay?: number }, t: number) => { for (const s of SIDES) for (const h of ['out', 'up', 'fwd', 'trail', 'splay'] as const) { const to = p[h]; if (to !== undefined) w[`${h}${s}`] = lerp(w[`${h}${s}`], to, t); } };
    both({ out: 0.1, up: -0.03, fwd: 0.45, trail: 1.5, splay: 0.1 }, tuck);
    w.elbowOut = lerp(0.75, 0.1, tuck);
    if (loading) both({ out: 0.34, up: -0.24, fwd: 0.02, trail: 1.2 }, crouch);
    else both({ out: 0.52, up: -0.02, fwd: 0.34 }, crouch * 0.8);
    if (push > 0.02) this.poling(push, dt, both);
    if (!air) this.plantPole(k, tuck + push, dt);
  }

  private fly(k: SkierState, terrain: Terrain): void {
    this.plant = 9;
    if (!this.wasAir) this.pop = smoothstep(0.8, 3.2, k.vx * k.nx + k.vy * k.ny + k.vz * k.nz);
    // A hop over a roller keeps the skiing stance. Only a real jump or real air time opens the body up.
    const real = Math.max(this.pop, smoothstep(0.12, 0.35, k.airTime));
    Object.assign(this.snow, this.want);
    const w = Object.assign(this.want, STAND), speed = k.speed;
    const drop = k.y - terrain.height(k.x, k.z), t = drop / Math.max(1, -(k.vy + 0.4 * speed)); // rough seconds to the snow
    const land = this.land = k.airTime > 0.15 ? smoothstep(0.4, 0.12, t) : 0;
    const rise = smoothstep(0.3, 0.05, k.airTime) * this.pop, spin = clamp(this.spinRate / 4.5, -1, 1), wind = Math.abs(spin) * (1 - land * 0.6);
    const ball = smoothstep(1.2, 4, Math.abs(this.flipRate)) * (1 - land), grab = k.grab * (1 - land), big = smoothstep(0.1, 0.4, k.airTime);
    w.lean = k.lean * 0.5;
    w.height = lerp(lerp(0.955, 0.79, big), 0.955, Math.max(rise, land * 0.85));
    w.height = lerp(lerp(w.height, 0.61, ball), 0.63, grab);
    w.back = 0.13 + 0.05 * big + 0.08 * ball + 0.05 * grab;
    w.lift = (0.935 - w.height) * 0.75;
    w.chestPitch = lerp(lerp(lerp(0.3, 0.55, big), 1.2, ball), 0.95, grab); w.pelvisPitch = w.chestPitch * 0.55;
    w.chestYaw = spin * 0.55; w.pelvisYaw = spin * 0.2; w.headYaw = spin * 0.95; w.chestRoll = 0.42 * grab; w.pelvisRoll = 0.12 * grab;
    w.headPitch = 0.12 + 0.35 * land + 0.25 * grab - (this.flipRate > 0 ? 0.5 : -0.3) * ball;
    w.tipL = w.tipR = 0.16 * rise + 0.1 * big * (1 - land) - 0.05 * ball;
    w.footXL = w.footXR = 0.15 + 0.02 * big; w.footZL = 0.05 * big; w.footZR = -0.05 * big;
    w.toeL = w.toeR = 0.32 * grab; w.edgeL = w.edgeR = -0.3 * grab;
    const float = Math.sin(k.airTime * 7) * 0.03;
    Object.assign(w, { outL: 0.46, outR: 0.46, upL: lerp(-0.02, 0.06, rise) + float, upR: lerp(-0.02, 0.06, rise) - float, fwdL: 0.36, fwdR: 0.36, trailL: 1.25, trailR: 1.25, splayL: 0.35, splayR: 0.35, elbowOut: 0.9 });
    // Wind-up: leading arm opens behind, trailing arm wraps across the chest.
    for (const s of SIDES) {
      const lead = (s === 'R' ? 1 : -1) * spin > 0;
      w[`out${s}`] = lerp(w[`out${s}`], lead ? 0.42 : 0.02, wind); w[`up${s}`] = lerp(w[`up${s}`], lead ? 0.02 : -0.04, wind); w[`fwd${s}`] = lerp(w[`fwd${s}`], lead ? -0.06 : 0.36, wind);
      w[`out${s}`] = lerp(w[`out${s}`], 0.24, ball); w[`up${s}`] = lerp(w[`up${s}`], -0.36, ball); w[`fwd${s}`] = lerp(w[`fwd${s}`], 0.36, ball); w[`trail${s}`] = lerp(w[`trail${s}`], 1.45, ball);
    }
    w.outL = lerp(w.outL, 0.52, grab); w.upL = lerp(w.upL, 0.34, grab); w.fwdL = lerp(w.fwdL, 0.02, grab); w.trailR = lerp(w.trailR, 1.5, grab);
    w.grab = grab;
    this.lastLean = k.lean;
    for (const key of KEYS) w[key] = lerp(this.snow[key], w[key], real);
  }

  /** Double poling away from a standstill. */
  private poling(push: number, dt: number, both: (p: { out?: number; up?: number; fwd?: number; trail?: number; splay?: number }, t: number) => void): void {
    this.stroke = (this.stroke + dt * 1.15) % 1;
    const s = this.stroke, drive = s < 0.45 ? smoothstep(0, 0.45, s) : 1 - smoothstep(0.45, 1, s), w = this.want;
    both({ out: lerp(0.3, 0.36, drive), up: lerp(0.06, -0.3, drive), fwd: lerp(0.46, -0.22, drive), trail: s < 0.45 ? lerp(0.35, 1.25, drive) : lerp(1.0, 1.35, drive), splay: 0.12 }, push);
    w.chestPitch += push * lerp(0.02, 0.5, drive); w.pelvisPitch += push * lerp(0, 0.25, drive); w.height -= push * 0.09 * drive; w.elbowOut = lerp(w.elbowOut, 0.5, push);
  }

  /** Touch the inside pole down as one turn hands over to the next. */
  private plantPole(k: SkierState, busy: number, dt: number): void {
    const rate = dt > 0 ? (k.lean - this.lastLean) / dt : 0;
    if (this.lastLean * k.lean <= 0 && Math.abs(rate) > 0.5 && k.speed > 4 && this.plant > 0.8) { this.plant = 0; this.plantSide = rate > 0 ? 1 : -1; }
    this.lastLean = k.lean;
    this.plant += dt;
    // Between turns the body rises and the skis go light.
    const light = Math.exp(-(((this.plant - 0.12) / 0.16) ** 2)) * (1 - busy);
    this.want.height += 0.035 * light;
    if (this.plant > 0.6 || busy > 0.6) return;
    const s = this.plantSide > 0 ? 'R' : 'L', w = this.want, p = this.plant, amount = smoothstep(0, 0.08, p) * smoothstep(0.6, 0.36, p) * (1 - busy);
    w[`fwd${s}`] += 0.13 * amount; w[`up${s}`] += 0.07 * amount; w[`out${s}`] -= 0.05 * amount;
    w[`trail${s}`] = lerp(w[`trail${s}`], lerp(-0.45, 0.75, smoothstep(0.12, 0.42, p)), amount); w[`splay${s}`] = lerp(w[`splay${s}`], 0.12, amount);
  }

  private chase(dt: number): void {
    const { now, vel, want } = this;
    if (this.fresh) { Object.assign(now, want); for (const key of KEYS) vel[key] = 0; return; }
    const steps = Math.ceil(dt / 0.009), h = dt / (steps || 1);
    for (const key of KEYS) {
      const w = QUICK.has(key) ? 24 : 14;
      for (let i = 0; i < steps; i++) { vel[key] += (w * w * (want[key] - now[key]) - 2 * w * vel[key]) * h; now[key] += vel[key] * h; }
    }
  }

  /** Things that lag behind: knees soaking up bumps, jacket hem, pom. */
  private secondary(k: SkierState, dt: number): void {
    if (dt <= 0) return;
    const lim = (v: number) => clamp(v / dt, -45, 45);
    a.set(lim(k.vx - this.vx), lim(k.vy - this.vy), lim(k.vz - this.vz)).applyQuaternion(q.copy(this.root).invert());
    // Touchdown: the legs fold under whatever speed went into the snow.
    if (this.wasAir && k.mode === 'ground') this.squashV -= 1.1 + 0.45 * Math.max(0, -(this.vx * k.nx + this.vy * k.ny + this.vz * k.nz));
    this.vx = k.vx; this.vy = k.vy; this.vz = k.vz;
    const steps = Math.ceil(dt / 0.009), h = dt / steps, fast = clamp(k.speed / 35, 0, 1), gust = Math.sin(this.clock * 13) * Math.sin(this.clock * 7.3);
    const to = [-0.04 - 0.16 * fast + 0.05 * fast * gust + a.y * 0.004, clamp(-a.x * 0.006, -0.2, 0.2), -0.1 - 0.35 * fast + 0.12 * fast * gust + a.z * 0.012, clamp(a.x * 0.02, -0.5, 0.5)];
    for (let i = 0; i < steps; i++) {
      this.squashV += (-150 * this.squash - 14 * this.squashV - 0.22 * a.y * this.ground) * h; this.squash = clamp(this.squash + this.squashV * h, -0.2, 0.05);
      for (let j = 0; j < 4; j++) { const s = j < 2 ? 150 : 190, d = j < 2 ? 11 : 7; this.swingV[j] += (s * (to[j] - this.swing[j]) - d * this.swingV[j]) * h; this.swing[j] = clamp(this.swing[j] + this.swingV[j] * h, -0.8, 0.8); }
    }
    this.hem.setFromEuler(e.set(this.swing[0], 0, this.swing[1], 'XYZ'));
    this.pom.setFromEuler(e.set(-this.swing[2], 0, this.swing[3], 'XYZ'));
    const flap = 0.35 * fast * Math.sin(this.clock * 23) * (0.6 + 0.4 * Math.sin(this.clock * 9.1));
    this.dangle.setFromEuler(e.set(clamp(-1.5 * this.swing[2] + flap, -0.5, 0.5), 0, clamp(1.6 * this.swing[3] + 0.6 * flap, -0.5, 0.5), 'XYZ'));
  }

  private solve(k: SkierState, terrain: Terrain, s: Shape): void {
    const w = this.now, { j } = s, g = this.ground, sink = 0.1 * k.powder * g;
    // Work in the ski frame first: origin under the feet, y off the slope, -z along the heading.
    const fold = -this.squash * 1.8 * g;
    turn(s.pelvis, w.pelvisPitch + fold * 0.6, w.pelvisYaw, w.pelvisRoll);
    turn(s.chest, w.chestPitch + fold, w.chestYaw, w.chestRoll);
    turn(s.head, w.headPitch, w.headYaw, w.headRoll);
    const tall = w.height + this.squash * g;
    j.pelvis.set(Math.sin(w.lean) * tall, Math.cos(w.lean) * tall + w.lift - sink, w.back);
    for (const side of SIDES) {
      const sign = side === 'R' ? 1 : -1, foot = j[`foot${side}`], turnTo = s[`foot${side}`];
      foot.set(sign * w[`footX${side}`], w.lift, 0.04 + w[`footZ${side}`]);
      let pitch = w[`tip${side}`];
      if (g > 0.01) { // each ski lies on the snow it is actually over
        const toe = w[`toe${side}`];
        f.set(Math.sin(toe), 0, -Math.cos(toe));
        const mid = this.gap(foot, 0, k, terrain), tip = this.gap(foot, 0.62, k, terrain), tail = this.gap(foot, -0.55, k, terrain);
        // A ski is stiff: an end hanging over a lip does not drop into the hole.
        const lowTip = Math.max(tip, mid - 0.12), lowTail = Math.max(tail, mid - 0.12), bed = this.bed[side], t = this.fresh || g < 0.3 ? 1 : 1 - Math.exp(-24 * this.dt);
        bed.y = lerp(bed.y, clamp(mid * 0.5 + (lowTip + lowTail) * 0.25, -0.4, 0.4), t); bed.pitch = lerp(bed.pitch, clamp(Math.atan2(lowTip - lowTail, 1.17), -0.5, 0.5), t);
        foot.y += g * bed.y; pitch += g * bed.pitch;
      }
      const edge = w[`edge${side}`];
      foot.y += (this.half * Math.abs(Math.sin(edge)) + 0.008) * g - sink;
      turnTo.setFromEuler(e.set(pitch, -w[`toe${side}`], -edge, 'YXZ'));
      foot.add(a.set(0, ANKLE, 0).applyQuaternion(turnTo));
    }
    // Skis win over hips: if a leg cannot reach, the hips come down to it.
    for (let i = 0; i < 2; i++) for (const side of SIDES) {
      a.copy(HIP[side]).applyQuaternion(s.pelvis).add(j.pelvis);
      b.subVectors(j[`foot${side}`], a);
      const d = b.length(), over = d - (LEN.thigh + LEN.shin) * 0.985;
      if (over > 0) j.pelvis.addScaledVector(b, over / d);
    }
    for (const side of SIDES) {
      const hip = j[`hip${side}`].copy(HIP[side]).applyQuaternion(s.pelvis).add(j.pelvis);
      a.set(Math.sin(w.lean) * 0.35 + (side === 'R' ? 0.06 : -0.06), 0.25, -1).applyQuaternion(qr.setFromAxisAngle(UP, -w[`toe${side}`] - w.pelvisYaw * 0.4));
      reach(hip, j[`foot${side}`], LEN.thigh, LEN.shin, a, j[`knee${side}`]);
    }
    j.chest.copy(CHEST).applyQuaternion(q.copy(s.pelvis).slerp(s.chest, 0.5)).add(j.pelvis);
    a.copy(NECK).applyQuaternion(s.chest).add(j.chest);
    j.head.copy(HEAD).applyQuaternion(q.copy(s.chest).slerp(s.head, 0.6)).add(a);
    // Hands hang from a calm frame at the chest, so they stay forward whatever the trunk does.
    turn(qu, w.chestPitch * 0.12, w.chestYaw, w.chestRoll * 0.6);
    for (const side of SIDES) {
      const sign = side === 'R' ? 1 : -1, hand = j[`hand${side}`], shoulder = j[`shoulder${side}`].copy(SHOULDER[side]).applyQuaternion(s.chest).add(j.chest);
      hand.set(sign * w[`out${side}`], w[`up${side}`], -w[`fwd${side}`]).applyQuaternion(qu).add(j.chest);
      if (side === 'R' && w.grab > 0.01) hand.lerp(a.set(0.1, -0.1, 0.08).applyQuaternion(s.footR).add(j.footR), smoothstep(0, 1, w.grab));
      a.set(sign * w.elbowOut, -0.65, 0.55).applyQuaternion(qu);
      reach(shoulder, hand, LEN.upper, LEN.fore, a, j[`elbow${side}`]);
      // Shaft direction. Near the snow the pole folds back rather than stabbing through it.
      const splay = w[`splay${side}`], lowest = Math.acos(clamp((hand.y + sink + 0.05) / (POLE * Math.cos(splay)), 0, 1)) * g;
      const trail = w[`trail${side}`] < 0.8 && this.plant < 0.6 ? w[`trail${side}`] : Math.max(w[`trail${side}`], lowest);
      b.set(-sign * Math.sin(splay), Math.cos(splay) * Math.cos(trail), -Math.cos(splay) * Math.sin(trail)).applyQuaternion(qr.setFromAxisAngle(UP, -w.chestYaw * 0.7));
      basis(b, c.copy(RIGHT).applyQuaternion(qu), s[`hand${side}`]).multiply(HAND_BIND[side]);
    }
    // Ski frame to figure space. Flips turn about the hips.
    const flip = this.flip + this.flipOff;
    qf.setFromAxisAngle(RIGHT, flip);
    a.copy(FLIP_AT).y += w.lift * 0.5;
    b.copy(a).sub(c.copy(a).applyQuaternion(qf));
    qf.premultiply(this.root);
    b.applyQuaternion(this.root);
    for (const n of JOINTS) j[n].applyQuaternion(qf).add(b);
    for (const t of TURNS) s[t].premultiply(qf);
  }

  /** Height of the snow above the ski plane at `along` metres in front of a foot. `f` holds the ski direction. */
  private gap(foot: THREE.Vector3, along: number, k: SkierState, terrain: Terrain): number {
    c.set(foot.x + f.x * along, 0, foot.z + f.z * along).applyQuaternion(this.root);
    return (terrain.height(k.x + c.x, k.z + c.z) - k.y - c.y) * this.up.y;
  }
}
