import { describe, expect, it } from 'vitest';
import { LOCATIONS } from '../src/config/locations';
import type { LocationId, Obstacle, SkierState } from '../src/contracts';
import { BONES, JOINTS, Ragdoll, REST } from '../src/sim/ragdoll';
import { createSkier } from '../src/sim/skier';
import { Terrain } from '../src/sim/terrain';

const DT = 1 / 120;
const v = () => ({ x: 0, y: 0, z: 0 });
function setup(id: LocationId, p: Partial<SkierState>, dz = 0) {
  const terrain = new Terrain(LOCATIONS[id], 5), k = createSkier(), body = new Ragdoll();
  k.z = -300 - dz; k.x = terrain.center(300 + dz); k.y = terrain.height(k.x, k.z);
  const n = { x: 0, y: 1, z: 0 };
  terrain.normal(k.x, k.z, n);
  Object.assign(k, { nx: n.x, ny: n.y, nz: n.z, ...p });
  if (p.y) k.y = terrain.height(k.x, k.z) + p.y;
  return { terrain, k, body };
}
const cases: [string, LocationId, Partial<SkierState>][] = [
  ['fast carve', 'hirafu', { vz: -26, vx: 6, lean: 0.8, yaw: 0.4 }],
  ['tuck', 'rusutsu', { vz: -34, vy: -8, tuck: 1 }],
  ['upside down', 'furano', { vz: -18, vy: -6, flip: 2.6, y: 0.6 }],
  ['slow', 'midnight', { vz: -5, crouch: 0.8 }],
];

describe('ragdoll', () => {
  it.each(cases)('%s: bones keep their length, stays on the snow, settles', (_, id, p) => {
    const { terrain, k, body } = setup(id, p), a = v(), b = v();
    body.start(k, DT, 2.5);
    let worst = 0, deepest = 0, back = 0;
    for (let i = 0; i < 6 / DT; i++) {
      body.step(DT, terrain);
      for (const [p1, p2] of BONES) {
        const r = REST[p1], q = REST[p2], len = Math.hypot(r[0] - q[0], r[1] - q[1], r[2] - q[2]);
        body.get(p1, a); body.get(p2, b);
        worst = Math.max(worst, Math.abs(Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) / len - 1));
      }
      for (const j of JOINTS) { body.get(j, a); deepest = Math.max(deepest, terrain.height(a.x, a.z) - a.y); }
      back = Math.max(back, kneeBack(body));
    }
    expect(worst).toBeLessThan(0.05);
    expect(deepest).toBeLessThan(0.1);
    expect(back).toBeLessThan(0.06);
    body.get('pelvis', a); body.step(DT, terrain); body.get('pelvis', b);
    expect(Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) / DT).toBeLessThan(1.5);
    for (const side of ['L', 'R'] as const) expect(hipAngle(body, side)).toBeGreaterThan(72);
  });

  it('bounces off a tree', () => {
    const { terrain, k, body } = setup('hirafu', { vz: -14 }), a = v();
    const tree: Obstacle = { kind: 'pine', x: k.x, z: k.z - 3, y: k.y - 2, r: 0.4, h: 12, rot: 0, scale: 1, variant: 0 };
    body.start(k, DT, 1);
    for (let i = 0; i < 2 / DT; i++) {
      body.step(DT, terrain, [tree]);
      for (const j of JOINTS) { body.get(j, a); expect(Math.hypot(a.x - tree.x, a.z - tree.z)).toBeGreaterThan(0.36); }
    }
  });
});

it('is not shot out of the trunk it crashed into', () => {
  const { terrain, k, body } = setup('hirafu', { vz: 6, vx: 0.5 }), a = v(), last = JOINTS.map(v); // already bounced back by the sim
  const tree: Obstacle = { kind: 'pine', x: k.x, z: k.z - 0.7, y: k.y - 2, r: 0.4, h: 12, rot: 0, scale: 1, variant: 0 };
  body.start(k, DT, 2);
  let fastest = 0;
  for (let i = 0; i < 1 / DT; i++) {
    body.step(DT, terrain, [tree]);
    JOINTS.forEach((j, n) => { body.get(j, a); if (i) fastest = Math.max(fastest, Math.hypot(a.x - last[n].x, a.y - last[n].y, a.z - last[n].z) / DT); Object.assign(last[n], a); });
  }
  expect(fastest).toBeLessThan(16);
});

/** How far the worse knee sits behind its hip-ankle line, in metres. */
function kneeBack(body: Ragdoll): number {
  const g = (j: Parameters<Ragdoll['get']>[0]) => { const o = v(); body.get(j, o); return o; };
  const sub = (p: ReturnType<typeof v>, q: ReturnType<typeof v>) => [p.x - q.x, p.y - q.y, p.z - q.z];
  const dot = (p: number[], q: number[]) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2];
  const u = sub(g('chest'), g('pelvis')), r = sub(g('hipR'), g('hipL'));
  const f = [u[1] * r[2] - u[2] * r[1], u[2] * r[0] - u[0] * r[2], u[0] * r[1] - u[1] * r[0]], fl = Math.sqrt(dot(f, f));
  return Math.max(...(['L', 'R'] as const).map((s) => {
    const hip = g(`hip${s}`), leg = sub(g(`foot${s}`), hip), knee = sub(g(`knee${s}`), hip), ll = dot(leg, leg);
    const n = f.map((c, i) => c / fl - (leg[i] * dot(f, leg)) / fl / ll), nl = Math.sqrt(dot(n, n));
    return nl < 0.5 ? 0 : -dot(knee, n) / nl;
  }));
}

/** Degrees between trunk and thigh: 180 is standing straight, small is folded over the legs. */
function hipAngle(body: Ragdoll, side: 'L' | 'R'): number {
  const h = v(), k = v(), s = v();
  body.get(`hip${side}`, h); body.get(`knee${side}`, k); body.get(`shoulder${side}`, s);
  const a = [k.x - h.x, k.y - h.y, k.z - h.z], b = [s.x - h.x, s.y - h.y, s.z - h.z];
  return (Math.acos((a[0] * b[0] + a[1] * b[1] + a[2] * b[2]) / Math.hypot(...a) / Math.hypot(...b)) * 180) / Math.PI;
}
