import type { FrameCtx, NpcState, Obstacle, SkierState } from '../../contracts';
import { clamp, lerp, smoothstep } from '../../core/math';
import { CHUNK } from '../../sim/worldgen';
import type { Sim } from '../../sim/sim';
import { Ground, type Swarm } from './swarm';

const rnd = Math.random;
const mid = () => rnd() + rnd() - 1; // -1..1, bunched around 0

/** Share of the sun that reaches a spot past the trees between it and the sun. Coarse on purpose: a cloud of powder blurs any finer shadow. */
export function sunlit(sim: Pick<Sim, 'chunks'>, sun: { x: number; y: number; z: number }, x: number, y: number, z: number): number {
  const flat = Math.hypot(sun.x, sun.z) || 1e-3, dx = sun.x / flat, dz = sun.z / flat, rise = sun.y / flat;
  let lit = 1;
  const from = Math.floor((-z - 60) / CHUNK), to = Math.floor((-z + 60) / CHUNK);
  for (let i = from; i <= to; i++) for (const o of sim.chunks.get(i)?.obstacles ?? NONE) {
    if (o.kind !== 'pine' && o.kind !== 'birch') continue;
    const ox = o.x - x, oz = o.z - z, along = ox * dx + oz * dz, up = (y + along * rise - o.y) / o.h;
    if (along < 0.5 || along > 60 || up > 1.1) continue;
    const wide = o.kind === 'pine' ? 1.9 * o.scale * Math.min(1, 1.15 - up) : 1.7 * o.scale, off = Math.abs(ox * dz - oz * dx);
    lit *= 1 - (o.kind === 'pine' ? 0.9 : 0.7) * (1 - smoothstep(wide * 0.6, wide * 1.3 + 0.3, off));
  }
  return lit;
}
const NONE: Obstacle[] = [];

/** Everything thrown up by skis, bodies and trees. Works out how much snow goes where, then hands it to the pools. */
export class Spray {
  private ground: Ground;
  private owedPuffs = 0; private owedGrains = 0; private owedNpc = 0; private owedVeils = 0; private nextShed = 2;
  constructor(private c: FrameCtx, private puffs: Swarm, private grains: Swarm, private veils: Swarm) { this.ground = new Ground(c.terrain); }

  private puff(x: number, y: number, z: number, vx: number, vy: number, vz: number, life: number, s0: number, s1: number, a: number, g = 1.6, ago = 0): void {
    this.puffs.spawn(x, y, z, vx, vy, vz, this.c.time - ago, life, s0, s1, a, g, this.ground);
  }
  private grain(x: number, y: number, z: number, vx: number, vy: number, vz: number, life: number, size: number, ago = 0): void {
    this.grains.spawn(x, y, z, vx, vy, vz, this.c.time - ago, life, size, size, 1, 9, this.ground);
  }

