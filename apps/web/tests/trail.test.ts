import { expect, test } from 'vitest';
import type { Seen } from '@snow/sim/race';
import type { Pose } from '@snow/sim/wire';
import { Trail } from '../src/net/trail';

const out = (): Seen => ({ x: 0, y: 0, z: 0, yaw: 0, lean: 0, speed: 0, hearts: 0, down: false });
const pose = (t: number, down = 0): Pose => [t, 1, 2, -t / 50, 0, 0, 3, down]; // 20 m/s

test('uneven arrival still gives an even ride', () => {
  const trail = new Trail(), s = out(), z: number[] = [];
  expect(trail.at(0, s)).toBe(false);
  const late = [0, 30, 5, 45, 10, 25, 0, 40, 15, 35];
  for (let t = 0, next = 0; t < 4000; t += 16) {
    while (next * 66 + 5000 + late[next % 10] <= t + 5000) { trail.push(pose(next * 66), next * 66 + 5000 + late[next % 10]); next++; }
    if (t > 1500 && trail.at(t + 5000, s)) z.push(s.z);
  }
  const steps = z.slice(1).map((v, i) => z[i] - v);
  expect(Math.min(...steps)).toBeGreaterThan(0.2); // 0.32 m a frame
  expect(Math.max(...steps)).toBeLessThan(0.45);
  expect(s.speed).toBeCloseTo(20);
});

test('carries a friend on for a moment only, and not through a fall', () => {
  const trail = new Trail(), s = out();
  trail.push(pose(0), 0); trail.push(pose(100), 100);
  trail.at(10_000, s);
  expect(s.z).toBeCloseTo(-7); // 100 ms and the 250 ms on top
  trail.push(pose(200, 1), 200);
  trail.at(10_000, s);
  expect(s.z).toBeCloseTo(-4);
  trail.push(pose(150), 250); // older than what is known
  trail.at(10_000, s);
  expect(s.z).toBeCloseTo(-4);
});
