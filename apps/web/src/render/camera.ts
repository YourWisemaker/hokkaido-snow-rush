import * as THREE from 'three';
import type { FrameCtx } from '../contracts';
import { clamp, damp, lerp, smoothstep, wrapAngle } from '@snow/sim/math';
import { CHUNK } from '@snow/sim/worldgen';

/** Critically damped spring: reaches the target without overshoot and never jumps in position or speed. */
class Spring {
  x = 0; v = 0;
  set(x: number): void { this.x = x; this.v = 0; }
  to(target: number, w: number, dt: number): number {
    const d = this.x - target, t = (this.v + w * d) * dt, e = Math.exp(-w * dt);
    this.x = target + (d + t) * e;
    this.v = (this.v - w * t) * e;
    return this.x;
  }
}

const CHEST = 0.95;
const RAD = Math.PI / 180;

/** Chase camera, menu fly-by and photo orbit. Every spring works on an offset from the skier, so nothing trails the slope itself. */
export class CameraRig {
  photo: { yaw: number; pitch: number; dist: number; fov: number; aim?: { x: number; y: number; z: number } } = { yaw: 0.6, pitch: 0.18, dist: 6, fov: 45 }; // aim: look beside the skier, in metres
  private fresh = true;
  private wasCrash = false;
  private wasMenu = true;
  private last = { x: 0, z: 0, vx: 0, vz: 0 };
  private slipX = new Spring(); private slipZ = new Spring(); // where the camera thinks the skier is, minus where they are
  private orbit = 0;
  private shake = 0;
  private yaw = new Spring();
  private lead = new Spring();
  private roll = new Spring();
  private pitch = new Spring();
  private rise = new Spring(); // skier height above the smooth fall line
  private air = new Spring();
  private dist = new Spring();
  private up = new Spring();
  private lift = new Spring(); // extra height to clear the ground
  private dodge = new Spring(); // sideways, to stay out of trees
  private zoom = new Spring();
  private push = { side: 0, up: 0 };
  private euler = new THREE.Euler(0, 0, 0, 'YXZ');

  reset(): void { this.fresh = true; this.shake = 0; }
  kick(a: number): void { this.shake = Math.min(1, this.shake + a); }

  update(c: FrameCtx): void {
    if (c.screen === 'photo') this.photoOrbit(c); else this.chase(c);
  }

  private photoOrbit({ camera: cam, skier: k, terrain }: FrameCtx): void {
    const p = this.photo, cp = Math.cos(p.pitch), x = k.x + (p.aim?.x ?? 0), y = k.y + (p.aim?.y ?? 0), z = k.z + (p.aim?.z ?? 0);
    cam.position.set(x + Math.sin(p.yaw) * cp * p.dist, y + 1 + Math.sin(p.pitch) * p.dist, z + Math.cos(p.yaw) * cp * p.dist);
    const lift = Math.max(0, terrain.height(cam.position.x, cam.position.z) + 0.25 - cam.position.y);
    cam.position.y += lift;
    // Tilted up, it keeps looking at the sky even where the hill behind pushes the camera higher.
    cam.up.set(0, 1, 0); cam.lookAt(x, y + CHEST + lift * clamp(-p.pitch * 10, 0, 1), z);
    this.fov(cam, p.fov);
  }

