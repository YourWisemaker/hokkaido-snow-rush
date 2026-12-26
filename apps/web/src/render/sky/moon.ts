import * as THREE from 'three';
import { Fn, Loop, acos, clamp, cross, dot, exp, float, floor, fract, int, length, max, min, mix, normalize, smoothstep, sqrt, uv, vec3, vec4 } from 'three/tsl';
import { RenderTarget, type Node, type WebGPURenderer } from 'three/webgpu';
import { createBake } from './bake';
import { value3 } from './noise';

type Vec3 = Node<'vec3'>; type Float = Node<'float'>;
const RAD = Math.PI / 180;
/** Selenographic longitude (east +) and latitude, as seen from Earth: x right, y north, z towards us. */
const at = (lon: number, lat: number) => vec3(Math.cos(lat * RAD) * Math.sin(lon * RAD), Math.sin(lat * RAD), Math.cos(lat * RAD) * Math.cos(lon * RAD));

/** Lava plains: longitude, latitude, radius in degrees, darkness. Several overlapping circles where the real outline is irregular. */
const MARIA = [
  [-17, 34, 18, 0.8], [-25, 40, 10, 0.75], // Imbrium
  [18, 27, 10.5, 0.9], // Serenitatis
  [27, 9, 11, 1], [36, 4, 9, 1], [24, 1, 6, 0.9], // Tranquillitatis
  [59, 17, 7.6, 1], // Crisium
  [51, -3, 8, 0.85], [50, -12, 7, 0.8], // Fecunditatis
  [35, -15, 5.6, 0.85], // Nectaris
  [-56, 20, 14, 0.95], [-46, 6, 13, 0.85], [-60, 38, 10, 0.75], [-52, -6, 9, 0.8], [-40, 24, 8, 0.7], // Procellarum
  [-32, 7, 9, 0.7], [-10, 11, 4.5, 0.75], // Insularum, Aestuum
  [-23, -10, 7, 0.85], [-16, -21, 9.5, 0.85], [-9, -17, 5, 0.7], // Cognitum, Nubium
  [-39, -24, 6.8, 1], // Humorum
  [3, 13, 4.2, 0.75], [1, 2, 4, 0.65], // Vaporum, Sinus Medii
  [-30, 56, 6, 0.55], [-10, 57, 6, 0.6], [10, 56, 6, 0.6], [28, 54, 6, 0.55], // Frigoris
  [-68, -5.5, 2.6, 0.95], [-9, 51.5, 1.7, 0.9], // Grimaldi, Plato
];
/** Named craters that show in binoculars: longitude, latitude, radius in degrees. */
const CRATERS = [
  [-11, -43, 1.7], [-20, 9.6, 1.9], [-38, 8, 0.8], [-47.5, 23.7, 0.9], // Tycho, Copernicus, Kepler, Aristarchus
  [-14, -58, 3.8], [-2, -9.3, 2.6], [-3, -13.5, 1.9], [-2, -18, 1.6], [26, -11.5, 1.7], [24, -13, 1.6], [61, -9, 2.2], [60, -25, 2.9], // Clavius, Ptolemaeus, Alphonsus, Arzachel, Theophilus, Cyrillus, Langrenus, Petavius
  [-51, -50, 3], [-40, -17.5, 1.8], [30, 47, 1.5], [17, 50, 1.4], [6, -33, 2.2], [14, -41, 2.4], [-22, -51, 2.2], [-6, -52, 2], [44, 46, 1.5], [-1.5, -28, 2], [-4, 30, 1.3], [56, 27, 1.9],
];
/** Rayed craters: index in CRATERS, reach in degrees, brightness. */
const RAYS = [[0, 62, 1], [1, 17, 0.6], [2, 12, 0.55], [3, 9, 0.75]];

