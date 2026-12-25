import { expect, it } from 'vitest';
import type { Sim } from '../../sim/sim';
import { sunlit } from './spray';

it('dims powder thrown behind a tree that hides the sun, and nowhere else', () => {
  const pine = { kind: 'pine', x: 0, y: 0, z: -10, r: 0.3, h: 12, rot: 0, scale: 1, variant: 0 };
  const sim = { chunks: new Map([[0, { index: 0, obstacles: [pine], coins: [], pickups: [], snowmen: [], landmarks: [] }]]) } as unknown as Pick<Sim, 'chunks'>;
  const low = { x: 0, y: 0.25, z: -0.97 }, high = { x: 0, y: 0.95, z: -0.3 };
  expect(sunlit(sim, low, 0, 1, 0)).toBeLessThan(0.2); // straight behind it
  expect(sunlit(sim, low, 6, 1, 0)).toBe(1); // off to the side
  expect(sunlit(sim, low, 0, 1, -14)).toBe(1); // on its sunny side
  expect(sunlit(sim, high, 0, 1, 0)).toBe(1); // sun above the crown
});