  /** Snow leaving the skis of the player, every frame. */
  ride(k: SkierState): void {
    const { dt, quality } = this.c, q = quality.particles, v = k.speed;
    this.shade(k.x, k.y, k.z);
    if (k.mode === 'crash') { this.tumble(k); return; }
    if (k.mode === 'air') { if (k.airTime < 0.8) this.shake(k); return; }
    if (v < 1.5) return;
    const spd = clamp(v / 26, 0, 1.3), deep = k.powder;
    const carve = clamp(Math.abs(k.lean) / 0.95, 0, 1), stop = k.skid * k.brake;
    const edge = clamp(carve * carve * 0.55 + carve * 0.2 + k.skid * 1.1, 0, 1) * smoothstep(2.5, 15, v);
    const g = this.ground.at(k.x, k.z);
    const fx = Math.sin(k.yaw), fz = -Math.cos(k.yaw), rx = -fz, rz = fx; // ski direction and its right
    const slip = (k.vx * rx + k.vz * rz); // sideways speed: the snow goes the way the edge pushes it
    const out = Math.abs(k.lean) > 0.06 ? -Math.sign(k.lean) : Math.sign(slip) || 1;
    const bias = 0.5 + 0.5 * clamp(Math.abs(k.lean) * 2.6 + stop, 0, 1);
    const wall = 1 + stop * 1.3;

    this.owedGrains += (edge * lerp(3400, 1400, deep) * wall + deep * spd * 90 + spd * 60) * q * dt;
    for (; this.owedGrains >= 1; this.owedGrains--) {
      const side = rnd() < bias ? out : -out, ago = rnd() * dt, along = rnd() * 1.5 - 0.95;
      const throwOut = lerp(1.2, lerp(7.5, 4.8, deep), edge) * (0.25 + rnd() * 0.95) + stop * 2.5 * rnd();
      const lift = lerp(0.7, lerp(2.2, 7, deep), edge) * rnd() * wall + 0.2;
      const keep = lerp(0.35, 0.62, rnd());
      const ox = rx * side, oz = rz * side;
      const x = k.x + fx * along + ox * 0.2 - k.vx * ago, z = k.z + fz * along + oz * 0.2 - k.vz * ago;
      this.grain(x, g.height(x, z) + 0.03 + deep * 0.15 * rnd(), z,
        k.vx * keep + ox * throwOut + mid() * 0.5, k.vy * keep + (g.gx * ox + g.gz * oz) * throwOut + lift, k.vz * keep + oz * throwOut + mid() * 0.5,
        0.35 + rnd() * lerp(0.6, 0.9, deep), lerp(0.005 + 0.014 * rnd() ** 3, 0.004 + 0.009 * rnd() ** 4, deep), ago);
    }
    // Deep snow billows up and hangs. A hard edge on corduroy throws a low, fast fan instead.
    // Each deep puff grows to metres across, and many see-through layers cost more than the whole forest: half as many still fill the plume.
    this.owedPuffs += (edge * (300 - 175 * deep) * wall + deep * spd * 65) * q * dt;
    for (; this.owedPuffs >= 1; this.owedPuffs--) {
      const side = rnd() < bias ? out : -out, ago = rnd() * dt, along = rnd() * 1.5 - 1 - rnd() * spd * deep; // deep snow keeps boiling up a little way behind the tails
      const throwOut = (lerp(0.9, lerp(7, 3.8, deep), edge) + stop * 2) * (0.3 + rnd() * 0.85);
      const lift = (lerp(0.7, lerp(1.9, 8.8, deep), edge) * (0.1 + rnd())) * wall;
      const keep = lerp(0.35, lerp(0.75, 0.85, deep), rnd()), ox = rx * side, oz = rz * side;
      const x = k.x + fx * along + ox * 0.3 - k.vx * ago, z = k.z + fz * along + oz * 0.3 - k.vz * ago;
      const big = lerp(0.55, 1, deep) * lerp(0.65, 1.15, edge) * lerp(0.7, 1.1, spd) * (1 + stop * 0.4);
      this.puff(x, g.height(x, z) + 0.12 + deep * 0.3 * rnd(), z,
        k.vx * keep + ox * throwOut, k.vy * keep + (g.gx * ox + g.gz * oz) * throwOut + lift, k.vz * keep + oz * throwOut,
        lerp(0.5, 1.7, deep) + rnd() * lerp(0.8, 2.8, deep), 0.16 + 0.34 * deep, big * (0.9 + rnd() * lerp(1.1, 3.3, deep)), lerp(lerp(0.1, 0.72, edge), 0.95, deep) * (0.65 + 0.35 * rnd()), 1.3, ago);
    }
  }

  private shade(x: number, y: number, z: number): void { this.ground.lit = sunlit(this.c.sim, this.c.atmos.uSunDir.value, x, y + 1, z); }

