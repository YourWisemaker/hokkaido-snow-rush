import * as THREE from 'three';
import { Break, Fn, If, Loop, abs, asin, atan, clamp, cos, dot, exp, float, fract, max, min, mix, pow, sign, sin, smoothstep, sqrt, texture, uniform, uv, vec2, vec3, vec4 } from 'three/tsl';
import { RenderTarget, type Node } from 'three/webgpu';
import type { FrameCtx, LocationId } from '../../contracts';
import { createBake } from './bake';
import type { SkyUniforms } from './index';
import { fbm2, value3 } from './noise';

type Vec2 = Node<'vec2'>; type Vec3 = Node<'vec3'>; type Float = Node<'float'>;

/** Cloud layer in kilometres above the eye. `puff` 1 = heaped, 0 = flat sheets. `cirrus` is the amount of high ice cloud. */
const DECKS: Record<LocationId, { base: number; top: number; puff: number; cirrus: number; size: number }> = {
  hirafu: { base: 1.5, top: 3.3, puff: 1, cirrus: 0.5, size: 0.17 },
  furano: { base: 1.3, top: 2.3, puff: 0.5, cirrus: 0.3, size: 0.17 },
  rusutsu: { base: 1.9, top: 3.0, puff: 0.7, cirrus: 0.8, size: 0.16 },
  tomamu: { base: 1.7, top: 2.8, puff: 0.7, cirrus: 0.6, size: 0.2 },
  kurodake: { base: 1.9, top: 2.9, puff: 0.6, cirrus: 0.9, size: 0.16 },
  teine: { base: 1.6, top: 2.7, puff: 0.8, cirrus: 0.5, size: 0.16 },
  midnight: { base: 1.7, top: 2.7, puff: 0.7, cirrus: 0.4, size: 0.16 },
};

// The panorama spends its pixels where the player looks: ahead, and low over the horizon.
const A = 0.42, B = 1 - A, PI = Math.PI;
const cbrt = (x: Float) => pow(abs(x), 1 / 3).mul(sign(x));
export function panoramaUv(d: Vec3): Vec2 {
  const c = atan(d.x, d.z.negate()).div(PI * B), half = c.mul(0.5), root = sqrt(half.mul(half).add((A / B) ** 3 / 27));
  return vec2(cbrt(half.add(root)).add(cbrt(half.sub(root))).mul(0.5).add(0.5), sqrt(clamp(asin(clamp(d.y, 0, 1)).div(PI / 2), 0, 1)));
}
function panoramaDir(at: Vec2): Vec3 {
  const s = at.x.mul(2).sub(1), az = s.mul(A).add(s.mul(s).mul(s).mul(B)).mul(PI), el = at.y.mul(at.y).mul(PI / 2);
  return vec3(sin(az).mul(cos(el)), sin(el), cos(az).mul(cos(el)).negate());
}

/** Folded noise: round heads with sharp creases between them, like cauliflower. */
const billow = (p: Vec3, octaves: number) => Fn(() => {
  const q = p.toVar(), sum = float(0).toVar(), a = float(0.5).toVar();
  Loop(octaves as unknown as Node<'int'>, () => { sum.addAssign(abs(value3(q).mul(2).sub(1)).mul(a)); a.mulAssign(0.52); q.assign(q.zxy.mul(2.17).add(vec3(11.3, 5.1, 7.7))); });
  return sum;
})() as unknown as Float;

const STRIPS = 220; // frames to repaint the sky once

/**
 * Raymarched clouds painted into a panorama: r = light from the sun, g = light from the sky, b = distance in km / 40, a = opacity.
 * Colour is applied when the sky is drawn. The panorama is repainted a strip a frame and the last two are cross-faded, so clouds drift and change shape.
 */
