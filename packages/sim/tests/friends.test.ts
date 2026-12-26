import { expect, test } from 'vitest';
import { Emitter } from '../src/events';
import { LOCATIONS } from '../src/locations';
import { follow, PRIZE, seat, type Seen } from '../src/race';
import { Terrain } from '../src/terrain';
import { DT, Sim } from '../src/sim';
import type { GameEvents, InputState } from '../src/types';

const IDLE: InputState = { steer: 0, accel: true, brake: false, jump: false, boost: false };
const race = (you: number) => new Sim(LOCATIONS.hirafu, 5, new Emitter<GameEvents>(), undefined, { finish: true, rivals: 0, friends: { names: ['Aki', 'Beni', 'Chika'], you } });
const friends = (sim: Sim) => sim.npcs.filter((p) => p.rival);
const seen = (s: number, more: Partial<Seen> = {}): Seen => ({ x: 0, y: 0, z: -s, yaw: 0, lean: 0, speed: 20, hearts: 3, down: false, ...more });

test('everybody stands in the same place on every machine', () => {
  const a = race(0), b = race(1);
  expect(a.finish).toBe(b.finish);
  expect(friends(a).map((p) => p.rival!.name)).toEqual(['Beni', 'Chika']);
  expect(friends(a)[0].x).toBeCloseTo(b.skier.x);
  expect(friends(b)[0].x).toBeCloseTo(a.skier.x);
});

test('six stand on the piste of every mountain, with room between them', () => {
  for (const loc of Object.values(LOCATIONS)) {
    const t = new Terrain(loc, 5), x = [0, 1, 2, 3, 4, 5].map((i) => seat(t, i, 6));
    for (const p of x) expect(Math.abs(p - t.center(8))).toBeLessThanOrEqual(t.halfWidth(8) - 1.5 + 1e-9);
    expect(x[1] - x[0]).toBeGreaterThan(1.2);
  }
});

test('a friend goes where the network says, falls only when told, and is no danger and no prize', () => {
  const sim = race(0), [p] = friends(sim);
  for (let i = 0; i < 120; i++) sim.step(IDLE);
  expect(p.z).toBe(-8);
  follow(p, seen(300), sim.terrain);
  expect(sim.standings()[0]).toMatchObject({ name: 'Beni', hearts: 3 });
  follow(p, seen(310, { down: true, hearts: 2 }), sim.terrain);
  sim.step(IDLE);
  expect(p.rival!.fell).toBeGreaterThan(0);
  expect(p.rival!.hearts).toBe(2);
  follow(p, seen(sim.s, { x: sim.skier.x, y: sim.skier.y }), sim.terrain); // right on top of the player
  expect(p.rival!.fell).toBe(0);
  sim.step(IDLE);
  expect(sim.skier.mode).not.toBe('crash');
  follow(p, seen(sim.finish + 5), sim.terrain);
  sim.skier.z = -sim.finish + 0.1; sim.skier.x = sim.terrain.center(sim.finish);
  for (let t = 0; t < 1 && !sim.place; t += DT) sim.step(IDLE);
  expect(p.rival!.time).toBe(0); // only the server says who is over the line
  expect(sim.place).toBe(1);
  expect(sim.prize).toBe(PRIZE[0]);
});
