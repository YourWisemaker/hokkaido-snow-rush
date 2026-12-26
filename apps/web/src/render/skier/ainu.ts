import { If, abs, float, floor, fract, length, max, min, mix, mx_noise_float, sin, smoothstep, step, vec2, vec3 } from 'three/tsl';
import type { Node } from 'three/webgpu';
import type { Brush, Coat } from './costumes';

type F = Node<'float'>;
type V2 = Node<'vec2'>;
type V3 = Node<'vec3'>;

/** strip: half width of the cloth bands in metres. pieced: bands of many small scraps. bark: woven from elm bark. thread: colour of the embroidery along the middle of the bands. */
interface Robe { strip: number; pieced?: boolean; bark?: boolean; thread: [number, number, number] }

const HAND = [0.425, 1.045, -0.25], ARM = [0.31, -0.662, -0.681]; // the wrist, and the way the forearm points

/** Moreu, a line that curls in on itself: `R` across at its mouth, `turns` round to its middle. Distance from the line. */
const moreu = (o: V2, R: number, turns: number, mouth: number, way: 1 | -1): F => {
  const r = length(o), a = fract(o.y.mul(way).atan(o.x).div(Math.PI * 2).add(mouth));
  const lap = (n: number) => abs(r.sub(a.add(n).div(turns).oneMinus().mul(R))).add(step(turns * 0.86, a.add(n)));
  return min(lap(0), lap(1)) as unknown as F;
};
const line = (p: V2, ax: number, ay: number, bx: number, by: number): F => {
  const d = vec2(bx - ax, by - ay), o = p.sub(vec2(ax, ay)), t = o.dot(d).div((bx - ax) ** 2 + (by - ay) ** 2).clamp(0, 1);
  return length(o.sub(d.mul(t))) as unknown as F;
};
const nearest = (...d: F[]): F => d.reduce((a, b) => min(a, b) as unknown as F);

/** The bands of a robe, mirrored left and right: our own drawing, in the manner of the old ones. Curls, brackets that end in thorns, and borders at every opening, where the robe is edged. */
function bands({ p }: Brush): F {
  const ax = abs(p.x), y = p.y.add(sin(ax.mul(42)).mul(0.011)), q = vec2(ax, y) as unknown as V2, at = (x: number, h: number) => vec2(ax.sub(x), y.sub(h)) as unknown as V2; // bent a little, so no line is straight
  const behind = nearest(
    moreu(at(0.092, 1.325), 0.052, 1.7, 0.5, 1), line(q, 0, 1.4, 0.04, 1.325), line(q, 0.0, 1.4, 0.0, 1.44), line(q, 0.04, 1.325, 0.075, 1.405), line(q, 0.075, 1.405, 0.175, 1.4),
    line(q, 0.04, 1.325, 0, 1.225), line(q, 0, 1.225, 0.075, 1.175), line(q, 0.075, 1.175, 0.185, 1.2), line(q, 0.075, 1.175, 0.075, 1.13),
    line(q, 0, 1.06, 0.05, 0.985), line(q, 0, 1.06, 0, 1.1), moreu(at(0.112, 0.985), 0.062, 1.7, 0.5, -1), line(q, 0.05, 0.985, 0.08, 1.075), line(q, 0.08, 1.075, 0.2, 1.05), line(q, 0.05, 0.985, 0, 0.91),
  );
  const before = nearest(moreu(at(0.118, 1.29), 0.044, 1.6, 0.5, 1), line(q, 0.074, 1.29, 0.05, 1.215), line(q, 0.074, 1.29, 0.1, 1.365), line(q, 0.1, 1.365, 0.17, 1.375), moreu(at(0.125, 0.95), 0.05, 1.6, 0.5, -1), line(q, 0.075, 0.95, 0.04, 1.02));
  // A running row of brackets above the hem.
  const u = p.x.atan(p.z.sub(0.034)).mul(0.215), cell = abs(fract(u.div(0.105)).sub(0.5)).mul(0.105);
  const row = line(vec2(cell, p.y) as unknown as V2, 0, 0.885, 0.0525, 0.862);
  return min(mix(before, behind, step(0.034, p.z)).add(step(0.25, ax)), row.add(step(0.25, ax))) as unknown as F;
}
/** How far inside the wide edging of collar, front, hem and cuffs. */
function edging({ p }: Brush): F {
  const ax = abs(p.x), front = mix(float(0.05), float(0.075), smoothstep(1.1, 0.8, p.y)).add(smoothstep(1.15, 1.45, p.y).mul(0.045)).sub(ax).sub(step(0, p.z));
  const hem = float(0.838).sub(p.y).sub(step(0.27, ax)), neck = float(0.128).sub(length(p.xz)).sub(step(p.y, 1.42));
  const along = ax.sub(HAND[0]).mul(ARM[0]).add(p.y.sub(HAND[1]).mul(ARM[1])).add(p.z.sub(HAND[2]).mul(ARM[2])), cuff = along.add(0.085).sub(step(ax, 0.3));
  return max(max(front, hem), max(neck, cuff)) as unknown as F;
}

