import * as THREE from 'three';
import {
  Fn, If, Loop, attribute, cameraPosition, clamp, dFdx, dFdy, dot, exp, float, floor, fract, fwidth, int, length, max, min, mix, modelWorldMatrix, normalize,
  bool, interleavedGradientNoise, screenCoordinate, lightShadowMatrix, positionGeometry, positionPrevious, positionWorld, sign, sin, cos, smoothstep, texture, transformNormalToView, uint, uniform, uvec3, varying, vec2, vec3, vec4, velocity,
} from 'three/tsl';
import { LightingModel, NodeMaterial, type Node, type NodeBuilder } from 'three/webgpu';
import type { FrameCtx } from '../../contracts';
import { applyAtmosphere } from '../atmosphere';
import type { SnowNoise } from './noise';
import { corner, dent, sink } from './patch';
import { FAR_GAIN, type Tracks } from './tracks';

type F = Node<'float'>;
type V2 = Node<'vec2'>;
type V3 = Node<'vec3'>;
type V4 = Node<'vec4'>;

const WRAP = 512; // metres: every pattern repeats after this much descent, so shader coordinates stay small on an endless hill
const TURN = 1 / WRAP;
const relief = (t: V4) => t.g.sub(t.r);
const upright = (g: V2) => normalize(vec3(g.x.negate(), 1, g.y.negate()));
const inside = (a: number, b: number, v: F) => smoothstep(a, b, v).oneMinus();

/** A layer of the tiling noise turned and scaled by m = [ax, az, bx, bz]. The z factors are whole turns per wrap, so it stays seamless.
 *  `dx`, `dy`: how `p` changes per pixel, given explicitly so a layer may sit inside a branch. */
function layer(map: THREE.Texture, p: V2, dx: V2, dy: V2, m: [number, number, number, number]) {
  const [ax, bx] = [m[0], m[2]], [az, bz] = [Math.round(m[1] * WRAP) * TURN, Math.round(m[3] * WRAP) * TURN];
  const turn = (q: V2) => vec2(q.x.mul(ax).add(q.y.mul(az)), q.x.mul(bx).add(q.y.mul(bz)));
  const t = texture(map, turn(p)).grad(turn(dx), turn(dy)).toVar();
  const k = Math.hypot(ax, az, bx, bz) / Math.SQRT2, r = t.rg.sub(0.5);
  // The map stores slopes along its own axes: turn them back into world axes.
  return { t, slope: vec2(r.x.mul(ax / k).add(r.y.mul(bx / k)), r.x.mul(az / k).add(r.y.mul(bz / k))) };
}

const pcg = Fn(([p]: [Node<'uvec3'>]) => {
  const v = p.mul(1664525).add(1013904223).toVar();
  v.x.addAssign(v.y.mul(v.z)); v.y.addAssign(v.z.mul(v.x)); v.z.addAssign(v.x.mul(v.y));
  v.x.bitXorAssign(v.x.shiftRight(uint(16))); v.y.bitXorAssign(v.y.shiftRight(uint(16))); v.z.bitXorAssign(v.z.shiftRight(uint(16)));
  v.x.addAssign(v.y.mul(v.z)); v.y.addAssign(v.z.mul(v.x)); v.z.addAssign(v.x.mul(v.y));
  return vec3(v).div(4294967295);
});

/**
 * One mirror-like flake per cell, fixed to the snow. It lights up only while its own facet points halfway to the sun, so it depends on
 * the view and never on time. Drawn as a round dot of steady size in pixels, which is what temporal anti-aliasing keeps.
 */
const flakes = Fn(([p, cell, H, dx, dy]: [V2, F, V3, V2, V2]) => {
  const id = floor(p.div(cell)).toVar();
  const r = pcg(uvec3(uint(int(id.x).add(100000)), uint(int(id.y).add(100000)), uint(cell.mul(1024)))).toVar();
  const off = p.sub(id.add(0.3).add(r.xy.mul(0.4)).mul(cell)).toVar();
  const det = dx.x.mul(dy.y).sub(dx.y.mul(dy.x)), inv = det.div(det.mul(det).add(1e-16));
  const px = vec2(off.x.mul(dy.y).sub(off.y.mul(dy.x)), off.y.mul(dx.x).sub(off.x.mul(dx.y))).mul(inv);
  const a = r.z.mul(6.2832), tilt = r.x.mul(0.6);
  const n = normalize(vec3(cos(a).mul(tilt), 1, sin(a).mul(tilt)));
  return exp(dot(px, px).mul(-0.9)).mul(smoothstep(0.992, 0.9995, dot(n, H))).mul(fract(r.z.mul(97)).pow(3).mul(1.6).add(0.25)); // few are bright, most are faint
});