export function createClouds(ctx: FrameCtx, u: SkyUniforms) {
  const { renderer, quality, loc } = ctx, deck = DECKS[loc.id], low = quality.tier === 'low', w = (low ? 1280 : 2560) * quality.bake, h = (low ? 320 : 640) * quality.bake;
  const make = () => new RenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: false, wrapS: THREE.RepeatWrapping });
  let shown = make(), next = make(), wet = make();
  const uDrift = uniform(new THREE.Vector2()), uCover = uniform(0), uSteps = uniform(40, 'int'), uSeed = uniform((ctx.terrain.seed % 97) * 3.1);
  const thick = deck.top - deck.base;

  const density = (p: Vec3, octaves: number) => {
    const up = p.y.sub(deck.base).div(thick), flat = p.xz.add(uDrift);
    const field = fbm2(flat.mul(deck.size).add(uSeed), 3), want = smoothstep(uCover.oneMinus().mul(0.62).add(0.2), uCover.oneMinus().mul(0.62).add(0.5), field).toVar();
    const crown = mix(0.45, 1, want).mul(mix(0.55, 1, deck.puff)); // thin clouds stay low, thick ones tower
    const body = want.mul(smoothstep(0, 0.1, up)).mul(smoothstep(crown, crown.mul(0.35), up));
    const lumps = billow(vec3(flat.x, p.y, flat.y).mul(mix(0.95, 0.72, deck.puff)).add(uSeed), octaves);
    return clamp(body.mul(1.15).sub(float(0.6).sub(lumps).max(0).mul(1.5)).mul(2.6), 0, 1).mul(smoothstep(0.12, 0.4, want)); // no scraps: a cloud is a good size or it is not there
  };
  const lobe = (c: Float, g: number) => float((1 - g * g) / 4).div(pow(max(c.mul(-2 * g).add(1 + g * g), 1e-3), 1.5));

  const paint = createBake(Fn(() => {
    const d = panoramaDir(uv()).toVar(), up = max(d.y, 0.012).toVar(), sun = u.uSunDir, facing = dot(d, sun).toVar();
    const phase = lobe(facing, 0.78).mul(0.55).add(lobe(facing, 0.3).mul(0.6)).toVar(), soft = lobe(facing, 0.1);
    const from = float(deck.base).div(up).toVar(), to = min(min(float(deck.top).div(up), from.add(9)), 46).toVar(), step = max(to.sub(from), 0).div(uSteps.toFloat()).toVar();
    const jitter = fract(sin(dot(uv(), vec2(1271.9, 3117.7))).mul(43758.5));
    const clear = float(1).toVar(), warm = float(0).toVar(), cool = float(0).toVar(), reach = float(0).toVar();
    Loop({ start: 0, end: uSteps, type: 'int' }, ({ i }) => {
      const t = from.add(step.mul(float(i).add(jitter))), p = d.mul(t).toVar(), rho = density(p, low ? 3 : 5).toVar();
      If(rho.greaterThan(0.004), () => {
        const shade = float(0).toVar(), s = float(0.07).toVar(), at = float(0).toVar();
        Loop(5, () => { at.addAssign(s); shade.addAssign(density(p.add(sun.mul(at)), 2).mul(s)); s.mulAssign(1.75); });
        const tau = shade.mul(5), a = exp(rho.mul(step).mul(-7)).oneMinus(), high = clamp(p.y.sub(deck.base).div(thick), 0, 1);
        const beam = exp(tau.negate()).mul(phase).add(exp(tau.mul(-0.16)).mul(soft).mul(1.15)).mul(exp(rho.mul(-5)).mul(-0.35).add(1));
        warm.addAssign(clear.mul(a).mul(beam)); cool.addAssign(clear.mul(a).mul(high.mul(0.55).add(0.45))); reach.addAssign(clear.mul(a).mul(t));
        clear.mulAssign(a.oneMinus());
      });
      If(clear.lessThan(0.01), () => { Break(); });
    });
    const solid = clear.oneMinus().toVar(), dist = reach.div(max(solid, 1e-3)).toVar();
    // Ice cloud at 8 km, combed into filaments by the wind, seen through whatever is below it.
    const c = d.xz.mul(float(8).div(up.add(0.05))).add(uDrift.mul(1.6)).mul(0.055).toVar(), bend = vec2(fbm2(c.mul(1.3), 3), fbm2(c.mul(1.3).add(9), 3)).sub(0.5).mul(0.55);
    const comb = c.add(bend).toVar(), hair = fbm2(vec2(comb.x.mul(1.6).add(comb.y.mul(0.9)), comb.y.mul(6).sub(comb.x.mul(2.6))), 6, 0.6), bank = fbm2(comb.mul(0.9).add(33), 3);
    const ice = smoothstep(0.42, 0.95, hair.mul(0.75).add(bank.mul(0.62)).sub(0.12)).mul(smoothstep(0.42, 0.62, bank)).mul(deck.cirrus * 0.75).mul(smoothstep(0.02, 0.12, up)).mul(clear).toVar();
    warm.addAssign(ice.mul(lobe(facing, 0.7).mul(0.5).add(0.36))); cool.addAssign(ice.mul(0.6));
    const all = solid.add(ice);
    return vec4(warm, cool, mix(dist, 34, ice.div(max(all, 1e-3))).div(40).mul(all), all); // premultiplied, so soft edges filter cleanly
  })());

  let strip = 0;
  const wind = new THREE.Vector2();
  const start = (t: number, cover: number) => { uDrift.value.set(-t * wind.x, t * wind.y); uCover.value = cover; };
  const full = (rt: RenderTarget) => { rt.scissorTest = false; paint.render(renderer, rt); rt.scissorTest = true; };
  const old = texture(shown.texture), fresh = texture(next.texture), uFade = uniform(0);

  return {
    /** Cloud towards direction `d`, premultiplied. */
    sample: (d: Vec3) => { const at = panoramaUv(d).toVar();
      // Four taps wash out the grain of the marching steps.
      const soft = (map: typeof old) => [[0.9, 0.4], [-0.4, 0.9], [-0.9, -0.4], [0.4, -0.9]].map(([x, y]) => map.sample(at.add(vec2(x / w, y / h))).level(float(0))).reduce((sum, tap) => sum.add(tap) as typeof sum).mul(0.25);
      return mix(soft(old), soft(fresh), uFade) as unknown as Node<'vec4'>;
    },
    begin(windX: number, windZ: number, cover: number) {
      wind.set(windX, windZ).clampLength(0.2, 1).multiplyScalar(0.012); // kilometres a second, faster than life so the sky is seen to move
      uSteps.value = low ? 20 : 28; start(0, cover); full(shown); full(next); uSteps.value = low ? 26 : 44;
    },
    update(t: number, cover: number) {
      if (quality.bake < 1) return; // without a graphics card the clouds stand still
      const strips = low ? STRIPS * 2 : STRIPS;
      if (strip === 0) start(t, cover);
      const x0 = Math.floor((strip / strips) * w), x1 = Math.floor(((strip + 1) / strips) * w);
      wet.scissor.set(x0, 0, x1 - x0, h); wet.scissorTest = true;
      paint.render(renderer, wet);
      uFade.value = Math.min(1, (strip + 1) / strips);
      if (++strip === strips) { strip = 0; [shown, next, wet] = [next, wet, shown]; old.value = shown.texture; fresh.value = next.texture; uFade.value = 0; }
    },
    dispose() { shown.dispose(); next.dispose(); wet.dispose(); paint.dispose(); },
  };
}
export type Clouds = ReturnType<typeof createClouds>;

