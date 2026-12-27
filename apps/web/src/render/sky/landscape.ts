import * as THREE from 'three';
import { Break, Fn, If, Loop, abs, attribute, cameraProjectionMatrix, cameraViewMatrix, clamp, dot, exp, float, length, max, min, mix, mrt, normalize, pow, reflect, smoothstep, texture, uniform, uv, varying, vec2, vec3, vec4 } from 'three/tsl';
import { MeshBasicNodeMaterial, RenderTarget, type Node } from 'three/webgpu';
import type { FrameCtx, LocationId } from '../../contracts';
import { rng } from '@snow/sim/math';
import { createBake } from './bake';
import type { Clouds } from './clouds';
import { farVelocity, overcast, skyAir } from './dome';
import { createDots } from './dots';
import type { SkyUniforms } from './index';
import { fbm2, gullies, value2 } from './noise';
import { KEY, skyDir } from './timeline';
import { createIce, createTown, createTowers, ROAD, STREETS, type Town } from './town';

type Vec2 = Node<'vec2'>; type Vec3 = Node<'vec3'>; type Float = Node<'float'>;

/**
 * The country beyond the hill, in kilometres round the eye: x right, y straight ahead (downhill), heights from the valley floor.
 * It travels with the camera, so it stays the same however long the run is.
 */
interface View {
  eye: number; // height of the eye over the valley floor
  yotei: { az: number; dist: number; radius: number; height: number };
  haze: number; // share of light lost per kilometre
  lake: boolean;
  curve?: number; // how hollow Yotei's flanks are, 2.35 unless given
  gully?: number; // how deep water has cut Yotei, 1 unless given
  wooded?: boolean; // forest from ridge to ridge, but for a clearing round the town
  town?: Town; // a resort near enough to see its houses
}
export const VIEWS: Record<LocationId, View> = {
  hirafu: { eye: 0.72, yotei: { az: -21, dist: 9.6, radius: 6.6, height: 2.6 }, haze: 0.05, lake: false, curve: 1.75, gully: 0.4, town: { x: 0.4, y: 4, r: 0.62 } },
  furano: { eye: 0.62, yotei: { az: 15, dist: 13, radius: 6.8, height: 3.3 }, haze: 0.11, lake: false },
  rusutsu: { eye: 0.78, yotei: { az: 21, dist: 15.5, radius: 7, height: 3.5 }, haze: 0.04, lake: true },
  tomamu: { eye: 0.72, yotei: { az: 3, dist: 9.2, radius: 5.4, height: 1.35 }, haze: 0.05, lake: false, curve: 0.95, gully: 0.45, wooded: true, town: { x: 0.62, y: 3.1, r: 0.42, towers: true } }, // the ski mountain behind the high-rises
  kurodake: { eye: 0.95, yotei: { az: 15, dist: 8.6, radius: 5.4, height: 2.35 }, haze: 0.04, lake: false, curve: 1.15, gully: 1.7 }, // no cone: a broken wall across the gorge
  teine: { eye: 0.7, yotei: { az: -15, dist: 14, radius: 6, height: 2.6 }, haze: 0.05, lake: false },
  midnight: { eye: 0.66, yotei: { az: 17, dist: 10.5, radius: 6.4, height: 3.0 }, haze: 0.06, lake: false },
};
/** Towns on the valley floor: x, y, radius. Any that would stand in the lake or on the mountain is left out. */
const TOWNS = [[1.7, 4.4, 0.42], [-2.4, 5.2, 0.5], [4.7, 6.9, 0.6], [0.5, 7.4, 0.35], [-5.4, 8.2, 0.5], [3.4, 3.5, 0.3], [-4.6, 3.6, 0.28], [6.9, 4.6, 0.4]];
const LAMPS = 900;
const LAKE = { x: -1.1, y: 7.9, r: 4.7 };
/** Where Yotei stands. The menu camera looks a little left and holds the mountain in the middle of the picture. */
const MENU_AZ = 2;
const stand = ({ yotei: { az, dist } }: View, menu: boolean, out = new THREE.Vector2()) => out.set(Math.sin((menu ? MENU_AZ : az) * Math.PI / 180), Math.cos((menu ? MENU_AZ : az) * Math.PI / 180)).multiplyScalar(dist);
/** Ski runs cut through the forest of the wooded mountain, as kilometres right of the summit and away from it. */
const RUNS = [[-0.5, 0, -1.1, -0.9], [-1.1, -0.9, -1.5, -2.1], [-1.5, -2.1, -1.5, -3.4], [-1.5, -3.4, -1.2, -4.9], [-0.25, 0, -0.45, -1.2], [-0.45, -1.2, -0.3, -2.5], [-0.3, -2.5, -0.45, -4.9], [0.4, 0, 0.55, -1.2], [0.55, -1.2, 0.35, -2.4], [0.35, -2.4, 0.5, -3.6], [0.5, -3.6, 0.3, -4.9], [0.55, -1.2, 1.3, -2.3], [1.3, -2.3, 1.5, -3.6], [1.5, -3.6, 1.3, -4.9], [1.1, -0.3, 2.1, -1.6], [2.1, -1.6, 2.5, -3], [2.5, -3, 2.4, -4.4]];
const townsOf = (view: View) => TOWNS.filter(([x, y]) => (!view.lake || Math.hypot(x - LAKE.x, y - LAKE.y) > LAKE.r + 0.5)
  && [true, false].every((menu) => { const at = stand(view, menu); return Math.hypot(x - at.x, y - at.y) > view.yotei.radius * 0.75; }));
