import type { BufferGeometry } from 'three';
import { describe, expect, it } from 'vitest';
import santa from '../src/assets/costume-santa.bin?url&inline';
import samurai from '../src/assets/costume-samurai.bin?url&inline';
import reindeer from '../src/assets/costume-reindeer.bin?url&inline';
import gakuran from '../src/assets/costume-gakuran.bin?url&inline';
import ainu from '../src/assets/costume-ainu.bin?url&inline';
import haori from '../src/assets/costume-haori.bin?url&inline';
import { mergeCostume } from '../src/render/skier/costume';
import { LODS } from '../src/render/skier/model';
import { fit } from '../src/render/skier/woman';
import type { Rig } from '../src/render/skier/rig';
import { eachPose } from './poses';

const smooth = (a: number, b: number, v: number) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

interface Body { p: Float32Array; n: Float32Array }
type Pick = (part: number, cloth: boolean, x: number, y: number, z: number) => boolean;
const alongArm = (x: number, y: number, z: number) => ((Math.abs(x) - 0.425) * 0.075 - (y - 1.045) * 0.16 - (z + 0.25) * 0.2) / 0.267;
type Core = (x: number, y: number, z: number) => [number, number, number];
const forearm: Core = (x, y, z) => { const k = alongArm(x, y, z) / 0.267, side = Math.sign(x); return [side * (0.425 + 0.075 * k), 1.045 - 0.16 * k, -0.25 - 0.2 * k]; };
/** [outer layer, inner layer where it must stay covered, the middle of the body part they wrap] */
type Layers = Record<string, [Pick, Pick, Core]>;
const LAYERS: Layers = {
  // Not in front: a bent thigh does rise past the hem there.
  'jacket over trousers': [(p, c, x, y, z) => p === 0 && c && y < 1.08 && Math.abs(x) < 0.24 && z > -0.03, (p, _c, _x, y, z) => p === 1 && y > 0.875 && z > -0.03, (_x, y) => [0, y, 0.03]],
  'sleeve over glove': [(p, c, x, y, z) => p === 0 && c && Math.abs(x) > 0.3 && alongArm(x, y, z) > -0.17, (p, _c, x, y, z) => p === 4 && alongArm(x, y, z) < -0.085, forearm],
  'trousers over boot': [(p, _c, _x, y) => p === 1 && y < 0.5, (p, _c, _x, y) => (p === 2 || p === 3 || p === 16) && y > 0.245 && y < 0.45, (x, y) => [Math.sign(x) * 0.13, y, 0.03]],
  'collar over neck': [(p, c) => p === 0 && !c, (p, _c, _x, y) => p === 11 && y > 1.47 && y < 1.53, (_x, y) => [0, y, 0]],
  'hat over hair': [(p) => p === 7, (p, _c, _x, y, z) => p === 6 && y - 1.675 + 0.032 + 0.3 * (z + 0.006) > 0.025, () => [0, 1.66, -0.01]],
};
const glove: Pick = (p, _c, x, y, z) => p === 4 && alongArm(x, y, z) < -0.06; // the gauntlet is cut short under a costume
const COSTUMES: Record<string, Layers> = {
  santa: { // Not in front, as above.
    'coat over trousers': [(p, _c, x, y) => (p === 18 || p === 19) && y < 1.02 && Math.abs(x) < 0.27, (p, _c, _x, y, z) => p === 1 && y > 0.75 && z > -0.03, (_x, y) => [0, y, 0.03]],
    'coat under belt': [(p) => p === 20, (p, c, _x, y) => p === 18 && c && Math.abs(y - 1.065) < 0.02, (_x, y) => [0, y, 0.036]],
    'sleeve over glove': [(p, _c, x, y, z) => (p === 18 || p === 19) && Math.abs(x) > 0.3 && alongArm(x, y, z) > -0.17, glove, forearm],
    'trousers over boot': LAYERS['trousers over boot'],
    'hat over hair': [(p) => p === 22 || p === 19, LAYERS['hat over hair'][1], () => [0, 1.66, -0.01]],
  },
  samurai: {
    'chest plates over robe': [(p, _c, x, y) => p === 18 && y > 1.03 && y < 1.38 && Math.abs(x) < 0.21, (p, c, x, y) => p === 0 && c && y > 1.0 && y < 1.37 && Math.abs(x) < 0.2, (_x, y) => [0, y, 0.03]],
    'tassets over trousers': [(p, _c, x, y) => p === 18 && y < 1.03 && Math.abs(x) < 0.3, (p, _c, x, y, z) => p === 1 && y > 0.80 && y < 0.95 && z > -0.03 && Math.abs(x) > 0.05, (_x, y) => [0, y, 0.03]],
    'forearm plates over glove': [(p, _c, x) => p === 19 && Math.abs(x) > 0.3, glove, forearm],
    'shin plates over trousers': [(p, _c, _x, y) => p === 19 && y < 0.5, (p, _c, _x, y, z) => p === 1 && y > 0.33 && y < 0.47 && z < -0.03, (x, y) => [Math.sign(x) * 0.13, y, 0.0]],
    'trousers over boot': LAYERS['trousers over boot'],
    'helmet over hair': [(p, _c, _x, y) => p === 19 && y > 1.6, LAYERS['hat over hair'][1], () => [0, 1.66, -0.01]],
  },
  reindeer: {
    'suit over boot': [(p, _c, _x, y) => p === 18 && y < 0.5, LAYERS['trousers over boot'][1], (x, y) => [Math.sign(x) * 0.13, y, 0.03]],
    'sleeve over glove': [(p, _c, x, y, z) => p === 18 && Math.abs(x) > 0.3 && alongArm(x, y, z) > -0.17, glove, forearm],
    'scarf over suit': [(p) => p === 24, (p, c, x, y, z) => p === 18 && c && y > 1.485 && Math.hypot(x, z) < 0.12, (_x, y) => [0, y, 0]],
  },
  haori: {
    'haori over kimono': [(p, _c, x, y) => p === 18 && y > 1.1 && Math.abs(x) < 0.24, (p, c, x, y) => p === 0 && c && y > 1.08 && y < 1.42 && Math.abs(x) < 0.2 && Math.abs(x) > 0.09, (_x, y) => [0, y, 0.03]],
    // Not in front: it stands open there.
    'haori over hakama': [(p, _c, x, y) => p === 18 && y < 1.12 && Math.abs(x) < 0.3, (p, c, _x, y, z) => p === 19 && c && y > 0.85 && y < 1.05 && z > -0.03, (_x, y) => [0, y, 0.03]],
    'sleeve over glove': [(p, _c, x) => p === 18 && Math.abs(x) > 0.3, glove, forearm],
    'hakama over boot': [(p, _c, _x, y) => p === 19 && y < 0.5, LAYERS['trousers over boot'][1], (x, y) => [Math.sign(x) * 0.13, y, 0.03]],
  },
  ainu: {
    'robe over jacket': [(p, _c, x, y) => p === 18 && y > 1.1 && Math.abs(x) < 0.24, (p, c, x, y) => p === 0 && c && y > 1.08 && y < 1.42 && Math.abs(x) < 0.2 && Math.abs(x) > 0.09, (_x, y) => [0, y, 0.03]],
    // Not in front: it stands open there.
    'robe over trousers': [(p, _c, x, y) => p === 18 && y < 1.12 && Math.abs(x) < 0.3, (p, c, _x, y, z) => p === 1 && c && y > 0.86 && y < 1.05 && z > -0.03, (_x, y) => [0, y, 0.03]],
    'sleeve over glove': [(p, _c, x) => p === 18 && Math.abs(x) > 0.3, glove, forearm],
    'trousers over boot': LAYERS['trousers over boot'],
  },
  gakuran: LAYERS, // the skier's own clothes in other colours
};