  /** Loose snow falling off the skis just after take-off. */
  private shake(k: SkierState): void {
    const g = this.ground.at(k.x, k.z);
    const n = (1 - k.airTime / 0.8) * 420 * this.c.quality.particles * this.c.dt;
    for (this.owedGrains += n; this.owedGrains >= 1; this.owedGrains--) {
      const along = rnd() * 1.6 - 0.9;
      this.grain(k.x + Math.sin(k.yaw) * along + mid() * 0.25, Math.max(k.y, g.y) + 0.02, k.z - Math.cos(k.yaw) * along, k.vx * 0.85 + mid(), k.vy * 0.8 - rnd(), k.vz * 0.85 + mid(), 0.5 + rnd() * 0.5, 0.006 + 0.008 * rnd());
    }
  }
  private tumble(k: SkierState): void {
    const g = this.ground.at(k.x, k.z), v = Math.min(k.speed, 25), q = this.c.quality.particles, dt = this.c.dt;
    if (v < 1.5) return;
    for (this.owedPuffs += v * 2.4 * q * dt; this.owedPuffs >= 1; this.owedPuffs--) this.puff(k.x + mid() - k.vx * 0.07, g.y + 0.3, k.z + mid() - k.vz * 0.07, k.vx * 0.2 + mid() * 3, 0.8 + rnd() * 2, k.vz * 0.2 + mid() * 3, 1 + rnd() * 1.4, 0.4, 1.2 + rnd() * 1.2, 0.5);
    for (this.owedGrains += v * 45 * q * dt; this.owedGrains >= 1; this.owedGrains--) this.grain(k.x + mid() * 0.6, g.y + 0.1, k.z + mid() * 0.6, k.vx * 0.6 + mid() * 4, rnd() * 4.5, k.vz * 0.6 + mid() * 4, 0.6 + rnd() * 0.7, 0.006 + 0.016 * rnd() ** 3);
  }

  /** A ring of snow thrown out from one spot, carried along by whatever hit it. power 0..1. */
  burst(x: number, z: number, vx: number, vz: number, power: number, deep: number, height = 1): void {
    const g = this.ground.at(x, z), q = this.c.quality.particles;
    this.shade(x, g.y, z);
    const soft = lerp(0.5, 1, deep);
    for (let i = (8 + 40 * power) * q; i > 0; i--) {
      const a = rnd() * 6.283, r = lerp(1.6, 6.5, power) * (0.4 + rnd() * 0.7), keep = 0.1 + rnd() * 0.5, cx = Math.cos(a), cz = Math.sin(a);
      this.puff(x + cx * 0.4, g.y + 0.15, z + cz * 0.4, vx * keep + cx * r, (g.gx * vx + g.gz * vz) * keep + (0.4 + rnd() * lerp(1, 3.4, power)) * height, vz * keep + cz * r,
        (0.6 + rnd() * 1.3) * (0.6 + 0.6 * soft), 0.3, (0.9 + rnd() * 1.8) * lerp(0.7, 1.3, power) * soft, lerp(0.34, 0.6, soft * power), 1.8);
    }
    for (let i = (40 + 360 * power) * q; i > 0; i--) {
      const a = rnd() * 6.283, r = lerp(1.5, 7, power) * rnd(), keep = 0.3 + rnd() * 0.5, cx = Math.cos(a), cz = Math.sin(a);
      this.grain(x + cx * 0.5 * rnd(), g.y + 0.05, z + cz * 0.5 * rnd(), vx * keep + cx * r, (g.gx * vx + g.gz * vz) * keep + rnd() * lerp(2, 6.5, power) * height, vz * keep + cz * r, 0.5 + rnd() * 0.9, 0.005 + 0.016 * rnd() ** 3);
    }
  }

  /** Snow sliding off a tree: lumps first, then a curtain of powder that hangs in the air. */
  shed(o: Obstacle, power: number): void {
    this.ground.at(o.x, o.z).lit = 1;
    const q = this.c.quality.particles, pine = o.kind === 'pine';
    for (let i = 70 * power * q; i > 0; i--) {
      const u = 0.2 + 0.72 * rnd(), a = rnd() * 6.283, r = (pine ? 1.9 * (1 - u) + 0.15 : 0.5 + u) * o.scale * (0.5 + 0.5 * rnd());
      this.puff(o.x + Math.cos(a) * r, o.y + o.h * u, o.z + Math.sin(a) * r, Math.cos(a) * 0.9, -0.4 - rnd() * 1.4, Math.sin(a) * 0.9, 1.6 + rnd() * 2.2, 0.35, 1 + rnd() * 1.3, 0.6, 3 + rnd() * 2, -rnd() * 0.5);
    }
    for (let i = 700 * power * q; i > 0; i--) {
      const u = 0.2 + 0.75 * rnd(), a = rnd() * 6.283, r = (pine ? 1.9 * (1 - u) + 0.15 : 0.5 + u) * o.scale * rnd();
      this.grain(o.x + Math.cos(a) * r, o.y + o.h * u, o.z + Math.sin(a) * r, Math.cos(a) * rnd() * 1.4, -rnd(), Math.sin(a) * rnd() * 1.4, 0.9 + rnd() * 1.3, 0.006 + 0.02 * rnd() ** 3, -rnd() * 0.6);
    }
  }

