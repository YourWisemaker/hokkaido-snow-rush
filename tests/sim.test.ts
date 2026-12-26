import { describe, expect, it } from 'vitest';
import { LOCATIONS } from '../src/config/locations';
import type { GameEvents, InputState, LocationId } from '../src/contracts';
import { Emitter } from '../src/core/events';
import { MAX_FALLS } from '../src/sim/race';
import { DT, Sim } from '../src/sim/sim';
import { scoreTrick } from '../src/sim/tricks';
import { generateChunk } from '../src/sim/worldgen';
import { Terrain } from '../src/sim/terrain';

const idle = (): InputState => ({ steer: 0, accel: false, brake: false, jump: false, boost: false });
const make = (id: LocationId, seed = 5) => new Sim(LOCATIONS[id], seed, new Emitter<GameEvents>());
const run = (sim: Sim, input: InputState, sec: number) => { for (let i = 0; i < sec / DT; i++) sim.step(input); };

describe('skiing', () => {
  it('steers right towards +x and left towards -x', () => {
    for (const dir of [1, -1]) {
      const sim = make('hirafu');
      const x0 = sim.skier.x;
      run(sim, { ...idle(), steer: dir }, 1);
      expect(Math.sign(sim.skier.x - x0)).toBe(dir);
      expect(Math.sign(sim.skier.lean)).toBe(dir);
    }
  });
  it('tucking is faster than standing and braking slows to a crawl', () => {
    const speedAfter = (p: Partial<InputState>, sec: number) => { const s = make('hirafu'); s.skier.invuln = 99; run(s, { ...idle(), ...p }, sec); return s.skier.speed; };
    expect(speedAfter({ accel: true }, 6)).toBeGreaterThan(speedAfter({}, 6));
    expect(speedAfter({ brake: true }, 5)).toBeLessThan(3);
  });
  it('jumps on release, higher when held, and lands', () => {
    const air = (hold: number) => {
      const s = make('hirafu'); let t = 0; s.events.on('land', (e) => { t = Math.max(t, e.airTime); });
      run(s, idle(), 1); run(s, { ...idle(), jump: true }, hold); run(s, idle(), 3);
      return t;
    };
    expect(air(0.05)).toBeGreaterThan(0.4);
    expect(air(0.5)).toBeGreaterThan(air(0.05));
  });
  it('hitting a tree crashes, then respawns, and the third fall ends the run', () => {
    const s = make('hirafu'); let ended = 0; s.events.on('runEnd', () => ended++);
    for (let i = 0; i < MAX_FALLS; i++) { run(s, idle(), 0.5); s.crash('test'); run(s, idle(), 3); }
    expect(ended).toBe(1); expect(s.over).toBe(true);
    expect(Number.isFinite(s.skier.x + s.skier.y + s.skier.z)).toBe(true);
  });
});

describe('world', () => {
  it('is deterministic', () => {
    const a = generateChunk(new Terrain(LOCATIONS.furano, 9), 12), b = generateChunk(new Terrain(LOCATIONS.furano, 9), 12);
    expect(a).toEqual(b);
  });
});

it('names tricks', () => {
  expect(scoreTrick({ airTime: 1.4, flip: 6.2, spin: 6.3, grab: 1 })?.nameEn).toBe('Backflip 360 Grab');
  expect(scoreTrick({ airTime: 0.4, flip: 0, spin: 0.2, grab: 0 })).toBeNull();
  expect(scoreTrick({ airTime: 2, flip: -12.4, spin: 0, grab: 0 })?.flips).toBe(2);
});