class SnowLight extends LightingModel {
  private sun: V3 = vec3(0) as V3;
  private shade: F = float(1);
  private rim: F = float(0);
  constructor(private shadeSnow: (sun: V3, shade: F, rim: F, ao: F) => V3) { super(); }

  override direct({ lightNode, lightColor }: Parameters<LightingModel['direct']>[0]): void {
    const node = lightNode as unknown as { light: THREE.Light; baseColorNode: V3 | null; colorNode: V3 };
    if (!(node.light instanceof THREE.DirectionalLight)) return; // lantern light is painted into the far map
    const plain = node.baseColorNode ?? node.colorNode;
    this.sun = plain.div(Math.PI);
    if (!node.light.castShadow) { this.rim = float(1); return; }
    this.shade = clamp((lightColor as V3).g.div(max(plain.g, 1e-5)), 0, 1).toVar();
    // Ease out before the border of the shadow map, where it would otherwise end in a hard line.
    const c = lightShadowMatrix(node.light).mul(vec4(positionWorld, 1)).xy.mul(2).sub(1).abs();
    this.rim = smoothstep(0.84, 0.97, max(c.x, c.y)).toVar();
  }
  override indirect(builder: NodeBuilder): void {
    const { ambientOcclusion, reflectedLight } = (builder as unknown as { context: { ambientOcclusion: F; reflectedLight: { directDiffuse: V3 } } }).context;
    (reflectedLight.directDiffuse as unknown as { assign(v: V3): void }).assign(this.shadeSnow(this.sun, this.shade, this.rim, ambientOcclusion));
  }
}

class SnowMaterial extends NodeMaterial {
  shadeSnow!: (sun: V3, shade: F, rim: F, ao: F) => V3;
  override setupLightingModel(): LightingModel { return new SnowLight(this.shadeSnow); }
}

/** GGX lobe with Smith visibility and Fresnel for ice. Rough crust under a setting sun stretches it into a path by itself. */
const glare = (n: V3, v: V3, l: V3, rough: F): F => {
  const h = normalize(l.add(v)), a2 = rough.pow4();
  const nl = max(dot(n, l), 0.02), nv = max(dot(n, v), 0.03), nh = clamp(dot(n, h), 0, 1), vh = clamp(dot(v, h), 0, 1);
  const d = a2.div(nh.mul(nh).mul(a2.sub(1)).add(1).pow2().mul(Math.PI));
  const vis = float(0.5).div(nl.mul(nv.mul(nv).mul(a2.oneMinus()).add(a2).sqrt()).add(nv.mul(nl.mul(nl).mul(a2.oneMinus()).add(a2).sqrt())));
  return d.mul(vis).mul(vh.oneMinus().pow(5).mul(0.98).add(0.02)).mul(nl);
};