  private chase(c: FrameCtx): void {
    const { camera: cam, skier: k, terrain, dt, time } = c;
    const menu = c.screen === 'menu', crash = k.mode === 'crash', air = k.mode === 'air';
    // Respawns and screen changes move the skier, so cut rather than swing across the hill.
    if ((this.wasCrash && !crash) || this.wasMenu !== menu) this.fresh = true;
    this.wasCrash = crash; this.wasMenu = menu;
    const cut = this.fresh;
    // On the results screen the sim is frozen but still carries its last speed, so treat the skier as standing.
    const over = c.screen === 'over', vx = over ? 0 : k.vx, vz = over ? 0 : k.vz, speed = over ? 0 : k.speed, boosting = k.boosting && !over;
    this.fresh = false;

    // A sudden change in the skier's speed reaches the camera as a lag that settles, never as a jolt.
    const { last, slipX, slipZ } = this;
    if (cut) { slipX.set(0); slipZ.set(0); } else {
      slipX.v -= vx - last.vx; slipZ.v -= vz - last.vz;
      // Same for small position steps: pushed out of a tree, or the origin moving from feet to hips in a crash.
      const jx = k.x - last.x - vx * dt, jz = k.z - last.z - vz * dt;
      if (dt > 0 && Math.hypot(jx, jz) < 2) { slipX.x -= jx; slipZ.x -= jz; }
    }
    last.x = k.x; last.z = k.z; last.vx = vx; last.vz = vz;
    const w = crash ? 5.5 : 8;
    const fx = k.x + slipX.to(0, menu ? 6 : w, dt), fz = k.z + slipZ.to(0, w, dt); // in the menu the skier weaves through a steady frame
    const line = terrain.profile(-fz);
    const fast = clamp((speed - 4) / 32, 0, 1);
    const av = c.sim.avalanche;
    const threat = av.active && !menu && !over ? av.intensity * (1 - clamp((-k.z - av.s - 8) / 80, 0, 1)) : 0;
    const travel = speed > 2 && !crash ? Math.atan2(vx, -vz) : this.yaw.x;
    const height = air ? k.y - terrain.height(k.x, k.z) : 0;

    // Slow cycles for the menu: a drone drifting behind the skier with the mountain straight ahead.
    const drift = Math.sin(time * 0.11), breathe = Math.sin(time * 0.073 + 1.3);
    const want = {
      yaw: menu ? drift * 0.1 : travel * 0.72,
      lead: menu ? -0.23 : crash ? 0 : k.lean * 0.13 + wrapAngle(k.yaw - travel) * 0.1,
      roll: menu ? drift * 0.012 : crash ? 0 : k.lean * lerp(0.1, 0.19, fast),
      dist: menu ? 8.2 + breathe * 1.6 : crash ? 7.8 : lerp(5.3, 6.5, fast) - k.tuck * 0.7 + (boosting ? 0.7 : 0) + threat * 2.2,
      up: menu ? 3.5 + breathe * 0.35 : crash ? 4.9 : lerp(4.3, 4.7, fast) - k.tuck * 0.9 + threat * 0.9,
      fov: menu ? 44 : crash ? 52 : lerp(57, 70, fast) + (boosting ? 8 : 0) + threat * 6,
    };
    if (cut) {
      this.yaw.set(want.yaw); this.lead.set(want.lead); this.roll.set(0); this.dist.set(want.dist); this.up.set(want.up); this.zoom.set(want.fov);
      this.rise.set(k.y - line); this.air.set(0); this.lift.set(0); this.dodge.set(0); this.orbit = 0;
    }
    if (over) this.orbit += 0.045 * Math.cos(time * 0.12) * dt; // sway, so the results never turn to face the empty hill
    else if (crash && !menu) this.orbit += 0.32 * Math.min(1, k.crashTime) * dt;
    const yaw = this.yaw.to(want.yaw, menu ? 1.5 : 5, dt) + this.orbit;
    const lead = this.lead.to(want.lead, 4.5, dt);
    const roll = this.roll.to(want.roll, 6, dt);
    const airborne = this.air.to(air ? smoothstep(0.4, 4, height) : 0, 4, dt);
    const dist = this.dist.to(want.dist, crash ? 2.2 : 3.2, dt) + airborne * 1.6;
    const up = this.up.to(want.up, 3.5, dt) + airborne * 1.1;
    const fov = this.zoom.to(want.fov, 3.2, dt) + 26 * Math.max(0, 1 - cam.aspect); // phones held upright
    const ref = line + this.rise.to(k.y - line, air ? 7 : 9, dt);

    const sin = Math.sin(yaw), cos = Math.cos(yaw);
    this.avoid(c, fx, fz, sin, cos, dist, ref + up);
    const dodge = this.dodge.to(this.push.side, 7, dt);
    const px = fx - sin * dist + cos * dodge, pz = fz + cos * dist + sin * dodge;
    // Clear the ground at the camera and keep the skier in sight over any roll between the two.
    let floor = -Infinity;
    for (let f = 0.25; f <= 1; f += 0.15) {
      const h = terrain.height(lerp(fx, px, f), lerp(fz, pz, f));
      floor = Math.max(floor, (h + 0.3 - (1 - f) * (ref + CHEST)) / f);
      if (f > 0.35) floor = Math.max(floor, h + (menu ? 0.8 : 1.15)); // the camera is about to pass here
    }
    const need = Math.max(0, floor - ref - up) + this.push.up;
    if (cut) this.lift.set(need);
    let y = ref + up + this.lift.to(need, 9, dt);
    const hard = terrain.height(px, pz) + 0.55 - y;
    if (hard > 0) { this.lift.x += hard; this.lift.v = Math.max(0, this.lift.v); y += hard; }

    // Pitch so the skier sits in the lower-middle third. In the air they rise in the frame and the landing comes into view.
    const t = Math.tan((fov * RAD) / 2);
    const seat = menu ? 0.44 : crash ? 0.12 : lerp(0.33, 0.06, airborne);
    const seated = Math.atan2(y - ref - CHEST, dist) - Math.atan(seat * t);
    const pitchTo = menu ? Math.min(seated, 0.125) : seated; // the menu keeps the summit in frame on steep hills
    if (cut) this.pitch.set(pitchTo);
    const pitch = this.pitch.to(pitchTo, 7, dt);

    this.shake = damp(this.shake, 0, 3.6, dt);
    const sh = menu ? 0 : this.shake * this.shake * 0.8 + threat * 0.22 + (boosting ? 0.05 : 0);
    const n1 = Math.sin(time * 47) + 0.6 * Math.sin(time * 71 + 1), n2 = Math.sin(time * 53 + 2) + 0.6 * Math.sin(time * 83), n3 = Math.sin(time * 39 + 4);
    cam.position.set(px + cos * n1 * sh * 0.06, y + Math.abs(n2) * sh * 0.06, pz + sin * n1 * sh * 0.06);
    cam.up.set(0, 1, 0);
    cam.quaternion.setFromEuler(this.euler.set(-pitch + n2 * sh * 0.012, -(yaw + lead - Math.atan2(dodge, dist) * 0.7) + n1 * sh * 0.009, -roll + n3 * sh * 0.016));
    this.fov(cam, fov);
  }

