import { describe, expect, it } from 'vitest';
import { LOCATIONS, LOCATION_IDS } from '../src/config/locations';
import type { GameEvents, InputState, LocationId } from '../src/contracts';
import { Emitter } from '../src/core/events';
import { autopilot } from '../src/sim/autopilot';
import { DT, Sim } from '../src/sim/sim';
import { scoreTrick } from '../src/sim/tricks';

const idle = (): InputState => ({ steer: 0, accel: false, brake: false, jump: false, boost: false });
const make = (id: LocationId = 'hirafu', seed = 5) => new Sim(LOCATIONS[id], seed, new Emitter<GameEvents>());
const run = (sim: Sim, p: Partial<InputState>, sec: number) => { const i = { ...idle(), ...p }; for (let f = 0; f < Math.round(sec / DT); f++) sim.step(i); };
/** Open snow: no hazards, no other skiers. */
const clear = (sim: Sim) => { sim.npcs.length = 0; for (const c of sim.chunks.values()) c.obstacles.length = 0; };
const lands = (sim: Sim) => { const out: number[] = []; sim.events.on('land', (e) => out.push(e.airTime)); return out; };

describe('jumping', () => {
  it('a one step tap still hops at least 0.4 s', () => {
    const s = make(); clear(s); run(s, {}, 1);
    const air = lands(s);
    run(s, { jump: true }, DT); run(s, {}, 2);
    expect(Math.max(0, ...air)).toBeGreaterThan(0.4);
  });
  it('keys held through takeoff do not flip or spin, a fresh press does', () => {
    const s = make(); clear(s); run(s, {}, 1);
    const held = { accel: true, steer: 1 };
    run(s, { ...held, jump: true }, 0.4); run(s, held, 0.5);
    expect(s.skier.mode).toBe('air');
    expect(s.skier.flip).toBe(0);
    expect(Math.abs(s.skier.spin)).toBeLessThan(0.6);
    run(s, {}, DT); run(s, { accel: true }, 0.2);
    expect(s.skier.flip).toBeLessThan(-0.3);
  });
  it('natural air scores nothing without rotation', () => {
    expect(scoreTrick({ airTime: 1.5, flip: 0, spin: 0, grab: 1, natural: true })).toBeNull();
    expect(scoreTrick({ airTime: 1.5, flip: 0, spin: 0, grab: 0 })?.nameEn).toBe('Big Air');
  });
  it('kickers give big air, and a tapped-in backflip or 360 lands', () => {
    for (const trick of [{}, { brake: true }, { steer: 1 }] as Partial<InputState>[]) {
      let tried = 0, landed = 0; const notes: string[] = [];
      for (let slot = 1; slot < 60 && tried < 6; slot++) {
        const s = make('rusutsu'); const kick = s.terrain.kicker(slot);
        if (!kick) continue;
        tried++;
        const k = s.skier;
        const from = kick.s - kick.len - 6;
        k.x = s.terrain.jumpX(kick, from); k.z = -from; k.y = s.terrain.height(k.x, k.z);
        k.yaw = Math.atan(s.terrain.jumpX(kick, from + 1) - k.x); k.vx = Math.sin(k.yaw) * 20; k.vz = -Math.cos(k.yaw) * 20; k.vy = -6; k.speed = 20;
        run(s, {}, DT); clear(s);
        let crashed = false, air = 0, name = '';
        s.events.on('trick', (e) => { name = e.nameEn; });
        s.events.on('crash', () => { crashed = true; });
        s.events.on('land', (e) => { if (s.s > kick.s) air = e.airTime; });
        for (let f = 0; f < 4 / DT && !air && !crashed; f++) {
          s.step({ ...idle(), ...(k.mode === 'air' && s.s > kick.s - 0.5 && k.airTime > 0.05 && k.airTime < 0.75 ? trick : {}) });
        }
        notes.push(`${crashed ? "X" : ""}${air.toFixed(2)} ${name}`);
        const wanted = 'brake' in trick ? 'Backflip' : 'steer' in trick ? '360' : '';
        if (!crashed && air >= 1 && air <= 2.4 && name.includes(wanted)) landed++;
      }
      expect(tried).toBe(6);
      expect(landed, JSON.stringify(trick) + notes.join(" ")).toBeGreaterThanOrEqual(5);
    }
  });
});

it('every takeoff gets a landing or a crash', () => {
  const s = make('furano'); const input = idle(); let open = 0, bad = 0, pairs = 0;
  s.events.on('takeoff', () => { if (open++) bad++; });
  s.events.on('land', () => { if (open-- !== 1) bad++; else pairs++; });
  s.events.on('crash', () => { open = 0; s.stats.falls = 0; });
  for (let f = 0; f < 90 / DT; f++) { autopilot(s, input); s.step(input); }
  expect(bad).toBe(0);
  expect(pairs).toBeGreaterThan(0);
});

