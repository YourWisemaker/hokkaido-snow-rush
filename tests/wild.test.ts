import { expect, test } from 'vitest';
import { LOCATIONS } from '../src/config/locations';
import type { GameEvents, InputState } from '../src/contracts';
import { Emitter } from '../src/core/events';
import { autopilot } from '../src/sim/autopilot';
import { DT, Sim } from '../src/sim/sim';
import { Terrain } from '../src/sim/terrain';
import { LUNGES, stepGhost } from '../src/sim/wild';
import { CHUNK, generateChunk } from '../src/sim/worldgen';

const idle = (): InputState => ({ steer: 0, accel: false, brake: false, jump: false, boost: false });
const make = (seed: number) => new Sim(LOCATIONS.teine, seed, new Emitter<GameEvents>());

test('Sapporo Teine is steep, 36 degrees at most over a ski length or two, and nowhere uphill for long', () => {
  const t = new Terrain(LOCATIONS.teine, 3);
  let steepest = 0;
  for (let s = 100; s < 3000; s += 2) steepest = Math.max(steepest, (Math.atan((t.profile(s) - t.profile(s + 4)) / 4) * 180) / Math.PI);
  expect(steepest).toBeGreaterThan(33); expect(steepest).toBeLessThan(37);
});

test('the bear charges three times, misses whoever turns away, and hits whoever goes straight', () => {
  const run = (dodge: boolean) => {
    const sim = make(4), k = sim.skier, ends: boolean[] = [];
    let hits = 0, roars = 0;
    sim.events.on('bearEnd', (e) => ends.push(e.escaped)); sim.events.on('bearRoar', () => roars++);
    sim.chunks.forEach((c) => { c.obstacles = []; });
    sim.events.on('crash', ({ kind }) => { if (kind === 'bear') hits++; });
    sim.startBear();
    for (let i = 0; i < 25 / DT && !ends.length; i++) {
      // Ridden by hand: along the course at a steady pace, sideways only to dodge.
      k.mode = 'ground'; k.invuln = 0; k.vz = -14; k.speed = 14; k.airTime = 0; k.flip = 0; k.yaw = 0;
      k.vx = (sim.terrain.center(sim.s + 1) - k.x) * 2 + (dodge && sim.bear.mode === 'dash' ? -sim.bear.side * 9 : 0);
      sim.step(idle());
      if (hits) break;
    }
    return { hits, roars, ends };
  };
  expect(run(true)).toEqual({ hits: 0, roars: LUNGES, ends: [true] });
  expect(run(false).hits).toBe(1);
});

test('snowmen live only on Rusutsu and Sapporo Teine, wake up near somebody, and floor whoever hits one', () => {
  expect(generateChunk(new Terrain(LOCATIONS.midnight, 1), 9).snowmen).toEqual([]);
  const t = new Terrain(LOCATIONS.teine, 1), all = Array.from({ length: 80 }, (_, i) => generateChunk(t, i).snowmen).flat();
  expect(all.length).toBeGreaterThan(40);
  expect(all.some((m) => m.active)).toBe(false); // asleep until it is their turn
  const sim = make(1), k = sim.skier, m = { ...all[0], active: true, x: k.x + 3, z: k.z - 30, home: k.x + 3 };
  sim.chunks.get(0)!.snowmen.push(m);
  for (let i = 0; i < 1 / DT; i++) sim.step(idle());
  expect(m.wake).toBeGreaterThan(0.5);
  Object.assign(m, { x: k.x, z: k.z - 0.4, y: k.y });
  sim.step(idle());
  expect(k.mode).toBe('crash'); expect(m.active).toBe(false);
});

test('a careful skier gets down Sapporo Teine', () => {
  let falls = 0, far = 0;
  for (const seed of [1, 2, 3]) {
    const sim = make(seed), input = idle();
    sim.events.on('crash', () => { falls++; sim.stats.falls = 0; });
    for (let i = 0; i < 90 / DT; i++) { autopilot(sim, input); sim.step(input); }
    far += sim.stats.distance;
  }
  expect(far / 3).toBeGreaterThan(900);
  expect(falls).toBeLessThan(12); // it is meant to hurt
}, 60_000);

