import type { LocationDef } from '../contracts';
import { clamp, hash, lerp, noise2, smoothstep } from '../core/math';

/** `x` is at the lip `s`; the ramp leans `dx` metres per metre so it lines up with the course. */
export interface Kicker { x: number; s: number; w: number; len: number; h: number; dx: number }

const SHORTCUT_EVERY = 620; // metres per slot
const SHORTCUT_LEN = 250;
const KICKER_EVERY = 110;
const TAU = Math.PI * 2;

/**
 * The one source of truth for the ground. Physics, mesh, props, tracks and effects all read height() here.
 * Everything is a pure function of (x, z, seed), so any stretch of the endless hill can be rebuilt at any time.
 */
export class Terrain {
  readonly loc: LocationDef;
  readonly seed: number;
  private kickerCache = new Map<number, Kicker | null>();

  constructor(loc: LocationDef, seed: number) {
    this.loc = loc;
    this.seed = seed;
  }

  /** Meander without the shortcut detour. A shortcut trail keeps to this line while the piste swings wide. */
  private baseLine(s: number): number {
    const t = this.loc.terrain;
    const fade = smoothstep(0, 160, s);
    return fade * t.meander * (0.65 * Math.sin((s / t.meanderLen) * TAU + this.seed) + 0.6 * noise2(s / (t.meanderLen * 0.55), 7, this.seed));
  }

  /** Shortcut slot at s, or null. `t` runs 0..1 along it. */
  shortcutAt(s: number): { t: number; side: number; index: number } | null {
    const index = Math.floor(s / SHORTCUT_EVERY);
    if (index < 0 || hash(index, 31, this.seed) > 0.75) return null;
    const start = index * SHORTCUT_EVERY + 260;
    const t = (s - start) / SHORTCUT_LEN;
    if (t < 0 || t > 1) return null;
    return { t, side: hash(index, 32, this.seed) < 0.5 ? -1 : 1, index };
  }

  /** Centre of the main course. */
  center(s: number): number {
    const sc = this.shortcutAt(s);
    const detour = sc ? sc.side * (this.loc.terrain.halfWidth * 2 + 22) * Math.sin(Math.PI * sc.t) ** 2 : 0;
    return this.baseLine(s) + detour;
  }

  /** Centre of the hidden forest trail, or null where there is none. */
  shortcutCenter(s: number): number | null {
    return this.shortcutAt(s) ? this.baseLine(s) : null;
  }

  halfWidth(s: number): number {
    const t = this.loc.terrain;
    return t.halfWidth + t.widthVar * noise2(s / 90, 3, this.seed) + 8 * (1 - smoothstep(20, 90, s));
  }

  /** A gently wandering line that worldgen keeps free of hazards, so there is always a way through. */
  lane(s: number): number {
    return this.center(s) + 3 * noise2(s / 70, 11, this.seed);
  }

  /** Metres outside open ground (course or shortcut). Zero or less means open. */
  offPiste(x: number, s: number, center = this.center(s)): number {
    const main = Math.abs(x - center) - this.halfWidth(s);
    const sc = this.shortcutCenter(s);
    return sc === null ? main : Math.min(main, Math.abs(x - sc) - 4.5);
  }

  /** 0..1 how deep the loose snow is. Drives sinking, drag, plume size and track depth. */
  powder(x: number, z: number): number {
    const s = -z;
    const main = Math.abs(x - this.center(s)) - this.halfWidth(s);
    const off = smoothstep(-1.5, 3, main);
    const { groom, moguls } = this.loc.terrain;
    return lerp(moguls ? 0.16 : lerp(0.75, 0.06, groom), 1, off); // bumps are skied hard
  }

  kicker(slot: number): Kicker | null {
    let k = this.kickerCache.get(slot);
    if (k === undefined) {
      k = null;
      if (slot >= 1 && hash(slot, 42, this.seed) < this.loc.density.kicker) k = this.placeKicker(slot);
      this.kickerCache.set(slot, k);
    }
    return k;
  }

  /** Tries a few spots in the slot until one has a safe landing. */
  private placeKicker(slot: number): Kicker | null {
    const first = slot * KICKER_EVERY + 40 + 20 * hash(slot, 41, this.seed);
    const big = hash(slot, 43, this.seed);
    for (const s of [first, first + 22, first + 44]) {
      if (this.shortcutAt(s) || this.shortcutAt(s + 30)) continue;
      const c = this.center(s), dx = (this.center(s + 12) - this.center(s - 12)) / 24;
      const room = Math.max(0, this.halfWidth(s) - 6);
      // A random spot, then the middle, then the side the course bends towards.
      for (const off of [(hash(slot, 44, this.seed) * 2 - 1) * room, 0, clamp(this.center(s + 40) - c - dx * 40, -room, room)]) {
        const k = { x: c + off, s, w: lerp(4, 5.5, big), len: lerp(9, 14, big), h: lerp(1.4, 2.9, big), dx };
        if (this.safeJump(k)) return k;
      }
    }
    return null;
  }

