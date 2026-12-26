import {
  abs, cameraPosition, cos, dot, float, floor, fract, length, max, min, mix, mx_noise_float, mx_worley_noise_vec2, normalWorld, normalize, positionWorld, round, sin, smoothstep, step, vec2, vec3,
} from 'three/tsl';
import type { Node } from 'three/webgpu';
import type { Atmosphere, OutfitPattern } from '../../contracts';

type F = Node<'float'>;
type V2 = Node<'vec2'>;
type V3 = Node<'vec3'>;

/** One point of the jacket. `flat` is metres along the panel (across, up), `px` the size of a screen pixel there, `art` the colour of the printed picture. */
export interface Cloth { p: V3; flat: V2; art: V3; px: F; clock: F; night: F; jacket: V3; accent: V3; trousers: V3; light: V3; atmos: Atmosphere; legs?: boolean }
export interface Finish { c: V3; glow?: V3; rough?: F; metal?: F; h?: F }

const mean = (a: V3, b: V3, share: number) => mix(a, b, share) as unknown as V3;
/** Blends to the average colour before a shape of this size gets smaller than the pixels, so prints never shimmer. */
const fine = (k: Cloth, size: number) => smoothstep(size * 0.6, size * 0.25, k.px) as unknown as F;
const cover = (k: Cloth, d: F) => smoothstep(k.px.negate(), k.px, d) as unknown as F;
const odd = (n: F) => fract(n.mul(0.5)).mul(2) as unknown as F;
const hash = (n: V2) => fract(sin(dot(n, vec2(12.9898, 78.233))).mul(43758.5453)) as unknown as F;

/** Triangle grid of side a: distance to the three sets of lines as shares of a triangle's height, summing to 1. */
function triangle(flat: V2, a: number) {
  const h = a * 0.866, u = flat.y.div(h), v = flat.x.mul(0.866).sub(flat.y.mul(0.5)).div(h), w = flat.x.mul(-0.866).sub(flat.y.mul(0.5)).div(h);
  const cell = vec3(floor(u), floor(v), floor(w)).toVar(), f = vec3(fract(u), fract(v), fract(w)).toVar();
  return { h, cell, b: mix(f, f.oneMinus(), step(1.5, f.x.add(f.y).add(f.z))).toVar() as unknown as V3 };
}

/** Prints that go on down the trousers. */
export const WHOLE: OutfitPattern[] = ['aurora', 'kintsugi', 'meteor', 'diamond', 'neon', 'huri'];
/** A cord of light along the yoke, on the back and over the shoulders. */
const piping = (k: Cloth) => (k.legs ? float(0) : cover(k, float(0.0024).sub(abs(k.p.y.sub(abs(k.p.x).mul(0.22)).sub(1.325))) as unknown as F).mul(step(0.03, k.p.z)).mul(step(abs(k.p.x), 0.2))) as unknown as F;
/** How far a point is from a line between two others. */
const segment = (at: V2, x0: number, y0: number, x1: number, y1: number) => { const d = vec2(x1 - x0, y1 - y0), o = at.sub(vec2(x0, y0)); return length(o.sub(d.mul(o.dot(d).div(d.dot(d)).clamp(0, 1)))) as unknown as F; };