const SPAN = 28, BACK = 4, FAR = 26; // the map covers x -14..14 and y -4..24
/** Behind the map's near edge the foothills are drawn out backwards, slowly enough that Yotei is never seen twice. */
const toUv = (p: Vec2) => vec2(p.x.add(SPAN / 2), max(p.y.add(BACK), p.y.add(BACK).mul(-0.3))).div(SPAN);

/** Ground before erosion. x = height, y = how near the crater rim, where gullies have not cut in yet, z = open water (above 0.5), or a shore too young to be cut by gullies (up to 0.36). */
function shape(view: View, at: Vec2) {
  const { radius, height } = view.yotei;
  return Fn(([p]: [Vec2]) => {
    const r = length(p).toVar();
    // Yotei: concave flanks steepening to a small broken crater rim. The warp keeps it from being a lathe-turned cone.
    const v = p.sub(at).toVar(); v.addAssign(vec2(value2(v.mul(0.32).add(3)), value2(v.mul(0.32).add(9))).sub(0.5).mul(1.5).mul(smoothstep(0.4, 3, length(v))));
    const q = length(v).div(radius).toVar(), rim = value2(v.mul(2.3).add(41)).mul(0.016).add(0.066).toVar(), qr = max(q, rim);
    const flank = max(qr.oneMinus(), 0).toVar();
    const cone = pow(flank, view.curve ?? 2.35).mul(0.95).add(flank.mul(0.05)).sub(smoothstep(rim, rim.mul(0.3), q).mul(0.03)).mul(height);
    // Ranges closing the valley: ridged noise that grows with distance and at the sides.
    const n = fbm2(p.mul(0.24).add(vec2(5.2, 1.7)), 4).mul(2).sub(1).abs().oneMinus(), wall = smoothstep(9, 21, r.add(p.x.abs().mul(0.5))).toVar();
    const range = pow(n, 1.8).mul(1.35).mul(wall).mul(smoothstep(0.95, 1.5, q).mul(0.8).add(0.2));
    const hills = fbm2(p.mul(0.55), 4).sub(0.42).max(0).mul(0.75).mul(smoothstep(1.5, 5, r)).mul(view.town ? smoothstep(view.town.r * 1.2, view.town.r * 2.6, length(p.sub(vec2(view.town.x, view.town.y)))) : 1);
    let h: Float = cone.add(range).add(hills).add(0.02), water: Float = float(0);
    if (view.lake) {
      // Toya: a drowned caldera. Steep wooded walls, highest on the far side, Nakajima's domes in the middle.
      const c = p.sub(vec2(LAKE.x, LAKE.y)).toVar(), l = length(c).add(fbm2(p.mul(0.5).add(7), 3).sub(0.5).mul(1.3)).div(LAKE.r).toVar();
      const wallH = smoothstep(1, 1.14, l).mul(smoothstep(2.4, 1.2, l)).mul(mix(0.1, 0.5, smoothstep(-2, 4, c.y)));
      const isle = (x: number, y: number, size: number, tall: number) => exp(dot(c.sub(vec2(x, y)), c.sub(vec2(x, y))).div(-size * size)).mul(tall);
      const isles = isle(0.95, -0.1, 0.62, 0.5).add(isle(1.75, 0.35, 0.5, 0.4)).add(isle(1.25, 0.75, 0.55, 0.42)).add(isle(-0.25, 0.75, 0.24, 0.17)).add(isle(2.55, -0.35, 0.17, 0.12)).sub(0.045).toVar();
      const land = smoothstep(0.98, 1.05, l);
      h = mix(max(isles, -0.03), h.add(wallH).add(0.015), land) as unknown as Float;
      water = max(smoothstep(1.02, 0.99, l).mul(smoothstep(0.012, -0.012, isles)), smoothstep(1.13, 1.02, l).mul(smoothstep(0.98, 1.01, l)).mul(0.36));
    }
    return vec3(h, smoothstep(0.3, 0.05, q), water);
  }) as unknown as (p: Vec2) => Vec3;
}