  /** Where a skier flying off `k` along the course ends up, at distance `s`. */
  jumpX(k: Kicker, s: number): number {
    return k.x + k.dx * (s - k.s);
  }

  /** Only build jumps that land on open, falling ground. */
  private safeJump(k: Kicker): boolean {
    if ((this.profile(k.s + 12) - this.profile(k.s + 45)) / 33 < 0.16) return false;
    for (let d = 8; d <= 56; d += 8) {
      if (Math.abs(this.jumpX(k, k.s + d) - this.center(k.s + d)) > this.halfWidth(k.s + d) - 0.5) return false;
    }
    return true;
  }

  /** Kickers whose ramp overlaps [s0, s1]. */
  kickersIn(s0: number, s1: number): Kicker[] {
    const out: Kicker[] = [];
    for (let i = Math.floor((s0 - 100) / KICKER_EVERY); i <= Math.floor((s1 + 20) / KICKER_EVERY); i++) {
      const k = this.kicker(i);
      if (k && k.s + 1.5 > s0 && k.s - k.len < s1) out.push(k);
    }
    return out;
  }

  private kickerHeight(x: number, s: number): number {
    const slot = Math.floor(s / KICKER_EVERY);
    let h = 0;
    for (let i = slot - 1; i <= slot + 1; i++) {
      const k = this.kicker(i);
      if (!k) continue;
      const t = (s - (k.s - k.len)) / k.len;
      if (t <= 0 || s > k.s + 0.9) continue;
      const side = 1 - smoothstep(k.w - 0.8, k.w + 0.8, Math.abs(x - this.jumpX(k, s)));
      const lip = s > k.s ? 1 - (s - k.s) / 0.9 : 1;
      h = Math.max(h, k.h * Math.min(t, 1) ** 2 * side * lip);
    }
    return h;
  }

  /** Fall line profile without any cross-slope detail. */
  profile(s: number): number {
    const t = this.loc.terrain;
    const a = t.rollerAmp;
    return -t.grade * s + a * (0.6 * Math.sin((s / t.rollerLen) * TAU) + 0.35 * Math.sin((s / (t.rollerLen * 0.43)) * TAU + this.seed) * 0.6);
  }

  /** Staggered bumps, the way turning skis carve them. The rows wander a little, and the start is smooth. */
  private mogul(u: number, s: number, off: number): number {
    const shift = 1.3 * noise2(u / 14, s / 19, this.seed + 4);
    return this.loc.terrain.moguls! * smoothstep(60, 170, s) * (1 - off) * 0.5 * Math.cos(((u + shift) / 6.5) * TAU) * Math.cos(((s + shift * 2) / 13) * TAU);
  }

  height(x: number, z: number): number {
    const s = -z;
    const t = this.loc.terrain;
    const c = this.center(s);
    const u = x - c;
    const d = this.offPiste(x, s, c);
    const off = smoothstep(-2, 5, d);
    const o = Math.max(d, 0);
    const far = Math.max(0, Math.abs(u) - 75);
    // Snow lip beside the piste, a slow rise through the forest, then valley walls that keep the run together.
    const bank = 1.1 * (1 - Math.exp(-o / 5)) + 0.045 * o + 0.0045 * far * far * (1 / (1 + far * 0.012));
    const roll = 0.45 * noise2(x / 27, s / 34, this.seed + 1);
    const pillows = t.bump * noise2(x / 9.5, s / 11, this.seed + 2) * lerp((1 - t.groom) * 0.35, 1, off);
    const fine = 0.16 * t.bump * noise2(x / 3.1, s / 3.7, this.seed + 3) * lerp((1 - t.groom) * 0.4, 1, off);
    return this.profile(s) + bank + roll + pillows + fine + (t.moguls ? this.mogul(u, s, off) : 0) + this.kickerHeight(x, s);
  }

  /** Unit normal by central difference, written to `out`. */
  normal(x: number, z: number, out: { x: number; y: number; z: number }): void {
    const e = 0.4;
    const dx = (this.height(x + e, z) - this.height(x - e, z)) / (2 * e);
    const dz = (this.height(x, z + e) - this.height(x, z - e)) / (2 * e);
    const l = 1 / Math.hypot(dx, 1, dz);
    out.x = -dx * l; out.y = l; out.z = -dz * l;
  }

  /** Displayed altitude. The hill never ends, so this settles towards the valley floor instead of going negative. */
  altitude(y: number): number {
    const { altitudeTop: a, altitudeBase: b } = this.loc;
    return b + (a - b) * Math.exp(clamp(y, -1e7, 0) / (a - b));
  }
}
