import { expect, test } from 'vitest';
import { LOCATIONS, LOCATION_IDS } from '../src/config/locations';
import type { GameEvents, InputState, Pickup } from '../src/contracts';
import { Emitter } from '../src/core/events';
import { MAX_FALLS } from '../src/sim/race';
import { DT, SHIELD_TIME, Sim } from '../src/sim/sim';
import { Terrain } from '../src/sim/terrain';
import { generateChunk } from '../src/sim/worldgen';

const idle: InputState = { steer: 0, accel: false, brake: false, jump: false, boost: false };
const make = () => new Sim(LOCATIONS.hirafu, 5, new Emitter<GameEvents>());
const give = (sim: Sim, kind: Pickup['kind']) => {
  const k = sim.skier;
  sim.chunks.get(Math.floor(sim.s / 64))!.pickups.push({ kind, x: k.x, y: k.y + 1, z: k.z, taken: false });
  sim.step(idle);
};

test('hearts, shields and boosts are rare and lie in the middle of the piste', () => {
  const found = { heart: 0, shield: 0, boost: 0 };
  for (const id of LOCATION_IDS) for (let seed = 1; seed <= 3; seed++) {
    const t = new Terrain(LOCATIONS[id], seed);
    for (let i = 0; i < 150; i++) for (const p of generateChunk(t, i).pickups) { found[p.kind]++; expect(Math.abs(p.x - t.center(-p.z))).toBeLessThan(2.1); }
  }
  for (const n of Object.values(found)) { expect(n).toBeGreaterThan(100); expect(n).toBeLessThan(230); } // in 144 km
});

test('a heart is one more fall', () => {
  const sim = make();
  give(sim, 'heart');
  expect(sim.lives).toBe(MAX_FALLS + 1);
  for (let i = 0; i < 9; i++) give(sim, 'heart');
  expect(sim.lives).toBe(5);
});

test('a bolt fills the boost bar', () => {
  const sim = make();
  sim.skier.boost = 0.1;
  give(sim, 'boost');
  expect(sim.skier.boost).toBe(1);
});

test('a shield stops every fall on the piste and is gone off it', () => {
  const sim = make();
  give(sim, 'shield');
  sim.crash('test');
  expect(sim.skier.mode).not.toBe('crash'); expect(sim.stats.falls).toBe(0);
  sim.skier.x = sim.terrain.center(sim.s) + sim.terrain.halfWidth(sim.s) + 6;
  sim.step(idle);
  expect(sim.shield).toBe(0);
  sim.crash('test');
  expect(sim.stats.falls).toBe(1);
});

test('a shield runs out by itself', () => {
  const sim = make(), k = sim.skier;
  let ended = 0;
  sim.events.on('shieldEnd', () => ended++);
  give(sim, 'shield');
  const run = (seconds: number) => { for (let i = 0; i < seconds / DT; i++) { k.x = sim.terrain.center(sim.s); k.invuln = 9; sim.step(idle); } };
  run(SHIELD_TIME - 1); expect(sim.shield).toBeGreaterThan(0);
  run(1.1); expect(sim.shield).toBe(0); expect(ended).toBe(1);
});

test('avalanche blocks land ahead with time to react, and hit only what they touch', () => {
  const sim = make(), k = sim.skier;
  k.invuln = 1e9; k.speed = 18; k.vz = -18; // a rider who never falls, to see where the blocks go
  let landed = 0;
  const off = sim.events.on('blockLand', ({ z }) => { landed++; const ahead = k.z - z; if (ahead > 0) expect(ahead / Math.max(4, k.speed * 0.6)).toBeGreaterThan(1.2); });
  sim.startAvalanche();
  for (let i = 0; i < 20 / DT; i++) sim.step(idle);
  expect(landed).toBeGreaterThan(4);
  off();
  sim.avalanche.active = false;
  const b = sim.avalanche.blocks[0];
  for (const q of sim.avalanche.blocks) q.active = false;
  k.invuln = 0; Object.assign(b, { active: true, landed: true, x: k.x, z: k.z - 0.5, y: k.y, vx: 0, vz: -5, r: 1 });
  sim.step(idle);
  expect(k.mode).toBe('crash'); expect(b.active).toBe(false);
});
