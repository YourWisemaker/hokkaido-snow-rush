import { LOCATIONS } from '../src/config/locations';
import type { SkierState } from '../src/contracts';
import { Poser } from '../src/render/skier/pose';
import { createShape, Rig } from '../src/render/skier/rig';
import { createSkier } from '../src/sim/skier';
import { Terrain } from '../src/sim/terrain';

const air = { mode: 'air', y: 3, vy: 1, airTime: 0.8 } as const;
const POSES: Record<string, Partial<SkierState>> = {
  stand: { speed: 0 }, tuck: { tuck: 1, vz: -30 }, 'carve right': { lean: 0.95, yaw: 0.6, steer: 1, vz: -20, vx: 9 }, 'carve left': { lean: -0.95, yaw: -0.6, steer: -1, vz: -20, vx: -9 },
  crouch: { crouch: 1, airTime: -1, vz: -18 }, brake: { brake: 1, vz: -12 }, skid: { brake: 1, steer: 1, yaw: 1, vz: -14 }, powder: { powder: 1, vz: -16 }, push: { tuck: 1, vz: -2 },
  jump: { ...air, vz: -20 }, grab: { ...air, grab: 1, vz: -20 }, spin: { ...air, vz: -20, yaw: 2 }, flip: { ...air, vz: -20, flip: 2.4 },
};
const names = Object.keys(POSES);
const terrain = new Terrain(LOCATIONS.hirafu, 5);
const state = (p: Partial<SkierState>): SkierState => {
  const k = createSkier(), n = { x: 0, y: 1, z: 0 };
  k.z = -300; k.x = terrain.center(300); terrain.normal(k.x, k.z, n);
  Object.assign(k, { nx: n.x, ny: n.y, nz: n.z, airTime: 0 }, p);
  k.y = terrain.height(k.x, k.z) + (p.y ?? 0); k.speed = Math.hypot(k.vx, k.vz);
  return k;
};

/** Every pose, and the way half to a quite different one. The layer test looks at these, and tools/blender fits the costumes to them. */
export function eachPose(look: (rig: Rig, name: string) => void): void {
  const poser = new Poser(), rig = new Rig(), shape = createShape();
  const pose = (k: SkierState) => { poser.update(k, terrain, 1 / 60, shape); rig.apply(shape, poser.hem, poser.pom, poser.dangle); };
  names.forEach((a, i) => {
    const next = names[(i + 5) % names.length];
    poser.reset(); pose(state(POSES[a]));
    look(rig, a);
    for (let f = 0; f < 6; f++) pose(state(POSES[next]));
    look(rig, `${a} to ${next}`);
  });
}
