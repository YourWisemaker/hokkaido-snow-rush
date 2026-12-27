import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { LOCATION_IDS, LOCATIONS } from '@snow/sim/locations';
import type { FrameCtx, GameEvents } from '../../contracts';
import { Emitter } from '@snow/sim/events';
import { autopilot } from '@snow/sim/autopilot';
import { Sim } from '@snow/sim/sim';
import { CameraRig } from '../camera';

/** Steers along the hidden trail where there is one, otherwise deep in the trees beside the piste. */
function intoTrees(sim: Sim): number {
  const s = sim.s + 14, t = sim.terrain, x = t.shortcutCenter(s) ?? t.center(s) + t.halfWidth(s) + 12;
  return Math.max(-1, Math.min(1, (Math.atan2(x - sim.skier.x, 14) - sim.skier.yaw) * 2.5));
}

/** Rides the autopilot and records what the camera does, frame by frame at 60 Hz. */
function ride(id: (typeof LOCATION_IDS)[number], seconds: number, forest = false, seed = 5) {
  const sim = new Sim(LOCATIONS[id], seed, new Emitter<GameEvents>());
  const camera = new THREE.PerspectiveCamera(60, 16 / 9, 0.1, 6000), rig = new CameraRig();
  const ctx = { sim, terrain: sim.terrain, skier: sim.skier, camera, time: 0, dt: 1 / 60, screen: 'playing' } as unknown as FrameCtx;
  const wish = { steer: 0, accel: false, brake: false, jump: false, boost: false };
  const jerk: number[] = [];
  let clearance = 9, inTree = 0, frames = 0;
  const p = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  for (let i = 0; i < seconds * 60; i++) {
    for (let j = 0; j < 2; j++) { autopilot(sim, wish); wish.boost = false; if (forest) wish.steer = intoTrees(sim); sim.skier.invuln = 9; sim.step(wish); }
    ctx.time += ctx.dt;
    rig.update(ctx);
    const c = camera.position;
    p.push(p.shift()!.copy(c));
    if (i > 2) jerk.push(Math.hypot(p[2].x - 2 * p[1].x + p[0].x, p[2].y - 2 * p[1].y + p[0].y, p[2].z - 2 * p[1].z + p[0].z));
    clearance = Math.min(clearance, c.y - sim.terrain.height(c.x, c.z));
    frames++;
    for (const o of sim.near(c.x, c.z, 4)) if (o.kind === 'pine' && c.y < o.y + o.h && Math.hypot(o.x - c.x, o.z - c.z) < 1.5 * o.scale * (1 - (c.y - o.y) / o.h)) { inTree++; break; }
  }
  jerk.sort((a, b) => a - b);
  return { p99: jerk[Math.floor(jerk.length * 0.99)], max: jerk.at(-1)!, clearance, inTree: inTree / frames };
}

describe('chase camera', () => {
  for (const id of LOCATION_IDS) it(`moves smoothly, above the snow and outside the trees in ${id}`, () => {
    const r = ride(id, 30);
    expect(r.p99).toBeLessThan(id === 'teine' ? 0.04 : 0.02); // on Teine the unhurt test skier scrapes along trees, where a player would have crashed. In metres per frame squared
    expect(r.max).toBeLessThan(0.15);
    expect(r.clearance).toBeGreaterThan(0.45);
    expect(r.inTree).toBeLessThan(0.01);
  }, 60000);
  for (const id of LOCATION_IDS) it(`stays outside the trees when riding through them in ${id}`, () => {
    // One hill can box a skier who never crashes in between three trees for seconds, so this is an average.
    const rides = [5, 6, 7, 8].map((seed) => ride(id, 30, true, seed));
    for (const r of rides) expect(r.clearance).toBeGreaterThan(0.45);
    expect(rides.reduce((sum, r) => sum + r.inTree, 0) / rides.length).toBeLessThan(0.025);
  }, 60000);
});
