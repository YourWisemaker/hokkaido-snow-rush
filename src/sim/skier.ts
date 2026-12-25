import type { InputState, SkierState } from '../contracts';
import { clamp, damp, lerp, smoothstep, wrapAngle } from '../core/math';
import type { Terrain } from './terrain';

export const G = 9.81;
/** Tuning in one place. Units are SI. */
export const TUNE = {
  friction: 0.03,
  dragStand: 0.0068,
  dragTuck: 0.003,
  powderDrag: 0.045, // extra 1/s in full depth, scaled by gear float
  boostAccel: 4.2,
  boostDrain: 0.3,
  poleAccel: 3.2,
  brakeDecel: 6.5,
  brakeAir: 0.2, // 1/s lost in the air between bumps, where the skis keep scraping the crests
  brakeFast: 5, // more bite from about 65 to 110 km/h, or a steep slope would cancel the brake
  turnSlow: 2.3, // rad/s
  turnFast: 0.95,
  driftTurn: 1.65,
  driftScrub: 0.35, // share of the brake that still bites in a drift
  gripCarve: 24, // m/s² the edges can hold
  gripDrift: 8,
  carveKeep: 0.82, // share of sideways energy a clean carve gives back
  jumpBase: 4.2,
  jumpCharge: 2.8,
  suction: 13, // m/s² legs can absorb before the skis leave the snow
  spinRate: 6,
  flipRate: 6.4,
  crashFlip: 1.05,
  crashYaw: 1.35,
  commit: 2.1, // radians of rotation after which letting go finishes the turn
  ripple: 0.15, // s of natural air below which there is no takeoff or landing to speak of
  lateJump: 0.3, // s after leaving the ground that a loaded jump still pops
};

/** Gear multipliers. 1 = rental skis. */
export interface SkiStats { speed: number; grip: number; float: number; pop: number }
export const BASE_STATS: SkiStats = { speed: 1, grip: 1, float: 1, pop: 1 };

/** What the sim tracks on top of the shared state. */
export interface SimSkier extends SkierState {
  drift: number; // seconds of drift not yet rewarded
  loaded: boolean; // jump held, pops on release
  natural: boolean; // this air came from the terrain, not from a jump or kicker
  airborne: boolean; // takeoff has been signalled, so a landing is owed
  // Keys already held at takeoff do nothing in the air until pressed again.
  lockSteer: number;
  lockAccel: boolean;
  lockBrake: boolean;
}

export function createSkier(): SimSkier {
  return {
    drift: 0, loaded: false, natural: false, airborne: false, lockSteer: 0, lockAccel: false, lockBrake: false,
    x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, yaw: 0, steer: 0, lean: 0, nx: 0, ny: 1, nz: 0, mode: 'ground',
    speed: 0, tuck: 0, brake: 0, skid: 0, powder: 0, flip: 0, spin: 0, grab: 0, airTime: 0, crouch: 0,
    boost: 0.4, boosting: false, invuln: 0, crashTime: 0,
  };
}

export type SkierSignal =
  | { type: 'jump'; power: number }
  | { type: 'takeoff' }
  | { type: 'land'; impact: number; airTime: number; flip: number; spin: number; grab: number; natural: boolean }
  | { type: 'crash'; kind: string };

const n = { x: 0, y: 1, z: 0 };
// Ground normal from just behind the skis, so a kicker's drop-off never tips it backwards under the lip.
const BEHIND = 0.45;

/** Advances the skier one fixed step. Pure apart from writing to `k` and calling `signal`. */
export function stepSkier(k: SimSkier, input: InputState, terrain: Terrain, stats: SkiStats, dt: number, signal: (s: SkierSignal) => void): void {
  k.steer = damp(k.steer, clamp(input.steer, -1, 1), 12, dt);
  k.invuln = Math.max(0, k.invuln - dt);
  if (k.mode === 'ground') stepGround(k, input, terrain, stats, dt, signal);
  else stepAir(k, input, terrain, stats, dt, signal);
  k.speed = Math.hypot(k.vx, k.vy, k.vz);
}