/** One material for the strips and, with `fine`, a twin for the dented patch. Both shade the same. */
export function snowMaterial(ctx: FrameCtx, tracks: Tracks, noise: SnowNoise, hole: Node<'vec4'>, fine: boolean): NodeMaterial {
  const { atmos, quality, loc: { terrain: { groom: groomed, grade } } } = ctx, { uNear, uFar, uFarRow } = tracks.uniforms;
  const rich = quality.tier !== 'low', steps = quality.tier === 'high' ? 6 : 4;
  const L = atmos.uSunDir;
  // How far each place is skied out. Hirafu is fresh from the machine, Rusutsu has had a whole day on it, at night new snow blurs the rest.
  const wornBias = groomed > 0.95 ? -0.03 : groomed > 0.85 ? 0.06 : 0.22, dust = ctx.loc.weather.snow;
  const noiseAt = (uv: V2) => texture(noise.waves, uv).level(float(1));
  const mat = new SnowMaterial();
  mat.lights = true;
  mat.fog = false; // shadeSnow already ends with the haze

  // --- shape ---
  const lod = uniform(0).onObjectUpdate(({ object }) => object!.userData.lod as number);
  const wrappedZ = uniform(0).onObjectUpdate(({ object }) => ((object!.matrixWorld.elements[14] % WRAP) + WRAP) % WRAP);
  const aSlope = attribute<'vec2'>('aSlope', 'vec2'), aMorph = attribute<'vec3'>('aMorph', 'vec3'), cell = fine ? corner() : null;
  const flat = cell ? cell.position : positionGeometry, course = cell ? vec3(cell.u, cell.width, cell.bend) : attribute<'vec3'>('aCourse', 'vec3');
  const start = modelWorldMatrix.mul(vec4(flat, 1));
  // Slide onto the coarser strip's shape before the swap, so the swap itself changes nothing.
  const away = start.z.sub(cameraPosition.z).abs();
  const morph = lod.lessThan(0.5).select(smoothstep(44, 62, away), lod.lessThan(1.5).select(smoothstep(110, 156, away), 0)) as F;
  mat.positionNode = Fn((_: unknown, builder: NodeBuilder) => {
    const y = cell ? flat.y.add(dent(tracks, start.xz)) : mix(flat.y, aMorph.x, morph).add(sink(hole, course.x, start.z));
    const p = vec3(flat.x, y, flat.z).toVar();
    // Snow never moves: hide the morph and the reuse of pooled strips from the motion vectors.
    if ((builder as unknown as { needsPreviousData(): boolean }).needsPreviousData()) {
      positionPrevious.assign(p.add(modelWorldMatrix.mul(vec4(0, 0, 0, 1)).xyz).sub(velocity.previousModelWorldMatrix.mul(vec4(0, 0, 0, 1)).xyz));
    }
    return p;
  })();
  const vSlope = varying(cell ? cell.slope : mix(aSlope, aMorph.yz, morph)) as V2;
  const vCourse = varying(course) as V3; // metres from the centre line, half width, slope of the centre line
  const tile = varying(vec2(start.x, wrappedZ.add(flat.z))) as V2;
  mat.normalNode = transformNormalToView(upright(vSlope)); // shadows and post see the smooth hill, the detail stays in the light

  if (!fine) {
    // The far end dissolves pixel by pixel into the backdrop. Trees reach almost as far, so beside the run the ground holds out until they are gone.
    // The bare valley walls end sooner, by an uneven amount: that draws their ridge line.
    const view = quality.viewDistance, jitter = uniform(0).onRenderUpdate(({ frameId }) => (quality.post ? frameId % 64 : 0)); // only TRAA can average noise, without it the fade is kept too short to show dots
    mat.maskNode = Fn(() => {
      const to = positionWorld.xz.sub(cameraPosition.xz), away = length(to), keep = bool(true).toVar();
      If(away.greaterThan(view * 0.45), () => {
        // By direction, so every line of sight ends once and no scrap of wall floats behind the ridge. It drifts slowly with the descent.
        const at = to.x.div(away), drift = cameraPosition.z.mul(TURN / 4);
        // Long swells carry the height, small teeth only roughen the edge: seen this flat, a sharp step would stand up like a pillar.
        const swell = smoothstep(0.35, 0.65, texture(noise.waves, vec2(at.mul(0.7), drift)).level(float(4)).b), teeth = noiseAt(vec2(at.mul(2.5), drift.add(0.4))).a;
        const reach = float(view - 5).sub(swell.mul(0.36).add(teeth.mul(0.05)).mul(smoothstep(125, 280, vCourse.x.abs())).mul(view));
        keep.assign(interleavedGradientNoise(screenCoordinate.xy.add(jitter.mul(5.588238))).greaterThan(smoothstep(reach.sub(quality.post ? 45 : 10), reach, away)));
      });
      return keep;
    })();
  }

  if (quality.bake < 1) { // the lowest quality: sun, sky, soft swells and the edge of the piste, no more
    mat.shadeSnow = (sun) => Fn(() => {
      const rel = positionWorld.sub(cameraPosition).toVar(), dist = length(rel).toVar();
      const swell = noiseAt(vec2(tile.x.mul(0.031).add(tile.y.div(64)), tile.y.div(32).sub(tile.x.mul(0.009)))).toVar(), off = smoothstep(-1.5, 3, vCourse.x.abs().sub(vCourse.y).add(swell.a.sub(0.5).mul(5)));
      const N = upright(vSlope.add(swell.rg.sub(0.5).mul(mix(0.1, 0.5, off))));
      const lane = smoothstep(0.1, 0.2, fract(vCourse.x.div(5.4)).sub(0.5).abs()).mul(off.oneMinus()).mul(inside(60, 160, dist)); // passes of the machine
      const col = sun.mul(max(dot(N, L), 0)).add(atmos.uShadowTint.mul(swell.b.mul(0.16).add(0.92))).mul(lane.mul(0.05).add(0.95));
      return applyAtmosphere(atmos, col, rel.div(dist), dist, positionWorld.y);
    })() as V3;
    return mat;
  }

  mat.shadeSnow = (sun, shadow, rim, ao) => Fn(() => {
    const rel = positionWorld.sub(cameraPosition).toVar(), dist = length(rel).toVar(), view = rel.div(dist).toVar(), xz = positionWorld.xz;
    const u = vCourse.x, main = u.abs().sub(vCourse.y), cs = vCourse.z;
    const tx = dFdx(tile).toVar(), ty = dFdy(tile).toVar();

    const big = layer(noise.waves, tile, tx, ty, [0.031, 1 / 64, -0.009, 1 / 32]), mid = layer(noise.waves, tile, tx, ty, [0.105, 1 / 16, -0.05, 7 / 32]);
    const small = layer(noise.waves, tile, tx, ty, [0.62, 0.35, -0.36, 0.64]);
    const edge = main.add(mid.t.b.sub(0.5).mul(2.6)).add(small.t.b.sub(0.5).mul(0.9)).add(big.t.a.sub(0.5).mul(2.5)).toVar();
    const powder = mix(0.75 + (0.06 - 0.75) * groomed, 1, smoothstep(-1.5, 3, main)).toVar();
    const groom = inside(-1.5, 0, edge).mul(groomed).toVar();

    // --- pressed snow ---
    const fuv = vec2(u.div(uFar.x).mul(0.5).add(0.5), xz.y.negate().sub(uFar.y).div(uFar.z)).toVar();
    const farIn = inside(0.94, 1, fuv.x.mul(2).sub(1).abs()).mul(smoothstep(0, 0.03, fuv.y)).mul(inside(0.95, 1, fuv.y)).toVar();
    const nuv = xz.sub(uNear.xy).div(uNear.z).toVar(), nq = nuv.mul(2).sub(1).abs();
    const nearIn = inside(0.86, 0.97, max(nq.x, nq.y)).toVar();
    const f0 = texture(tracks.far.texture, fuv).toVar();
    const press = vec2(0).toVar(), low = float(0).toVar(), high = float(0).toVar(), packed = float(0).toVar(), scrape = float(0).toVar();
    const through = vec3(1).toVar(); // sunlight that makes it past, or through, the rim of a track
    const farAt = (d: V2) => relief(texture(tracks.far.texture, fuv.add(d)).level(float(0)));
    If(farIn.greaterThan(0).and(nearIn.lessThan(1)), () => {
      const e = vec2(uFar.w, uFarRow).mul(1.2), du = vec2(e.x.div(uFar.x).mul(0.5), 0), ds = vec2(0, e.y.div(uFar.z));
      const g = vec2(farAt(du).sub(farAt(du.negate())).div(e.x), farAt(ds).sub(farAt(ds.negate())).div(e.y)).div(2 * FAR_GAIN);
      const w = nearIn.oneMinus().mul(farIn).mul(smoothstep(120, 260, dist).mul(0.6).oneMinus()).toVar(), deep = f0.r.div(FAR_GAIN);
      press.addAssign(vec2(g.x, g.x.mul(cs).sub(g.y)).mul(w));
      low.addAssign(deep.mul(w)); packed.addAssign(smoothstep(0, 0.03, deep).mul(w));
    });
    const nx = dFdx(nuv).toVar(), ny = dFdy(nuv).toVar();
    const nearAt = (d: V2) => texture(tracks.near.texture, nuv.add(d.div(uNear.z))).grad(nx, ny);
    If(nearIn.greaterThan(0), () => {
      const n0 = nearAt(vec2(0)).toVar(), e = uNear.w.mul(1.25);
      const slope = (d: V2) => relief(nearAt(d)).sub(relief(nearAt(d.negate()))).div(e.mul(2));
      press.addAssign(vec2(slope(vec2(e, 0)), slope(vec2(0, e))).mul(nearIn));
      low.addAssign(n0.r.mul(nearIn)); high.addAssign(n0.g.mul(nearIn)); packed.addAssign(n0.b.mul(nearIn)); scrape.assign(n0.a.mul(nearIn));
      if (rich) {
        // A few steps towards the sun. A thin rim lets some light through, blue the furthest, so the edge of the shade glows.
        const h0 = relief(n0).toVar(), dir = normalize(L.xz.add(1e-5)), across = max(length(L.xz), 0.05);
        const rise = max(0.12, L.y.sub(dot(vSlope, dir).mul(length(L.xz)))).div(across).toVar(), over = float(0).toVar();
        Loop({ start: 1, end: steps, type: 'int', condition: '<=' }, ({ i }: { i: Node<'int'> }) => {
          const t = float(i).mul(0.045).mul(float(i).mul(0.3).add(0.7)).mul(6 / steps);
          const soft = texture(tracks.near.texture, nuv.add(dir.mul(t).div(uNear.z))).level(max(t.mul(0.3).div(uNear.w), 1).log2()); // further off, blurrier: no gaps between steps
          over.assign(max(over, relief(soft).sub(h0).sub(t.mul(rise)).add(0.004)));
        });
        through.assign(mix(vec3(1), exp(over.mul(vec3(-70, -52, -34))), nearIn));
      }
    });
    press.assign(clamp(press, -1.8, 1.8));
    const calm = clamp(packed, 0, 1).oneMinus().toVar();

    // --- surface detail, as slopes added to the ground's own ---
    const g = vec2(vSlope).toVar();
    g.addAssign(big.slope.mul(mix(0.12, 0.65, powder)).mul(smoothstep(60, 260, dist).mul(0.8).oneMinus()));
    g.addAssign(mid.slope.mul(powder).mul(calm).mul(0.95).mul(inside(50, 180, dist)));
    g.addAssign(small.slope.mul(mix(0.12, 0.2, powder)).mul(mix(1, 1.8, scrape)));
    // Sastrugi: the wind carves long sharp-backed ridges into open powder, here and there.
    const wind = layer(noise.waves, tile, tx, ty, [0.055, 0.1, -0.27, 0.12]);
    const crust = smoothstep(0.42, 0.62, big.t.a).mul(powder).mul(calm).toVar();
    g.addAssign(wind.slope.mul(crust).mul(smoothstep(0.4, 0.62, wind.t.b)).mul(0.85).mul(inside(60, 170, dist)));

    // Corduroy, laid in passes 5.4 m wide. No pass is quite straight, and each has its own history: fresh, skied soft, skied out, or skipped.
    const pass = u.add(noiseAt(vec2(tile.y.mul(3 * TURN), 0.13)).b.sub(0.5).mul(1.6)).div(5.4).add(0.5).toVar(), lane = floor(pass), lf = pass.sub(lane).sub(0.5);
    const own = (id: F) => noiseAt(vec2(id.mul(0.377).add(0.21), tile.y.mul(5 * TURN).add(id.mul(0.29)))).toVar();
    const here = own(lane), beside = own(lane.add(sign(lf))), border = smoothstep(0.2, 0.8, lf.abs()); // half and half right at the border
    const history = mix(here.a, beside.a, border);
    // Now and then the machine left a pass out: natural snow, only skied on.
    const skipped = smoothstep(0.6, 0.72, mix(here.b, beside.b, border)).mul(groom).toVar();
    groom.mulAssign(skipped.mul(0.9).oneMinus());
    const aside = u.abs().div(max(vCourse.y, 4)).sub(0.55); // the middle is skied out first
    const wear = smoothstep(-0.13, 0.13, history.sub(0.5).mul(1.1).add(mid.t.a.sub(0.5).mul(0.3)).add(big.t.b.sub(0.5).mul(0.35)).sub(aside.mul(0.3)).add(wornBias)).toVar();
    // Snow blown across the ribs in tongues, mostly in from the sides.
    const blown = smoothstep(0.52, 0.68, wind.t.a.mul(0.5).add(big.t.a.mul(0.5)).add(aside.mul(0.12)).add(dust * 0.12)).mul(groom).toVar();
    const rib = u.add(here.b.sub(0.5).mul(1.3)).div(0.1).add(lane.mul(0.37)), fw = fwidth(u).div(0.1);
    const crumbled = smoothstep(0.7, 0.86, small.t.b.mul(0.6).add(layer(noise.waves, tile, tx, ty, [1.9, -0.8, 0.8, 1.9]).t.a.mul(0.45)).add(smoothstep(-2.6, -0.6, edge).mul(0.24)).add(mid.t.a.sub(0.5).mul(0.2)));
    const fresh = groom.mul(clamp(packed.mul(1.2), 0, 1).oneMinus()).mul(smoothstep(0.1, 0.75, wear).oneMinus()).mul(blown.oneMinus()).mul(1 - dust * 0.7).toVar();
    const ribs = fresh.mul(inside(0.22, 0.6, fw)).mul(crumbled.mul(0.6).oneMinus()).mul(mid.t.a.mul(0.6).add(0.7)).toVar();
    const ph = rib.mul(Math.PI * 2), wave = cos(ph).add(cos(ph.mul(2)).mul(0.35)), groove = sin(ph).mul(-0.5).add(0.5);
    // Light from the side already carves deep stripes out of low ribs, light along them needs more height to show any.
    const rake = mix(0.62, 0.18, smoothstep(0.1, 0.75, L.x.add(L.z.mul(cs)).abs()));
    // A soft ridge where two passes meet, trodden down where people ski.
    const seam = groom.mul(calm).mul(wear.mul(0.85).oneMinus()).mul(blown.oneMinus()).mul(here.b.mul(1.4)).mul(inside(0.02, 0.12, fwidth(u).div(5.4)));
    const sd = lf.abs().oneMinus().sub(0.5).mul(sign(lf)).mul(5.4 / 0.13);
    // Skied-out snow: scraped, shiny plates with loose snow pushed up between them.
    const worn = groom.mul(wear).mul(blown.oneMinus()).toVar();
    const plate = smoothstep(0.42, 0.72, mid.t.b.mul(0.55).add(wind.t.b.mul(0.45))).mul(worn).toVar(), pushed = worn.mul(plate.oneMinus()).toVar();
    g.addAssign(mid.slope.mul(0.4).add(small.slope.mul(0.42)).mul(pushed.add(blown.mul(0.4)).add(skipped.mul(calm))).mul(inside(60, 170, dist)));
    // The machine leaves a low, crumbling shoulder where it passed last.
    const sh = edge.add(0.55).div(0.32), shoulder = exp(sh.mul(sh).negate()).mul(groomed).mul(calm).mul(inside(40, 90, dist)).toVar();
    g.addAssign(vec2(1, cs).mul(ribs.mul(rake).mul(wave).add(seam.mul(0.5).mul(sd).mul(exp(sd.mul(sd).negate()))).sub(shoulder.mul(sh).mul(0.34).mul(sign(u)))));
    g.addAssign(press);
    if (rich) {
      // Grain and crumbs, two turned layers so no repeat shows.
      If(dist.lessThan(30), () => {
        const clods = layer(noise.grain, tile, tx, ty, [0.71, 0.29, -0.31, 0.69]), grain = layer(noise.grain, tile, tx, ty, [2.3, -0.9, 0.94, 2.2]);
        const loose = clamp(shoulder.mul(0.8).add(crumbled.mul(groom).mul(0.35)).add(pushed.mul(0.45)).add(smoothstep(0.004, 0.03, high).mul(0.9)).add(scrape.mul(0.35)), 0, 1);
        g.addAssign(clods.slope.mul(loose.mul(1.1).add(0.1)).mul(inside(10, 30, dist)));
        g.addAssign(grain.slope.mul(mix(0.3, 0.45, powder)).mul(inside(4, 14, dist)));
      });
    }
    const N = upright(g).toVar(), Ng = upright(vSlope).toVar();

    // --- light ---
    const shade = min(mix(shadow, 1, rim), f0.b.mul(farIn).mul(0.92).mul(rim).oneMinus()).toVar();
    // Sun and sky together: what a plain slope shows, white by day and gold at dusk. Glare and glints take this colour.
    const white = sun.mul(max(dot(Ng, L), 0.25)).add(atmos.uShadowTint).toVar();
    // Light spreads inside snow before it comes out, blue the furthest: soft terminators with a blue edge.
    // Scaled so that a plain slope gets exactly sun * N.L, what every built-in material gets.
    const spread = vec3(0.05, 0.08, 0.14), plain = max(dot(Ng, L), 0.04).toVar(), nl = dot(N, L).toVar();
    const wrap = (x: F) => max(x.add(spread).div(spread.add(1)), 0);
    const lit = wrap(nl).mul(plain).div(wrap(plain)).toVar();
    // The sun's own colour is yellow and only the hill under it, with the sky, adds up to white. Whatever catches more sun than that turns whiter, not yellower.
    const usual = max(dot(upright(vec2(0, grade)), L), 0.25), sunHue = dot(sun, vec3(0.333)), whiteHue = sun.mul(usual).add(atmos.uShadowTint).toVar();
    const direct = sun.mul(min(lit, usual)).add(whiteHue.mul(sunHue).div(dot(whiteHue, vec3(0.333))).mul(max(lit.sub(usual), 0)));
    // Sky light: the sky is brighter on the sun's side, so relief still reads in shade. Trench floors see less of it and turn blue.
    const pit = low.mul(4).add(ribs.mul(groove).mul(0.22)).toVar();
    const sky = clamp(dot(N.sub(Ng), normalize(vec3(L.x, 0.9, L.z))).mul(0.55).add(1), 0.6, 1.25).mul(big.t.b.sub(0.5).mul(0.16).add(1));
    const col = atmos.uShadowTint.mul(sky).mul(exp(pit.mul(vec3(-0.75, -0.42, -0.12)))).mul(ao).toVar();
    col.addAssign(direct.mul(shade).mul(through).mul(exp(pit.mul(vec3(-0.3, -0.16, -0.06)))));
    col.mulAssign(mix(vec3(1), vec3(0.9, 0.95, 1), clamp(scrape.add(plate.mul(0.45)), 0, 1))); // glazed
    // Sun behind a crest shines through its thin lip.
    const towards = max(dot(view, L), 0);
    col.addAssign(white.mul(shade).mul(clamp(float(0.3).sub(nl), 0, 1)).mul(towards.pow(3)).mul(smoothstep(0.01, 0.06, high).mul(1.3).add(crust.mul(0.3))));

    // The sun's path. Groomed and scraped snow has a hard crust and shines. Fresh powder barely does.
    const hard = clamp(groom.mul(calm).mul(mix(0.6, 0.3, worn)).mul(blown.mul(0.8).oneMinus()).add(plate.mul(0.4)).add(scrape).add(crust.mul(0.25)), 0, 1).mul(crumbled.mul(groom).mul(0.3).oneMinus()).toVar();
    const rough = mix(0.68, 0.46, hard).sub(scrape.mul(0.08));
    const facet = normalize(mix(Ng, N, 0.6)).toVar(), eye = view.negate();
    // Two lobes: a bright core under the sun and a wide skirt that reaches down to the skis.
    const path = glare(facet, eye, L, rough).add(glare(facet, eye, L, rough.add(0.2)).mul(0.9)).mul(Math.PI).toVar();
    col.addAssign(white.mul(min(path, 5)).mul(shade).mul(through).mul(mix(0.14, 1.25, hard)));

    // --- glitter ---
    const twinkle = inside(30, 70, dist).toVar();
    If(twinkle.greaterThan(0), () => {
      const H = normalize(L.sub(view));
      const want = max(max(length(tx), length(ty)).mul(4).div(1 / 128), 1).log2(), k = floor(want), c0 = k.exp2().div(128);
      const s = rich ? mix(flakes(tile, c0, H, tx, ty), flakes(tile, c0.mul(2), H, tx, ty), want.sub(k)) : flakes(tile, c0.mul(2), H, tx, ty);
      col.addAssign(white.mul(s).mul(twinkle).mul(shade).mul(through).mul(mix(3.5, 5.5, powder)).mul(min(path, 3).add(1)));
    });

    // --- lantern pools ---
    if (ctx.loc.lanterns) {
      const glow = f0.a.mul(farIn).toVar(), gx = dFdx(glow), gy = dFdy(glow), px = tx, py = ty;
      // Screen gradient to world gradient: which way the lantern stands.
      const det = px.x.mul(py.y).sub(px.y.mul(py.x)), to = vec2(gx.mul(py.y).sub(gy.mul(px.y)), gy.mul(px.x).sub(gx.mul(py.x))).mul(sign(det));
      const face = clamp(dot(vSlope.sub(g), to.div(max(length(to), 1e-9))).mul(1.4).add(1), 0.25, 1.9);
      col.addAssign(vec3(1, 0.47, 0.13).mul(glow).mul(face).mul(1.5).mul(atmos.uNight));
    }

    return applyAtmosphere(atmos, col, view, dist, positionWorld.y);
  })() as V3;
  return mat;
}