  /** How far to slide sideways (or climb, when hemmed in) so no crown or wall sits on the camera or hides the skier. */
  private avoid(c: FrameCtx, fx: number, fz: number, sin: number, cos: number, dist: number, y: number): void {
    let left = 0, right = 0;
    const at = Math.floor((-fz - dist) / CHUNK), to = Math.floor((-fz + 4) / CHUNK);
    for (let i = at; i <= to; i++) {
      const chunk = c.sim.chunks.get(i);
      if (!chunk) continue;
      for (const o of chunk.obstacles) {
        const dx = o.x - fx, dz = o.z - fz;
        const back = -dx * sin + dz * cos; // 0 at the skier, dist at the camera
        if (back < -4 || back > dist + 4 || y > o.y + o.h + 0.5) continue;
        const side = dx * cos + dz * sin;
        const crown = o.kind === 'pine' ? 1.9 * o.scale * clamp(1 - (y - o.y) / o.h, 0.15, 1) + 0.6 : o.kind === 'birch' ? 0.9 * o.scale : o.r + 0.6;
        const goLeft = side > this.dodge.x * 0.6; // stay on the side already chosen when a tree is dead astern
        const over = (goLeft ? crown - side : crown + side) * smoothstep(-4, 2.5, back) * (1 - smoothstep(dist, dist + 4, back));
        if (over <= 0) continue;
        if (goLeft) left = Math.max(left, over); else right = Math.max(right, over);
      }
    }
    this.push.side = clamp(right - left, -3, 3);
    this.push.up = Math.min(left, right);
  }

  private fov(cam: THREE.PerspectiveCamera, v: number): void {
    if (Math.abs(cam.fov - v) > 0.01) { cam.fov = v; cam.updateProjectionMatrix(); }
  }
}