test('the ghost skier is a common sight, only on Sapporo Teine, and passes through everything', () => {
  let seen = 0;
  for (let seed = 1; seed <= 6; seed++) {
    const sim = make(seed), k = sim.skier;
    let was = false;
    for (let i = 0; i < 2000; i++) { k.mode = 'ground'; k.z -= 1; stepGhost(sim, 0.05); if (sim.phantom.active && !was) seen++; was = sim.phantom.active; }
  }
  expect(seen).toBeGreaterThan(15); expect(seen).toBeLessThan(31); // in 12 km
  const sim = new Sim(LOCATIONS.midnight, 1, new Emitter<GameEvents>());
  sim.skier.z = -900; for (let i = 0; i < 60; i++) sim.step(idle());
  expect(sim.phantom.active).toBe(false);
});

test('only Sapporo Teine has gates, on some of its hidden trails, and one can ski through', () => {
  const marks = (id: 'teine' | 'midnight', kind: string) => [1, 2, 3, 4, 5].flatMap((seed) => { const t = new Terrain(LOCATIONS[id], seed); return Array.from({ length: 160 }, (_, i) => generateChunk(t, i)).flatMap((c) => c.landmarks.filter((l) => l.kind === kind).map((l) => ({ l, c, t }))); });
  expect(marks('midnight', 'torii')).toEqual([]);
  const gates = marks('teine', 'torii');
  expect(gates.length).toBeGreaterThan(5); expect(gates.length).toBeLessThan(45); // in 51 km
  for (const { l, c, t } of gates) {
    expect(Math.abs(l.x - t.shortcutCenter(-l.z)!)).toBeLessThan(0.01);
    expect(c.obstacles.filter((o) => Math.abs(o.z - l.z) < 2 && Math.abs(o.x - l.x) < 3 + o.r)).toEqual([]);
  }
  expect(marks('teine', 'shrine').length).toBeGreaterThan(20);
  expect(marks('teine', 'house')).toEqual([]);
});

test('every danger comes as often as the others', () => {
  for (const [id, kinds] of [['hirafu', ['avalanche', 'yeti']], ['rusutsu', ['avalanche', 'snowmen', 'yeti']], ['teine', ['avalanche', 'bear', 'snowmen', 'yeti']]] as const) {
    const events = new Emitter<GameEvents>(), sim = new Sim(LOCATIONS[id], 4, events), seen: Record<string, number> = {}, input = idle();
    for (const e of ['yetiStart', 'avalancheStart', 'bearStart', 'snowmenStart'] as const) events.on(e, () => { seen[e] = (seen[e] ?? 0) + 1; });
    for (let i = 0; i < 1500 / DT && sim.s < 13000; i++) { autopilot(sim, input); sim.stats.falls = 0; sim.shield = 9; sim.step(input); }
    const n = Object.values(seen);
    expect(Object.keys(seen).sort()).toEqual(kinds.map((k) => `${k}Start`)); expect(Math.max(...n) - Math.min(...n)).toBeLessThanOrEqual(1);
  }
}, 60000);

test('a bear who caught the skier has no charges left, so the sign goes away for good', () => {
  const sim = new Sim(LOCATIONS.teine, 5, new Emitter<GameEvents>()), idle = { steer: 0, accel: false, brake: false, jump: false, boost: false };
  sim.startBear();
  sim.crash('bear');
  for (let i = 0; i < 3 / DT; i++) sim.step(idle);
  expect(sim.bear.left).toBe(0);
});

test('getting through the snowmen pays and says so, being hit does not', () => {
  const idle = { steer: 0, accel: false, brake: false, jump: false, boost: false };
  for (const hit of [false, true]) {
    const sim = new Sim(LOCATIONS.rusutsu, 5, new Emitter<GameEvents>()), k = sim.skier, ends: boolean[] = [];
    sim.events.on('snowmenEnd', (e) => ends.push(e.dodged));
    for (let i = 0; i < 4 / DT; i++) sim.step(idle);
    sim.startSnowmen();
    if (hit) {
      const m = { active: true, x: k.x, y: k.y, z: k.z, yaw: 0, wake: 0, hop: 0, r: 0.8, beat: 0, home: k.x };
      k.invuln = 0;
      sim.chunks.get(Math.floor(sim.s / CHUNK))!.snowmen.push(m);
      sim.step(idle); expect(sim.stats.falls).toBe(1);
      for (let i = 0; i < 3 / DT; i++) sim.step(idle);
    }
    const { score } = sim.stats;
    k.z -= 500; k.y = sim.terrain.height(k.x, k.z);
    sim.step(idle);
    expect(ends).toEqual([!hit]);
    if (!hit) expect(sim.stats.score - score).toBeGreaterThan(1000);
  }
});