/** Height field with erosion: every octave of gullies follows the slope left by the ones before it, so they branch like real drainage. */
function erode(view: View, ground: (p: Vec2) => Vec3, at: Vec2) {
  return Fn(([p]: [Vec2]) => {
    const e = 0.06, base = ground(p).toVar();
    const g = vec2(ground(p.add(vec2(e, 0))).x, ground(p.add(vec2(0, e))).x).sub(base.x).div(e).toVar();
    const steep = length(g).toVar(), amount = smoothstep(0.05, 0.75, steep).mul(base.y.mul(0.35).oneMinus()).mul(min(base.z.mul(2.2), 1).oneMinus()).toVar();
    if (view.gully !== undefined) amount.mulAssign(mix(view.gully, 1, smoothstep(0.85, 1.35, length(p.sub(at)).div(view.yotei.radius))));
    const h = float(0).toVar(), d = vec2(0).toVar(), f = float(1.5).toVar(), a = float(0.082).toVar();
    const wobble = vec2(value2(p.mul(1.7)), value2(p.mul(1.7).add(31))).sub(0.5).mul(0.22);
    Loop(6, () => {
      const along = g.add(d.mul(0.5)).toVar(), side = vec2(along.y, along.x.negate()).div(max(length(along), 0.05));
      const w = gullies(p.add(wobble).mul(f), side).toVar();
      h.addAssign(w.x.mul(a)); d.addAssign(w.yz.mul(a).mul(f).mul(6.2832 * 0.45)); f.mulAssign(1.93); a.mulAssign(0.5);
    });
    return vec3(base.x.add(h.mul(amount)), base.y, base.z);
  }) as unknown as (p: Vec2) => Vec3;
}

