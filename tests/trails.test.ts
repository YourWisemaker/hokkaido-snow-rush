import { expect, it } from 'vitest';
import { LOCATIONS, LOCATION_IDS } from '../src/config/locations';
import type { GameEvents } from '../src/contracts';
import { Emitter } from '../src/core/events';
import { DT, Sim } from '../src/sim/sim';

it('the way into a hidden trail, between its signs, is clear', () => {
  const hits: string[] = []; let tried = 0;
  for (const id of LOCATION_IDS) for (const seed of [5, 9]) for (let i = 0; i < 4; i++) {
    const s = new Sim(LOCATIONS[id], seed, new Emitter<GameEvents>()), t = s.terrain, k = s.skier;
    let at = i * 620 + 250;
    while (at < i * 620 + 500 && !((t.shortcutAt(at)?.t ?? 0) > 0.2)) at++;
    if (at >= i * 620 + 500) continue;
    tried++;
    k.z = -at; k.x = t.shortcutCenter(at)!; k.y = t.height(k.x, k.z); k.speed = 12;
    // Arrive along the line of coins, as a player would: some trails slant 35 degrees here.
    k.yaw = Math.atan(t.shortcutCenter(at + 1)! - k.x); k.vx = Math.sin(k.yaw) * 12; k.vz = -Math.cos(k.yaw) * 12; k.vy = -4;
    let over = false; s.events.on('crash', () => { over = true; });
    Object.assign(s, { nextEvent: Infinity }); // only the trail is on trial here, not the bear
    const input = { steer: 0, accel: false, brake: false, jump: false, boost: false };
    for (let f = 0; f < 5 / DT && !over; f++) {
      s.npcs.length = 0;
      input.steer = Math.max(-1, Math.min(1, (Math.atan2(t.shortcutCenter(s.s + 12)! - k.x, 12) - k.yaw) * 3));
      s.step(input);
    }
    if (over) hits.push(`${id} seed ${seed} trail ${i}, ${(s.s - at).toFixed(0)} m in: ${s.near(k.x, k.z, 4).map((o) => o.kind)}`);
  }
  expect(tried).toBeGreaterThan(10);
  expect(hits).toEqual([]);
});
