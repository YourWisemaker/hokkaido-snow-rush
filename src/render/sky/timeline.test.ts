import { expect, test } from 'vitest';
import { LOCATIONS, LOCATION_IDS } from '../../config/locations';
import { KEY, createTimeline, weatherAt } from './timeline';
import { wildAt } from './wild';

const at = (id: (typeof LOCATION_IDS)[number], seed: number, t: number) => weatherAt(LOCATIONS[id].weather, seed, t, { snow: 0, fog: 0, wind: 0, mist: 0 });

test('weather opens at the base level, stays in range, moves smoothly, and visits both clear and heavy', () => {
  for (const id of LOCATION_IDS) {
    expect(at(id, 5, 0)).toEqual({ ...LOCATIONS[id].weather, mist: 0 });
    let lo = 1, hi = 0;
    for (let seed = 1; seed < 9; seed++) for (let t = 0, last = at(id, seed, 0); t < 900; t++) {
      const w = at(id, seed, t);
      for (const k of ['snow', 'fog', 'wind', 'mist'] as const) {
        expect(w[k]).toBeGreaterThanOrEqual(0); expect(w[k]).toBeLessThanOrEqual(1);
        expect(Math.abs(w[k] - last[k])).toBeLessThan(0.12);
      }
      lo = Math.min(lo, w.snow); hi = Math.max(hi, w.snow); last = w;
    }
    expect(lo).toBeLessThan(0.16); expect(hi).toBeGreaterThan(0.6);
  }
});

test('the light stays ahead of the skier and above the horizon for the whole day', () => {
  for (const id of LOCATION_IDS) {
    const line = createTimeline(LOCATIONS[id]);
    for (const t of [0, 300, 720, 9000]) { const d = line.sample(t).sunDir; expect(d.y).toBeGreaterThan(0.05); expect(d.z).toBeLessThan(-0.7); expect(d.length()).toBeCloseTo(1); }
  }
});

test('sun plus sky light add up to the snow colour, white by day', () => {
  for (const id of LOCATION_IDS) {
    const { grade } = LOCATIONS[id].terrain, line = createTimeline(LOCATIONS[id]);
    for (const t of [0, 300, 720]) {
      const n = line.sample(t), hill = (n.sunDir.y - grade * n.sunDir.z) / Math.hypot(1, grade);
      const lit = (['r', 'g', 'b'] as const).map((c) => n.shadow[c] + KEY * hill * n.sun[c]);
      expect(lit[0]).toBeCloseTo(n.snow.r); expect(lit[2]).toBeCloseTo(n.snow.b);
      expect(Math.min(n.sun.r, n.sun.g, n.sun.b)).toBeGreaterThan(0);
      if (id === 'hirafu' || id === 'furano') for (const v of lit) expect(v).toBeGreaterThan(0.85);
    }
  }
});

test('the wild night has both the aurora and lightning, which never flashes fast', () => {
  const w = { storm: 0, flash: 0, strike: -1, az: 0 }, rises: number[] = []; let was = 0;
  for (let t = 0; t < 200; t += 1 / 60) { wildAt(t, 5, w); if (w.flash > was + 0.2) rises.push(t); was = w.flash; if (w.storm === 0) expect(w.flash).toBe(0); }
  expect(wildAt(10, 5, w).storm).toBe(0); expect(wildAt(70, 5, w).storm).toBe(1);
  expect(rises.length).toBeGreaterThan(8);
  rises.forEach((t, i) => { if (i >= 2) expect(t - rises[i - 2]).toBeGreaterThan(1); }); // under three in any second
});
