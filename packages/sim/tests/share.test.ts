import { expect, test } from 'vitest';
import { LOCATIONS } from '../src/locations';
import type { GameEvents, LocationId } from '../src/types';
import { Emitter } from '../src/events';
import { gather, knock } from '../src/share';
import { DT, Sim } from '../src/sim';
import { CHUNK } from '../src/worldgen';

const brake = { steer: 0, accel: false, brake: true, jump: false, boost: false };
const make = (id: LocationId = 'hirafu', rivals = 5) => new Sim(LOCATIONS[id], 3, new Emitter<GameEvents>(), undefined, { finish: false, rivals });

test('a rival takes coins, hearts, shields and boosts, and nobody else gets them', () => {
  const sim = make(), p = sim.npcs[0], r = p.rival!, c = sim.chunks.get(Math.floor(-p.z / CHUNK))!, at = { x: p.x, y: p.y + 0.9, z: p.z, taken: false };
  const coin = { ...at, value: 80 }, finds = (['heart', 'shield', 'boost'] as const).map((kind) => ({ ...at, kind }));
  c.coins = [coin]; c.pickups = finds;
  gather(sim, p, DT);
  expect(r).toMatchObject({ coins: 80, hearts: 4 }); expect(r.shield).toBeGreaterThan(10); expect(r.boost).toBeGreaterThan(1);
  expect(coin.taken && finds.every((f) => f.taken)).toBe(true); expect(sim.stats.coins).toBe(0);
  knock(sim, p); expect(r.fell).toBe(0); // the shield holds
  r.shield = 0;
  knock(sim, p); expect(r.fell).toBeGreaterThan(0); expect(r.hearts).toBe(3);
});

test('snowmen, boulders, the avalanche and the bear floor rivals too', () => {
  const floors = (set: (sim: Sim) => void) => { const sim = make(), p = sim.npcs[0]; sim.step(brake); set(sim); for (let i = 0; i < 3; i++) sim.step(brake); return p.rival!.fell > 0 && sim.skier.mode !== 'crash'; };
  const near = (sim: Sim) => { const { x, y, z } = sim.npcs[0]; return { x, y, z: z - 0.3 }; };
  expect(floors(() => {})).toBe(false);
  expect(floors((sim) => sim.chunks.get(0)!.snowmen.push({ ...near(sim), active: true, yaw: 0, wake: 0, hop: 0, r: 0.8, beat: 0, home: sim.npcs[0].x }))).toBe(true);
  expect(floors((sim) => Object.assign(sim.avalanche.blocks[0], near(sim), { active: true, landed: true, r: 0.8, vx: 0, vz: -5 }))).toBe(true);
  expect(floors((sim) => { Object.assign(sim.avalanche, { active: true, s: -sim.npcs[0].z - 1, time: 5, intensity: 1 }); sim.npcs[0].rival!.facing = true; sim.skier.invuln = 9; })).toBe(true);
  expect(floors((sim) => { const at = near(sim); sim.skier.invuln = 9; Object.assign(sim.bear, { mode: 'dash', left: 3, prey: sim.npcs[0], time: 0, toX: at.x, toZ: at.z, ...at }); })).toBe(true);
});

test('the Yeti races one person at a time: a rival\'s duel is no danger to the player', () => {
  const sim = make('teine'), kinds = new Set<string>(), input = { ...brake, brake: false };
  sim.events.on('rival', (e) => kinds.add(e.what));
  let duels = 0, was = false;
  for (let i = 0; i < 400 / DT && sim.s < 9000; i++) {
    const { yeti: y, npcs } = sim;
    sim.shield = 9; sim.stats.falls = 0; for (const p of npcs) if (p.rival) p.rival.hearts = 3;
    sim.step(input);
    if (y.who && y.active && !was) { duels++; const rest = sim.avalanche.active || sim.bear.mode !== 'off'; if (!rest) expect(sim.chased).toBe(false); }
    was = !!y.who && y.active;
  }
  expect(duels).toBeGreaterThan(0); // how many depends on who is near when
  expect(kinds.has('won') || kinds.has('lost')).toBe(true);
}, 60_000);
