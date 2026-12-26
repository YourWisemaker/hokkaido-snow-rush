import { expect, test } from 'vitest';
import { stops } from '../src/render/dice';

test('the dice of a pull stop one by one, the rarest last and after a pause', () => {
  const at = stops(['r', 'ssr', 'r', 'sr', 'r']);
  expect([...at].sort((a, b) => a - b)).toEqual([at[0], at[2], at[4], at[3], at[1]]);
  expect(at[1] - at[3]).toBeGreaterThan(at[3] - at[4]);
  expect(new Set(stops(Array(10).fill('r'))).size).toBe(10);
});
