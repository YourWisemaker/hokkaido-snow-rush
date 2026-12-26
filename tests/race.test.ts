import { expect, test } from 'vitest';
import { LOCATIONS, LOCATION_IDS } from '../src/config/locations';
import type { GameEvents, InputState, LocationId } from '../src/contracts';
import { Emitter } from '../src/core/events';
import { autopilot } from '../src/sim/autopilot';
import { lineUp, MAX_FALLS, outran, PRIZE, trip } from '../src/sim/race';
import { DT, Sim } from '../src/sim/sim';

const make = (id: LocationId, seed: number, rivals: number) => new Sim(LOCATIONS[id], seed, new Emitter<GameEvents>(), undefined, { finish: true, rivals });
const idle = (): InputState => ({ steer: 0, accel: false, brake: false, jump: false, boost: false });

test.each(LOCATION_IDS)('%s: rivals join the skiers on the hill, they do not replace them', (id) => {
  const crowd = (rivals: number) => make(id, 1, rivals).npcs.filter((p) => !p.rival).length;
  expect(crowd(0)).toBeGreaterThan(0);
  expect(crowd(5)).toBe(crowd(0));
});

test.each(LOCATION_IDS)('%s: a clean run places well, and the prize fits the place', (id) => {
  const ends: string[] = [], places: number[] = [];
  for (const seed of [1, 2]) {
    const sim = make(id, seed, 5), input = idle();
    let dangers = 0, strays = 0;
    for (const e of ['yetiStart', 'avalancheStart', 'bearStart', 'snowmenStart'] as const) sim.events.on(e, () => { dangers++; });
    sim.events.on('runEnd', (e) => ends.push(e.reason));
    for (let i = 0; i < 200 / DT && !sim.over; i++) {
      autopilot(sim, input); sim.step(input);
      sim.stats.falls = 0;
      if (i % 12 === 0) for (const p of sim.npcs) if (!p.rival?.fell && Math.abs(p.x - sim.terrain.center(-p.z)) > sim.terrain.halfWidth(-p.z)) strays++;
      if (i % 600 === 0) for (const c of sim.chunks.values()) expect(c.coins).toEqual([]);
    }
    places.push(sim.place);
    expect(sim.standings()).toHaveLength(6);
    expect(sim.standings().findIndex((r) => r.you) + 1).toBe(sim.place);
    expect(sim.prize).toBe(PRIZE[6 - sim.place]);
    expect(sim.stats.coins).toBe(0);
    expect(dangers).toBeGreaterThanOrEqual(2); expect(strays).toBe(0);
  }
  expect(ends).toEqual(['finish', 'finish']);
  for (const p of places) expect(p).toBeLessThanOrEqual(5);
}, 60_000);

test('standing still comes last, and giving up pays nothing', () => {
  const sim = make('hirafu', 3, 5), input = { ...idle(), brake: true };
  for (let i = 0; i < 20 / DT; i++) sim.step(input);
  expect(sim.standings().at(-1)!.you).toBe(true);
  sim.end('quit');
  expect(sim.place).toBe(0); expect(sim.prize).toBe(0);
});

test('nobody is floored on the start line, and rivals can be shouldered', () => {
  for (const id of LOCATION_IDS) {
    const sim = make(id, 7, 5), input = idle();
    let falls = 0; sim.events.on('crash', ({ kind }) => { if (kind === 'skier') falls++; });
    for (let i = 0; i < 8 / DT; i++) { autopilot(sim, input); sim.step(input); }
    expect(falls).toBe(0);
  }
});

test('beating fewer rivals pays less', () => { for (let i = 1; i < PRIZE.length; i++) expect(PRIZE[i]).toBeGreaterThan(PRIZE[i - 1]); });

test('the boost bar fills by itself in a race, and only there', () => {
  const fill = (finish: boolean) => { const sim = new Sim(LOCATIONS.hirafu, 3, new Emitter<GameEvents>(), undefined, { finish, rivals: 0 }); sim.skier.boost = 0; for (let i = 0; i < 5 / DT; i++) sim.step({ ...idle(), brake: true }); return sim.skier.boost; };
  expect(fill(true)).toBeGreaterThan(0.15); expect(fill(false)).toBe(0);
});

test('a rival gets up twice, and the third fall puts them out, last on the list', () => {
  const sim = make('hirafu', 3, 5), p = sim.npcs[4], brake = { ...idle(), brake: true };
  const wait = (s: number) => { for (let i = 0; i < s / DT; i++) sim.step(brake); };
  wait(2);
  for (let left = MAX_FALLS - 1; left >= 0; left--) {
    while (p.rival!.fell) wait(0.1);
    const z = p.z;
    trip(p, sim.terrain);
    expect(p.rival!.hearts).toBe(left);
    wait(2); expect(p.rival!.fell).toBeGreaterThan(1); expect(z - p.z).toBeLessThan(60);
  }
  wait(8);
  const { z } = p; wait(1);
  expect(p.z).toBe(z); expect(sim.standings().at(-1)!.name).toBe(p.rival!.name);
});

test('an endless run is won by being the farthest down, from 1,000 m on, against somebody', () => {
  const who = (you: boolean, s: number) => ({ name: 'x', you, s, time: 0, hearts: 3, coins: 0, mark: '' });
  expect(outran([who(true, 1500), who(false, 1400)], 1500)).toBe(true);
  expect(outran([who(true, 1500), who(false, 1600)], 1500)).toBe(false);
  expect(outran([who(true, 900), who(false, 100)], 900)).toBe(false);
  expect(outran([who(true, 1500)], 1500)).toBe(false);
});

test('about one line-up in twenty has a Yeti in it, never two', () => {
  const t = make('hirafu', 1, 0).terrain, runs = 2000;
  let met = 0;
  for (let seed = 0; seed < runs; seed++) {
    const list = lineUp(Object.assign(Object.create(t), { seed }), 1 + (seed % 5)).map((p) => p.rival!), yetis = list.filter((r) => r.yeti);
    expect(yetis.length).toBeLessThanOrEqual(1); expect(list.filter((r) => r.name === 'YETI')).toEqual(yetis);
    met += yetis.length;
  }
  expect(met / runs).toBeGreaterThan(0.035); expect(met / runs).toBeLessThan(0.065);
});

test('rivals draw their names from all 44, each once in a race', () => {
  const t = make('hirafu', 1, 0).terrain, seen = new Set<string>();
  for (let seed = 0; seed < 400; seed++) {
    const names = lineUp(Object.assign(Object.create(t), { seed }), 5).map((p) => p.rival!.name);
    expect(new Set(names).size).toBe(5);
    for (const n of names) if (n !== 'YETI') seen.add(n);
  }
  expect(seen.size).toBe(44);
});

test('beating five rivals to the line counts, beating four does not', () => {
  for (const [ahead, sweeps] of [[0, 1], [1, 0]]) {
    const sim = make('hirafu', 3, 5), input = idle();
    sim.npcs.forEach((p, i) => { if (p.rival && i < ahead) p.rival.time = 0.001; });
    sim.skier.z = -sim.finish + 1;
    for (let i = 0; i < 2 / DT && !sim.place; i++) sim.step(input);
    expect(sim.place).toBe(ahead + 1);
    expect(sim.stats.sweeps).toBe(sweeps);
  }
});
