import { expect, it } from 'vitest';
import { LOCATIONS } from '../src/config/locations';
import type { GameEvents } from '../src/contracts';
import { Emitter } from '../src/core/events';
import { DT, Sim } from '../src/sim/sim';

/** Share of a kicker's coins caught by someone riding straight over it, slow to fast, a little off centre, with or without a jump. */
function share(speed: number, off: number, jump: boolean): number {
  let got = 0, all = 0;
  for (let slot = 1, n = 0; slot < 80 && n < 3; slot++) {
    const s = new Sim(LOCATIONS.hirafu, 5, new Emitter<GameEvents>()), kick = s.terrain.kicker(slot);
    if (!kick) continue;
    n++;
    const k = s.skier, from = kick.s - kick.len - 6;
    k.x = s.terrain.jumpX(kick, from) + off; k.z = -from; k.y = s.terrain.height(k.x, k.z);
    k.yaw = Math.atan(kick.dx); k.vx = Math.sin(k.yaw) * speed; k.vz = -Math.cos(k.yaw) * speed; k.vy = -speed * 0.3; k.speed = speed;
    const input = { steer: 0, accel: false, brake: false, jump: false, boost: false };
    s.step(input); s.npcs.length = 0; for (const c of s.chunks.values()) c.obstacles.length = 0;
    const mine = [...s.chunks.values()].flatMap((c) => c.coins).filter((c) => -c.z > kick.s && -c.z < kick.s + 19 && Math.abs(c.x - s.terrain.jumpX(kick, -c.z)) < 0.01);
    for (let f = 0; f < 5 / DT && s.s < kick.s + 45; f++) { input.jump = jump && s.s > kick.s - 6 && s.s < kick.s - 0.5; s.step(input); }
    got += mine.filter((c) => c.taken).length; all += mine.length;
  }
  return got / all;
}

it.each([false, true])('jump coins are catchable slow or fast, without a perfect line (jumping: %s)', (jump) => {
  const rows: string[] = []; let worst = 1;
  for (const speed of [9, 13, 18, 24, 32]) for (const off of [0, 1.5]) {
    const v = share(speed, off, jump); worst = Math.min(worst, v);
    rows.push(`${jump ? 'jump' : 'ride'} ${Math.round(speed * 3.6)} km/h off ${off}: ${Math.round(v * 100)}%`);
  }
  expect(worst, rows.join('\n')).toBeGreaterThanOrEqual(0.8);
});