/** The full disc, lit and finished: square root of colour in rgb, coverage in a. The phase never changes, so it is painted once. */
export function paintMoon(renderer: WebGPURenderer): RenderTarget {
  const rt = new RenderTarget(1024, 1024, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, anisotropy: 4 });
  const light = vec3(0.5, 0.1, 0.86).normalize(); // waxing gibbous, about 93 percent lit
  const rough = (p: Vec3, octaves: number) => Fn(() => {
    const q = p.toVar(), sum = float(0).toVar(), a = float(0.5).toVar();
    Loop(octaves as unknown as Node<'int'>, () => { sum.addAssign(value3(q).sub(0.5).mul(a)); a.mulAssign(0.55); q.assign(q.yzx.mul(2.1).add(7.3)); });
    return sum;
  })() as unknown as Float;
  const angle = (n: Vec3, c: Vec3) => acos(clamp(dot(n, c), -1, 1)).div(RAD);
  const plains = (n: Vec3) => {
    let m: Float = float(0);
    const wander = rough(n.mul(9), 5).toVar(), bend = rough(n.mul(3.1).add(40), 3).toVar();
    for (const [lon, lat, r, dark] of MARIA) m = max(m, smoothstep(r + 1.8, r - 2.2, angle(n, at(lon, lat)).add(wander.mul(13)).add(bend.mul(11))).mul(dark)) as unknown as Float;
    return m;
  };
  const bowl = (x: Float) => smoothstep(1.05, 0.45, x).negate().mul(0.7).add(exp(x.sub(1).div(0.24).pow(2).negate()).mul(0.42)); // sunken floor, raised rim
  const hash = (p: Vec3) => { const q = fract(p.mul(0.1031)).toVar(); q.addAssign(dot(q, q.zyx.add(31.32))); return fract(vec3(q.x.add(q.y).mul(q.z), q.x.add(q.z).mul(q.y), q.y.add(q.z).mul(q.x)).mul(19.7)); };
  const relief = Fn(([n, sea]: [Vec3, Float]) => {
    const h = float(0).toVar();
    for (const [lon, lat, r] of CRATERS) h.addAssign(bowl(angle(n, at(lon, lat)).div(r) as unknown as Float).mul(r * 0.0009));
    // Nameless craters, thick on the highlands and rare on the young lava.
    for (const [scale, amp] of [[8, 0.0034], [17, 0.0024], [34, 0.0014], [68, 0.0008]]) {
      const p = n.mul(scale), i = floor(p).toVar();
      Loop(27, ({ i: at27 }) => {
        const id = int(at27), a = id.mod(3), b = id.div(3).mod(3), c = id.div(9);
        const cell = i.add(vec3(float(a), float(b), float(c)).sub(1)).toVar(), r = hash(cell).toVar();
        const size = r.x.mul(r.x).mul(0.34).add(0.13), here = cell.add(r.yzx.mul(0.7).add(0.15));
        const keep = smoothstep(sea.mul(0.8).add(0.12), sea.mul(0.8).add(0.2), fract(r.z.mul(7.7)));
        h.addAssign(bowl(length(p.sub(here)).div(size) as unknown as Float).mul(size).mul(3).mul(keep).mul(amp));
      });
    }
    return h.add(rough(n.mul(11), 6).mul(0.012).mul(sea.mul(0.8).oneMinus()));
  }) as unknown as (n: Vec3, sea: Float) => Float;

  const paint = createBake(Fn(() => {
    const q = uv().sub(0.5).mul(vec3(2 * 1.08, -2 * 1.08, 0).xy).toVar(), rr = dot(q, q).toVar(), n = normalize(vec3(q, sqrt(max(rr.oneMinus(), 0)))).toVar();
    // Libration: tip the globe a little so it is not the textbook face-on view.
    const g = vec3(n.x.mul(0.998).add(n.z.mul(0.06)), n.y, n.z.mul(0.998).sub(n.x.mul(0.06))).toVar();
    const sea = plains(g as unknown as Vec3).toVar();
    const albedo = mix(rough(g.mul(6), 6).mul(0.62).add(0.74), rough(g.mul(8).add(3), 5).mul(0.3).add(rough(g.mul(2.6).add(17), 3).mul(0.34)).add(0.27), sea).toVar();
    for (const [k, reach, gain] of RAYS) {
      const c = at(CRATERS[k][0], CRATERS[k][1]), a = angle(g as unknown as Vec3, c).toVar(), side = normalize(g.sub(c.mul(dot(g, c)))).toVar();
      // Streaks radiate from the crater: noise that only varies with direction, broken up along the way.
      const spoke = smoothstep(0.45, 0.8, value3(side.mul(k === 0 ? 6 : 8).add(k * 9 + 2.6)).mul(0.6).add(value3(side.mul(19)).mul(0.4))).mul(smoothstep(-0.12, 0.16, rough(g.mul(13).add(k), 4)).mul(0.8).add(0.35));
      const fade = exp(a.div(reach * 0.55).negate()), apron = exp(a.div(CRATERS[k][2] * 1.7).pow(2).negate());
      albedo.addAssign(spoke.mul(fade).mul(0.75 * gain).add(apron.mul(0.4 * gain)).mul(smoothstep(CRATERS[k][2] * 1.1, CRATERS[k][2] * 1.5, a).mul(0.7).add(0.3)));
    }
    const e = 0.0022, tx = normalize(cross(vec3(0, 1, 0), n)).toVar(), ty = cross(n, tx).toVar(), h = relief(g as unknown as Vec3, sea).toVar();
    const dx = relief(normalize(g.add(tx.mul(e))) as unknown as Vec3, sea).sub(h).div(e), dy = relief(normalize(g.add(ty.mul(e))) as unknown as Vec3, sea).sub(h).div(e);
    const bump = normalize(n.sub(tx.mul(dx).add(ty.mul(dy)).mul(1.15)));
    // Moon dust throws light back the way it came, so the lit disc is nearly flat and only the terminator models it.
    const sun = max(dot(bump, light), 0), dusk = smoothstep(-0.02, 0.1, dot(n, light)), flat = sun.div(sun.add(max(n.z, 0.06))).mul(2);
    const lit = mix(flat, sun.mul(1.25), 0.4).mul(dusk);
    const tint = mix(vec3(1, 0.965, 0.9), vec3(0.93, 0.955, 1), sea.mul(0.7));
    const colour = tint.mul(min(albedo, 1.12).mul(0.74)).mul(lit).add(vec3(0.011, 0.015, 0.023).mul(albedo)); // the last term is earthshine
    return vec4(sqrt(clamp(colour, 0, 1)), smoothstep(1, 0.985, sqrt(rr)));
  })());
  paint.render(renderer, rt); paint.dispose();
  return rt;
}