/** Switch to the air. */
export function launch(k: SimSkier, input: InputState, natural: boolean): void {
  k.mode = 'air'; k.airTime = 0; k.flip = 0; k.spin = 0; k.grab = 0; k.natural = natural; k.airborne = false; k.drift = 0;
  k.lockSteer = Math.abs(input.steer) > 0.05 ? Math.sign(input.steer) : 0;
  k.lockAccel = input.accel; k.lockBrake = input.brake;
}

function takeoff(k: SimSkier, signal: (s: SkierSignal) => void): void {
  if (k.airborne) return;
  k.airborne = true;
  signal({ type: 'takeoff' });
}

function pop(k: SimSkier, stats: SkiStats, signal: (s: SkierSignal) => void): void {
  const power = k.crouch;
  k.vx += k.nx * 0.4; k.vy += (TUNE.jumpBase + TUNE.jumpCharge * power) * stats.pop;
  k.loaded = false; k.natural = false;
  signal({ type: 'jump', power });
  takeoff(k, signal);
}

function stepGround(k: SimSkier, input: InputState, terrain: Terrain, stats: SkiStats, dt: number, signal: (s: SkierSignal) => void): void {
  terrain.normal(k.x, k.z + BEHIND, n);
  k.nx = n.x; k.ny = n.y; k.nz = n.z;
  const speed = k.speed;
  k.powder = damp(k.powder, terrain.powder(k.x, k.z), 6, dt);
  k.tuck = damp(k.tuck, input.accel && !input.brake ? 1 : 0, 5, dt);
  k.brake = damp(k.brake, input.brake ? 1 : 0, 8, dt);
  const drift = k.brake * Math.min(1, Math.abs(k.steer) * 1.4);

  // Turning: the skis swing quicker when slow or when the tails are allowed to slide.
  // The edge bites late: the turn tightens as the body leans into it.
  const bite = clamp((k.lean * Math.sign(k.steer)) / 0.7, 0, 1);
  const turn = lerp(TUNE.turnSlow, TUNE.turnFast, smoothstep(3, 24, speed)) * lerp(0.88, 1.14, bite) * lerp(1, 0.8, k.tuck) * lerp(1, TUNE.driftTurn, drift) * lerp(0.94, 1.06, stats.grip - 0.5);
  k.yaw += k.steer * turn * dt;
  // With hands off, skis run back towards the fall line, so the player never stalls sideways.
  if (Math.abs(input.steer) < 0.05) k.yaw = damp(k.yaw, 0, 0.55, dt);
  k.yaw = clamp(k.yaw, -1.45, 1.45);

  // Ski direction laid onto the slope.
  let fx = Math.sin(k.yaw), fz = -Math.cos(k.yaw);
  let fy = -(fx * n.x + fz * n.z) / n.y;
  const fl = Math.hypot(fx, fy, fz);
  fx /= fl; fy /= fl; fz /= fl;

  // Gravity along the slope.
  k.vx += G * n.y * n.x * dt;
  k.vz += G * n.y * n.z * dt;
  k.vy += (G * n.y * n.y - G) * dt;

  // Split velocity into along-ski and sideways, let the edges eat the sideways part.
  let vF = k.vx * fx + k.vy * fy + k.vz * fz;
  let lx = k.vx - fx * vF, ly = k.vy - fy * vF, lz = k.vz - fz * vF;
  const side = Math.hypot(lx, ly, lz);
  const grip = lerp(TUNE.gripCarve, TUNE.gripDrift, drift) * stats.grip * lerp(1, 0.8, k.powder);
  const eaten = Math.min(side, grip * dt);
  const left = side - eaten;
  const keep = TUNE.carveKeep * (1 - drift) * (1 - k.brake);
  if (side > 1e-5) {
    const m = left / side;
    lx *= m; ly *= m; lz *= m;
    vF = Math.sign(vF || 1) * Math.sqrt(vF * vF + (side * side - left * left) * keep);
  }
  k.skid = damp(k.skid, clamp(left / 5 + drift * smoothstep(3, 10, speed) * 0.7 + k.brake * smoothstep(2, 9, speed) * 0.6, 0, 1), 10, dt);

  // Resistance and drive.
  const drag = lerp(TUNE.dragStand, TUNE.dragTuck, k.tuck) / (stats.speed * stats.speed);
  let a = -Math.sign(vF) * (TUNE.friction * G * n.y + drag * vF * vF + (k.powder * TUNE.powderDrag * Math.abs(vF)) / stats.float);
  a -= Math.sign(vF) * (TUNE.brakeDecel + TUNE.brakeFast * smoothstep(18, 30, speed)) * k.brake * lerp(1, TUNE.driftScrub, drift) * smoothstep(0, 2, Math.abs(vF));
  if (input.accel && speed < 7) a += TUNE.poleAccel;
  k.boosting = input.boost && k.boost > 0.02 && !input.brake;
  if (k.boosting) {
    a += TUNE.boostAccel;
    k.boost = Math.max(0, k.boost - TUNE.boostDrain * dt);
  }
  vF += a * dt;
  if (!input.brake && vF < 0.6) vF = 0.6; // never come to a dead stop facing uphill
  k.vx = fx * vF + lx; k.vy = fy * vF + ly; k.vz = fz * vF + lz;

  // Lean balances the sideways pull of the turn, as a real carve does.
  const pull = Math.atan2(k.steer * turn * speed, G);
  k.lean = damp(k.lean, clamp(pull * 0.85, -0.95, 0.95), 6, dt);

  // A drift held for half a second and let go cleanly pays a little boost.
  if (drift > 0.5 && speed > 8) k.drift += dt;
  else if (speed < 6) k.drift = 0;
  else if (!input.brake) {
    if (k.drift >= 0.5) k.boost = Math.min(1, k.boost + 0.1 + Math.min(0.1, (k.drift - 0.5) * 0.1));
    k.drift = 0;
  }

  // Hold to load the jump, release to pop.
  if (input.jump) { k.crouch = Math.min(1, k.crouch + dt * 2.6); k.loaded = true; }
  else if (k.loaded) {
    launch(k, input, false);
    pop(k, stats, signal);
    move(k, dt);
    return;
  } else k.crouch = damp(k.crouch, 0, 8, dt);

  move(k, dt);
  const h = terrain.height(k.x, k.z);
  terrain.normal(k.x, k.z + BEHIND, n);
  const vn = k.vx * n.x + k.vy * n.y + k.vz * n.z;
  if (k.y > h && (vn > TUNE.suction * (1 + k.brake) * dt || k.y - h > 0.14)) {
    const s = -k.z;
    launch(k, input, !terrain.kickersIn(s - 3, s + 3).some((j) => Math.abs(j.x - k.x) < j.w + 1));
    if (!k.natural) takeoff(k, signal); // a ripple is only announced once it has lasted
    return;
  }
  k.y = h;
  k.vx -= n.x * vn; k.vy -= n.y * vn; k.vz -= n.z * vn;
}