/** Outfit pattern to paint. Chosen when the material is built: a plain jacket has none of this in its shader. */
export const PATTERNS: Record<OutfitPattern, (k: Cloth) => Finish> = {
  // Karashi: an old school ski jacket, bands pointing down across the chest and round the sleeves.
  stripes: (k) => {
    const y = k.p.y.sub(abs(k.p.x).mul(0.4)).toVar(), band = (lo: number, hi: number) => cover(k, min(y.sub(lo), float(hi).sub(y)) as unknown as F);
    const c = mix(mix(k.jacket, vec3(0.82, 0.74, 0.56), band(1.215, 1.255)), vec3(0.62, 0.17, 0.035), band(1.165, 1.205));
    return { c: mix(c, k.accent, cover(k, float(1.155).sub(y) as unknown as F)) as unknown as V3 };
  },
  // Winter Sakura: blossoms blown over cloth that gets pinker towards the hem.
  petals: (k) => {
    const s = 0.074, id = floor(k.flat.div(s)).toVar(), pick = hash(id as unknown as V2).toVar(), more = hash(id.add(17.3) as unknown as V2), size = pick.mul(0.012).add(0.019).toVar();
    const at = fract(k.flat.div(s)).sub(0.5).mul(s).sub(vec2(pick.sub(0.5), more.sub(0.5)).mul(0.02)).toVar(), r = length(at).toVar(), a = at.y.atan(at.x).add(more.mul(6.28)).toVar();
    const lobe = abs(cos(a.mul(2.5))).toVar(), edge = size.mul(lobe.pow(0.55).mul(0.55).add(0.45)).sub(smoothstep(0.93, 1, lobe).mul(size).mul(0.16)), there = step(0.3, more);
    const flower = cover(k, edge.sub(r) as unknown as F).mul(there), heart = cover(k, size.mul(0.24).sub(r) as unknown as F).mul(there);
    const ground = mix(k.jacket, vec3(0.72, 0.13, 0.27), smoothstep(1.38, 0.88, k.p.y).mul(0.8)).toVar();
    return { c: mix(mix(ground, k.accent, 0.3), mix(mix(ground, k.accent, flower), vec3(0.75, 0.1, 0.24), heart), fine(k, 0.05)) as unknown as V3 };
  },
  // Matsuri Happi: a festival coat with pale lapels, a toothed hem and a round crest on the back.
  happi: (k) => {
    const white = k.trousers, behind = step(0.03, k.p.z), body = step(abs(k.p.x), 0.2), saw = abs(fract(k.flat.x.div(0.06)).sub(0.5)).mul(0.07);
    const hem = cover(k, float(0.985).sub(k.p.y).add(saw) as unknown as F).mul(body), foot = cover(k, float(0.93).sub(k.p.y) as unknown as F).mul(body);
    const lapel = cover(k, float(0.014).sub(abs(abs(k.p.x).sub(0.052))) as unknown as F).mul(behind.oneMinus());
    const at = vec2(k.p.x, k.p.y.sub(1.21)).toVar(), r = length(at).toVar(), a = at.y.atan(at.x);
    const disc = cover(k, float(0.105).sub(r) as unknown as F).mul(behind), ring = cover(k, float(0.005).sub(abs(r.sub(0.09))) as unknown as F).mul(behind);
    const fan = cover(k, abs(cos(a.mul(3))).mul(0.045).add(0.024).sub(r) as unknown as F).mul(behind), middle = cover(k, float(0.014).sub(r) as unknown as F).mul(behind);
    const c = mix(mix(mix(k.jacket, white, max(hem, lapel)), k.accent, max(foot, disc)), white, max(ring, fan));
    return { c: mix(c, k.accent, middle) as unknown as V3 };
  },
  // Ramune: soda water, pale at the shoulders and deep at the hem, with bubbles going up.
  fizz: (k) => {
    const bubbles = (s: number, seed: number) => {
      const id = floor(k.flat.div(s)).add(seed).toVar(), pick = hash(id as unknown as V2).toVar(), more = hash(id.add(5.1) as unknown as V2), size = pick.mul(0.2).add(0.12).mul(s).toVar();
      const at = fract(k.flat.div(s)).sub(0.5).mul(s).sub(vec2(pick.sub(0.5), more.sub(0.5)).mul(s * 0.3)).toVar(), r = length(at).toVar();
      const shine = cover(k, size.mul(0.24).sub(length(at.add(vec2(size.mul(0.4), size.mul(-0.4))))) as unknown as F);
      return max(max(cover(k, size.mul(0.13).sub(abs(r.sub(size))) as unknown as F), shine), cover(k, size.sub(r) as unknown as F).mul(0.28)).mul(step(0.35, more)).mul(fine(k, s * 0.5));
    };
    const ground = mix(k.jacket, k.trousers, smoothstep(1.36, 0.92, k.p.y));
    return { c: mix(ground, k.accent, max(bubbles(0.088, 0), bubbles(0.041, 40)).mul(0.92)) as unknown as V3, rough: float(0.45) as unknown as F };
  },
  // Azuki: beans scattered over the cloth, each with its pale eye.
  beans: (k) => {
    const s = 0.046, row = floor(k.flat.y.div(s)).toVar(), u = k.flat.x.div(s).add(odd(row as unknown as F).mul(0.5)).toVar(), id = vec2(floor(u), row).toVar(), turn = hash(id as unknown as V2).mul(6.28).toVar();
    const at = vec2(fract(u).sub(0.5), fract(k.flat.y.div(s)).sub(0.5)).mul(s).toVar(), x = at.x.mul(cos(turn)).add(at.y.mul(sin(turn))).toVar(), y = at.y.mul(cos(turn)).sub(at.x.mul(sin(turn))).toVar();
    const bean = cover(k, float(0.0125).sub(length(vec2(x.mul(0.72), y))) as unknown as F), eye = cover(k, float(0.0016).sub(length(vec2(max(abs(x).sub(0.005), 0), y.sub(0.006)))) as unknown as F);
    const pale = step(0.72, hash(id.add(9.7) as unknown as V2)), red = k.jacket.mul(1.9);
    const c = mix(k.jacket.mul(0.72), mix(mix(red, k.accent, pale), mix(k.accent, k.jacket, pale), eye), bean);
    return { c: mix(k.jacket.mul(1.15), c, fine(k, 0.034)) as unknown as V3 };
  },
  // Matcha: rows of tea bushes along a hillside, and foam on the shoulders.
  furrows: (k) => {
    const y = k.p.y.add(sin(k.p.x.mul(11).add(0.6)).mul(0.028)).toVar(), row = 0.05, f = abs(fract(y.div(row)).sub(0.5)).mul(2).toVar();
    const leaf = mx_noise_float(k.p.mul(150)).mul(fine(k, 0.006)).mul(0.22), bush = mix(k.jacket.mul(1.35), k.jacket.mul(0.42), smoothstep(0.45, 0.95, f)).mul(leaf.add(1));
    const foam = cover(k, y.add(sin(k.p.x.mul(38)).mul(0.008)).sub(1.335) as unknown as F);
    return { c: mix(mix(k.jacket, bush, fine(k, 0.04)), k.accent, foam) as unknown as V3 };
  },
  // Seigaiha: rows of fans, each lower row lying on the one above.
  waves: (k) => {
    const R = 0.062, row = floor(k.flat.y.div(R / 2)).toVar();
    let d: F = float(R) as unknown as F;
    for (const j of [2, 1, 0, -1]) {
      const r = row.add(j), shift = odd(r).mul(R), x = k.flat.x.sub(shift), gap = length(vec2(x.sub(round(x.div(2 * R)).mul(2 * R)), k.flat.y.sub(r.mul(R / 2))));
      d = gap.lessThan(R).select(gap, d) as unknown as F;
    }
    const t = d.toVar(), ring = (at: number, w: number) => cover(k, float(R * w).sub(abs(t.sub(R * at))) as unknown as F);
    const lines = max(ring(0.93, 0.09), max(ring(0.62, 0.06), ring(0.3, 0.06)).mul(fine(k, 0.03)));
    return { c: mix(mean(k.jacket, k.accent, 0.34), mix(k.jacket, k.accent, lines), fine(k, 0.06)) as unknown as V3 };
  },
  // Asanoha: triangles, each with three spokes from its middle to its corners.
  leaf: (k) => {
    const { h, b } = triangle(k.flat, 0.098), lo = min(b.x, b.y, b.z);
    const spoke = (p: F, q: F, tip: F) => mix(float(1), abs(p.sub(q)).mul(0.577), step(max(p, q), tip.add(1e-4)));
    const d = min(lo, spoke(b.x, b.y, b.z), spoke(b.y, b.z, b.x), spoke(b.z, b.x, b.y)).mul(h) as unknown as F;
    return { c: mix(mean(k.jacket, k.accent, 0.24), mix(k.jacket, k.accent, cover(k, float(0.0026).sub(d) as unknown as F)), fine(k, 0.045)) as unknown as V3 };
  },
  // Ichimatsu: a checkerboard.
  check: (k) => {
    const s = 0.058, wave = (v: F) => { const f = abs(fract(v.div(2 * s)).sub(0.5)).sub(0.25).mul(2 * s) as unknown as F; return cover(k, f).mul(2).sub(1); };
    return { c: mix(mean(k.jacket, k.accent, 0.5), mix(k.jacket, k.accent, wave(k.flat.x as unknown as F).mul(wave(k.flat.y as unknown as F)).mul(0.5).add(0.5)), fine(k, s)) as unknown as V3 };
  },
  // Yagasuri: columns of arrow feathers, every other column upside down.
  arrow: (k) => {
    const w = 0.052, len = 0.12, column = floor(k.flat.x.div(w)), x = abs(fract(k.flat.x.div(w)).sub(0.5)).mul(w).toVar(), way = odd(column as unknown as F).mul(2).sub(1);
    const f = abs(fract(k.flat.y.mul(way).add(x.mul(1.3)).div(len)).sub(0.5)).sub(0.25).mul(len) as unknown as F;
    const shaft = cover(k, float(0.0018).sub(x) as unknown as F).mul(fine(k, 0.02)), join = cover(k, x.sub(w / 2 - 0.0016) as unknown as F).mul(fine(k, 0.02));
    return { c: mix(mean(k.jacket, k.accent, 0.5), mix(mix(k.jacket, k.accent, cover(k, f)), k.jacket.mul(0.55), max(shaft, join)), fine(k, w)) as unknown as V3 };
  },
  // Koi: patches with crisp edges over white, scales woven into the ground.
  koi: (k) => {
    const swim = (at: number, size: number) => mx_noise_float(k.p.mul(vec3(size, size * 0.62, size)).add(at)).add(mx_noise_float(k.p.mul(size * 3.1).add(at)).mul(0.22)).toVar();
    const patch = (n: F, over: number) => smoothstep(k.px.mul(-7), k.px.mul(7), n.sub(over)) as unknown as F;
    const red = patch(swim(3.7, 8.5) as unknown as F, 0.05), ink = patch(swim(11.3, 11) as unknown as F, 0.27);
    const s = 0.016, row = floor(k.flat.y.div(s)), fx = fract(k.flat.x.div(s).add(odd(row as unknown as F).mul(0.5))).sub(0.5), fy = fract(k.flat.y.div(s));
    const scale = smoothstep(0.1, 0.02, abs(length(vec2(fx, fy)).sub(0.62))).mul(fine(k, 0.012)).mul(0.16);
    return { c: mix(mix(k.jacket, k.accent, red), k.trousers, ink).mul(scale.oneMinus()) as unknown as V3, rough: float(0.6) as unknown as F };
  },
  // Aurora: curtains of light over a black ridge of firs. They sway, and their rays run through them.
  aurora: (k) => {
    const u = k.flat.x, y = k.p.y, turn = k.clock.mul(Math.PI / 30), green = k.light, violet = vec3(0.42, 0.08, 1), rose = vec3(1, 0.12, 0.42);
    const curtain = (from: number, tall: number, wave: number, n: number, seed: number) => {
      const d = y.sub(from).sub(sin(u.mul(wave).add(turn.mul(n)).add(seed)).mul(0.03)).sub(sin(u.mul(wave * 2.3).sub(turn.mul(n + 2)).add(seed)).mul(0.012)).toVar(); // whole turns, so it closes with the clock's 60 s
      const rays = mx_noise_float(vec3(u.mul(70).add(sin(turn.mul(n)).mul(2)), y.mul(2.5), seed)).mul(0.75).add(0.62).clamp(0.08, 1.3);
      const hue = mix(mix(green, violet, smoothstep(0.02, tall * 1.5, d)), rose, smoothstep(0.012, -0.002, d).mul(0.7));
      return hue.mul(smoothstep(-0.005, 0.008, d)).mul(d.max(0).div(-tall).exp()).mul(rays);
    };
    const light = (k.legs ? curtain(0.34, 0.11, 13, 3, 1.9).add(curtain(0.62, 0.12, 11, 4, 4.4)) : curtain(1.07, 0.1, 12, 4, 0.6).add(curtain(1.18, 0.09, 17, 3, 2.8).mul(0.9)).add(curtain(1.3, 0.07, 9, 5, 5.1).mul(0.8))).toVar();
    const g = k.flat.div(0.03), id = floor(g), star = smoothstep(max(float(0.0016), k.px), 0, length(fract(g).sub(0.5).sub(vec2(hash(id as unknown as V2), hash(id.add(9.1) as unknown as V2)).sub(0.5).mul(0.6))).mul(0.03)).mul(step(0.6, hash(id.add(4.7) as unknown as V2)));
    const peaks = abs(fract(u.mul(6.2).add(0.3)).sub(0.5)).mul(0.085).add(mx_noise_float(vec2(u.mul(34), 1.7) as unknown as V3).mul(0.008)).add(0.985), firs = abs(fract(u.mul(46)).sub(0.5)).mul(0.03).add(sin(u.mul(17)).mul(0.008)).add(0.955);
    const body = step(abs(k.p.x), 0.19), far = (k.legs ? float(0) : cover(k, peaks.sub(y) as unknown as F).mul(body)).toVar(), near = (k.legs ? float(0) : cover(k, firs.sub(y) as unknown as F).mul(body)).toVar(), cord = piping(k);
    const snow = far.mul(smoothstep(0.022, 0.004, peaks.sub(y))), open = far.oneMinus();
    const c = mix(mix(k.jacket.mul(0.45).add(vec3(0.004, 0.006, 0.03)), vec3(0.02, 0.05, 0.085).add(snow.mul(vec3(0.3, 0.55, 0.6))), far), vec3(0.003, 0.008, 0.014), near);
    return { c: c.add(light.mul(open).mul(0.3)) as unknown as V3, rough: float(0.42) as unknown as F,
      glow: light.mul(open).mul(mix(float(0.42), float(0.6), k.night)).add(vec3(0.7, 0.85, 1).mul(star).mul(open).mul(0.4)).add(green.mul(cord).mul(0.9)).add(green.mul(snow).mul(0.05)) as unknown as V3 };
  },
  // Kintsugi: red and black lacquer that broke and was mended with raised gold, under a moon of gold leaf. Light runs along the seams.
  kintsugi: (k) => {
    const pull = (at: number) => mx_noise_float(k.p.mul(5).add(at)).mul(0.075).add(mx_noise_float(k.p.mul(26).add(at)).mul(0.012));
    const f = mx_worley_noise_vec2(k.p.add(vec3(pull(0), pull(5.3), pull(9.1))).mul(vec3(7.5, 5, 7.5)), 1).toVar();
    const d = f.y.sub(f.x).mul(0.06), w = max(float(0.0024).add(mx_noise_float(k.p.mul(9)).mul(0.003)).max(0.0009), k.px.mul(0.5));
    const seam = smoothstep(w.add(k.px), w.sub(k.px), d).toVar(), bead = smoothstep(w, 0, d), leaf = k.light.mul(vec3(1.2, 0.72, 0.3)).mul(mx_noise_float(k.p.mul(38)).mul(0.22).add(1)).toVar();
    const at = vec2(k.p.x.sub(0.015), k.p.y.sub(1.19)), gap = float(0.112).sub(length(at)), back = k.legs ? float(0) : step(0.03, k.p.z), moon = cover(k, gap as unknown as F).mul(back).toVar(), rim = cover(k, float(0.007).sub(abs(gap.add(0.007))) as unknown as F).mul(back);
    // Waves in gold line at the hem and round the ankles.
    const s = 0.05, row = floor(k.flat.y.div(s * 0.5)).toVar(), ring = (n: number) => { const r = row.add(n), o = vec2(fract(k.flat.x.div(s).add(odd(r as unknown as F).mul(0.5))).sub(0.5).mul(s), k.flat.y.sub(r.mul(s * 0.5))); return length(o); };
    const own = ring(-1).toVar(), r = mix(ring(0), own, step(own, s * 0.5)), lines = cover(k, float(0.0011).sub(abs(fract(r.div(s / 6)).sub(0.5)).mul(s / 6)) as unknown as F);
    const wave = lines.mul(k.legs ? smoothstep(0.5, 0.36, k.p.y) : smoothstep(1.03, 0.97, k.p.y).mul(step(abs(k.p.x), 0.19))).mul(fine(k, 0.012)).toVar(), dust = step(0.9, hash(floor(k.flat.div(0.0032)) as unknown as V2)).mul(fine(k, 0.0032)).mul(smoothstep(0.2, 0.1, length(at))).mul(moon.oneMinus()).mul(k.legs ? 0 : 0.8);
    const lacquer = mix(k.jacket.mul(0.6), vec3(0.24, 0.008, 0.014), (k.legs ? smoothstep(0.55, 0.98, k.p.y) : smoothstep(1.34, 0.95, k.p.y)).mul(0.9)).mul(f.x.mul(-0.7).add(1.25));
    const gold = max(max(seam.mul(max(moon, rim).oneMinus()), moon.mul(seam.mul(0.95).oneMinus())), max(max(wave.mul(0.6), dust), piping(k))).clamp(0, 1).toVar(), run = smoothstep(0.86, 1, sin(k.p.y.mul(11).add(mx_noise_float(k.p.mul(4)).mul(3)).sub(k.clock.mul(Math.PI * 0.4)))).mul(seam).mul(moon.oneMinus());
    return { c: mix(lacquer, leaf, gold) as unknown as V3, metal: gold.mul(0.82) as unknown as F, rough: mix(float(0.24), float(0.27), gold) as unknown as F, h: max(bead.mul(moon.oneMinus()), moon.mul(bead.oneMinus()).mul(0.7)).mul(0.0016) as unknown as F,
      glow: leaf.mul(gold).mul(mix(float(0.09), float(0.15), k.night)).add(vec3(1.3, 0.75, 0.22).mul(run).mul(0.8)) as unknown as V3 };
  },
  // Meteor: the Milky Way, the Big Dipper, a great comet across the back, and now and then a streak.
  meteor: (k) => {
    const stars = (s: number, r: number, share: number, seed: number) => {
      const g = k.flat.div(s), id = floor(g).add(seed), pick = hash(id as unknown as V2), at = vec2(hash(id.add(17.3) as unknown as V2), hash(id.add(41.9) as unknown as V2)).mul(0.6).add(0.2);
      const size = max(float(r), k.px.mul(0.8)), seen = float(r).div(size).pow(2); // below a pixel a star gets fainter, never blinks
      return smoothstep(size, size.mul(0.3), length(fract(g).sub(at)).mul(s)).mul(step(1 - share, pick)).mul(seen);
    };
    const sky = stars(0.017, 0.0014, 0.5, 3).mul(0.6).add(stars(0.036, 0.003, 0.45, 71)).add(stars(0.085, 0.006, 0.4, 29)).min(1);
    const cloud = mx_noise_float(k.p.mul(vec3(4, 7, 4)).add(2.7)).toVar(), dust = smoothstep(0.42, 0, abs(cloud)).mul(mx_noise_float(k.p.mul(23)).mul(0.5).add(0.65)).toVar();
    const nebula = mix(vec3(0.05, 0.16, 0.7), vec3(0.62, 0.06, 0.5), smoothstep(-0.25, 0.35, mx_noise_float(k.p.mul(5).add(8.4)))).mul(dust).toVar();
    const behind = step(0.03, k.p.z);
    if (k.legs) return { c: k.trousers.mul(0.5).add(nebula.mul(0.22)).add(k.light.mul(sky).mul(0.7)) as unknown as V3, rough: float(0.5) as unknown as F, glow: k.light.mul(sky).mul(0.45).add(nebula.mul(mix(float(0.09), float(0.16), k.night))) as unknown as V3 };
    // The comet: a white head, a gold tail that opens and breaks up into blue threads.
    const o = k.p.xy.sub(vec2(0.085, 1.285)).toVar(), run = dot(o, vec2(-0.78, -0.626)).toVar(), off = dot(o, vec2(0.626, -0.78)).toVar(), wide = run.max(0).mul(0.3).add(0.012).toVar(), across = off.div(wide).toVar();
    const thread = mx_noise_float(vec3(across.mul(5), run.mul(9).sub(k.clock.mul(1.2)), 3.3)).mul(0.6).add(0.75), tail = smoothstep(1, 0.1, abs(across)).mul(smoothstep(-0.006, 0.01, run)).mul(smoothstep(0.33, 0.02, run)).mul(thread).mul(behind).toVar();
    const head = smoothstep(0.019, 0.004, length(o)).mul(behind).toVar(), halo = smoothstep(0.07, 0, length(o)).pow(2).mul(behind), spark = smoothstep(0.05, 0, abs(o.x).add(abs(o.y).mul(14))).add(smoothstep(0.05, 0, abs(o.y).add(abs(o.x).mul(14)))).mul(behind);
    const comet = mix(vec3(1, 0.72, 0.3), vec3(0.2, 0.42, 1), smoothstep(0.03, 0.24, run)).mul(tail).add(vec3(1, 0.96, 0.86).mul(head.add(spark).min(1.2))).add(vec3(0.5, 0.45, 0.9).mul(halo).mul(0.4)).toVar();
    // The Big Dipper, low on the right.
    const DIP = [[0.004, 1.085], [0.03, 1.078], [0.054, 1.066], [0.077, 1.05], [0.081, 1.018], [0.124, 1.014], [0.13, 1.05]], at = k.p.xy as unknown as V2;
    let line = float(1) as unknown as F, dots = float(1) as unknown as F;
    DIP.forEach(([x, y], i) => { dots = min(dots, length(at.sub(vec2(x, y)))) as unknown as F; const [a, b] = DIP[i + 1] ?? DIP[3]; line = min(line, segment(at, x, y, a, b)) as unknown as F; });
    const dipper = max(cover(k, float(0.0046).sub(dots) as unknown as F), cover(k, float(0.0009).sub(line) as unknown as F).mul(0.55)).mul(behind).toVar();
    const turn = k.clock.div(5), time = fract(turn).mul(5), n = floor(turn), q = k.p.xy.sub(vec2(0.2, 1.3).sub(vec2(0, hash(vec2(n, 3.1) as unknown as V2).mul(0.22)))), go = dot(q, vec2(-0.83, -0.55)), beside = dot(q, vec2(0.55, -0.83)), late = time.mul(0.75).sub(go).toVar();
    const streak = smoothstep(max(float(0.0032), k.px.mul(0.7)), 0, abs(beside)).mul(smoothstep(0.24, 0, late)).mul(step(0, late)).mul(behind).toVar();
    const lit = max(sky.mul(tail.oneMinus().clamp(0, 1)), max(dipper, streak)).add(piping(k)).toVar();
    return { c: mix(k.jacket.mul(0.4).add(nebula.mul(0.3)), k.light, lit.min(1).mul(0.85)).add(comet.mul(0.5)) as unknown as V3, rough: float(0.5) as unknown as F,
      glow: k.light.mul(lit).mul(mix(float(0.45), float(0.6), k.night)).add(nebula.mul(mix(float(0.12), float(0.22), k.night))).add(comet.mul(1.5)) as unknown as V3 };
  },
  // Diamond dust: ice facets in rainbow colours, each tilted its own way, that flash when the light finds them, and a great crystal of light on the back.
  diamond: (k) => {
    const { h, cell, b } = triangle(k.flat, 0.05), id = vec2(cell.x.add(cell.z.mul(3.7)), cell.y), r = vec3(hash(id as unknown as V2), hash(id.add(9.2) as unknown as V2), hash(id.add(23.6) as unknown as V2)).sub(0.5).toVar();
    const near = fine(k, 0.045), view = normalize(cameraPosition.sub(positionWorld)), sun = k.atmos.uSunDir as unknown as V3;
    const face = normalize(normalWorld.add(r.mul(near.mul(0.75).add(0.25)))).toVar(), half = normalize(view.add(sun)), up = dot(face, view).clamp(0, 1).toVar();
    const flash = dot(face, half).max(0).pow(70), sheen = dot(face, normalize(view.add(vec3(0, 1, 0)))).max(0).pow(22);
    const edge = cover(k, float(0.0016).sub(min(b.x, b.y, b.z).mul(h)) as unknown as F).mul(near);
    const film = cos(up.mul(1.1).add(k.p.y.mul(1.5)).add(r.y.mul(0.35).mul(near)).add(vec3(0, 0.33, 0.67)).mul(6.283)).mul(0.5).add(0.5).toVar(); // the colours of a thin film: they turn with the angle
    const deep = mix(k.accent.mul(vec3(0.2, 0.42, 0.72)), k.jacket, up.mul(0.5).add(r.x.mul(1.2).mul(near)).add(0.18).clamp(0, 1));
    const ice = mix(deep, film.mul(0.7).add(0.12), up.oneMinus().mul(0.35).add(0.3));
    // Six arms with three pairs of twigs, in a ring.
    const at = vec2(k.p.x, k.p.y.sub(1.185)).toVar(), far = length(at).toVar(), arm = at.x.atan(at.y).div(Math.PI / 3).add(0.5), six = abs(fract(arm).sub(0.5)).mul(Math.PI / 3), along = far.mul(cos(six)).toVar(), off = far.mul(sin(six)).toVar();
    const twig = (y: number, long: number) => abs(off.sub(along.sub(y).mul(1.2))).mul(0.64).add(step(off, long).oneMinus()).add(step(y, along).oneMinus()) as unknown as F, spot = k.legs ? float(0) : step(0.03, k.p.z);
    const shape = min(min(off.add(step(along, 0.122).oneMinus()), twig(0.03, 0.022)), min(twig(0.062, 0.03), twig(0.092, 0.018))).toVar(), heart = abs(along.sub(0.026));
    const crystal = max(cover(k, float(0.0034).sub(min(shape, heart)) as unknown as F), cover(k, float(0.0018).sub(abs(far.sub(0.134))) as unknown as F)).mul(spot).toVar(), aura = smoothstep(0.022, 0, shape).mul(step(far, 0.134)).mul(spot), disc = cover(k, float(0.134).sub(far) as unknown as F).mul(spot).toVar();
    const g = k.flat.div(0.07), tile = floor(g), pick = hash(tile as unknown as V2), o = abs(fract(g).sub(0.5).sub(vec2(pick, hash(tile.add(5.3) as unknown as V2)).sub(0.5).mul(0.5))).mul(0.07), blink = sin(k.clock.mul(Math.PI * 0.5).add(pick.mul(40))).max(0).pow(6);
    const glint = max(smoothstep(0.016, 0, o.x.add(o.y.mul(9))), smoothstep(0.016, 0, o.y.add(o.x.mul(9)))).mul(blink).mul(disc.oneMinus()).toVar(), cord = piping(k), breath = sin(k.clock.mul(Math.PI * 0.4)).mul(0.15).add(1);
    const c = mix(mix(mix(ice, k.jacket.mul(1.15), edge.mul(0.8)), vec3(0.012, 0.07, 0.2).add(film.mul(0.06)), disc.mul(0.9)), vec3(0.9, 0.97, 1), max(crystal, max(glint, cord)));
    return { c: c as unknown as V3, rough: float(0.26) as unknown as F, h: crystal.mul(0.0012).sub(edge.mul(0.0004)) as unknown as F,
      glow: (k.atmos.uSunColor as unknown as V3).mul(flash.mul(0.7)).add(k.light.mul(sheen).mul(mix(float(0.12), float(0.2), k.night))).add(film.mul(k.night).mul(0.05)).add(vec3(0.4, 0.8, 1.2).mul(crystal.mul(0.75).add(aura.mul(0.22)).add(cord.mul(0.7))).mul(breath)).add(vec3(1.2).mul(glint)) as unknown as V3 };
  },
  // Circuit: traces with light running along them, and a snow crystal in turning rings on the back.
  circuit: (k) => {
    const s = 0.044, pink = vec3(1, 0.05, 0.42), id = floor(k.flat.div(s)).toVar(), f = fract(k.flat.div(s)).sub(0.5).toVar(), pick = hash(id as unknown as V2).toVar();
    // Each square holds a trace up, across, or two cut corners. They meet at the middle of its sides.
    const way = step(0.5, hash(id.add(31.7) as unknown as V2)).mul(2).sub(1), corner = abs(abs(f.x.add(f.y.mul(way))).sub(0.5)).mul(0.707);
    const d = pick.lessThan(0.3).select(abs(f.x), pick.lessThan(0.42).select(abs(f.y), corner)).mul(s).toVar() as unknown as F, pad = length(f).mul(s), node = step(0.86, pick).toVar();
    const near = fine(k, 0.022), trace = max(cover(k, float(0.0013).sub(d) as unknown as F), node.mul(cover(k, float(0.0016).sub(abs(pad.sub(0.0075))) as unknown as F))).mul(near).toVar();
    const run = smoothstep(0.82, 1, sin(k.flat.y.mul(16).add(k.flat.x.mul(5)).sub(k.clock.mul(Math.PI * 0.8)))).toVar();
    // The back: rings that turn against each other round a six-armed crystal.
    const at = vec2(k.p.x, k.p.y.sub(1.19)).toVar(), r = length(at).toVar(), turn = at.y.atan(at.x).toVar(), behind = step(0.03, k.p.z);
    const ring = (size: number, wide: number, cuts: number, speed: number) => cover(k, float(wide).sub(abs(r.sub(size))) as unknown as F).mul(step(-0.55, sin(turn.mul(cuts).add(k.clock.mul(Math.PI * speed)))));
    const six = abs(fract(turn.div(Math.PI / 3).add(0.5)).sub(0.5)).mul(Math.PI / 3), along = r.mul(cos(six)).toVar(), off = r.mul(sin(six)).toVar();
    const twig = (y: number) => abs(off.sub(along.sub(y).mul(1.2))).mul(0.64).add(step(off, 0.018).oneMinus()).add(step(y, along).oneMinus()) as unknown as F;
    const crystal = cover(k, float(0.0026).sub(min(off, min(twig(0.022), twig(0.04)))) as unknown as F).mul(step(r, 0.066));
    const disc = cover(k, float(0.118).sub(r) as unknown as F).mul(behind).toVar(), cyan = max(ring(0.108, 0.0032, 3, 0.2), ring(0.082, 0.0016, 12, -0.4)).mul(behind).toVar(), heart = crystal.mul(behind).toVar();
    // Two bars of light straight down the front, clear of the zip.
    const bar = cover(k, float(0.0022).sub(abs(abs(k.p.x).sub(0.075))) as unknown as F).mul(behind.oneMinus()).mul(step(abs(k.p.x), 0.1)).mul(near).toVar();
    const lines = trace.mul(disc.oneMinus()).mul(bar.oneMinus()).toVar(), dark = k.jacket.mul(mix(float(0.75), float(1.5), hash(id.add(7.7) as unknown as V2).mul(near)));
    const light = k.light.mul(lines.mul(run.mul(1.4).add(mix(float(0.16), float(0.6), k.night))).add(cyan.mul(1.3))).add(pink.mul(heart.mul(1.4).add(bar.mul(1.2)))).toVar() as unknown as V3;
    return { c: mix(dark, k.light.mul(0.3), lines.mul(0.7)).mul(disc.mul(0.55).oneMinus()) as unknown as V3, glow: light.mul(mix(float(0.75), float(1.25), k.night)) as unknown as V3,
      rough: mix(float(0.36), float(0.2), lines) as unknown as F, metal: lines.mul(0.6) as unknown as F, h: lines.mul(0.0005) as unknown as F };
  },
  // Pictures, see print.ts.
  manga: (k) => ({ c: k.art }),
  chibi: (k) => ({ c: k.art }),
  // The bird's feathers go on down the legs, from fire to ash, each edged in gold.
  huri: (k) => {
    if (!k.legs) return { c: k.art, glow: k.art.mul(smoothstep(0.12, 0.45, k.art.x.sub(k.art.z))).mul(mix(float(0.05), float(0.5), k.night)) as unknown as V3 };
    const s = 0.062, up = k.p.y.div(s).toVar(), feather = (n: number) => { // the row n below lies under this one
      const row = floor(up).add(n).toVar(), u = k.flat.x.div(s * 0.72).add(odd(row as unknown as F).mul(0.5)), x = fract(u).sub(0.5).mul(2).toVar(), y = up.sub(row).toVar(); // y: 0 at the tip
      return { row, x, y, pick: hash(vec2(floor(u), row) as unknown as V2), in: y.sub(x.mul(x).mul(0.75)).mul(s) };
    };
    const a = feather(0), under = feather(-1), top = step(0, a.in), of = (p: Node, q: Node) => mix(q as F, p as F, top).toVar(), x = of(a.x, under.x), y = of(a.y, under.y), edge = of(a.in, under.in), pick = of(a.pick, under.pick);
    const near = fine(k, 0.03), fire = smoothstep(0.42, 0.95, k.p.y.add(pick.sub(0.5).mul(0.16))).toVar(), barbs = sin(y.mul(34).sub(abs(x).mul(16))).mul(0.16).mul(fine(k, 0.006)).add(1);
    const colour = mix(mix(vec3(0.016, 0.014, 0.022), vec3(0.42, 0.018, 0.012), smoothstep(0, 0.45, fire)), vec3(0.85, 0.2, 0.02), smoothstep(0.55, 1, fire)), ash = smoothstep(0.42, 0.26, k.p.y);
    const rim = cover(k, float(0.0032).sub(edge) as unknown as F).mul(near).toVar(), quill = cover(k, float(0.022).sub(abs(x)).mul(s * 0.36) as unknown as F).mul(near), gold = mix(vec3(0.95, 0.5, 0.07), vec3(0.6, 0.68, 0.8), ash);
    const c = mix(colour.mul(barbs).mul(smoothstep(-0.1, 0.9, y).mul(0.6).add(0.6)), gold, max(rim.mul(0.9), quill.mul(0.45)));
    return { c: c as unknown as V3, rough: float(0.5) as unknown as F, h: smoothstep(0, 0.02, edge).mul(0.0009).mul(near) as unknown as F, glow: gold.mul(rim).mul(fire.add(0.15)).mul(mix(float(0.12), float(0.4), k.night)).add(colour.mul(fire).mul(k.night).mul(0.12)) as unknown as V3 };
  },
  // The sign is switched on: its tubes shine, faintly by day. Down the legs run two tubes, over a street of lit windows.
  neon: (k) => {
    const on = mix(float(0.16), float(0.8), k.night);
    if (!k.legs) return { c: k.art, glow: k.art.mul(smoothstep(0.25, 0.7, max(k.art.x, k.art.y, k.art.z))).mul(mix(float(0.12), float(0.75), k.night)) as unknown as V3 };
    const y = k.p.y, outer = step(0.12, abs(k.p.x)), pink = vec3(1, 0.05, 0.3), cyan = vec3(0.05, 0.75, 1), amber = vec3(1, 0.62, 0.16);
    const tube = (d: F) => max(cover(k, float(0.0034).sub(abs(d)) as unknown as F), smoothstep(0.022, 0, abs(d)).pow(2).mul(0.35)) as unknown as F, tall = step(0.5, y).mul(step(y, 0.93));
    const lean = smoothstep(0.55, 0.97, y).mul(0.05).toVar(), hum = step(0.06, fract(sin(floor(k.clock.mul(9))).mul(91.7))).mul(0.25).add(0.75); // an old tube, now and then it drops out
    const left = tube(k.p.z.sub(lean).add(0.034) as unknown as F).mul(outer).mul(tall), right = tube(k.p.z.sub(lean).sub(0.002) as unknown as F).mul(outer).mul(tall).mul(hum);
    const ringA = tube(y.sub(0.5) as unknown as F), ringB = tube(y.sub(0.472) as unknown as F);
    // Houses of different heights round the shins, and who is still up.
    const lot = k.flat.x.div(0.05), house = floor(lot), roof = hash(vec2(house, 3.7) as unknown as V2).mul(0.12).add(0.31), wall = cover(k, roof.sub(y) as unknown as F).toVar(), pane = vec2(fract(lot).mul(3), y.div(0.02)), at = abs(fract(pane).sub(0.5));
    const lit = step(at.x, 0.3).mul(step(at.y, 0.28)).mul(step(0.42, hash(vec2(house.mul(3).add(floor(pane.x)), floor(pane.y).add(floor(k.clock.div(6)))) as unknown as V2))).mul(wall).mul(fine(k, 0.008)).add(fine(k, 0.008).oneMinus().mul(wall).mul(0.2)).toVar();
    const lamp = mix(mix(amber, cyan, step(0.72, hash(vec2(house, 8.3) as unknown as V2))), pink, step(0.88, hash(vec2(house, 1.9) as unknown as V2)));
    const light = pink.mul(max(left, ringA)).add(cyan.mul(max(right, ringB))).add(lamp.mul(lit).mul(0.6)).toVar(), haze = smoothstep(0.62, 0.4, y).mul(vec3(0.05, 0.01, 0.09));
    return { c: mix(k.trousers.mul(0.8).add(haze), vec3(0.006, 0.007, 0.018), wall).add(light.mul(0.45)) as unknown as V3, rough: float(0.45) as unknown as F, glow: light.mul(on).mul(1.3).add(haze.mul(k.night).mul(0.5)) as unknown as V3 };
  },
};
