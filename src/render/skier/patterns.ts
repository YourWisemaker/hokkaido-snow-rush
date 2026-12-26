import {
  abs, cameraPosition, cos, dot, float, floor, fract, length, max, min, mix, mx_noise_float, mx_worley_noise_vec2, normalWorld, normalize, positionWorld, round, sin, smoothstep, step, vec2, vec3,
} from 'three/tsl';
import type { Node } from 'three/webgpu';
import type { Atmosphere, OutfitPattern } from '../../contracts';

type F = Node<'float'>;
type V2 = Node<'vec2'>;
type V3 = Node<'vec3'>;

/** One point of the jacket. `flat` is metres along the panel (across, up), `px` the size of a screen pixel there, `art` the colour of the printed picture. */
export interface Cloth { p: V3; flat: V2; art: V3; px: F; clock: F; night: F; jacket: V3; accent: V3; trousers: V3; light: V3; atmos: Atmosphere }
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
  // Aurora: two thin veils of light drift through dark cloth.
  aurora: (k) => {
    const turn = k.clock.mul(Math.PI / 30), way = vec3(cos(turn).mul(1.4), sin(turn).mul(0.5), sin(turn).mul(1.4)).toVar(); // closes with the clock's 60 s
    const veil = (at: number) => { const n = mx_noise_float(k.p.mul(vec3(5.5, 1.5, 4)).add(way.mul(at > 5 ? -1 : 1)).add(at)); return smoothstep(0.34, 0, abs(n)).pow(2).toVar(); };
    const green = veil(1.3), violet = veil(8.1), rays = mx_noise_float(vec2(k.p.x.mul(60).add(way.x.mul(3)), k.p.y.mul(3)) as unknown as V3).mul(0.35).add(0.8);
    const light = k.light.mul(green).add(vec3(0.34, 0.1, 0.95).mul(violet).mul(0.9)).mul(rays).toVar() as unknown as V3;
    return { c: k.jacket.mul(0.7).add(light.mul(0.16)) as unknown as V3, glow: light.mul(mix(float(0.12), float(0.13), k.night)) as unknown as V3, rough: float(0.5) as unknown as F };
  },
  // Kintsugi: a black shell that broke and was mended with raised gold.
  kintsugi: (k) => {
    const pull = (at: number) => mx_noise_float(k.p.mul(5).add(at)).mul(0.075).add(mx_noise_float(k.p.mul(26).add(at)).mul(0.012));
    const f = mx_worley_noise_vec2(k.p.add(vec3(pull(0), pull(5.3), pull(9.1))).mul(vec3(7.5, 5, 7.5)), 1).toVar();
    const d = f.y.sub(f.x).mul(0.06), w = max(float(0.0022).add(mx_noise_float(k.p.mul(9)).mul(0.0026)).max(0.0007), k.px.mul(0.4));
    const gold = smoothstep(w.add(k.px), w.sub(k.px), d).toVar(), bead = smoothstep(w, 0, d);
    return { c: mix(k.jacket, k.light.mul(vec3(1, 0.95, 0.85)), gold) as unknown as V3, metal: gold.mul(0.85) as unknown as F, rough: mix(float(0.55), float(0.3), gold) as unknown as F,
      h: bead.mul(0.0014) as unknown as F, glow: k.light.mul(gold).mul(mix(float(0.03), float(0.05), k.night)) as unknown as V3 };
  },
  // Meteor: a night sky with fine stars, and now and then a streak across the back.
  meteor: (k) => {
    const stars = (s: number, r: number, share: number, seed: number) => {
      const g = k.flat.div(s), id = floor(g).add(seed), pick = hash(id as unknown as V2), at = vec2(hash(id.add(17.3) as unknown as V2), hash(id.add(41.9) as unknown as V2)).mul(0.6).add(0.2);
      const size = max(float(r), k.px.mul(0.8)), seen = float(r).div(size).pow(2); // below a pixel a star gets fainter, never blinks
      return smoothstep(size, size.mul(0.3), length(fract(g).sub(at)).mul(s)).mul(step(1 - share, pick)).mul(seen);
    };
    const sky = stars(0.017, 0.0014, 0.5, 3).mul(0.6).add(stars(0.036, 0.003, 0.45, 71)).add(stars(0.085, 0.006, 0.5, 29)).min(1);
    const dust = smoothstep(0.35, 0, abs(mx_noise_float(k.p.mul(vec3(4, 7, 4)).add(2.7)))).mul(mx_noise_float(k.p.mul(23)).mul(0.4).add(0.6)).toVar();
    const turn = k.clock.div(7.5), time = fract(turn).mul(7.5), n = floor(turn), q = k.p.xy.sub(vec2(0.2, 1.36).sub(vec2(0, hash(vec2(n, 3.1) as unknown as V2).mul(0.16))));
    const run = dot(q, vec2(-0.83, -0.55)), off = dot(q, vec2(0.55, -0.83)), tail = time.mul(0.75).sub(run).toVar(), width = max(float(0.0032), k.px.mul(0.7));
    const streak = smoothstep(width, 0, abs(off)).mul(smoothstep(0.24, 0, tail)).mul(step(0, tail)).mul(step(0.03, k.p.z)).toVar();
    const lit = sky.add(streak.mul(1.6)).toVar();
    return { c: mix(k.jacket.mul(0.55).add(vec3(0.09, 0.05, 0.24).mul(dust)), k.light, lit.min(1).mul(0.85)) as unknown as V3, rough: float(0.6) as unknown as F,
      glow: k.light.mul(lit).mul(mix(float(0.4), float(0.5), k.night)).add(vec3(0.03, 0.02, 0.1).mul(dust).mul(k.night)) as unknown as V3 };
  },
  // Diamond dust: ice facets, each tilted its own way, that flash when the light finds them.
  diamond: (k) => {
    const { h, cell, b } = triangle(k.flat, 0.05), id = vec2(cell.x.add(cell.z.mul(3.7)), cell.y), r = vec3(hash(id as unknown as V2), hash(id.add(9.2) as unknown as V2), hash(id.add(23.6) as unknown as V2)).sub(0.5).toVar();
    const near = fine(k, 0.045), view = normalize(cameraPosition.sub(positionWorld)), sun = k.atmos.uSunDir as unknown as V3;
    const face = normalize(normalWorld.add(r.mul(near.mul(0.75).add(0.25)))).toVar(), half = normalize(view.add(sun)), up = dot(face, view).clamp(0, 1).toVar();
    const flash = dot(face, half).max(0).pow(70), sheen = dot(face, normalize(view.add(vec3(0, 1, 0)))).max(0).pow(22);
    const edge = cover(k, float(0.0016).sub(min(b.x, b.y, b.z).mul(h)) as unknown as F).mul(near);
    const ice = mix(k.accent.mul(vec3(0.55, 0.78, 0.95)), k.jacket, up.mul(0.5).add(r.x.mul(1.1).mul(near)).add(0.2).clamp(0, 1));
    return { c: mix(ice, k.jacket.mul(1.15), edge.mul(0.8)) as unknown as V3, rough: float(0.34) as unknown as F, h: edge.mul(-0.0004) as unknown as F,
      glow: (k.atmos.uSunColor as unknown as V3).mul(flash.mul(0.7)).add(k.light.mul(sheen).mul(mix(float(0.12), float(0.16), k.night))) as unknown as V3 };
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
  huri: (k) => ({ c: k.art }),
  // The sign is switched on: its tubes shine, faintly by day.
  neon: (k) => ({ c: k.art, glow: k.art.mul(smoothstep(0.25, 0.7, max(k.art.x, k.art.y, k.art.z))).mul(mix(float(0.12), float(0.75), k.night)) as unknown as V3 }),
};
