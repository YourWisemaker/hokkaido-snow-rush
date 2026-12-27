import { expect, test } from 'vitest';
import { bands, lodMask, MARGIN } from './lod';

test('every distance in view has a level, and crossfades have both', () => {
  for (const tier of ['low', 'medium', 'high'] as const) for (const trees of [1.1, 2.2]) for (const reach of [1, 0.35]) {
    const b = bands(tier, 980, trees, reach);
    for (let d = 0; d <= b.end[1]; d++) expect(lodMask(d, b)).toBeGreaterThan(0);
    expect(lodMask((b.near[0] + b.near[1]) / 2, b)).toBe(3);
    expect(lodMask((b.mid[0] + b.mid[1]) / 2, b)).toBe(6);
    expect(lodMask(b.end[1] + MARGIN + 1, b)).toBe(0);
  }
});
