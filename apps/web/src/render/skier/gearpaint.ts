import { BEAD, LONG, NAVY, RIBBON, TRIM, VELVET } from './woman';
import { Color, Vector3 } from 'three';
import {
  abs, cos, exp, float, floor, fract, int, length, max, min, mix, mx_noise_float, sin, smoothstep, step, uniformArray, vec2, vec3, If,
} from 'three/tsl';
import type { Node } from 'three/webgpu';
import { KNIT_NAMES, KNITS, ROWS, STITCHES } from '../../config/knits';
import { CORD, KNOT, SHAVED } from './chonmage';
import { GRIP, SAYA, STRAW, TORN } from './drifter';
import { BAND, BRIM, KASA, TIE } from './kasa';
import { PUMPKIN } from './pumpkin';
import { CORE, LAMP, PLATE, SHELL_WHITE } from './mecha';
import { GLASS, SHELL, TUBE } from './visor';
import { CLIP, LOCKS, SCARF } from './yukihair';

type F = Node<'float'>;
type V3 = Node<'vec3'>;
type I = Node<'int'>;
interface Var<T> { assign(v: unknown): T }

// Capitals as pen strokes on a grid three wide and four high.
const FONT: Record<string, number[][]> = {
  N: [[0, 0, 0, 4, 3, 0, 3, 4]], S: [[3, 3.4, 2.2, 4, 0.8, 4, 0, 3.3, 0.2, 2.5, 2.8, 1.5, 3, 0.7, 2.2, 0, 0.8, 0, 0, 0.6]], R: [[0, 0, 0, 4, 2.2, 4, 3, 3.3, 3, 2.6, 2.2, 1.9, 0, 1.9], [1.4, 1.9, 3, 0]],
  A: [[0, 0, 0, 2.6, 1.1, 4, 1.9, 4, 3, 2.6, 3, 0], [0, 1.5, 3, 1.5]], B: [[0, 2.1, 2.3, 2.1, 3, 1.4, 3, 0.7, 2.3, 0, 0, 0, 0, 4, 2.1, 4, 2.8, 3.4, 2.8, 2.7, 2.3, 2.1]], F: [[0, 0, 0, 4, 3, 4], [0, 2, 2.4, 2]],
  H: [[0, 0, 0, 4], [3, 0, 3, 4], [0, 2, 3, 2]], I: [[1.5, 0, 1.5, 4]], K: [[0, 0, 0, 4], [3, 4, 0.2, 1.7], [1.2, 2.5, 3, 0]], O: [[0.9, 0, 2.1, 0, 3, 0.9, 3, 3.1, 2.1, 4, 0.9, 4, 0, 3.1, 0, 0.9, 0.9, 0]],
  T: [[0, 4, 3, 4], [1.5, 4, 1.5, 0]], U: [[0, 4, 0, 0.9, 0.9, 0, 2.1, 0, 3, 0.9, 3, 4]], Y: [[0, 4, 1.5, 2, 3, 4], [1.5, 2, 1.5, 0]], Z: [[0, 4, 3, 4, 0, 0, 3, 0]], E: [[3, 4, 0, 4, 0, 0, 3, 0], [0, 2, 2.4, 2]],
};
/** Paint cover of a word that runs from the tail towards the tip, tops to the left, the same on both skis. `right` is metres to the right of the ski's middle, `start` where the word begins, `size` a quarter of a capital's height. */
export function lettering(word: string, along: F, right: F, start: number, size: number, px: F): F {
  const y = float(2).sub(right.div(size)), x = float(start).sub(along).div(size).sub(y.mul(0.18)), p = vec2(x, y).toVar();
  let d = float(9) as F;
  [...word].forEach((letter, n) => FONT[letter].forEach((s) => {
    for (let k = 0; k + 3 < s.length; k += 2) {
      const dx = s[k + 2] - s[k], dy = s[k + 3] - s[k + 1], o = p.sub(vec2(s[k] + n * 4.5, s[k + 1])), t = o.x.mul(dx).add(o.y.mul(dy)).div(dx * dx + dy * dy).clamp(0, 1);
      d = min(d, length(o.sub(vec2(dx, dy).mul(t)))) as unknown as F;
    }
  }));
  return smoothstep(px.negate(), px, float(0.46).sub(d).mul(size)) as unknown as F;
}

export interface GearCanvas {
  part: I; p: V3; q: V3; px: F; wear: F; head: V3; // place on the figure, the same mirrored, size of a pixel, noise, middle of the head
  top: V3; accent: V3; knit: V3; tint: V3;
  c: V3 & Var<V3>; rough: F & Var<F>; metal: F & Var<F>; sheen: V3 & Var<V3>; coat: F & Var<F>; h: F & Var<F>; glow: V3 & Var<V3>;
  clock: F; // seconds, starts over every 60
}

/** Part number of the first of the beanies knitted from a chart (config/knits.ts). */
export const CHART = 79;
const charts = uniformArray(KNIT_NAMES.flatMap((k) => KNITS[k].chart.map((row) => parseInt([...row].map((s) => +(s === '#')).join(''), 2))), 'float'); // one number a row, one bit a stitch
const rounds = uniformArray(KNIT_NAMES.map((k) => (KNITS[k].around * STITCHES) / (Math.PI * 2)), 'float'); // stitches a radian
const wools = uniformArray(KNIT_NAMES.map((k) => { const w = new Color(KNITS[k].wool); return new Vector3(w.r, w.g, w.b).multiplyScalar(0.85); }), 'vec3');

