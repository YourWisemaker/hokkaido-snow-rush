import * as THREE from 'three';
import { expect, it } from 'vitest';
import { BACK, Hair, LINKS, restAt } from '../src/render/skier/hair';
import { createShape } from '../src/render/skier/rig';

/** Runs the hair for two seconds on a skier bent forward by `bend` radians at `speed`, and gives the middle strand's knots seen from the chest: along the back, and out from it. */
function run(bend: number, speed: number) {
  const s = createShape(), turn = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -bend), hip = s.j.pelvis.clone(), head = new THREE.Matrix4();
  for (const p of Object.values(s.j)) p.sub(hip).applyQuaternion(turn).add(hip);
  s.pelvis.copy(turn); s.chest.copy(turn);
  head.setPosition(s.j.head.clone().sub(createShape().j.head)); // the head stays level
  const hair = new Hair();
  for (let k = 0; k < 120; k++) hair.update({ vx: 0, vy: 0, vz: -speed }, s, head, 1 / 60);
  const n = (BACK + 1) * (LINKS + 1), rest = (i: number) => restAt(BACK + 1, 1.62 - 0.124 * i);
  const at = Array.from({ length: LINKS + 1 }, (_, i) => hair.moved[n + i].clone().add(rest(i)).applyMatrix4(head));
  return { at, seen: at.map((p) => p.clone().sub(s.j.chest).applyQuaternion(turn.clone().invert())) };
}

it('hair hangs at rest, lies along the back in a tuck and trails when fast, always at its full length', () => {
  const still = run(0, 0), tuck = run(1.1, 6), fast = run(0.4, 28);
  expect(still.at[LINKS].y).toBeLessThan(1.1);
  for (const { at, seen } of [still, tuck, fast]) {
    expect(at.every((p) => Number.isFinite(p.x + p.y + p.z) && Math.abs(p.x) < 0.1)).toBe(true);
    expect(at[0].distanceTo(at[LINKS])).toBeGreaterThan(0.4); // not in a heap
    for (const p of seen.slice(2)) if (p.y < 0.2 && p.y > -0.27) expect(p.z).toBeGreaterThan(0.08); // behind the back
  }
  const trail = ({ at }: typeof fast) => at[LINKS].z - at[0].z;
  expect(trail(fast)).toBeGreaterThan(trail(still) + 0.25);
});