  /** Nearest thing of the wanted kinds within `range`, or null. */
  nearest(x: number, z: number, range: number, ...kinds: Obstacle['kind'][]): Obstacle | null {
    let best: Obstacle | null = null, d = range;
    for (const o of this.c.sim.near(x, z, range)) {
      const e = Math.hypot(o.x - x, o.z - z) - o.r;
      if (e < d && kinds.includes(o.kind)) { d = e; best = o; }
    }
    return best;
  }

  npcs(list: NpcState[], k: SkierState): void {
    const { dt, quality } = this.c;
    for (const p of list) {
      const ahead = k.z - p.z;
      if (!p.active || (p.rival?.fell && p.speed < 1) || ahead < -14 || ahead > 95 || Math.abs(p.x - k.x) > 45) continue;
      const edge = clamp(Math.abs(p.lean) * 2, 0, 1), side = -Math.sign(p.lean) || 1, fx = Math.sin(p.yaw), fz = -Math.cos(p.yaw);
      const g = this.ground.at(p.x, p.z);
      this.shade(p.x, p.y, p.z);
      for (this.owedNpc += (4 + 20 * edge) * quality.particles * dt; this.owedNpc >= 1; this.owedNpc--) {
        const out = side * edge * (1 + 2 * rnd());
        this.puff(p.x - fx * 0.6, g.y + 0.1, p.z - fz * 0.6, fx * p.speed * 0.5 - fz * out, g.gz * fz * p.speed * 0.5 + 0.4 + rnd(), fz * p.speed * 0.5 + fx * out, 0.6 + rnd() * 0.7, 0.15, 0.6 + rnd() * 0.7, 0.5);
        for (let i = 0; i < 5; i++) this.grain(p.x - fx * 0.5, g.y + 0.05, p.z - fz * 0.5, fx * p.speed * 0.5 - fz * out * 1.6 * rnd(), g.gz * fz * p.speed * 0.5 + rnd() * 1.8, fz * p.speed * 0.5 + fx * out * 1.6 * rnd(), 0.4 + rnd() * 0.4, 0.006 + 0.008 * rnd());
      }
    }
  }

  /** What the wind does on its own: veils over the snow, and a tree letting go of its load now and then. */
  weather(k: SkierState): void {
    const { dt, atmos, quality, sim, time } = this.c, w = atmos.uWind.value, wind = Math.hypot(w.x, w.z), gust = 0.65 + 0.35 * Math.sin(time * 0.6) + 0.3 * Math.sin(time * 1.7);
    if (wind < 0.3) return;
    const strength = clamp(this.c.loc.weather.wind * 1.4 + wind * 0.04, 0.15, 1) * Math.max(0.2, gust);
    for (this.owedVeils += 26 * strength * quality.particles * dt; this.owedVeils >= 1; this.owedVeils--) {
      const ahead = 4 + 62 * rnd() ** 0.8, x = k.x + mid() * (10 + ahead * 0.55), z = k.z - ahead, v = 3.5 + 4.5 * strength + rnd() * 2;
      const g = this.ground.at(x, z);
      g.lit = 1;
      this.veils.spawn(x, 0, z, (w.x / wind) * v + mid(), 0, (w.z / wind) * v + mid(), time, 1.4 + rnd() * 1.4, 2.6 + rnd() * 3.6, 0.45 + rnd() * 0.7, (0.24 + 0.4 * strength) * (0.6 + 0.4 * rnd()), 0, g);
    }
    if ((this.nextShed -= dt * (0.6 + strength)) > 0) return;
    this.nextShed = 1.2 + rnd() * 2.4;
    const list = sim.chunks.get(Math.floor(-k.z / CHUNK) + (rnd() < 0.5 ? 0 : 1))?.obstacles;
    const o = list?.[Math.floor(rnd() * list.length)];
    if (o && o.kind === 'pine' && o.z < k.z - 12 && Math.abs(o.x - k.x) < 45) this.shed(o, 0.4);
  }
}