/** Colours of the parts in gear.bin. The ids are the ones tools/blender/gear.py writes. */
export function paintGear({ part, p, q, px, wear, head, top, accent, knit, tint, c, rough, metal, sheen, coat, h, glow, clock }: GearCanvas): void {
  const over = (d: F) => smoothstep(px.negate(), px, d), line = (d: F, w: number) => over(float(w).sub(abs(d)) as unknown as F), fine = (size: number) => smoothstep(size * 0.55, size * 0.2, px);
  const put = (colour: Node<'vec3'>, k: Node<'float'>) => c.assign(mix(c, colour, k));
  const ink = vec3(0.022, 0.024, 0.03), paper = vec3(0.82), side = p.x.sign(), w = q.x.sub(0.13).mul(side).toVar() as unknown as F, z = p.z;
  const words = (name: string, at: number, size: number, colour: Node<'vec3'>) => put(colour, max(lettering('YUKI', z, w, at, 0.009, px), lettering(name, z, w, -0.38, size, px)));
  const sheet = () => { c.mulAssign(wear.mul(0.08).add(1)); rough.assign(0.28); coat.assign(1); };

  If(part.equal(40), () => { // running base, stone ground
    c.assign(mix(ink, accent.mul(0.55), step(0.2, abs(z.add(0.05))).mul(0.8)));
    c.mulAssign(sin(q.x.mul(2600)).mul(0.1).mul(fine(0.0024)).add(1)); rough.assign(0.42);
  }).ElseIf(part.equal(LOCKS), () => { // Yuki's hair: ice blue, deeper towards the tips, with a soft ring of light round the crown
    const f = p.sub(head).toVar(), turn = f.x.atan(f.z.negate()), cap = smoothstep(-0.03, 0.05, f.y).toVar(), flow = mix(p.x.mul(1.3), turn.mul(0.12), cap).toVar();
    const lock = mx_noise_float(vec3(flow.mul(95), f.y.mul(5), f.z.mul(4))).toVar(), strand = mx_noise_float(vec3(flow.mul(900), f.y.mul(14), f.z.mul(30))).mul(fine(0.0016)).toVar();
    c.assign(mix(vec3(0.47, 0.55, 0.78), vec3(0.52, 0.61, 0.84), smoothstep(-0.6, 0, f.y)).mul(lock.mul(0.5).add(strand.mul(0.45)).add(0.92)));
    const shine = smoothstep(0.02, 0.004, abs(f.y.sub(0.108).add(lock.mul(0.022)))).mul(cap); put(vec3(0.86, 0.92, 1), shine.mul(0.28));
    h.assign(lock.mul(0.0016).add(strand.mul(0.0005))); rough.assign(0.58); sheen.assign(vec3(0.07, 0.09, 0.15));
  }).ElseIf(part.equal(CLIP), () => { c.assign(vec3(0.52, 0.02, 0.035)); rough.assign(0.24); coat.assign(1); })
  .ElseIf(part.equal(SCARF), () => { // thick red wool, cables with ribs between them
    const hang = step(p.y, 1.43).mul(step(p.z, -0.1)), u = mix(p.y.mul(28).add(p.x.mul(7)), p.x.sub(0.046).mul(28), hang).toVar(), v = mix(p.x.atan(p.z.negate()).mul(3.4), p.y.mul(24), hang).toVar();
    const x = fract(u).sub(0.5).toVar(), twist = sin(v.mul(Math.PI * 2)).mul(0.17), cable = max(smoothstep(0.17, 0.02, abs(x.sub(twist))), smoothstep(0.17, 0.02, abs(x.add(twist)))).toVar();
    const rib = abs(sin(u.mul(Math.PI * 5))).mul(cable.oneMinus()), loop = abs(fract(v.mul(5).add(abs(x).mul(3))).sub(0.5)).mul(2).mul(fine(0.006));
    c.assign(vec3(0.56, 0.03, 0.045).mul(cable.mul(0.42).add(rib.mul(0.2)).add(loop.mul(0.18)).add(0.5)));
    h.assign(cable.mul(0.004).add(rib.mul(0.0014)).add(loop.mul(0.0008))); rough.assign(0.97); sheen.assign(c.mul(0.9).add(0.02));
  }).ElseIf(part.equal(SHAVED), () => { // oiled hair combed back to the knot, round a crown shaved this morning
    const f = p.sub(head).toVar(), side_ = abs(f.x).sub(mix(float(0.06), float(0.036), smoothstep(-0.07, 0.07, f.z))), back_ = f.z.sub(0.068), bare = over(max(side_, back_).negate() as unknown as F).mul(step(0.035, f.y)).toVar();
    const strand = mx_noise_float(vec3(f.x.mul(560), f.y.mul(60), f.z.mul(60))).toVar(), stubble = mx_noise_float(p.mul(1500)).mul(fine(0.0014));
    c.assign(mix(vec3(0.014, 0.012, 0.013).mul(strand.mul(0.7).add(1)), vec3(0.52, 0.33, 0.25).mul(stubble.mul(0.12).add(1)), bare));
    h.assign(mix(strand.mul(0.0005), stubble.mul(0.00004), bare)); rough.assign(mix(float(0.46), float(0.5), bare)); sheen.assign(vec3(0.05, 0.03, 0.025));
  }).ElseIf(part.equal(KNOT), () => {
    const strand = mx_noise_float(vec3(p.x.mul(620), p.y.mul(50), p.z.mul(50))).toVar();
    c.assign(vec3(0.014, 0.012, 0.013).mul(strand.mul(0.8).add(1))); h.assign(strand.mul(0.0006)); rough.assign(0.46);
  }).ElseIf(part.equal(CORD), () => { // white paper cord, wound tight
    const wound = abs(fract(p.y.sub(p.z).mul(420)).sub(0.5)).mul(2).mul(fine(0.003));
    c.assign(vec3(0.8, 0.78, 0.72).mul(wound.mul(0.3).add(0.75))); h.assign(wound.mul(0.0005)); rough.assign(0.7);
  }).ElseIf(part.equal(41), () => { // carver: gusts sweeping back from the shovel
    c.assign(top);
    const lean = z.add(abs(w).mul(1.5));
    const gust = fract(lean.mul(4.2)).sub(0.5), thick = smoothstep(0.15, -0.95, z).mul(0.4);
    put(accent, over(thick.sub(abs(gust)).mul(0.24) as unknown as F).mul(step(z, -0.57)));
    put(top.mul(0.3), line(gust.sub(thick).sub(0.06).mul(0.24) as unknown as F, 0.004).mul(step(z, -0.57)));
    put(accent, line(abs(w).sub(0.021) as unknown as F, 0.0016).mul(step(0.3, z)));
    words('KAZE', 0.55, 0.0095, paper);
    sheet();
  }).ElseIf(part.equal(52), () => { // cherry blossom by night: a gold moon, blossoms at the shovel, petals blown down to the tail
    c.assign(mix(top.mul(0.55), top.mul(2.2).add(vec3(0.05, 0.01, 0.05)), smoothstep(0.5, -0.9, z)));
    const moon = length(vec2(w.sub(0.018), z.add(0.72))).toVar() as unknown as F, gold = vec3(0.95, 0.68, 0.24);
    put(gold.mul(0.35), smoothstep(0.075, 0.03, moon)); put(gold, over(float(0.034).sub(moon) as unknown as F));
    const bough = w.add(0.012).sub(sin(z.mul(13)).mul(0.012)).sub(sin(z.mul(41)).mul(0.003)) as unknown as F;
    put(vec3(0.1, 0.045, 0.05), line(bough, 0.0032).mul(step(z, -0.36)));
    // One blossom or petal to a square, turned and shifted by chance. Five notched petals round a dark red eye.
    const scatter = (size: number, chance: Node<'float'>, whole: Node<'float'>, salt: number) => {
      const at = vec2(w, z).div(size).add(salt).toVar(), cell = floor(at), luck = (n: number) => fract(sin(cell.x.mul(127.1).add(cell.y.mul(311.7)).add(n + salt)).mul(43758.5));
      const o = fract(at).sub(0.5).sub(vec2(luck(1).sub(0.5), luck(2).sub(0.5)).mul(0.3)).toVar(), r = length(o).toVar(), a = o.y.atan(o.x).add(luck(3).mul(6.28)).toVar();
      const lobe = abs(cos(a.mul(2.5))), edge = lobe.pow(0.45).mul(0.36).sub(smoothstep(0.93, 1, lobe).mul(0.07)), petal = float(0.2).sub(length(vec2(o.x.add(o.y.mul(0.5)), o.y.mul(1.9))));
      const shape = mix(petal, edge.sub(r), whole).mul(size) as unknown as F, there = step(luck(4), chance);
      put(mix(mix(accent, paper.mul(1.1), luck(5).mul(0.55)), accent.mul(vec3(0.9, 0.32, 0.5)), smoothstep(0.16, 0.02, r).mul(whole)), over(shape).mul(there));
      put(gold, over(float(0.035).sub(abs(r.sub(0.13))).mul(size) as unknown as F).mul(step(0.55, abs(cos(a.mul(5))))).mul(whole).mul(there));
    };
    scatter(0.03, smoothstep(0.75, -0.2, z).mul(0.5), float(0), 3);
    scatter(0.046, smoothstep(-0.3, -0.5, z).mul(0.85), float(1), 11);
    put(gold, line(abs(w).sub(0.0245) as unknown as F, 0.0011).mul(step(0.12, z)));
    words('SAKURA', 0.62, 0.0078, paper);
    sheet();
  }).ElseIf(part.equal(53), () => { // reindeer: antlers and a red nose at the shovel, knitted bands, spotted fur to the tail
    const fur = mx_noise_float(p.mul(vec3(260, 60, 34))).toVar(), red = vec3(0.62, 0.02, 0.03);
    c.assign(top.mul(fur.mul(0.22).add(1)).mul(mix(float(0.75), float(1.35), smoothstep(0.5, -0.9, z))));
    const cell = floor(vec2(w, z).div(0.034)), o = fract(vec2(w, z).div(0.034)).sub(0.5), luck = fract(sin(cell.x.mul(127.1).add(cell.y.mul(311.7))).mul(43758.5));
    put(accent.mul(0.9), over(luck.mul(0.16).add(0.05).sub(length(o)).mul(0.034) as unknown as F).mul(step(0.45, luck)).mul(step(0.42, z)).mul(0.85));
    // The face: a nose that shines, two eyes, and antlers that branch towards the bindings.
    const a = abs(w).toVar(), y = z.add(0.8).toVar(), stroke = (x0: number, y0: number, x1: number, y1: number) => {
      const d = vec2(x1 - x0, y1 - y0), at = vec2(a.sub(x0), y.sub(y0)), t = at.dot(d).div(d.dot(d)).clamp(0, 1);
      return float(0.0034).sub(length(at.sub(d.mul(t)))) as unknown as F;
    };
    const muzzle = length(vec2(a.div(0.03), y.div(0.036)));
    put(accent, over(float(1).sub(muzzle).mul(0.03) as unknown as F));
    const nose = length(vec2(w, y.add(0.006))).toVar() as unknown as F;
    put(red.mul(1.2), over(float(0.0135).sub(nose) as unknown as F)); put(paper, over(float(0.0032).sub(length(vec2(w.add(0.004), y.add(0.011)))) as unknown as F));
    glow.assign(red.mul(1.6).mul(over(float(0.0135).sub(nose) as unknown as F)));
    put(ink, over(float(0.0052).sub(length(vec2(a.sub(0.019), y.sub(0.05)))) as unknown as F));
    const horn = max(max(max(stroke(0.012, 0.075, 0.03, 0.125), stroke(0.03, 0.125, 0.026, 0.2)), max(stroke(0.024, 0.108, 0.042, 0.112), stroke(0.03, 0.14, 0.047, 0.158))), stroke(0.029, 0.165, 0.012, 0.187));
    put(accent.mul(1.05), over(horn as unknown as F));
    // Knitted band: red, with a row of white diamonds between two lines.
    const band = z.add(0.28).toVar(), tooth = abs(fract(w.div(0.022)).sub(0.5)).mul(0.044);
    put(red, over(float(0.045).sub(abs(band)) as unknown as F)); put(paper, line(abs(band).sub(0.036) as unknown as F, 0.0022)); put(paper, over(float(0.019).sub(tooth).sub(abs(band)) as unknown as F));
    words('TONAKAI', 0.43, 0.0078, paper);
    sheet();
  }).ElseIf(part.equal(42), () => { // powder: height lines of a snowed-in ridge under a gold sun
    c.assign(mix(top, top.mul(2.1).add(vec3(0.01, 0.02, 0.05)), smoothstep(0.3, -1, z)));
    const land = mx_noise_float(vec3(p.x.mul(7), 2.7, z.mul(3.4))).add(mx_noise_float(vec3(p.x.mul(19), 5.1, z.mul(9))).mul(0.25)).toVar();
    const contour = abs(fract(land.mul(7)).sub(0.5));
    put(accent, smoothstep(0.42, 0.47, contour).mul(0.8).mul(mix(float(1), float(0.25), smoothstep(-0.2, 0.1, z))));
    const sun = length(vec2(w.sub(0.012), z.add(0.79))).toVar() as unknown as F;
    put(top.mul(0.6), over(float(0.052).sub(sun) as unknown as F)); put(accent, over(float(0.044).sub(sun) as unknown as F));
    const range = abs(fract(w.mul(16).add(0.2)).sub(0.5)).mul(0.05).add(abs(fract(w.mul(41)).sub(0.5)).mul(0.012));
    put(paper, over(z.add(0.785).sub(range) as unknown as F).mul(step(z, -0.72)));
    words('FUKA', 0.6, 0.0155, paper);
    sheet();
  }).ElseIf(part.equal(43), () => { // park: two halves in opposite colours, a zigzag between them, stickers
    const zig = z.sub(0.04).add(abs(fract(w.mul(20)).sub(0.5)).mul(0.16)), half = over(zig.negate() as unknown as F);
    c.assign(mix(accent, top, half));
    put(paper, line(zig as unknown as F, 0.012));
    const cell = vec2(w.div(0.019), z.div(0.019)), check = step(0.5, fract(floor(cell.x).add(floor(cell.y)).mul(0.5)));
    put(accent, check.mul(over(float(-0.67).sub(z) as unknown as F))); put(top, check.mul(over(z.sub(0.72) as unknown as F)));
    const dots = length(vec2(fract(w.div(0.022)).sub(0.5), fract(z.div(0.022)).sub(0.5)));
    put(top.mul(0.9), over(float(0.34).sub(dots).mul(0.022) as unknown as F).mul(step(0.5, z)).mul(step(z, 0.7)));
    words('TOBI', 0.47, 0.0135, mix(paper, ink, half));
    sheet();
  }).ElseIf(part.equal(44), () => { // race: carbon with a falcon's barred wing at the shovel
    const weave = step(0.5, fract(floor(w.mul(330)).add(floor(z.mul(330))).mul(0.5))).mul(fine(0.004));
    c.assign(top.mul(weave.mul(0.9).add(1.2)));
    const v = z.add(abs(w).mul(1.9)).toVar();
    put(accent, over(float(-0.92).sub(v) as unknown as F));
    put(accent, step(-0.92, v).mul(over(fract(v.mul(16)).sub(smoothstep(-0.96, -0.6, v)).mul(0.06) as unknown as F)).mul(over(float(-0.6).sub(v) as unknown as F)));
    put(accent, line(w, 0.0022).mul(step(0.64, z)));
    put(accent, over(z.sub(0.86) as unknown as F));
    words('HAYA', 0.6, 0.0085, paper);
    sheet();
  }).ElseIf(part.equal(45), () => { // race plate: milled aluminium in the accent colour, with bolts
    const bolt = length(vec2(abs(w).sub(0.024), abs(fract(z.mul(9)).sub(0.5)).div(9)));
    c.assign(mix(vec3(0.42, 0.44, 0.47), accent, 0.75)); metal.assign(0.85); rough.assign(float(0.3).add(sin(z.mul(3000)).mul(0.06).mul(fine(0.002))));
    put(ink, over(float(0.0042).sub(bolt) as unknown as F).mul(step(0.02, p.y)));
  }).ElseIf(part.equal(46), () => { // deep ribs, dipped in the indigo vat: pale where the dye did not take
    const f = p.sub(head).sub(vec3(0, 0.04, 0.014)).toVar(), l = f.y.add(0.032).add(f.z.mul(0.3)).toVar(), angle = f.x.atan(f.z);
    const cuff = over(float(0.0675).sub(l) as unknown as F), rib = mix(abs(sin(angle.mul(22))), abs(sin(angle.mul(32))), cuff).toVar();
    const v = abs(fract(l.mul(150).add(rib.mul(0.45))).sub(0.5)).mul(2).mul(fine(0.006));
    const cloud = mx_noise_float(vec3(cos(angle).mul(1.8), l.mul(17), sin(angle).mul(1.8))).mul(0.6).add(mx_noise_float(p.mul(62)).mul(0.3)).add(mx_noise_float(vec3(angle.mul(26), l.mul(9), 1)).mul(0.25)).toVar();
    const vat = smoothstep(0.17, 0.05, l.add(cloud.mul(0.05))).toVar(); // the crown was dipped fewest times
    c.assign(mix(mix(knit, vec3(0.36, 0.52, 0.68), 0.62), knit.mul(0.62), mix(vat, vat.mul(0.45), cuff)));
    c.mulAssign(cloud.mul(0.75).add(1).clamp(0.45, 1.7));
    put(vec3(0.55, 0.64, 0.7), smoothstep(0.32, 0.62, cloud).mul(0.45));
    c.mulAssign(rib.mul(0.5).add(0.55).add(v.mul(0.16)));
    c.mulAssign(mix(float(0.5), float(1), smoothstep(0, 0.009, abs(l.sub(0.0695))))); // shade under the fold
    h.addAssign(rib.mul(0.0034).add(v.mul(0.0005)).add(mx_noise_float(p.mul(520)).mul(0.0003)));
    rough.assign(0.97); sheen.assign(c.mul(1).add(0.03));
  }).ElseIf(part.equal(47), () => { // fox fleece
    const f = p.sub(head).toVar(), a = abs(f.x), front = smoothstep(0, -0.03, f.z), l = f.y.sub(0.008).add(f.z.sub(0.014).mul(0.3));
    const pile = mx_noise_float(p.mul(260)).mul(0.6).add(mx_noise_float(p.mul(610)).mul(0.4)).toVar(), cream = vec3(0.72, 0.62, 0.48), thread = vec3(0.03, 0.018, 0.014);
    c.assign(knit.mul(0.92));
    const fluff = pile.mul(0.004);
    // Cream cheeks that meet under the nose, cream in the ears, dark ear tips, cream flap ends.
    const cheek = over(float(0.031).sub(l).add(smoothstep(0.004, 0.05, a).mul(0.026)).sub(smoothstep(0.05, 0.085, a).mul(0.055)).add(fluff) as unknown as F);
    put(cream, cheek.mul(front));
    const ear = step(1.07, length(f.sub(vec3(0, 0.05, 0.018)).div(vec3(0.0965, 0.108, 0.112)))).mul(step(0.12, f.y)).toVar(), up = f.y.sub(0.134).div(0.102), mid = a.sub(up.mul(0.035).add(0.052));
    put(cream, ear.mul(step(f.z, 0.012)).mul(over(float(0.036).mul(up.oneMinus().max(0)).sub(abs(mid)).add(fluff) as unknown as F)));
    put(thread.mul(1.4), over(f.y.sub(0.192).add(fluff) as unknown as F));
    put(cream, over(float(-0.045).sub(f.y).add(fluff) as unknown as F));
    c.mulAssign(pile.mul(0.3).add(1));
    // Stitched face: closed smiling eyes, whiskers, a nose at the end of the muzzle.
    const dash = (t: Node<'float'>, n: number) => step(0.24, fract(t.mul(n)));
    const e = vec2(a.sub(0.040), l.sub(0.068)), r = length(e);
    const eye = line(r.sub(0.0125) as unknown as F, 0.0019).mul(step(-0.002, e.y)).mul(dash(e.x.atan(e.y), 3.2));
    const t = a.sub(0.036), whisker = min(abs(l.sub(0.036).add(t.mul(0.10))), abs(l.sub(0.026).add(t.mul(0.32))));
    const lines = max(eye, over(float(0.0010).sub(whisker) as unknown as F).mul(step(0, t)).mul(step(t, 0.026)).mul(dash(t, 170))).mul(front);
    put(thread, lines);
    put(thread, over(float(1).sub(length(vec2(a.div(0.0095), l.sub(0.052).div(0.0065)))).mul(0.006) as unknown as F).mul(front));
    h.addAssign(pile.mul(0.0016).add(lines.mul(0.0012))); rough.assign(1); sheen.assign(c.mul(0.9).add(0.04));
  }).ElseIf(part.equal(78), () => { // bear fleece: pale muzzle and ears, button eyes
    const f = p.sub(head).toVar(), a = abs(f.x), front = smoothstep(0, -0.03, f.z), l = f.y.sub(0.008).add(f.z.sub(0.014).mul(0.3));
    const pile = mx_noise_float(p.mul(230)).mul(0.6).add(mx_noise_float(p.mul(560)).mul(0.4)).toVar(), cream = vec3(0.6, 0.42, 0.27), thread = vec3(0.018, 0.011, 0.01), fluff = pile.mul(0.004);
    const spot = (x: number, y: number, rx: number, ry: number, soft: Node<'float'> | number = 0) => over(float(1).sub(length(vec2(a.sub(x).div(rx), l.sub(y).div(ry)))).mul(Math.min(rx, ry)).add(soft) as unknown as F);
    c.assign(knit.mul(0.95));
    put(cream, spot(0, 0.05, 0.04, 0.026, fluff).mul(front));
    put(cream, over(float(0.025).sub(length(vec2(a.sub(0.074), f.y.sub(0.148)))).add(fluff) as unknown as F).mul(step(f.z, 0.016)));
    c.mulAssign(pile.mul(0.34).add(1));
    const face = max(max(spot(0, 0.06, 0.0135, 0.0085), spot(0.044, 0.079, 0.0066, 0.0075)), over(float(0.001).sub(a) as unknown as F).mul(step(0.036, l)).mul(step(l, 0.055))).mul(front).toVar();
    put(thread, face); put(vec3(0.8), spot(0.042, 0.0815, 0.0018, 0.0018).mul(front));
    h.addAssign(pile.mul(0.0018).add(face.mul(0.0014))); rough.assign(mix(float(1), float(0.3), face)); sheen.assign(c.mul(0.8).add(0.03));
  }).ElseIf(part.equal(49), () => { // mirror coating: deep above, pale ice below
    const y = p.y.sub(head.y), high = smoothstep(-0.035, 0.045, y.add(mx_noise_float(p.mul(14)).mul(0.012)));
    c.assign(mix(tint.mul(0.75).add(vec3(0.2)), tint.mul(tint).mul(0.4), high)); rough.assign(0.05); metal.assign(1); coat.assign(1);
  }).ElseIf(part.equal(61), () => { // black lily: glass as dark as its petals, a breath of violet where it turns away
    const f = q.sub(head);
    c.assign(mix(vec3(0.004, 0.004, 0.006), vec3(0.05, 0.03, 0.08), smoothstep(0.03, 0.09, f.x))); rough.assign(0.04); coat.assign(1);
  }).ElseIf(part.equal(62), () => { // its frame: matte black, a polished step along the top
    const f = q.sub(head);
    c.assign(vec3(0.012, 0.012, 0.014).mul(mx_noise_float(p.mul(260)).mul(0.12).add(1))); rough.assign(mix(float(0.6), float(0.16), step(0.041, f.y))); coat.assign(step(0.041, f.y));
  }).ElseIf(part.equal(63), () => { // dusk: the sun going down behind a ridge, across the whole lens
    const x = p.x.sub(head.x), y = p.y.sub(head.y), ridge = float(-0.012).add(abs(fract(x.mul(15).add(0.35)).sub(0.5)).mul(0.028)).add(abs(fract(x.mul(41).add(0.1)).sub(0.5)).mul(0.008)).sub(abs(x).mul(0.06));
    c.assign(mix(mix(tint.mul(vec3(1.1, 0.75, 0.5)), tint.mul(vec3(0.85, 0.3, 0.55)), smoothstep(-0.004, 0.018, y)), vec3(0.09, 0.035, 0.26), smoothstep(0.012, 0.044, y)));
    const sun = over(float(0.0135).sub(length(vec2(x.sub(0.034), y.sub(0.004)))) as unknown as F);
    put(vec3(1, 0.82, 0.42), sun); put(vec3(0.045, 0.02, 0.09), over(ridge.sub(y) as unknown as F));
    glow.assign(c.mul(0.16).add(vec3(0.5, 0.3, 0.08).mul(sun).mul(over(y.sub(ridge) as unknown as F)))); rough.assign(0.08); coat.assign(1);
  }).ElseIf(part.equal(64), () => { // diamond dust: pale glass cut in facets, ice crystals that catch the light one after the other
    const f = p.sub(head), cell = f.xy.mul(150).toVar(), id = floor(cell), seed = fract(sin(id.dot(vec2(127.1, 311.7))).mul(43758.5)).toVar(), facet = fract(sin(floor(vec2(f.x.mul(70).add(f.y.mul(38)), f.x.mul(-34).add(f.y.mul(74)))).dot(vec2(27.1, 61.7))).mul(4375.5));
    c.assign(mix(tint.mul(0.55), tint.mul(0.95).add(0.05), facet)); rough.assign(facet.mul(0.1).add(0.05)); metal.assign(0.75); coat.assign(1);
    const off = abs(fract(cell).sub(0.5)), star = max(float(0.05).sub(min(off.x, off.y)).min(float(0.42).sub(off.x.add(off.y))), float(0.12).sub(length(off))), lit = smoothstep(0, 0.04, star).mul(step(0.72, seed)).mul(fine(0.006));
    glow.assign(vec3(0.75, 0.9, 1).mul(lit).mul(smoothstep(0.55, 1, sin(clock.mul(Math.PI * 0.4).add(seed.mul(60)))).mul(0.9).add(0.12)));
  }).ElseIf(part.equal(65), () => { // its frame: frosted white
    c.assign(vec3(0.7, 0.78, 0.84).mul(mx_noise_float(p.mul(420)).mul(0.1).add(0.95))); rough.assign(0.5); sheen.assign(vec3(0.1, 0.14, 0.18));
  }).ElseIf(part.equal(SHELL), () => { // Neo Susukino: gunmetal polymer with panel lines
    const f = q.sub(head), seam = over(float(0.0005).sub(abs(f.x.sub(0.062))) as unknown as F);
    c.assign(vec3(0.018, 0.019, 0.026)); rough.assign(0.34); coat.assign(0.5); put(vec3(0.002), seam);
    glow.assign(vec3(1, 0.05, 0.42).mul(over(float(0.0016).sub(abs(f.y.sub(0.018))) as unknown as F).mul(step(0.02, f.z)).mul(1.2)));
  }).ElseIf(part.equal(GLASS), () => { // black glass with a live display: a beam that sweeps, level bars, a ring round the right eye
    const x = p.x.sub(head.x), y = p.y.sub(head.y), pink = vec3(1, 0.05, 0.42), beat = floor(clock.mul(5));
    const beam = exp(abs(x.sub(sin(clock.mul(Math.PI * 0.5)).mul(0.07))).mul(-150)), rows = sin(y.mul(2400)).mul(0.3).mul(fine(0.0026)).add(0.8);
    const bar = floor(x.mul(260)), loud = fract(sin(bar.mul(12.99).add(beat.mul(4.1))).mul(4375.5)), level = step(abs(fract(x.mul(260)).sub(0.5)), 0.32).mul(step(y, loud.mul(0.02).add(-0.014))).mul(step(-0.017, y)).mul(step(x, -0.018)).mul(step(-0.058, x)).mul(step(0.3, fract(y.mul(420))));
    const eye = vec2(x.sub(0.036), y.sub(0.006)), r = length(eye), turn = eye.y.atan(eye.x).add(clock.mul(Math.PI * 0.4)), ring = over(float(0.0009).sub(abs(r.sub(0.0145))) as unknown as F).mul(step(0, sin(turn.mul(3)))).add(over(float(0.0007).sub(abs(r.sub(0.0095))) as unknown as F)).add(over(float(0.0014).sub(r) as unknown as F));
    c.assign(mix(vec3(0.006, 0.006, 0.014), vec3(0.03, 0.01, 0.05), smoothstep(-0.02, 0.035, y))); rough.assign(0.05); coat.assign(1);
    glow.assign(tint.mul(beam.mul(0.55).add(ring.min(1).mul(1.1)).add(0.035)).add(pink.mul(level).mul(1.1)).mul(rows));
  }).ElseIf(part.equal(TUBE), () => { // cyan along the brow, pink below, with a pulse that runs outwards
    const f = q.sub(head), run = smoothstep(0.75, 1, sin(abs(f.x).mul(60).sub(clock.mul(Math.PI)))).mul(0.8).add(1.1);
    c.assign(vec3(0.02)); glow.assign(mix(vec3(1, 0.05, 0.42), tint, step(0.012, f.y)).mul(run).mul(1.3)); rough.assign(0.3);
  }).ElseIf(part.equal(54), () => { // night vision housing: matte black, rubber focus rings, a white mark on each
    const f = q.sub(head), rubber = step(f.z, -0.128);
    c.assign(mix(vec3(0.02, 0.02, 0.022), vec3(0.012), rubber).mul(mx_noise_float(p.mul(170)).mul(0.14).add(1))); rough.assign(0.62);
    put(paper.mul(0.8), over(float(0.0011).sub(abs(f.x.sub(0.0345))) as unknown as F).mul(rubber).mul(step(0.024, f.y)));
    h.addAssign(sin(f.x.sub(0.0345).atan(f.y.sub(0.006)).mul(40)).mul(0.0003).mul(rubber).mul(fine(0.004)));
  }).ElseIf(part.equal(55), () => { // its lenses, lit from inside
    const f = q.sub(head), r = length(f.xy.sub(vec2(0.0345, 0.006))).div(0.021);
    c.assign(tint.mul(0.05)); rough.assign(0.06); coat.assign(1);
    const scan = sin(p.y.mul(2600)).mul(0.25).mul(fine(0.0024)).add(0.85);
    glow.assign(tint.mul(tint).mul(smoothstep(1, 0.15, r).mul(1.5).add(smoothstep(0.14, 0.05, abs(r.sub(0.72))).mul(0.8))).mul(scan));
  }).ElseIf(part.equal(56), () => { // ballistic frame: sand coloured polymer, grippy at the sides
    const f = q.sub(head);
    c.assign(vec3(0.3, 0.235, 0.145).mul(mx_noise_float(p.mul(240)).mul(0.1).add(1))); rough.assign(0.72);
    put(ink, step(0.0895, f.x));
    h.addAssign(sin(f.z.mul(900)).mul(0.0004).mul(step(0.0895, f.x)).mul(fine(0.007)));
  }).ElseIf(part.equal(57), () => { // hero's frame: red enamel, a white edge round the eyes, steel bolts
    const f = q.sub(head), bolt = step(0.0925, f.x).mul(step(-0.06, f.z));
    c.assign(vec3(0.55, 0.018, 0.02)); rough.assign(0.2); coat.assign(1);
    put(vec3(0.6, 0.62, 0.66), bolt); metal.assign(bolt);
    put(ink, bolt.mul(over(float(0.0018).sub(abs(f.y.sub(0.014))) as unknown as F)));
  }).ElseIf(part.equal(58), () => { // hero's lenses: two drawn streaks of light across each, a deeper colour above
    const f = q.sub(head), slant = p.x.sub(head.x).sub(f.y.mul(0.65)).toVar(), at = abs(slant.add(side.mul(-0.034))); // the same way on both eyes
    c.assign(mix(tint, tint.mul(tint).mul(vec3(0.9, 0.45, 0.3)), smoothstep(-0.012, 0.032, f.y))); rough.assign(0.08); coat.assign(1);
    const streak = max(over(float(0.0048).sub(at) as unknown as F), over(float(0.0016).sub(abs(at.sub(0.0098))) as unknown as F));
    put(paper.mul(1.15), streak); glow.assign(c.mul(0.12).add(streak.mul(0.1)));
  }).ElseIf(part.equal(59), () => { // gold wire
    c.assign(vec3(0.8, 0.56, 0.22)); metal.assign(1); rough.assign(0.2);
  }).ElseIf(part.equal(60), () => { // its black glass, with a drawn arc of light at the upper left
    const f = vec2(p.x.sub(head.x).sub(side.mul(0.0365)), p.y.sub(head.y).sub(0.003)).toVar(), far = f.dot(vec2(0.77, 0.64)); // the figure faces -z, so its +x is the viewer's left
    c.assign(tint.mul(0.6)); rough.assign(0.12); coat.assign(1);
    const arc = over(float(0.0021).sub(abs(length(f).sub(0.0195))) as unknown as F).mul(smoothstep(0.0135, 0.0155, far));
    put(paper, arc); glow.assign(vec3(0.12).mul(arc));
  }).ElseIf(part.equal(73).or(part.equal(74)).or(part.greaterThanEqual(CHART).and(part.lessThan(CHART + KNIT_NAMES.length))), () => { // knitted caps with a folded edge: snow crystals, and the long-tailed tit of Hokkaido
    const f = p.sub(head).sub(vec3(0, 0.04, 0.014)).toVar(), l = f.y.add(0.032).add(f.z.mul(0.3)).toVar(), angle = f.x.atan(f.z.negate()).toVar(), cuff = over(float(0.0675).sub(l) as unknown as F);
    const v = abs(fract(l.mul(170).add(abs(sin(angle.mul(38))).mul(0.45))).sub(0.5)).mul(2).mul(fine(0.006)), rib = abs(sin(angle.mul(30))).mul(cuff);
    If(part.equal(73), () => {
      const u = angle.mul(0.1), wool = vec3(0.8, 0.79, 0.75), across = abs(fract(u.div(0.0524)).sub(0.5)).mul(0.0524).toVar(), y = l.sub(0.098).toVar(), r = length(vec2(across, y)).toVar();
      const diagonal = abs(across.sub(abs(y).mul(1.73))).mul(0.5), arm = min(across, min(abs(y), diagonal)), twig = abs(r.sub(0.0125)).add(arm.mul(0.55));
      const crystal = max(float(0.0017).sub(arm), float(0.0024).sub(twig)).min(float(0.0195).sub(r));
      const teeth = float(0.0035).sub(abs(l.sub(0.125).sub(abs(fract(u.div(0.0131)).sub(0.5)).mul(0.009)))), rows = max(float(0.0014).sub(abs(l.sub(0.0735))), float(0.0014).sub(abs(l.sub(0.138))));
      const dots = float(0.0028).sub(length(vec2(abs(fract(u.div(0.0175)).sub(0.5)).mul(0.0175), l.sub(0.15))));
      c.assign(mix(knit, wool, over(max(max(crystal, teeth), max(rows, dots)) as unknown as F)));
      c.assign(mix(c, mix(wool, knit, over(abs(l.sub(0.035)).sub(0.005).negate() as unknown as F)), cuff));
    }).ElseIf(part.greaterThanEqual(CHART), () => { // one stitch of colour for every mark on the chart
      const size = 0.0041, row = float(0.0785 + ROWS * size).sub(l).div(size).toVar(), which = float(part).sub(CHART), u = angle.mul(rounds.element(int(which.add(0.01))) as unknown as F).add(STITCHES * 0.4);
      const at_ = u.sub(floor(u.div(STITCHES)).mul(STITCHES)).floor(), bits = int(charts.element(int(which.mul(ROWS).add(row.clamp(0, ROWS - 0.01).floor()).add(0.01))) as unknown as I);
      const stitch = float(bits.shiftRight(int(float(STITCHES - 1).sub(at_).add(0.01)) as unknown as I).bitAnd(int(1) as unknown as I) as unknown as F).mul(step(0, row)).mul(step(row, ROWS)), wool = wools.element(int(which.add(0.01))) as unknown as V3;
      const rows = max(float(0.0016).sub(abs(l.sub(0.0735))), float(0.0016).sub(abs(l.sub(0.147))));
      c.assign(mix(knit, wool, max(stitch, over(rows as unknown as F))));
      c.assign(mix(c, mix(knit.mul(0.8), wool, over(float(0.0045).sub(abs(l.sub(0.035))) as unknown as F)), cuff));
    }).Else(() => { // a round white face with a tiny beak, dark wings drawn over the sides
      const a = abs(f.x), front = smoothstep(0, -0.03, f.z), y = l.sub(0.098), wing = over(a.sub(0.05).sub(y.mul(0.25)).add(smoothstep(0, 0.06, f.z).mul(0.03)).mul(0.6) as unknown as F).mul(smoothstep(0.075, 0.085, l));
      c.assign(knit);
      put(vec3(0.05, 0.045, 0.045), wing); put(vec3(0.5, 0.27, 0.22), wing.mul(over(float(0.006).sub(abs(l.sub(0.115))) as unknown as F)));
      const eye = length(vec2(a.sub(0.0265), y)), beak = max(a.mul(1.1).add(y.add(0.004).mul(-0.6)), y.add(0.004)).sub(0.0045).max(y.add(0.0135).negate());
      put(ink.mul(0.6), over(float(0.0066).sub(eye) as unknown as F).mul(front)); put(paper, over(float(0.0019).sub(length(vec2(a.sub(0.0248), y.sub(0.0024)))) as unknown as F).mul(front));
      put(ink, over(beak.negate() as unknown as F).mul(front));
      put(vec3(0.85, 0.42, 0.42), smoothstep(0.012, 0.004, length(vec2(a.sub(0.042), y.add(0.012).mul(1.4)))).mul(front).mul(0.55));
    });
    c.mulAssign(v.mul(0.18).add(rib.mul(0.22)).add(0.76)); c.mulAssign(mix(float(0.55), float(1), smoothstep(0, 0.009, abs(l.sub(0.0695)))));
    h.addAssign(rib.mul(0.0028).add(v.mul(0.0006)).add(mx_noise_float(p.mul(520)).mul(0.0003))); rough.assign(0.97); sheen.assign(c.mul(0.9).add(0.03));
  }).ElseIf(part.equal(KASA), () => { // split bamboo: ribs from the peak to the brim, strips woven round them
    const f = p.sub(vec3(0, BRIM.y, BRIM.z)).toVar(), y = f.y.mul(Math.cos(BRIM.dip)).sub(f.z.mul(Math.sin(BRIM.dip))), z = f.z.mul(Math.cos(BRIM.dip)).add(f.y.mul(Math.sin(BRIM.dip))), r = length(vec2(f.x, z)).toVar(), a = f.x.atan(z);
    const ring = r.mul(150).toVar(), n = floor(ring), rib = a.mul(48 / (Math.PI * 2)).toVar(), over_ = step(0.5, fract(floor(rib).add(n).mul(0.5))), strip = abs(fract(ring).sub(0.5)).mul(2);
    const tone = fract(sin(n.mul(12.9).add(floor(rib).mul(3.7))).mul(4375.5)), grain = mx_noise_float(vec3(a.mul(9), r.mul(900), 1)).mul(fine(0.004)), near = fine(0.006);
    c.assign(mix(knit.mul(0.62), knit, over_.mul(near).add(near.oneMinus().mul(0.55))).mul(tone.mul(0.3).add(0.82)).mul(grain.mul(0.2).add(1)).mul(strip.mul(strip).mul(near).mul(-0.55).add(1)));
    c.assign(mix(c, knit.mul(vec3(0.3, 0.2, 0.13)), max(over(float(0.02).sub(r) as unknown as F), over(r.sub(BRIM.r - 0.009) as unknown as F)).mul(0.85))); // bound at the peak and round the edge
    c.mulAssign(mix(float(0.5), float(1), smoothstep(-0.004, 0.004, y.sub(float(BRIM.high).mul(r.div(BRIM.r).pow(1.25).oneMinus())).add(0.0045)))); // shade underneath
    h.addAssign(over_.mul(0.0005).sub(strip.mul(0.0006)).mul(near)); rough.assign(0.55); coat.assign(0.15);
  }).ElseIf(part.equal(TIE), () => { c.assign(vec3(0.34, 0.025, 0.02).mul(sin(p.y.mul(1500).add(p.x.mul(1900))).mul(fine(0.003)).mul(0.2).add(0.95))); rough.assign(0.7); })
  .ElseIf(part.equal(PLATE).or(part.equal(SHELL_WHITE)), () => { // lacquered plates with fine joints cut into them
    const pale = part.equal(SHELL_WHITE).select(float(1), float(0)), joint = max(line(abs(fract(p.y.mul(17)).sub(0.5)).div(17) as unknown as F, 0.0011), line(q.x.sub(0.03) as unknown as F, 0.0009).mul(step(1.1, p.y))).mul(fine(0.006)).mul(0.75);
    c.assign(mix(vec3(0.03, 0.034, 0.05), vec3(0.6, 0.64, 0.72), pale).mul(wear.mul(0.14).add(1)).mul(joint.oneMinus()));
    h.addAssign(joint.mul(-0.0006)); rough.assign(mix(float(0.3), float(0.34), pale)); metal.assign(mix(float(0.65), float(0.2), pale)); coat.assign(0.9);
  }).ElseIf(part.equal(LAMP), () => { const beat = sin(clock.mul(Math.PI * 0.8).add(p.y.mul(7))).mul(0.25).add(1); c.assign(vec3(0.05, 0.5, 0.6)); glow.assign(vec3(0.05, 1.5, 2.1).mul(beat)); rough.assign(0.3); })
  .ElseIf(part.equal(CORE), () => { const beat = sin(clock.mul(Math.PI * 1.2)).mul(0.2).add(1); c.assign(vec3(0.6, 0.05, 0.25)); glow.assign(vec3(2.6, 0.1, 0.95).mul(beat)); rough.assign(0.2); })
  .ElseIf(part.equal(TORN), () => { // bamboo gone grey and brown, strip by strip
    const r = length(vec2(p.x, p.z)), a = p.x.atan(p.z), n = floor(r.mul(190)), k = floor(a.mul(44 / (Math.PI * 2))), tone = fract(sin(n.mul(12.9).add(k.mul(3.7))).mul(4375.5)), old = mx_noise_float(p.mul(17)).mul(0.5).add(0.5), grain = mx_noise_float(vec3(a.mul(9), r.mul(900), 1)).mul(fine(0.004));
    const strip = abs(fract(r.mul(190)).sub(0.5)).mul(2);
    c.assign(mix(vec3(0.47, 0.32, 0.15), vec3(0.24, 0.17, 0.1), old).mul(tone.mul(0.45).add(0.75)).mul(grain.mul(0.25).add(1)).mul(strip.pow(4).mul(fine(0.005)).mul(-0.6).add(1))); rough.assign(0.72);
  }).ElseIf(part.equal(STRAW), () => {
    const lock = mx_noise_float(p.mul(vec3(70, 9, 70))), strand = mx_noise_float(p.mul(vec3(900, 60, 900))).mul(fine(0.003));
    c.assign(mix(vec3(0.2, 0.145, 0.06), vec3(0.5, 0.38, 0.17), lock.mul(0.8).add(0.5).clamp(0, 1)).mul(strand.mul(0.45).add(1))); h.addAssign(strand.mul(0.0003)); rough.assign(0.85); sheen.assign(c.mul(0.2));
  }).ElseIf(part.equal(GRIP), () => { // dark cord crossed over pale ray skin; the guard is iron
    const u = p.z.mul(62), gap = abs(fract(u).sub(0.5)).add(abs(fract(p.y.add(p.z.mul(0.34)).mul(30)).sub(0.5)).mul(0.5));
    c.assign(mix(vec3(0.03, 0.035, 0.055), vec3(0.62, 0.58, 0.48), over(float(0.2).sub(gap).mul(0.016) as unknown as F))); rough.assign(0.7);
  }).ElseIf(part.equal(SAYA), () => { c.assign(vec3(0.05, 0.018, 0.012).mul(wear.mul(0.3).add(1))); rough.assign(0.28); coat.assign(0.8); })
  .ElseIf(part.equal(BAND), () => { // dark cotton under two rows of curls in white thread
    const f = p.sub(head), a = f.x.atan(f.z.negate()), y = p.y.sub(1.713), u = fract(a.mul(0.095).div(0.034)).sub(0.5).mul(0.034), side_ = step(0, u).mul(2).sub(1);
    const o = vec2(abs(u).sub(0.0085), y.mul(side_)), r = length(o), turn = fract(o.y.atan(o.x).div(Math.PI * 2).add(0.5)), curl = min(abs(r.sub(turn.div(1.7).oneMinus().mul(0.0085))), abs(r.sub(turn.add(1).div(1.7).oneMinus().mul(0.0085))));
    c.assign(vec3(0.018, 0.022, 0.042)); put(vec3(0.78, 0.75, 0.66), max(over(float(0.0011).sub(curl) as unknown as F), over(float(0.0010).sub(abs(abs(y).sub(0.0145))) as unknown as F)));
    rough.assign(0.9);
  }).ElseIf(part.equal(51), () => { // pumpkin, with a candle inside.
    const f = p.sub(vec3(PUMPKIN.x, PUMPKIN.y, PUMPKIN.z)).toVar(), a = abs(f.x), y = f.y.add(0.006), crease = abs(cos(f.x.atan(f.z).mul(5))).pow(0.55);
    const skin = mx_noise_float(p.mul(vec3(46, 11, 46))).mul(0.16).add(mx_noise_float(p.mul(190)).mul(0.07)).add(1);
    c.assign(mix(knit.mul(vec3(0.62, 0.42, 0.5)), knit, crease).mul(skin)); rough.assign(0.42); coat.assign(0.25);
    const stalk = over(f.y.sub(0.136) as unknown as F).mul(step(length(f.xz.sub(vec2(0.012, 0.006))), 0.05));
    put(mix(vec3(0.07, 0.09, 0.03), vec3(0.24, 0.2, 0.09), sin(f.x.atan(f.z).mul(8)).mul(0.5).add(0.5)), stalk);
    // Slanted eyes, a nose, and a grin with teeth. Distances to straight cuts, as a knife would make them.
    const eye = min(min(y.sub(0.022), float(0.088).sub(a).add(y.sub(0.022).mul(-0.25))), a.sub(0.03).sub(y.sub(0.022).mul(0.95)));
    const nose = min(y.add(0.012), float(0.014).sub(a).sub(y.add(0.012).mul(0.62)));
    const arc = a.mul(a).mul(4.2), tooth = abs(fract(a.mul(17).add(0.25)).sub(0.5)).mul(0.036), low = y.add(0.088).sub(arc).sub(max(tooth.sub(0.008), 0)), high = arc.sub(0.036).sub(y).sub(max(float(0.009).sub(tooth), 0));
    const mouth = min(min(low, high), float(0.108).sub(a));
    const cut = max(max(eye, nose), mouth).toVar() as unknown as F, hole = over(cut).mul(step(f.z, -0.05));
    put(vec3(0.3, 0.13, 0.03), over(cut.add(0.006) as unknown as F).mul(step(f.z, -0.05))); // the pale flesh at the edge of the cut
    put(vec3(0.02, 0.008, 0), hole);
    glow.assign(mix(vec3(1.5, 0.42, 0.03), vec3(3, 1.5, 0.3), smoothstep(0, 0.02, cut).mul(smoothstep(0.09, -0.06, y))).mul(hole));
    h.addAssign(skin.mul(0.0006));
  }).Else(() => { // retro frame: ivory acetate with brass pins
    const f = q.sub(head), pin = length(vec2(f.x.sub(0.0665), f.y.sub(0.011)));
    c.assign(vec3(0.66, 0.57, 0.42).mul(mx_noise_float(p.mul(vec3(40, 90, 40))).mul(0.16).add(1))); rough.assign(0.3); coat.assign(0.7);
    const brass = over(float(0.0026).sub(pin) as unknown as F).mul(step(f.z, -0.05));
    put(vec3(0.72, 0.5, 0.2), brass); metal.assign(brass);
    put(ink.mul(1.6), step(0.0805, f.x)); // the hinge and the strap buckle
  });
  // On its own: one more link in the chain above and Chrome refuses the shader (127 blocks deep at most).
  If(part.equal(LONG), () => { // a woman's own hair: nearly black, warm where the light goes through
    const strand = mx_noise_float(vec3(p.x.mul(420), p.y.mul(12), p.z.mul(420))).toVar(), lock = mx_noise_float(vec3(p.x.mul(70), p.y.mul(5), p.z.mul(70)));
    c.assign(vec3(0.05, 0.027, 0.018).mul(strand.mul(0.7).add(lock.mul(0.5)).add(1))); h.assign(strand.mul(0.0006)); rough.assign(0.4); sheen.assign(vec3(0.07, 0.04, 0.025));
  }).ElseIf(part.equal(RIBBON), () => { c.assign(vec3(0.5, 0.018, 0.035).mul(wear.mul(0.15).add(1))); rough.assign(0.36); sheen.assign(vec3(0.08, 0.006, 0.01)); })
  .ElseIf(part.equal(NAVY), () => { const twill = sin(p.x.add(p.y).mul(2600)).mul(fine(0.0024)); c.assign(vec3(0.014, 0.022, 0.062).mul(twill.mul(0.25).add(wear.mul(0.12)).add(1))); rough.assign(0.86); sheen.assign(vec3(0.02, 0.026, 0.05)); })
  .ElseIf(part.equal(TRIM), () => { const pile = mx_noise_float(p.mul(420)); c.assign(vec3(0.78, 0.77, 0.74).mul(pile.mul(0.12).add(0.95))); h.assign(pile.mul(0.0012)); rough.assign(0.95); sheen.assign(vec3(0.12)); })
  .ElseIf(part.equal(BEAD), () => { c.assign(mix(vec3(0.008, 0.03, 0.12), vec3(0.02, 0.2, 0.3), smoothstep(0.1, 0.5, mx_noise_float(p.mul(60))))); rough.assign(0.12); coat.assign(1); })
  .ElseIf(part.equal(VELVET), () => { const nap = mx_noise_float(p.mul(110)); c.assign(vec3(0.25, 0.003, 0.007).mul(nap.mul(0.16).add(wear.mul(0.1)).add(1))); rough.assign(0.93); sheen.assign(vec3(0.03, 0.001, 0.002)); });
  If(part.equal(101), () => { // the blue oni: his face at the shovel, his tiger skin, and his studded iron club to the tail
    const y = z.add(0.79).toVar(), a = abs(w).toVar(), ink = vec3(0.012, 0.014, 0.03), haze = mx_noise_float(p.mul(vec3(60, 20, 14))).toVar();
    const club = over(z.add(0.3) as unknown as F).toVar(), hide = over(z.add(0.56) as unknown as F).mul(club.oneMinus()).toVar();
    c.assign(mix(top.mul(0.5), top.mul(1.9).add(vec3(0.02, 0.05, 0.08)), smoothstep(-0.55, -0.8, z)).mul(haze.mul(0.25).add(1)));
    // Tiger skin: dark stripes that thin out towards the middle, between two gold cords.
    const stripe = abs(fract(z.mul(21).add(sin(w.mul(60).add(z.mul(30))).mul(0.12))).sub(0.5)).sub(smoothstep(0.004, 0.05, a).mul(0.2)) as unknown as F;
    put(mix(vec3(0.9, 0.4, 0.035), ink, over(stripe.mul(-0.047) as unknown as F)), hide);
    // The club: iron with rows of round studs, every other row set between the last.
    const s = 0.036, row = floor(z.div(s)), at = vec2(fract(w.div(s).add(fract(row.mul(0.5)))).sub(0.5), fract(z.div(s)).sub(0.5)).mul(s).toVar(), r = length(at).toVar() as unknown as F, stud = over(float(0.0105).sub(r) as unknown as F).mul(club).toVar();
    put(vec3(0.05, 0.055, 0.07).mul(haze.mul(0.4).add(1)), club); put(ink, over(float(0.0135).sub(r) as unknown as F).mul(club));
    put(accent.mul(smoothstep(0.012, -0.012, at.y.add(at.x)).mul(0.7).add(0.5)), stud);
    h.addAssign(stud.mul(smoothstep(0.0105, 0, r)).mul(0.0016));
    put(accent, max(line(z.add(0.56) as unknown as F, 0.005), line(z.add(0.3) as unknown as F, 0.005)));
    // The face. Up is towards the tip, so whoever skis on him sees him the right way round.
    const horn = float(0.0125).mul(smoothstep(-0.105, -0.03, y)).sub(abs(a.sub(0.024).sub(smoothstep(-0.03, -0.1, y).mul(0.012)))) as unknown as F, tall = step(-0.105, y).mul(step(y, -0.024));
    put(ink, over(horn.add(0.003) as unknown as F).mul(tall)); put(accent.mul(fract(y.mul(70)).mul(0.35).add(0.75)), over(horn).mul(tall));
    put(ink, over(float(0.0075).sub(abs(y.add(0.013).add(a.mul(0.45)))) as unknown as F).mul(step(0.006, a)).mul(step(a, 0.046))); // brows, drawn down to the nose
    const eye = over(float(0.0062).sub(abs(y.sub(0.004).add(a.mul(0.3)))).sub(abs(a.sub(0.025)).mul(0.36)) as unknown as F).toVar();
    put(vec3(1, 0.72, 0.1), eye); put(ink, over(float(0.0026).sub(length(vec2(a.sub(0.023), y.add(0.003)))) as unknown as F));
    put(top.mul(0.22), over(float(0.0095).sub(length(vec2(w.mul(0.75), y.sub(0.024)))) as unknown as F));
    const mouth = over(float(0.0115).sub(abs(y.sub(0.05).add(a.mul(0.25)))).sub(smoothstep(0.03, 0.044, a).mul(0.012)) as unknown as F).toVar(); put(vec3(0.3, 0.012, 0.02), mouth);
    const teeth = over(abs(fract(w.mul(90)).sub(0.5)).mul(0.012).sub(y.sub(0.041).add(a.mul(0.25))) as unknown as F).mul(mouth); put(paper, teeth);
    const fang = float(0.0065).mul(smoothstep(0.022, 0.056, y)).sub(abs(a.sub(0.027))) as unknown as F; put(paper, over(fang).mul(step(0.024, y)).mul(step(y, 0.056)));
    sheet(); metal.assign(max(club.mul(0.55), stud.mul(0.8))); rough.assign(mix(float(0.28), float(0.42), club));
    const lit = max(max(over(horn).mul(tall), stud.mul(0.55)), max(line(z.add(0.56) as unknown as F, 0.005), line(z.add(0.3) as unknown as F, 0.005)));
    const breath = sin(clock.mul(Math.PI * 0.6)).mul(0.2).add(1);
    glow.assign(vec3(1.6, 0.8, 0.07).mul(eye.mul(1.3).add(lit.mul(0.6))).add(vec3(1.3, 0.3, 0.02).mul(over(stripe.mul(0.047) as unknown as F)).mul(hide).mul(0.4)).add(vec3(0.9, 0.03, 0.05).mul(mouth).mul(teeth.oneMinus()).mul(0.6)).mul(breath));
  });
}