/** Everything the check needs of one mesh: the plain skier or a costume. */
function figure(g: BufferGeometry, table: Layers) {
  const at = (n: string) => g.getAttribute(n), N = at('position').count, tris = g.index!.array;
  const bind = at('position').array, meta = at('aMeta').array, tuckBy = at('aTuck').array, normal = at('normal').array, si = at('skinIndex').array, sw = at('skinWeight').array;
  /** The vertex stage of material.ts on the CPU, without the wind: that only lifts the outer layer away. Keep the two in step. */
  function skinned(rig: Rig): Body {
    const p = new Float32Array(N * 3), n = new Float32Array(N * 3), f = rig.flex, bones = rig.skeleton.bones;
    for (let i = 0; i < N; i++) {
      const [x, y, z] = [bind[i * 3], bind[i * 3 + 1], bind[i * 3 + 2]], right = smooth(-0.03, 0.03, x), sleeve = (meta[i * 4] === 0 || (meta[i * 4] > 17 && meta[i * 4] < 40)) && (y >= 1 || Math.abs(x) > 0.3) ? smooth(0.17, 0.23, Math.abs(x)) : 0;
      const body = mix(mix(mix(f[2], f[3], right), mix(f[0], f[1], right), smooth(0.66, 0.78, y)), f[6], smooth(1, 1.12, y));
      const bend = Math.min(1, Math.max(0, mix(body, mix(f[4], f[5], right), sleeve)));
      const [px, py, pz] = [x + tuckBy[i * 3] * bend, y + tuckBy[i * 3 + 1] * bend, z + tuckBy[i * 3 + 2] * bend];
      for (let b = 0; b < 4; b++) {
        const w = sw[i * 4 + b] / 255, e = bones[si[i * 4 + b]].matrixWorld.elements;
        if (w) for (let a = 0; a < 3; a++) p[i * 3 + a] += w * (e[a] * px + e[a + 4] * py + e[a + 8] * pz + e[a + 12]);
      }
    }
    // From the posed surface: the cloth can turn round a limb between the two baked moments.
    for (let t = 0; t < tris.length; t += 3) {
      const [a, b, c] = [tris[t] * 3, tris[t + 1] * 3, tris[t + 2] * 3];
      const ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2];
      for (const v of [a, b, c]) { n[v] += uy * vz - uz * vy; n[v + 1] += uz * vx - ux * vz; n[v + 2] += ux * vy - uy * vx; }
    }
    for (let i = 0; i < n.length; i += 3) { const l = Math.hypot(n[i], n[i + 1], n[i + 2]) || 1; n[i] /= l; n[i + 1] /= l; n[i + 2] /= l; }
    return { p, n };
  }

  const drawn = new Set(tris); // a costume leaves points behind whose triangles it took away
  const select = (want: Pick) => [...drawn].filter((i) => want(meta[i * 4], meta[i * 4 + 3] > 0, bind[i * 3], bind[i * 3 + 1], bind[i * 3 + 2]));
  const layers = Object.entries(table).map(([name, [outer, inner, core]]) => {
    // Linings and folded back hems face the body, caps face along it: they are nobody's outside.
    const outward = (i: number) => { const v = [0, 1, 2].map((a) => bind[i * 3 + a]), c = core(v[0], v[1], v[2]); return [0, 1, 2].reduce((d, a) => d + normal[i * 3 + a] * (v[a] - c[a]), 0) > 0.5 * Math.hypot(v[0] - c[0], v[1] - c[1], v[2] - c[2]); };
    const cover = new Set(select(outer).filter(outward)), faces: number[] = [];
    for (let t = 0; t < tris.length; t += 3) if (cover.has(tris[t]) && cover.has(tris[t + 1]) && cover.has(tris[t + 2])) faces.push(t);
    const below = new Set(select(inner).filter(outward)), under: number[] = [];
    for (let t = 0; t < tris.length; t += 3) if (below.has(tris[t]) && below.has(tris[t + 1]) && below.has(tris[t + 2])) under.push(t);
    return { name, faces, inner: [...below], under, outer: [...cover] };
  });

  /** Distance along the normal of vertex i to the plane of face t if it passes through the face, else NaN. Negative is behind the vertex. */
  function through({ p, n }: Body, i: number, t: number): number {
    const [a, b, c] = [tris[t] * 3, tris[t + 1] * 3, tris[t + 2] * 3], q = i * 3;
    const ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, l = nx * nx + ny * ny + nz * nz;
    const qx = p[q] - p[a], qy = p[q + 1] - p[a + 1], qz = p[q + 2] - p[a + 2], k = -(qx * nx + qy * ny + qz * nz) / (n[q] * nx + n[q + 1] * ny + n[q + 2] * nz);
    const hx = qx + n[q] * k, hy = qy + n[q + 1] * k, hz = qz + n[q + 2] * k;
    const v = ((hy * vz - hz * vy) * nx + (hz * vx - hx * vz) * ny + (hx * vy - hy * vx) * nz) / l, w = ((uy * hz - uz * hy) * nx + (uz * hx - ux * hz) * ny + (ux * hy - uy * hx) * nz) / l;
    return v >= 0 && w >= 0 && v + w <= 1 ? k : NaN;
  }

  let last = 0;
  /**
   * Metres by which the inner layer shows outside the outer one. Side 1 looks inwards from the inner vertices and finds outer cloth behind them,
   * side -1 looks outwards from the outer vertices and finds inner cloth in front. Anything with more outer cloth on top (a fold) cannot be seen.
   */
  function poke(body: Body, faces: number[], vertices: number[], side: number, outer: number[]): number {
    const { p, n } = body;
    let worst = 0;
    for (const i of vertices) {
      let deep = 0;
      for (const t of faces) {
        const a = tris[t] * 3, q = i * 3, qx = p[q] - p[a], qy = p[q + 1] - p[a + 1], qz = p[q + 2] - p[a + 2];
        if (qx * qx + qy * qy + qz * qz > 0.004 || n[a] * n[q] + n[a + 1] * n[q + 1] + n[a + 2] * n[q + 2] < 0.5) continue;
        const k = -side * through(body, i, t);
        if (k > deep && k < 0.029) deep = k; // any further is the other side of the limb
      }
      if (deep > worst && !outer.some((t) => { const k = through(body, i, t); return k > (side < 0 ? deep : 0) + 0.0005 && k < 0.15; })) { worst = deep; last = i; }
    }
    return worst;
  }
  const name = () => ` part ${meta[last * 4]} @${[0, 1, 2].map((q) => bind[last * 3 + q].toFixed(2))}`;
  return { layers, skinned, poke, name };
}