describe('drifting', () => {
  it('tightens the line, costs speed and pays boost on release', () => {
    const go = (brake: boolean) => {
      const s = make(); clear(s); run(s, { accel: true }, 4); s.skier.boost = 0;
      run(s, { steer: 1, brake }, 0.8);
      const at = { yaw: s.skier.yaw, speed: s.skier.speed };
      run(s, {}, 0.3);
      return { ...at, boost: s.skier.boost };
    };
    const carve = go(false), drift = go(true);
    expect(drift.yaw).toBeGreaterThan(carve.yaw);
    expect(drift.speed).toBeLessThan(carve.speed - 1);
    expect(drift.speed).toBeGreaterThan(carve.speed * 0.5);
    expect(drift.boost).toBeGreaterThan(0.08);
    expect(carve.boost).toBe(0);
  });
  it('steering answers within 100 ms', () => {
    const s = make(); clear(s); run(s, {}, 2);
    run(s, { steer: 1 }, 0.1);
    expect(s.skier.yaw).toBeGreaterThan(0.06);
  });
});

describe('never stuck', () => {
  const free = (s: Sim, p: Partial<InputState> = {}) => { const from = s.s; run(s, p, 8); return s.s - from; };
  it('pinned head on against a tree', () => {
    const s = make(); clear(s); const k = s.skier;
    k.vz = -1; k.speed = 1;
    s.chunks.get(0)!.obstacles.push({ kind: 'pine', x: k.x, z: k.z - 1.2, y: k.y, r: 0.9, h: 9, rot: 0, scale: 1, variant: 0 });
    expect(free(s)).toBeGreaterThan(10);
  });
  it('in a cup of trees', () => {
    const s = make(); clear(s); const k = s.skier;
    for (let i = -3; i <= 3; i++) s.chunks.get(0)!.obstacles.push({ kind: 'pine', x: k.x + i * 0.9, z: k.z - 2 + Math.abs(i) * 0.6, y: k.y, r: 0.55, h: 9, rot: 0, scale: 1, variant: 0 });
    s.chunks.get(0)!.obstacles.sort((a, b) => a.z - b.z);
    k.vz = -1; k.speed = 1;
    expect(free(s)).toBeGreaterThan(10);
  });
  it('sideways, on the valley wall, or with every key held then released', () => {
    for (const setup of [(s: Sim) => { s.skier.yaw = 1.45; s.skier.vx = 0; s.skier.vz = 0; }, (s: Sim) => { s.skier.x += 110; }, (s: Sim) => run(s, { accel: true, brake: true, jump: true, boost: true }, 6)]) {
      const s = make(); s.skier.invuln = 99; setup(s);
      expect(free(s)).toBeGreaterThan(20);
    }
  });
});

describe('npcs and avalanche', () => {
  it('a recycled npc appears on the course instead of sliding across it', () => {
    const s = make(); const p = s.npcs[0];
    p.z = s.skier.z + 100; p.x = 900;
    run(s, {}, DT * 2);
    expect(Math.abs(p.x - s.terrain.center(-p.z))).toBeLessThan(s.terrain.halfWidth(-p.z) + 3);
  });
  it('falling during a chase ends it unsurvived, and waits for the first kilometre', () => {
    const s = make(); const ends: boolean[] = []; let started = 0;
    s.events.on('avalancheEnd', (e) => ends.push(e.survived)); s.events.on('avalancheStart', () => started++);
    run(s, {}, 5);
    expect(started).toBe(0);
    s.startAvalanche(); s.crash('test'); run(s, {}, 40);
    expect(ends).toEqual([false]);
    expect(s.avalanche.active).toBe(false);
  });
  it('is survivable at full effort and catches a dawdler', () => {
    let survived = 0, caught = 0;
    for (let seed = 0; seed < 20; seed++) {
      for (const lazy of [false, true]) {
        const s = make(LOCATION_IDS[seed % 4], seed);
        const input = idle();
        let won: boolean | null = null;
        s.events.on('avalancheEnd', (e) => { won = e.survived; });
        s.events.on('crash', () => { s.stats.falls = 0; });
        for (let f = 0; f < 6 / DT; f++) { autopilot(s, input); s.step(input); }
        s.startAvalanche();
        for (let f = 0; f < 40 / DT && won === null; f++) {
          autopilot(s, input);
          if (lazy) { input.boost = input.accel = false; input.brake = s.skier.speed > 9; }
          s.step(input);
        }
        if (!lazy && won === true) survived++;
        if (lazy && won === false) caught++;
      }
    }
    expect(survived, `caught ${caught}`).toBeGreaterThanOrEqual(15);
    expect(caught, `survived ${survived}`).toBeGreaterThanOrEqual(17);
  }, 180_000);
});

it('a run ends and banks only once', () => {
  const s = make(); let ended = 0; s.events.on('runEnd', () => ended++);
  s.end('quit'); s.end('quit'); s.end('falls');
  expect(ended).toBe(1);
});
