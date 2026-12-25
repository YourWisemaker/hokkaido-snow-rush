import { expect, test } from 'vitest';
import { LOCATIONS, LOCATION_IDS } from '../src/config/locations';
import type { GameEvents, InputState } from '../src/contracts';
import { Emitter } from '../src/core/events';
import { autopilot } from '../src/sim/autopilot';
import { DT, Sim } from '../src/sim/sim';

const idle = (): InputState => ({ steer: 0, accel: false, brake: false, jump: false, boost: false });

test.each(LOCATION_IDS)('%s: the Yeti can be overtaken at full effort, and floors a dawdler once', (id) => {
  let passed = 0, late = 0;
  for (let seed = 1; seed <= 6; seed++) for (const lazy of [false, true]) {
    const sim = new Sim(LOCATIONS[id], seed, new Emitter<GameEvents>()), input = idle(), ends: boolean[] = [];
    for (let i = 0; i < 6 / DT; i++) { autopilot(sim, input); sim.step(input); }
    sim.events.on('yetiEnd', (e) => ends.push(e.passed)); sim.events.on('crash', () => { sim.stats.falls = 0; });
    sim.startYeti();
    for (let i = 0; i < 60 / DT && sim.yeti.active; i++) {
      autopilot(sim, input);
      if (lazy) { input.accel = input.boost = false; input.brake = sim.skier.speed > 12; }
      sim.step(input);
    }
    expect(ends).toHaveLength(1);
    if (!lazy && ends[0]) passed++;
    if (lazy && !ends[0]) late++;
  }
  expect(passed).toBeGreaterThanOrEqual(4);
  expect(late).toBeGreaterThanOrEqual(5);
}, 60_000);

test('running out of time costs one fall, and none under a shield', () => {
  for (const shield of [0, 60]) {
    const sim = new Sim(LOCATIONS.hirafu, 5, new Emitter<GameEvents>());
    sim.startYeti();
    Object.assign(sim.yeti, { mode: 'chase', left: DT / 2, z: sim.skier.z - 50 });
    sim.shield = shield;
    sim.step(idle());
    expect(sim.stats.falls).toBe(shield ? 0 : 1);
    expect(sim.yeti.mode).toBe('won');
  }
});

test('the Yuki-onna races like the Yeti, and beating her counts on its own', () => {
  const sim = new Sim(LOCATIONS.teine, 5, new Emitter<GameEvents>()), ends: unknown[] = [];
  sim.events.on('yetiEnd', (e) => ends.push(e));
  sim.startOnna();
  Object.assign(sim.yeti, { mode: 'chase', z: sim.skier.z + 5 });
  sim.step(idle());
  expect(ends).toEqual([{ passed: true, onna: true }]);
  expect([sim.stats.onnasBeaten, sim.stats.yetisBeaten]).toEqual([1, 0]);
});

test('the avalanche and the Yeti never come together', () => {
  const sim = new Sim(LOCATIONS.hirafu, 5, new Emitter<GameEvents>());
  sim.startYeti(); sim.startAvalanche();
  expect(sim.avalanche.active).toBe(false);
});

test('every danger counts as a chase, for the music', () => {
  for (const start of ['startYeti', 'startOnna', 'startAvalanche', 'startBear', 'startSnowmen'] as const) {
    const sim = new Sim(LOCATIONS.teine, 5, new Emitter<GameEvents>());
    expect(sim.chased).toBe(false);
    sim[start]();
    sim.step({ steer: 0, accel: false, brake: false, jump: false, boost: false });
    expect(sim.chased, start).toBe(true);
  }
});