const FILES: Record<string, string> = { santa, samurai, reindeer, haori, gakuran, ainu };
const file = (name: string) => mergeCostume(Uint8Array.from(atob(FILES[name].slice(FILES[name].indexOf(',') + 1)), (c) => c.charCodeAt(0)), LODS[0]).geometry;
const WARDROBE: [string, BufferGeometry, Layers][] = [['outfit', LODS[0], LAYERS], ...Object.entries(COSTUMES).map(([n, l]): [string, BufferGeometry, Layers] => [n, file(n), l])];

const HERS = WARDROBE.filter(([n]) => n !== 'gakuran').map(([n, g, l]): [string, BufferGeometry, Layers] => [`${n}, cut for a woman`, fit(g.clone()), l]); // her gakuran is a sailor suit

describe.each([...WARDROBE, ...HERS])('%s: clothes stay in layers', (_, g, table) => {
  const { layers, skinned, poke, name: where } = figure(g, table);
  it.each(layers)('$name', ({ name, faces, inner, under, outer }) => {
    expect(faces.length).toBeGreaterThan(20); expect(inner.length).toBeGreaterThan(10);
    const seen: [number, string][] = [];
    eachPose((rig, name) => { const body = skinned(rig); seen.push([Math.max(poke(body, faces, inner, 1, faces), poke(body, under, outer, -1, faces)), name + where()]); });
    seen.sort((p, q) => q[0] - p[0]);
    expect(seen[0][0], `${name}: ${seen.slice(0, 6).map(([d, n]) => `${n} ${(d * 1000).toFixed(1)} mm`).join(', ')}`).toBeLessThan(0.002);
  });
});
