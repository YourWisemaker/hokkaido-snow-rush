import { expect, test } from 'vitest';
import { LOCATIONS } from '../src/locations';
import type { GameEvents, LocationId } from '../src/types';
import { Emitter } from '../src/events';
import { autopilot } from '../src/autopilot';
import { DT, Sim } from '../src/sim';

const make = (id: LocationId, seed = 5) => new Sim(LOCATIONS[id], seed, new Emitter<GameEvents>());
const idle = () => ({ steer: 0, accel: false, brake: false, jump: false, boost: false });

test('the snow storm comes by itself on Kurodake and nowhere else', () => {
  for (const id of ['kurodake', 'hirafu'] as const) {
    let storms = 0;
    const sim = make(id), input = idle();
    sim.events.on('avalancheStart', (e) => { if (e.storm) storms++; });
    for (let i = 0; i < 700 / DT && sim.s < 14000; i++) { autopilot(sim, input); sim.stats.falls = 0; sim.step(input); }
    if (id === 'kurodake') expect(storms).toBeGreaterThan(0); else expect(storms).toBe(0);
  }
}, 30000);

test('its gusts push both ways and never throw boulders, a skier who dawdles is caught, one who flees gets through', () => {
  const sim = make('kurodake'), input = idle();
  let left = 0, right = 0, won = 0;
  sim.events.on('avalancheEnd', (e) => { if (e.storm && e.survived) won++; });
  for (let n = 0; n < 6; n++) {
    for (let i = 0; i < 6 / DT; i++) { autopilot(sim, input); sim.stats.falls = 0; sim.step(input); }
    sim.startStorm();
    for (let i = 0; i < 40 / DT && sim.avalanche.active; i++) {
      autopilot(sim, input); sim.stats.falls = 0; sim.step(input);
      left = Math.min(left, sim.avalanche.gust); right = Math.max(right, sim.avalanche.gust);
      expect(sim.avalanche.blocks.some((b) => b.active)).toBe(false);
    }
  }
  expect(left).toBeLessThan(-3); expect(right).toBeGreaterThan(3);
  expect(won).toBeGreaterThan(1); expect(sim.stats.stormsSurvived).toBe(won); expect(sim.stats.avalanchesSurvived).toBe(0);

  const slow = make('kurodake'), kinds: string[] = [];
  slow.events.on('crash', (e) => kinds.push(e.kind));
  for (let i = 0; i < 4 / DT; i++) slow.step(idle());
  slow.startStorm();
  for (let i = 0; i < 20 / DT && slow.avalanche.active; i++) slow.step({ ...idle(), brake: true });
  expect(kinds).toContain('storm'); expect(slow.stats.stormsSurvived).toBe(0);
});
