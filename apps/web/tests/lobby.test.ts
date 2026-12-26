import { expect, test } from 'vitest';
import { frameLobby, isClose, place, PLACES, placesFor } from '../src/game/lobby';

test('everybody in the lobby has a place of their own and is in the picture', () => {
  for (const aspect of [390 / 844, 844 / 390, 1280 / 720, 1024 / 1366]) for (const people of [1, 2, 4, 6]) {
    const n = placesFor(people, aspect), at = Array.from({ length: n }, (_, i) => place(i, isClose(n, aspect))), { dist, fov, aim } = frameLobby(aspect, n).photo;
    expect(n).toBeGreaterThanOrEqual(Math.min(PLACES, people + 1)); // room for a + as long as somebody can still come
    expect(at[0]).toEqual({ x: 0, z: 0 });
    for (const [i, a] of at.entries()) {
      for (const b of at.slice(i + 1)) expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(1.1);
      expect(Math.abs(a.x - aim!.x) + 0.4).toBeLessThan(Math.tan((fov * Math.PI) / 360) * aspect * dist);
    }
  }
});
