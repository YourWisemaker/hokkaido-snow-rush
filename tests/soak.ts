import { expect, it } from 'vitest';
import { LOCATIONS } from '../src/config/locations';
import type { GameEvents, InputState, LocationId } from '../src/contracts';
import { Emitter } from '../src/core/events';
import { autopilot } from '../src/sim/autopilot';
import { DT, Sim } from '../src/sim/sim';

/** Two simulated minutes on autopilot. One file per location so vitest runs them in parallel. */
export function soak(id: LocationId): void {
  it(`${id}: autopilot descends for two minutes and mostly stays up`, () => {
    const sim = new Sim(LOCATIONS[id], 5, new Emitter<GameEvents>());
    const input: InputState = { steer: 0, accel: false, brake: false, jump: false, boost: false };
    let falls = 0;
    sim.events.on('crash', () => { falls++; sim.stats.falls = 0; });
    for (let i = 0; i < 120 / DT; i++) { autopilot(sim, input); sim.step(input); }
    expect(sim.stats.distance).toBeGreaterThan(1200);
    expect(falls).toBeLessThan(2);
    expect(sim.chunks.size).toBeLessThan(22);
  });
}
