import { expect, it } from 'vitest';
import { Sharpness, evenly } from '../src/game/pace';
import { DT } from '../src/sim/sim';

it('a frame that is nearly on time moves the hill by whole steps', () => {
  for (const ms of [16.1, 16.6, 16.8, 17.2]) expect(evenly(ms / 1000)).toBe(2 * DT);
  expect(evenly(0.0333)).toBe(4 * DT);
  for (const hz of [75, 90, 144]) expect(evenly(1 / hz)).toBe(1 / hz); // screens that do not fit the steps keep their own time
  expect(evenly(0)).toBe(0);
});

it('softens after a second and a half of slow frames, never for the processor, and sharpens after a clean run', () => {
  const s = new Sharpness(), look = (n: number, fps: number, busy = 4) => Array.from({ length: n }, () => s.look(fps, busy)).filter(Boolean).length;
  expect(look(2, 40)).toBe(0);
  expect(look(9, 40, 20)).toBe(0);
  expect(look(1, 40)).toBe(1);
  expect(look(60, 40)).toBe(1); // twice at most
  expect(s.share).toBeCloseTo(0.7225);
  s.next(); expect(s.share).toBeCloseTo(0.7225);
  look(41, 60); s.next(); expect(s.share).toBeCloseTo(0.85);
  look(10, 60); s.next(); expect(s.share).toBeCloseTo(0.85);
});
