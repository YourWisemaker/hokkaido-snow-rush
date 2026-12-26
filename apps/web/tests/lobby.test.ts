import { expect, test } from 'vitest';
import { frameLobby, place, PLACES } from '../src/game/lobby';

test('everybody in the lobby has a place of their own and is in the picture', () => {
  for (const aspect of [390 / 844, 844 / 390, 1280 / 720, 1024 / 1366]) {
    const tall = aspect < 0.8, at = Array.from({ length: PLACES }, (_, i) => place(i, tall)), { dist, fov, aim } = frameLobby(aspect).photo;
    expect(at[0]).toEqual({ x: 0, z: 0 });
    for (const [i, a] of at.entries()) {
      for (const b of at.slice(i + 1)) expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(1.2);
      const half = Math.tan((fov * Math.PI) / 360) * aspect * dist;
      expect(Math.abs(a.x - aim!.x) + 0.4).toBeLessThan(half);
    }
  }
});