export function createLandscape(ctx: FrameCtx, u: SkyUniforms, noise: THREE.Texture, clouds: Clouds) {
  const { renderer, quality, loc } = ctx, view = VIEWS[loc.id], towns = townsOf(view), low = quality.tier === 'low', size = (low ? 1024 : 2048) * quality.bake;
  const linear = { depthBuffer: false, wrapS: THREE.MirroredRepeatWrapping, wrapT: THREE.MirroredRepeatWrapping };
  const map = new RenderTarget(size, size, { ...linear, type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, anisotropy: low ? 1 : 8 });
  const light = new RenderTarget(size / 2, size / 2, { ...linear, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, anisotropy: low ? 1 : 4 });
  const uSun = uniform(new THREE.Vector3()), uYotei = uniform(new THREE.Vector2());

  // Pass 1: height, slope x, slope y, woods.
  const e = SPAN / size, field = erode(view, shape(view, uYotei as unknown as Vec2), uYotei as unknown as Vec2);
  const relief = createBake(Fn(() => {
    const p = vec2(uv().x, uv().y).mul(SPAN).sub(vec2(SPAN / 2, BACK)).toVar();
    const h = field(p).toVar(), gx = field(p.add(vec2(e, 0))).x.sub(h.x).div(e), gy = field(p.add(vec2(0, e))).x.sub(h.x).div(e), steep = length(vec2(gx, gy));
    // Woods: solid on the lower slopes and lake shores, in blocks and belts on the farmland, thinning out towards the treeline.
    const patch = fbm2(p.mul(1.4).add(50), 5), fine = fbm2(p.mul(9), 3);
    const treeline = smoothstep(1.35, 0.7, h.x.add(patch.sub(0.5).mul(1.3)).add(fine.sub(0.5).mul(0.9)));
    const slope = smoothstep(0.06, 0.18, steep.add(patch.sub(0.5).mul(0.2))).mul(smoothstep(0.36, 0.58, patch.mul(0.65).add(fine.mul(0.35))));
    // Fields: a surveyed grid that bends with the valley, with a few copses and broken lines of windbreak trees.
    const g = vec2(p.x.mul(0.86).sub(p.y.mul(0.5)), p.x.mul(0.5).add(p.y.mul(0.86))).mul(vec2(3.1, 5.3)).add(vec2(fbm2(p.mul(0.5), 3), fbm2(p.mul(0.5).add(20), 3)).mul(5)).toVar();
    const copse = smoothstep(0.5, 0.6, patch.mul(0.62).add(value2(p.mul(3.3)).mul(0.25)).add(fine.mul(0.18))), some = value2(g.floor().mul(7.31).add(3.3));
    const belt = smoothstep(0.065, 0.02, min(g.fract().x, g.fract().y.mul(0.6))).mul(smoothstep(0.38, 0.55, fine)).mul(smoothstep(0.4, 0.55, some)).mul(0.85);
    const forest = view.wooded && view.town ? smoothstep(view.town.r * 0.6, view.town.r * 1.2, length(p.sub(vec2(view.town.x, view.town.y))).add(patch.sub(0.5).mul(0.7))).mul(smoothstep(0.62, 0.42, value2(p.mul(vec2(0.34, 0.5)).add(17)))).mul(fine.mul(0.5).add(0.7)) : 0;
    const wood = max(max(slope, forest), max(copse, belt)).mul(treeline).mul(smoothstep(1.2, 0.75, steep)).toVar();
    if (view.wooded) {
      const v = p.sub(uYotei as unknown as Vec2).add(vec2(value2(p.mul(1.7)), value2(p.mul(1.7).add(31))).sub(0.5).mul(0.3)).toVar(), run = float(9).toVar();
      for (const [ax, ay, bx, by] of RUNS) { const a = v.sub(vec2(ax, ay)), b = vec2(bx - ax, by - ay); run.assign(min(run, length(a.sub(b.mul(clamp(dot(a, b).div(dot(b, b)), 0, 1)))))); }
      const hill = smoothstep(1, 0.8, length(v).div(view.yotei.radius));
      wood.assign(mix(wood, fine.mul(0.3).add(0.85), hill).mul(smoothstep(0.05, 0.085, run.sub(patch.sub(0.5).mul(0.09)))));
    }
    return vec4(mix(h.x, -0.01, step0(h.z)), gx, gy, mix(wood, -1, step0(h.z)));
  })());
  function step0(water: Float) { return smoothstep(0.4, 0.6, water); }

  // Pass 2: cast shadows towards the light, and how open the ground is to the sky.
  const mapAt = (p: Vec2, lod: Float | number = 0) => texture(map.texture, toUv(p)).level(lod as never) as unknown as Node<'vec4'>;
  const shade = createBake(Fn(() => {
    const p = uv().mul(SPAN).sub(vec2(SPAN / 2, BACK)).toVar(), h = mapAt(p).x.toVar(), lit = float(1).toVar();
    const dir = normalize(uSun.xz.mul(vec2(1, -1))), rise = uSun.y.div(max(length(uSun.xz), 1e-3));
    Loop(28, ({ i }) => {
      const t = float(i).add(1).div(28), far = t.mul(t).mul(5).add(0.02);
      const over = mapAt(p.add(dir.mul(far)), t.mul(2)).x.sub(h).sub(far.mul(rise));
      lit.assign(min(lit, smoothstep(0.012, -0.012, over.sub(0.004).div(far.mul(1.2).add(0.4)))));
    });
    const hollow = h.sub(mapAt(p, 3.5).x).mul(9).add(h.sub(mapAt(p, 5.5).x).mul(2.5));
    return vec4(lit, clamp(hollow.add(0.72), 0.3, 1), 0, 1);
  })());

  // Rings round the eye, far to near, finer ahead than behind.
  const plain = quality.bake < 1, cols = plain ? 160 : low ? 420 : 700, rings = plain ? 44 : low ? 80 : 150, polar = new Float32Array((cols + 1) * (rings + 1) * 3), index: number[] = [];
  let v = 0;
  for (let j = 0; j <= rings; j++) {
    const k = 1 - j / rings, dist = k < 0.1 ? 0.9 + 21 * k : k < 0.85 ? 3 * Math.pow(5, (k - 0.1) / 0.75) : 15 * Math.pow(FAR / 15, (k - 0.85) / 0.15); // most rings between 3 and 15 km, where the eye goes
    for (let i = 0; i <= cols; i++, v++) {
      const s = (i / cols) * 2 - 1, a = Math.PI * (0.42 * s + 0.58 * s * s * s);
      polar.set([Math.sin(a) * dist, dist, Math.cos(a) * dist], v * 3);
      if (i < cols && j < rings) { const n = v + cols + 1; index.push(v, v + 1, n, v + 1, n + 1, n); }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(polar, 3)); geo.setIndex(index);

  const mat = new MeshBasicNodeMaterial({ fog: false, side: THREE.DoubleSide });
  const flat = attribute<'vec3'>('position', 'vec3'), vP = varying(flat.xz), vRel = varying(vec3(flat.x, mapAt(flat.xz).x.sub(view.eye), flat.z.negate()));
  mat.vertexNode = Fn(() => {
    const clip = cameraProjectionMatrix.mul(vec4(cameraViewMatrix.mul(vec4(vRel, 0)).xyz, 1)).toVar();
    // Behind everything in the scene and in front of the sky dome, still sorted by distance.
    return vec4(clip.xy, clip.w.mul(mix(0.99993, 0.999995, flat.y.div(FAR))), clip.w);
  })();
  mat.colorNode = Fn(() => {
    const d = normalize(vRel).toVar(), dist = length(vRel).toVar(), spot = vP.toVar();
    if (view.lake) {
      // Between two rings the mesh lifts the lake up its far wall. There the line of sight goes on to the true shoreline or down to the water.
      const lifted = mapAt(vP).w.lessThan(-0.25).and(vRel.y.add(view.eye).greaterThan(0.004));
      If(lifted, () => {
        const end = d.xz.mul(vec2(1, -1)).mul(float(view.eye).div(max(d.y.negate(), 0.01))).toVar(), start = vP.toVar(), high = vRel.y.add(view.eye).toVar();
        spot.assign(end);
        Loop(18, ({ i }) => {
          const k = (i as unknown as Node<'int'>).toFloat().add(1).div(18), t = k.mul(k).toVar(), p = mix(start, end, t).toVar();
          If(mapAt(p).x.greaterThan(high.mul(t.oneMinus())), () => { spot.assign(p); Break(); });
        });
      });
    }
    const at = toUv(spot);
    const m = texture(map.texture, at).toVar(), s = texture(light.texture, at).toVar();
    const n = normalize(vec3(m.y.negate(), 1, m.z)).toVar();
    const sunlit = max(dot(n, uSun), 0).mul(s.x);
    const sun = u.uSunColor.mul(u.uNight.mul(0.9).add(1.35).mul(KEY)).mul(sunlit), sky = u.uShadowTint.mul(n.y.mul(0.25).add(0.75)).mul(s.y);
    const steep = length(m.yz), grain = texture(noise, spot.mul(1.9)).toVar(), fine = texture(noise, spot.mul(vec2(7.3, 7.9))).toVar();
    const rock = smoothstep(1.12, 1.6, steep.add(grain.b.sub(0.55).mul(0.8)).add(fine.r.sub(0.5).mul(0.8))).mul(0.8);
    const snow = vec3(0.93, 0.95, 0.98), stone = vec3(0.13, 0.12, 0.125).mul(fine.b.add(0.5));
    // Snow lies between and on the trees, so a wood is a dark grain on white: spruce near black, bare birch grey.
    // A whole mountain of trees would show the rows its one small picture repeats in: there two of them, turned and of other sizes, break each other up.
    const turned = (c: number, sn: number, size: number) => texture(noise, vec2(spot.x.mul(c).sub(spot.y.mul(sn)), spot.x.mul(sn).add(spot.y.mul(c))).mul(size));
    const crowns = (view.wooded ? turned(0.809, 0.588, 17.3).add(turned(0.454, -0.891, 10.7)).sub(1).mul(1.35).add(0.5) : texture(noise, spot.mul(vec2(19.7, 13.1)))).toVar(), cover = clamp(m.w, 0, 1);
    const wood = smoothstep(0.3, 0.85, cover.mul(0.85).add(fine.a.sub(0.5).mul(0.7)).add(crowns.r.sub(0.5).mul(0.9))).mul(smoothstep(0, 0.2, cover)).mul(0.86);
    const trees = mix(vec3(0.05, 0.068, 0.078), vec3(0.3, 0.31, 0.335), smoothstep(0.42, 0.62, grain.g).mul(view.wooded ? 0.3 : 1)).mul(crowns.g.mul(0.8).add(0.6));
    const ground = mix(mix(snow, stone, rock), trees, wood).toVar();
    // Towns by day: a grain of snowy roofs, dark walls and trees, too far off to be houses.
    let town: Float = float(0);
    for (const [x, y, r] of towns) town = max(town, smoothstep(r * 1.25, r * 0.4, length(spot.sub(vec2(x, y))).add(grain.r.sub(0.5).mul(r * 1.6)))) as unknown as Float;
    const roofs = texture(noise, spot.mul(vec2(23, 27))).a;
    ground.assign(mix(ground, mix(vec3(0.16, 0.15, 0.16), snow, smoothstep(0.4, 0.62, roofs)), town.mul(0.8)));
    if (view.town) for (const [ax, ay, bx, by] of view.town.towers ? ROAD : STREETS) {
      const { x, y, r } = view.town, a = spot.sub(vec2(x + ax * r, y + ay * r)), b = vec2((bx - ax) * r, (by - ay) * r), off = length(a.sub(b.mul(clamp(dot(a, b).div(dot(b, b)), 0, 1))));
      ground.assign(mix(ground, vec3(0.3, 0.31, 0.34), smoothstep(0.013, 0.007, off).mul(0.8)));
    }
    const col = ground.mul(sun.add(sky)).toVar();
    if (view.lake) {
      // Toya never freezes: dark water, brighter where it mirrors the low sky, with the sun drawn out into a long broken path.
      // Two sheets of ripples crossing at an angle, at sizes that never line up, so the pattern does not repeat.
      const flow = u.uTime.mul(0.011), sheet = (scale: number, x: number, y: number) => texture(noise, vec2(spot.x.mul(0.83).sub(spot.y.mul(0.56 * y)), spot.x.mul(0.56 * x).add(spot.y.mul(0.83))).mul(scale).add(flow.mul(x)));
      const gust = texture(noise, spot.mul(vec2(0.29, 0.47)).add(u.uTime.mul(0.0016))).r, near = sheet(3.7, 1, 1).toVar(), chop = sheet(13.3, -1, -1).toVar();
      const calm = smoothstep(0.52, 0.4, gust).toVar(), ripple = near.rg.add(sheet(8.9, -0.6, 0.7).gr).sub(1).mul(calm.mul(-0.75).add(1)).mul(exp(dist.mul(-0.12))).toVar(), glitter = chop.r.mul(0.6).add(sheet(23.7, 0.7, -0.4).g.mul(0.5));
      // Only water pays for its mirror: most of the view is land.
      const steps = low ? 6 : 10;
      If(m.w.lessThan(-0.25), () => {
        const face = normalize(vec3(ripple.x.mul(0.05), 1, ripple.y.mul(0.05))).toVar(), r = reflect(d, face).toVar();
        r.assign(normalize(vec3(r.x, abs(r.y).add(0.035), r.z))); // waves too small to see tilt the mirror up on average
        const far = skyAir(u, r as unknown as Vec3).toVar(), mirror = overcast(u, clouds, r as unknown as Vec3, far as unknown as Vec3, far as unknown as Vec3).toVar();
        // The shores and islands stand in the water upside down.
        const hit = float(0).toVar(), along = vec2(r.x, r.z.negate()).div(max(length(r.xz), 1e-3)), climb = r.y.sub(0.02).div(max(length(r.xz), 1e-3));
        Loop(steps, ({ i }) => { const t = (i as unknown as Node<'int'>).toFloat().add(chop.b).div(steps), run = t.mul(t).mul(10).add(0.05); hit.assign(max(hit, smoothstep(0, run.mul(0.025).add(0.03), mapAt(spot.add(along.mul(run)), 1).x.sub(run.mul(climb))))); });
        mirror.assign(mix(mirror, mix(vec3(0.06, 0.065, 0.075).mul(sun.mul(0.4).add(u.uShadowTint).mul(2)), far, 0.35), hit.mul(0.8)));
        const facing = max(dot(face, d as unknown as Vec3).negate(), 0.02), fresnel = pow(facing.oneMinus(), 5).mul(0.62).add(0.02);
        const half = normalize(u.uSunDir.sub(d)).toVar(), tilt = half.xz.div(max(half.y, 1e-3)).sub(ripple.mul(0.05)), spread = mix(0.014, 0.005, calm);
        const glare = exp(dot(tilt, tilt).div(spread).negate()).mul(0.05).div(spread).mul(mix(smoothstep(0.38, 0.78, glitter.mul(0.7).add(near.b.mul(0.3))).mul(2.2).add(0.1), 1, smoothstep(5, 10, dist)));
        const water = mix(vec3(0.02, 0.05, 0.065).mul(u.uSkyZenith.rgb.add(u.uSkyHorizon.rgb.mul(0.5))), mirror, fresnel).add(u.uSunColor.mul(min(glare, 14).mul(hit.mul(0.9).oneMinus())));
        col.assign(mix(col, water, smoothstep(-0.25, -0.75, m.w)));
      });
    }
    // Haze pools in the valley: what counts is the height the line of sight passes through on its way.
    const thick = exp(max(d.y.mul(dist).mul(0.5).add(view.eye), 0).mul(-0.8)).mul(1.15).add(0.12);
    const clear = exp(dist.mul(-view.haze).mul(thick).mul(u.uHaze));
    return vec4(mix(skyAir(u, normalize(vec3(d.x, max(d.y, 0.0), d.z))), col, clear), 1);
  })();
  mat.mrtNode = mrt({ velocity: farVelocity(u, vRel) });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false; mesh.renderOrder = 998;

  const land = { u, view, uSun: uSun as unknown as Vec3, heightAt: (p: Vec2) => mapAt(p).x as unknown as Float, depth: (dist: Float) => mix(0.99993, 0.999995, dist.div(FAR)).sub(3e-7) as unknown as Float };
  const built = view.town ? [createTown(land, view.town), ...(view.town.towers ? [createIce(land, view.town), createTowers(land, view.town)] : [])] : [];
  let inMenu: boolean | undefined;
  const cast = new THREE.Vector3(NaN, 0, 0), aim = new THREE.Vector3();
  // Street lamps and windows, once it is dark: clusters in the towns, strings along the roads between them.
  const lamps = ctx.atmos.uNight.value > 0.5 ? new Float32Array(LAMPS * 4) : null, next = rng(77);
  if (lamps) for (let i = 0; i < LAMPS; i++) {
    const a = towns[Math.floor(next() * towns.length)], b = towns[Math.floor(next() * towns.length)], t = next(), road = i % 6 === 0;
    const r = a[2] * Math.pow(next(), 0.7), turn = next() * Math.PI * 2;
    const x = road ? a[0] + (b[0] - a[0]) * t + Math.sin(t * 7) * 0.12 : a[0] + Math.round(Math.cos(turn) * r * 16) / 16 + next() * 0.012, y = road ? a[1] + (b[1] - a[1]) * t : a[1] + Math.round(Math.sin(turn) * r * 11) / 11 + next() * 0.012;
    lamps.set([x, y, 0.25 + next() * next() * 1.6, next()], i * 4);
  }
  const lamp = attribute<'vec4'>('dot', 'vec4'), reach = length(lamp.xy);
  const lights = lamps && createDots(lamps, {
    dir: vec3(lamp.x, mapAt(lamp.xy as unknown as Vec2).x.add(0.012).sub(view.eye), lamp.y.negate()), size: float(1.25).add(lamp.z.mul(0.5)),
    color: mix(vec3(1, 0.5, 0.18), vec3(1, 0.82, 0.6), lamp.w).mul(lamp.z).mul(exp(reach.mul(-0.13).mul(u.uHaze))).mul(1.5), depth: mix(0.99993, 0.999995, reach.div(FAR)).sub(2e-6),
  });
  const meshes = [mesh, ...built, lights].filter((m) => !!m);
  return {
    meshes,
    update(az: number, el: number, menu: boolean) {
      if (menu !== inMenu) { inMenu = menu; stand(view, menu, uYotei.value); relief.render(renderer, map); cast.x = NaN; }
      // The real sun stands almost behind the mountain. Turned a little to the side it models the gullies instead of flattening them.
      skyDir(az + Math.sign(az - (menu ? MENU_AZ : view.yotei.az)) * 28, Math.max(el, 14), aim);
      if (aim.distanceTo(cast) < 0.02) return; // false while nothing is cast yet
      cast.copy(aim); uSun.value.copy(aim); shade.render(renderer, light);
    },
    dispose() { for (const m of meshes) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); } map.dispose(); light.dispose(); relief.dispose(); shade.dispose(); },
  };
}
