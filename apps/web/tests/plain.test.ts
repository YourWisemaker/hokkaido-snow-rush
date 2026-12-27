import { expect, test } from 'vitest';
import type { GearLook } from '../src/contracts';
import { plainColours } from '../src/render/skier/plain';

test('very low quality has a colour for every part, and the clothes keep theirs', () => {
  const all = plainColours({ jacket: '#ff0000', jacketAccent: '#ffffff', pants: '#00ff00', hat: '#0000ff', skis: '#ffff00', goggles: '#00ffff' } as GearLook);
  expect(all).toHaveLength(128);
  for (const c of all) expect(Number.isFinite(c.x + c.y + c.z)).toBe(true);
  expect(all[0].x).toBeGreaterThan(all[0].y);
  expect(all[1].y).toBeGreaterThan(all[1].x);
  expect(all[12]).toEqual(all[101]);
});
