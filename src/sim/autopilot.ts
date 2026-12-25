import type { InputState } from '../contracts';
import { clamp } from '../core/math';
import type { Sim } from './sim';

interface Plan { age: number; x: number; danger: number }
const plans = new WeakMap<Sim, Plan>();
const REPLAN = 6; // steps between looks ahead, 20 a second

/** Steers a sensible line in linked S turns. Used by the menu backdrop, soak tests and screenshots. */
export function autopilot(sim: Sim, out: InputState): void {
  const k = sim.skier;
  const look = 12 + k.speed;
  let p = plans.get(sim);
  if (!p) plans.set(sim, (p = { age: 0, x: k.x, danger: 0 }));
  if (p.age++ % REPLAN === 0) plan(sim, look, p);
  const want = clamp(Math.atan2(p.x - k.x, look * 0.8), -1.1, 1.1);
  const air = k.mode === 'air';
  out.steer = air ? 0 : clamp((want - k.yaw) * 3.5, -1, 1);
  const fleeing = sim.avalanche.active || (sim.yeti.mode === 'chase' && !sim.yeti.who) || sim.finish > 0 || sim.bear.mode === 'dash';
  const narrow = sim.terrain.halfWidth(sim.s) < 13; // tree runs: go gently
  const steep = sim.terrain.loc.terrain.grade > 0.37 && k.speed > (fleeing ? 21 : 16); // runs away with whoever lets it
  out.brake = !air && (steep || p.danger > (fleeing ? 50 : 25) && k.speed > (fleeing ? 22 : narrow ? 11 : 14));
  out.accel = !air && !out.brake && Math.abs(out.steer) < 0.4 && !(narrow && !fleeing && k.speed > 15);
  out.jump = false;
  // Grab off kickers, boost away from avalanches.
  out.boost = air ? !k.natural && k.airTime > 0.3 && k.airTime < 0.9 : fleeing && p.danger < 10;
}

/** Picks the cheapest point across the course to aim for. */
function plan(sim: Sim, look: number, out: Plan): void {
  const k = sim.skier, s = sim.s, t = sim.terrain;
  const reach = look * 1.8;
  const c = t.center(s + look), w = t.halfWidth(s + look) - 2;
  const swing = c + Math.sin(s / 18) * w * 0.6;
  const obstacles = sim.near(k.x, k.z - reach / 2, reach / 2 + 8 + w)
    .filter((o) => o.kind !== 'snowbank' && Math.abs(o.x - t.center(-o.z)) < t.halfWidth(-o.z) + 6);
  // Line up early for a jump ahead, but only one that is nearly on the way.
  const jump = t.kickersIn(s + 8, s + 45).find((j) => Math.abs(j.x - k.x) < 14);
  const snowmen = [0, 1].flatMap((i) => sim.chunks.get(Math.floor(s / 64) + i)?.snowmen ?? []).filter((m) => m.active);
  let best = c, bestCost = Infinity, danger = 0;
  for (let i = -10; i <= 10; i++) {
    const tx = c + (i / 10) * w;
    const want = jump ? jump.x : swing;
    let cost = Math.abs(tx - want) * (jump ? 0.9 : 0.5) + Math.abs(tx - k.x) * 0.1;
    let risk = 0;
    const hit = (ox: number, ahead: number, r: number) => {
      if (ahead < -0.5 || ahead > reach) return;
      // A straight run to the target, then follow the bend of the course.
      const px = ahead < look ? k.x + (tx - k.x) * (ahead / look) : tx + t.center(s + ahead) - c;
      const room = Math.abs(px - ox) - r - 0.32;
      if (room < 2.4) risk += (2.4 - room) * 40 * (1 - (0.7 * Math.max(0, ahead)) / reach);
    };
    for (const o of obstacles) hit(o.x, k.z - o.z, o.r);
    for (const p of sim.npcs) {
      // Where the other skier will be by the time we get there.
      const gap = k.z - p.z;
      const time = clamp(gap / Math.max(3, k.speed - p.speed), 0, 2.5);
      hit(p.x, gap, 1.2);
      hit(p.x, gap + p.speed * time, 1.2);
    }
    if (sim.yeti.active) {
      const y = sim.yeti, gap = k.z - y.z, time = clamp(gap / Math.max(3, k.speed - y.speed), 0, 2.5);
      hit(y.x, gap, 1.8); hit(y.x, gap + y.speed * time, 1.8);
    }
    const bear = sim.bear;
    if (bear.mode === 'rear') hit(k.x + k.vx * 0.9, -k.vz * 0.9, 1.6); // he will aim at the straight line, so leave it
    if (bear.mode === 'dash') hit(bear.toX, k.z - bear.toZ, 1.8);
    for (const m of snowmen) hit(m.x, k.z - m.z, m.r + 0.5);
    for (const b of sim.avalanche.blocks) {
      if (!b.active || !b.landed) continue;
      const gap = k.z - b.z, time = clamp(gap / Math.max(3, k.speed + b.vz), 0, 2.5);
      hit(b.x, gap, b.r); hit(b.x + b.vx * time, gap - b.vz * time, b.r);
    }
    cost += risk;
    if (cost < bestCost) { bestCost = cost; best = tx; danger = risk; }
  }
  out.x = best; out.danger = danger;
}