const robe = ({ strip, pieced, bark, thread: silk }: Robe): Coat => {
  /** Cotton, or elm bark: stiff and dry, with streaks along the thread where the fibres were knotted together. */
  const cloth = ({ c, p, thread, wear, rough, sheen, h, fine }: Brush, dye: V3, rustic: boolean) => {
    const weave = sin(thread.x.mul(rustic ? 1900 : 3000)).mul(sin(thread.y.mul(rustic ? 1900 : 3000))).mul(fine(rustic ? 0.0034 : 0.002));
    const streak = mx_noise_float(vec3(thread.x.mul(rustic ? 260 : 90), thread.y.mul(rustic ? 7 : 700), 0)).mul(rustic ? 0.26 : 0.1);
    c.assign(dye.mul(weave.mul(0.16).add(streak).add(wear.mul(0.12)).add(mx_noise_float(p.mul(14)).mul(0.07)).add(1)));
    h.addAssign(weave.mul(0.00014)); rough.assign(0.95); sheen.assign(dye.mul(0.06));
  };
  return {
    jacket: (b) => { cloth(b, vec3(0.03, 0.036, 0.055) as unknown as V3, false); },
    trousers: (b) => {
      cloth(b, b.trousers, false);
      const y = b.p.y, shin = smoothstep(0.004, 0, min(abs(y.sub(0.36)), abs(y.sub(0.39))).sub(0.003)); // two rows of stitches at the top of the leggings
      b.c.assign(mix(b.c, vec3(...silk), shin.mul(0.8)));
    },
    own: (b) => {
      const { part, p, c, h, over, fine, jacket, accent } = b;
      If(part.equal(18), () => {
        cloth(b, jacket, !!bark);
        const d = bands(b).toVar() as unknown as F, edge = edging(b).toVar() as unknown as F, on = max(over(float(strip).sub(d) as unknown as F), over(edge)).toVar();
        const scrap = fract(sin(floor(p.x.mul(24)).mul(12.9).add(floor(p.y.mul(20)).mul(78.2)).add(floor(p.z.mul(20)).mul(37.7))).mul(43758.5));
        const dye = pieced ? mix(mix(accent, vec3(0.55, 0.47, 0.33), step(0.38, scrap)), vec3(0.36, 0.2, 0.07), step(0.72, scrap)) : accent;
        c.assign(mix(c, dye.mul(mx_noise_float(p.mul(300)).mul(0.1).add(1)), on));
        h.addAssign(on.mul(0.0008));
        // Chain stitch: down the middle of each band, and twice along every edging.
        const chain = sin(p.x.add(p.y).add(p.z).mul(700)).mul(0.3).mul(fine(0.006)).add(0.85), fold = (x: Node<'float'>, w: number) => over(float(w).sub(abs(x)) as unknown as F);
        const zig = abs(fract(p.x.add(p.y).add(p.z).mul(19)).sub(0.5)).mul(0.016);
        const stitch = max(fold(d, 0.0017), max(fold(d.sub(strip), 0.0011), max(fold(edge.sub(0.004), 0.0013), fold(edge.sub(0.016).sub(zig), 0.0015)))).mul(max(on, fold(d.sub(strip), 0.0016)));
        c.assign(mix(c, vec3(...silk).mul(chain), stitch)); h.addAssign(stitch.mul(0.0005));
      }).ElseIf(part.equal(19), () => { cloth(b, jacket.mul(0.6) as unknown as V3, !!bark); })
        .ElseIf(part.equal(20), () => { // woven sash
          cloth(b, vec3(0.3, 0.21, 0.12) as unknown as V3, true);
          const row = abs(fract(p.x.add(p.z.mul(0.7)).mul(30)).sub(0.5)), mark = smoothstep(0.02, -0.02, row.add(abs(p.y.sub(1.07)).mul(22)).sub(0.38));
          c.assign(mix(c, vec3(0.035, 0.03, 0.035), mark));
        });
    },
  };
};

/** Robes of the Ainu, the first people of Hokkaido, all of them worn by men. What sets them apart is the cloth and how the bands are laid on it. */
export const AINU = {
  attus: robe({ strip: 0.0085, bark: true, thread: [0.78, 0.74, 0.62] }), // elm bark with bands of dark cotton
  ruunpe: robe({ strip: 0.0095, pieced: true, thread: [0.8, 0.76, 0.66] }), // cotton with bands pieced from many scraps
  kaparamip: robe({ strip: 0.0145, thread: [0.05, 0.08, 0.2] }), // broad white cloth on indigo
  chikarkarpe: robe({ strip: 0.0085, thread: [0.85, 0.62, 0.24] }), // bands on cotton under rich embroidery
};