function stepAir(k: SimSkier, input: InputState, terrain: Terrain, stats: SkiStats, dt: number, signal: (s: SkierSignal) => void): void {
  k.airTime += dt;
  if (!k.airborne && k.airTime > TUNE.ripple) takeoff(k, signal);
  k.vy -= G * dt;
  // Fast skiers leave the snow on any bump. There the brake is a brake: only a jump turns it into a backflip.
  const braking = k.natural && input.brake;
  const drag = 1 - (TUNE.dragStand * 0.5 * k.speed + (braking ? TUNE.brakeAir : 0)) * dt;
  k.vx = k.vx * drag + k.steer * 2.2 * dt; k.vz *= drag;
  k.boosting = false;
  k.skid = damp(k.skid, 0, 6, dt); k.tuck = damp(k.tuck, 0, 4, dt); k.brake = damp(k.brake, 0, 6, dt);
  k.lean = damp(k.lean, k.steer * 0.25, 4, dt);
  // A jump released just after the lip still counts.
  if (k.loaded && k.airTime < TUNE.lateJump) { if (!input.jump) pop(k, stats, signal); }
  else { k.loaded = false; k.crouch = damp(k.crouch, 0, 5, dt); }
  if (Math.sign(input.steer) !== k.lockSteer) k.lockSteer = 0;
  if (!input.accel) k.lockAccel = false;
  if (!input.brake) k.lockBrake = false;
  k.powder = damp(k.powder, 0, 3, dt);

  // Rotation fades in, so a small hop over a roller does not turn into a spin.
  const ready = smoothstep(0.12, 0.35, k.airTime);
  const travel = Math.atan2(k.vx, -k.vz);
  if (!k.lockSteer && Math.abs(input.steer) > 0.05) {
    const d = k.steer * TUNE.spinRate * ready * dt;
    k.yaw += d; k.spin += d;
  } else {
    const d = settle(wrapAngle(travel - k.yaw), k.spin, dt);
    k.yaw += d; k.spin += d;
  }
  const flipIn = (input.brake && !k.lockBrake && !braking ? 1 : 0) - (input.accel && !k.lockAccel ? 1 : 0);
  if (flipIn !== 0) k.flip += flipIn * TUNE.flipRate * ready * dt;
  else k.flip += settle(-wrapAngle(k.flip), k.flip, dt);
  k.grab = damp(k.grab, input.boost ? 1 : 0, 9, dt);

  move(k, dt);
  const h = terrain.height(k.x, k.z);
  if (k.y > h) return;
  terrain.normal(k.x, k.z, n);
  k.nx = n.x; k.ny = n.y; k.nz = n.z;
  k.y = h;
  const vn = k.vx * n.x + k.vy * n.y + k.vz * n.z;
  k.vx -= n.x * vn; k.vy -= n.y * vn; k.vz -= n.z * vn;
  const airTime = k.airTime;
  const yawErr = Math.abs(wrapAngle(Math.atan2(k.vx, -k.vz) - k.yaw));
  const flipErr = Math.abs(wrapAngle(k.flip));
  k.yaw = clamp(wrapAngle(k.yaw), -1.45, 1.45);
  k.mode = 'ground'; k.airTime = 0;
  const soft = 0.2 * terrain.powder(k.x, k.z); // deep snow forgives
  if (airTime > 0.35 && k.invuln <= 0 && !braking && (flipErr > TUNE.crashFlip + soft || (yawErr > TUNE.crashYaw + soft && k.speed > 6))) {
    signal({ type: 'crash', kind: 'landing' });
    return;
  }
  k.crouch = Math.max(k.crouch, clamp(-vn / 9, 0, 0.9));
  if (k.airborne) signal({ type: 'land', impact: Math.max(0, -vn), airTime, flip: k.flip, spin: k.spin, grab: k.grab, natural: k.natural });
  k.flip = 0;
}

/** Lines the skis back up. A rotation already well under way is carried on round rather than undone. */
function settle(to: number, turned: number, dt: number): number {
  const way = Math.sign(turned);
  if (Math.abs(turned) % (Math.PI * 2) > TUNE.commit && Math.sign(to) !== way) to += way * Math.PI * 2;
  return Math.sign(to) * Math.min(Math.abs(to) * (1 - Math.exp(-6 * dt)), TUNE.spinRate * dt);
}

function move(k: SkierState, dt: number): void {
  k.x += k.vx * dt; k.y += k.vy * dt; k.z += k.vz * dt;
}
