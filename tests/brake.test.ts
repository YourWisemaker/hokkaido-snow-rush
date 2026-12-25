import { expect, test } from 'vitest';
import { LOCATIONS, LOCATION_IDS } from '../src/config/locations';
import { BASE_STATS, createSkier, stepSkier } from '../src/sim/skier';
import { Terrain } from '../src/sim/terrain';

/** Four seconds from 112 km/h on a bare hill. `tap` is how many steps the brake is held and let go in turn, 0 = held. */
function brake(id: (typeof LOCATION_IDS)[number], seed: number, steer: number, tap: number) {
  const t = new Terrain(LOCATIONS[id], seed), k = createSkier(), s = 200 + seed * 37;
  Object.assign(k, { x: t.center(s), z: -s, vz: -31, speed: 31 });
  k.y = t.height(k.x, k.z);
  let falls = 0;
  for (let i = 0; i < 480; i++) {
    if (tap && k.speed < 28) { const f = 31 / k.speed; k.vx *= f; k.vy *= f; k.vz *= f; k.speed = 31; }
    stepSkier(k, { steer, accel: false, brake: !tap || i % (2 * tap) > tap, jump: false, boost: false }, t, BASE_STATS, 1 / 120, (e) => { if (e.type === 'crash' && k.natural) falls++; });
  }
  return { falls, kmh: k.speed * 3.6 };
}
test.each(LOCATION_IDS)('%s: over 100 km/h the brake slows the skier and never floors them', (id) => {
  let kmh = 0;
  for (let seed = 1; seed <= 20; seed++) {
    for (const steer of [0, 0.4, -1]) expect(brake(id, seed, steer, 45).falls).toBe(0);
    kmh += brake(id, seed, 0, 0).kmh / 20;
  }
  expect(kmh).toBeLessThan(85);
});
