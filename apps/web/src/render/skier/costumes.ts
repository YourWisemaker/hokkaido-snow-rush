import { Discard, If, abs, attribute, cos, dot, float, floor, fract, length, max, min, mix, mx_noise_float, sin, smoothstep, step, uv, varying, vec2, vec3 } from 'three/tsl';
import type { Node } from 'three/webgpu';
import { AINU } from './ainu';

type F = Node<'float'>;
type V3 = Node<'vec3'>;
type Var<T> = T & { assign(v: unknown): void; mulAssign(v: unknown): void; addAssign(v: unknown): void };
/** What the paint pass hands a costume: where it is on the figure, helpers, and the values to fill in. */
export interface Brush {
  p: V3; part: Node<'int'>; px: F; thread: Node<'vec2'>; wear: F; open: F; fine: (size: number) => F; over: (d: F) => F;
  jacket: V3; accent: V3; trousers: V3;
  c: Var<V3>; rough: Var<F>; metal: Var<F>; sheen: Var<V3>; coat: Var<F>; h: Var<F>;
}

/** hard: plates do not flutter in the wind, nor does the cloth they hold down. */
export interface Coat { hard?: boolean; own: (b: Brush) => void; jacket?: (b: Brush) => void; trousers?: (b: Brush) => void }

/** One sheet of a stack of fur: throws away what lies between the hairs and shades the rest from root to tip. */
function fur({ p, px, c, rough, sheen, h }: Brush, dye: V3): void {
  const out = uv().x as unknown as F, long = uv().y.mul(0.05) as unknown as F, along = varying(attribute('normal', 'vec3')) as unknown as V3;
  const root = p.sub(along.mul(out.mul(long)));
  const lock = mx_noise_float(root.mul(95)).toVar() as unknown as F; // hairs gather in locks that lean together
  const lean = vec3(mx_noise_float(root.mul(60)), -0.55, mx_noise_float(root.mul(60).add(7))).mul(out.mul(out).mul(long).mul(0.7));
  const hair = mx_noise_float(root.add(lean).mul(mix(float(620), float(260), smoothstep(0.0006, 0.002, px)))).mul(0.5).add(0.5);
  Discard(out.greaterThan(0.01).and(hair.add(lock.mul(0.22)).lessThan(out.mul(0.52).add(0.28))));
  c.assign(dye.mul(mix(float(0.62), float(1.08), out)).mul(lock.mul(0.12).add(1)).mul(hair.mul(0.2).add(0.88)));
  h.addAssign(lock.mul(0.0012)); rough.assign(0.95); sheen.assign(dye.mul(out.mul(0.25).add(0.05)));
}

/** Pile that shows light at grazing angles and goes dark where it is brushed the other way. */
function velvet({ c, p, wear, rough, sheen, h, fine }: Brush, dye: V3): void {
  const nap = mx_noise_float(p.mul(vec3(38, 17, 38))).mul(0.5).add(mx_noise_float(p.mul(110)).mul(0.25)), pile = mx_noise_float(p.mul(1500)).mul(fine(0.0014));
  c.assign(dye.mul(nap.mul(0.22).add(wear.mul(0.1)).add(pile.mul(0.14)).add(0.95)));
  h.addAssign(pile.mul(0.00012)); rough.assign(0.93); sheen.assign(dye.mul(1.1).add(0.015));
}

/** Fused silk filament: a deep smooth cloth whose lustre runs along the threads. */
function silk({ c, thread, wear, rough, sheen, h, fine }: Brush, dye: V3): void {
  const slub = mx_noise_float(vec3(thread.x.mul(90), thread.y.mul(2600), 0)).mul(fine(0.003)), warp = sin(thread.x.mul(4200)).mul(fine(0.0016));
  c.assign(dye.mul(slub.mul(0.1).add(warp.mul(0.08)).add(wear.mul(0.08)).add(1)));
  h.addAssign(slub.mul(0.00006)); rough.assign(0.72); sheen.assign(dye.mul(0.3).add(0.015));
}

/** A braided cord, by where it is on the figure. */
function braid({ c, p, rough, sheen, h, fine }: Brush, dye: V3): void {
  const plait = sin(p.y.mul(1500).add(p.x.mul(1900))).mul(sin(p.y.mul(1500).sub(p.x.mul(1900)))).mul(fine(0.003));
  c.assign(dye.mul(plait.mul(0.22).add(0.95))); h.addAssign(plait.mul(0.0004)); rough.assign(0.6); sheen.assign(dye.mul(0.5).add(0.03));
}

const santa = (b: Brush) => {
  const { p, part, c, rough, metal, coat, h, wear, fine, accent, jacket } = b;
  If(part.equal(18).or(part.equal(22)), () => velvet(b, jacket))
    .ElseIf(part.equal(19), () => fur(b, accent))
    .ElseIf(part.equal(20), () => { // belt leather
      const grain = mx_noise_float(p.mul(480)).mul(fine(0.004)), edge = smoothstep(0.0215, 0.0225, abs(p.y.sub(1.065)));
      const stitch = smoothstep(0.0012, 0.0006, abs(abs(p.y.sub(1.065)).sub(0.0205))).mul(smoothstep(-0.2, 0.2, sin(p.x.atan(p.z.sub(0.036)).mul(190)))).mul(fine(0.004));
      c.assign(mix(vec3(0.022, 0.019, 0.018).mul(wear.mul(0.5).add(1)), vec3(0.2, 0.17, 0.13), stitch.mul(0.8)));
      h.addAssign(grain.mul(0.0002).sub(edge.mul(0.0006))); rough.assign(wear.mul(0.14).add(0.42)); coat.assign(0.25);
    }).ElseIf(part.equal(21), () => { // brass buckle, rubbed bright on its edges
      const dull = smoothstep(-0.1, 0.5, wear);
      c.assign(mix(vec3(0.83, 0.6, 0.27), vec3(0.42, 0.28, 0.12), dull.mul(0.6))); metal.assign(1); rough.assign(dull.mul(0.2).add(0.24));
    });
};

const HEAD = vec3(0, 1.635, -0.02);

/** Short thick plush, in tufts, with the lighter backing showing where the pile parts. */
function plush({ c, p, wear, rough, sheen, h, fine }: Brush, dye: V3): void {
  const tuft = mx_noise_float(p.mul(230)).mul(fine(0.008)).toVar(), pile = mx_noise_float(p.mul(900)).mul(fine(0.0024)), nap = mx_noise_float(p.mul(vec3(30, 13, 30)));
  c.assign(dye.mul(tuft.mul(0.26).add(pile.mul(0.18)).add(nap.mul(0.12)).add(wear.mul(0.08)).add(0.95)));
  h.addAssign(tuft.mul(0.0016).add(pile.mul(0.0004))); rough.assign(0.96); sheen.assign(dye.mul(0.75).add(0.02));
}

const reindeer = (b: Brush) => {
  const { p, part, c, rough, metal, sheen, coat, h, wear, over, fine, jacket, accent, trousers } = b;
  const f = p.sub(HEAD), ax = abs(p.x);
  const cream = (d: F) => { h.subAssign(smoothstep(0.006, 0, abs(d)).mul(0.0022)); return mix(jacket, accent, over(d)).mul(smoothstep(0.004, 0, abs(d)).mul(-0.35).add(1)) as unknown as V3; }; // patches are sewn in: a seam pulls the pile down
  If(part.equal(18), () => {
    const belly = float(1).sub(length(vec2(p.x.div(0.135), p.y.sub(1.13).div(0.235)))).mul(0.135);
    plush(b, cream(min(belly, p.z.negate().add(0.0).mul(2)) as unknown as F));
    h.subAssign(smoothstep(0.005, 0, ax).mul(smoothstep(0.02, 0.06, p.z)).mul(step(0.92, p.y)).mul(0.0018));
  }).ElseIf(part.equal(19), () => fur(b, mix(accent, jacket, smoothstep(0.0, 0.03, p.y.sub(0.985).add(p.z.sub(0.24).mul(0.6)))) as unknown as V3))
    .ElseIf(part.equal(20), () => {
      const muzzle = float(1).sub(length(vec3(f.x.div(0.084), f.y.sub(0.100).div(0.052), f.z.add(0.165).div(0.075)))).mul(0.055);
      const inner = float(1).sub(length(vec2(ax.sub(0.186).div(0.052), f.y.sub(0.146).div(0.024)))).mul(0.024).min(f.z.negate().add(0.026));
      const inside = smoothstep(0.150, 0.138, length(f.sub(vec3(0, 0.075, 0.018)).mul(vec3(1.05, 0.9, 1)))).mul(step(ax, 0.14));
      plush(b, cream(max(muzzle, inner) as unknown as F));
      h.subAssign(smoothstep(0.004, 0, ax).mul(step(0.16, f.y)).mul(0.0018));
      c.assign(mix(c, vec3(0.035, 0.02, 0.018), inside)); // dark lining of the head
      const blush = smoothstep(0.034, 0.012, length(vec3(ax.sub(0.112), f.y.sub(0.045), f.z.add(0.115))));
      c.assign(mix(c, vec3(0.62, 0.2, 0.16), blush.mul(0.5)));
    }).ElseIf(part.equal(21), () => { // safety eyes: black domes
      c.assign(vec3(0.012, 0.009, 0.008)); rough.assign(0.12); coat.assign(1);
      const glint = length(vec2(ax.sub(0.053), f.y.sub(0.176)));
      c.assign(mix(c, vec3(0.85), over(float(0.0052).sub(glint) as unknown as F)));
    }).ElseIf(part.equal(22), () => { plush(b, trousers); c.mulAssign(1.15); })
    .ElseIf(part.equal(23), () => { // antlers of thick felt, a seam up the side
      const fibre = mx_noise_float(p.mul(vec3(260, 160, 260))).mul(fine(0.006)), seam = smoothstep(0.003, 0, abs(f.z.sub(0.012)));
      c.assign(vec3(0.42, 0.27, 0.14).mul(fibre.mul(0.2).add(wear.mul(0.2)).add(1)).mul(seam.mul(-0.3).add(1)));
      h.addAssign(fibre.mul(0.0007).sub(seam.mul(0.0012))); rough.assign(0.95); sheen.assign(vec3(0.12, 0.08, 0.045));
    }).ElseIf(part.equal(24), () => { // scarf in thick knit, red with cream bands
      const turn = p.x.atan(p.z), rib = abs(sin(turn.mul(22))), v = abs(fract(p.y.mul(105).add(rib.mul(0.5))).sub(0.5)).mul(2).mul(fine(0.008));
      const stripe = smoothstep(0.55, 0.6, abs(sin(turn.mul(5.5))));
      c.assign(mix(accent, trousers, stripe).mul(rib.mul(0.3).add(v.mul(0.2)).add(0.65)));
      h.addAssign(rib.mul(0.0022).add(v.mul(0.0007))); rough.assign(0.97); sheen.assign(c.mul(0.8).add(0.03));
    }).ElseIf(part.equal(25), () => { // bell
      c.assign(mix(vec3(0.95, 0.7, 0.28), vec3(0.5, 0.32, 0.12), smoothstep(0, 0.5, wear).mul(0.5))); metal.assign(1); rough.assign(wear.mul(0.08).add(0.2)); coat.assign(0.4);
    });
};

const samurai = (b: Brush) => {
  const { p, part, c, rough, metal, coat, sheen, h, wear, over, fine, thread, jacket, accent, trousers } = b;
  /** Under-robe of plain cotton: no lustre, only the weave and a faint cloudiness of the dye. */
  const robe = () => {
    const warp = sin(thread.x.mul(3100)), weft = sin(thread.y.mul(3100)), weave = warp.mul(weft).mul(fine(0.002)), slub = mx_noise_float(vec3(thread.x.mul(70), thread.y.mul(900), 0)).mul(fine(0.004));
    c.assign(trousers.mul(weave.mul(0.16).add(slub.mul(0.12)).add(wear.mul(0.14)).add(0.95)));
    h.addAssign(weave.mul(0.00012).add(slub.mul(0.00008))); rough.assign(0.97); sheen.assign(trousers.mul(0.06));
  };
  return { robe, own: () => {
    const on = uv(), across = on.x as unknown as F, down = on.y as unknown as F;
    const chip = smoothstep(0.28, 0.4, mx_noise_float(p.mul(140)).mul(0.5).add(mx_noise_float(p.mul(37)).mul(0.5))).mul(fine(0.006));
    If(part.equal(18), () => { // lacquered scales, laced with flat silk braid side by side
      const cell = fract(across.mul(88)).sub(0.5), cord = smoothstep(0.47, 0.40, abs(cell)), laced = over(float(0.78).sub(down).mul(0.05) as unknown as F).toVar();
      const twist = sin(down.mul(75).add(abs(cell).mul(9))).mul(fine(0.004)), scale = smoothstep(0.5, 0.42, abs(cell));
      const thumb = over(abs(down.sub(0.885)).sub(0.035).mul(0.05).negate() as unknown as F).mul(smoothstep(0.30, 0.22, abs(cell))); // cross knots along the lower edge
      const black = jacket.mul(wear.mul(0.25).add(1)), fade = smoothstep(0.02, 0.95, mix(float(1.40).sub(p.y).div(0.47), float(1.46).sub(p.y).div(0.30), step(0.225, abs(p.x)).mul(step(1.2, p.y)))); // silk dyed from snow white into deep water
      const dye = mix(accent, vec3(0.022, 0.062, 0.19), fade).mul(cord.mul(0.65).add(0.35)).mul(twist.mul(0.1).add(0.95));
      const thread_ = max(laced, thumb).toVar();
      c.assign(mix(mix(black, vec3(0.16, 0.12, 0.1), chip.mul(smoothstep(0.86, 0.97, down)).mul(0.7)), mix(dye, trousers.mul(1.3), thumb.mul(laced.oneMinus())), thread_));
      h.addAssign(mix(scale.mul(0.0007), cord.mul(0.0011).add(twist.mul(0.0003)).add(0.0006), thread_));
      rough.assign(mix(wear.mul(0.12).add(chip.mul(0.3)).add(0.2), float(0.62), thread_)); coat.assign(thread_.oneMinus().mul(0.9)); sheen.assign(accent.mul(thread_).mul(0.1));
    }).ElseIf(part.equal(19), () => { // iron, russet and rubbed bright where it is handled
      const splint = smoothstep(0.44, 0.49, abs(fract(across.mul(34)).sub(0.5))).mul(step(0.0001, down)), tie = splint.mul(step(0.6, abs(sin(down.mul(16)))));
      const pit = mx_noise_float(p.mul(320)).mul(fine(0.005)), rub = smoothstep(0.1, 0.55, wear.add(pit.mul(0.2)));
      c.assign(mix(vec3(0.16, 0.15, 0.155), vec3(0.42, 0.43, 0.46), rub.mul(0.6))); c.mulAssign(pit.mul(0.15).add(1));
      h.addAssign(pit.mul(0.00025)); metal.assign(0.92); rough.assign(mix(float(0.48), float(0.3), rub).add(pit.mul(0.06)));
      c.assign(mix(mix(c, jacket.mul(0.4), splint), accent.mul(0.7), tie)); metal.mulAssign(splint.oneMinus()); rough.assign(mix(rough, float(0.7), splint)); h.subAssign(splint.mul(0.0012)); h.addAssign(tie.mul(0.002));
    }).ElseIf(part.equal(20), () => { // gilt copper, dull in the hollows
      const dull = smoothstep(-0.1, 0.5, wear);
      c.assign(mix(vec3(0.95, 0.7, 0.32), vec3(0.45, 0.26, 0.12), dull.mul(0.55))); metal.assign(1); rough.assign(dull.mul(0.22).add(0.2));
    }).ElseIf(part.equal(21), () => braid(b, trousers.mul(1.25) as unknown as V3))
      .ElseIf(part.equal(22), () => { // printed deer hide
        const grain = mx_noise_float(p.mul(380)).mul(fine(0.005)), dots = over(float(0.0016).sub(length(fract(vec2(p.x.add(p.z), p.y.add(p.z.mul(0.4))).mul(110)).sub(0.5)).div(110)) as unknown as F);
        c.assign(mix(jacket.mul(1.2), vec3(0.42, 0.33, 0.2), dots.mul(0.45)).mul(grain.mul(0.15).add(1))); h.addAssign(grain.mul(0.0002)); rough.assign(0.7);
      });
  } };
};

type V2 = Node<'vec2'>;
/** Distance inside a tapered stroke from (ax, ay) to (bx, by). */
const stroke = (p: V2, ax: number, ay: number, bx: number, by: number, ra: number, rb: number) => {
  const d = vec2(bx - ax, by - ay), o = p.sub(vec2(ax, ay)), t = dot(o, d).div((bx - ax) ** 2 + (by - ay) ** 2).clamp(0, 1);
  return mix(float(ra), float(rb), t).sub(length(o.sub(d.mul(t))));
};
/** Snow flower: a ring of six soft lobes round a six-armed crystal. `size` is its radius in metres. */
const snowFlower = (o: V2, size: number, over: (d: F) => F, petals = true) => {
  const q = o.div(size), r = length(q), a = q.x.atan(q.y), lobe = abs(sin(a.mul(3))).pow(0.6).mul(0.16).add(0.84), k = abs(fract(a.div(Math.PI / 3).add(0.5)).sub(0.5)).mul(Math.PI / 3);
  const u = r.mul(cos(k)), v = r.mul(sin(k)), arm = float(0.035).sub(v).min(float(0.62).sub(u)), twig = float(0.03).sub(abs(v.sub(u.sub(0.34).mul(0.9)))).min(float(0.2).sub(v)).min(v), ring = float(0.045).sub(abs(r.sub(lobe.mul(0.94))));
  const line = petals ? max(ring, max(arm, twig)) : max(arm, twig);
  return over(line.mul(size) as unknown as F).mul(step(r, 1.05));
};
/** A crane in flight, a body length of 1 from tail to breast. Returns [white, black, red]. */
const crane = (o: V2, size: number, over: (d: F) => F): [F, F, F] => {
  const q = o.div(size).toVar() as unknown as V2, on = (d: unknown) => over((d as F).mul(size) as unknown as F);
  const wing = (x: number, y: number, from: number, to: number, long: number) => {
    const w = q.sub(vec2(x, y)), r = length(w), a = w.x.negate().atan(w.y), t = a.sub(from).div(to - from), feather = abs(sin(t.mul(Math.PI * 7)));
    const edge = float(long).mul(t.mul(0.35).add(0.72)).add(feather.mul(0.045)).sub(r), inside = min(t, t.oneMinus()).mul(r).mul(to - from);
    return { all: min(edge, inside), tip: min(min(edge, inside), r.sub(float(long).mul(t.mul(0.35).add(0.72)).sub(0.16))), slit: smoothstep(0.12, 0.02, feather).mul(step(long * 0.45, r)) };
  };
  const near = wing(0.02, 0, -0.35, 1.0, 0.78), far = wing(0.1, 0.02, -1.0, -0.42, 0.66);
  const body = max(stroke(q, -0.28, 0, 0.18, 0.02, 0.035, 0.085), stroke(q, 0.18, 0.03, 0.56, 0.17, 0.05, 0.022)), head = stroke(q, 0.56, 0.17, 0.6, 0.175, 0.036, 0.03);
  const thin = max(stroke(q, 0.6, 0.175, 0.75, 0.16, 0.016, 0.004), stroke(q, -0.28, 0, -0.68, -0.08, 0.014, 0.01)), throat = stroke(q, 0.36, 0.09, 0.55, 0.15, 0.022, 0.02);
  const white = max(on(max(max(near.all, far.all), max(body, head))), 0).mul(max(near.slit.mul(on(near.all)), far.slit.mul(on(far.all))).mul(0.6).oneMinus());
  return [white as unknown as F, max(on(max(near.tip, far.tip)), on(max(thin, throat))) as unknown as F, on(stroke(q, 0.555, 0.195, 0.585, 0.2, 0.018, 0.014)) as unknown as F];
};

const haori = (b: Brush) => {
  const { p, part, c, over, sheen, rough, h, thread, fine, jacket, accent, trousers } = b;
  const back = step(0.034, p.z), pale = accent.mul(0.9);
  const kimono = () => { // fine pale stripes on slate silk
    silk(b, mix(jacket, vec3(0.2, 0.22, 0.27), 0.5) as unknown as V3);
    c.mulAssign(smoothstep(0.42, 0.47, abs(fract(thread.x.mul(120)).sub(0.5))).mul(fine(0.008)).mul(0.35).add(0.95));
  };
  return { kimono, own: () => {
    If(part.equal(18), () => { // haori: indigo that pales into falling snow towards the hem
      silk(b, jacket);
      const body = step(abs(p.x), 0.245), low = smoothstep(1.12, 0.80, p.y);
      const mist = mx_noise_float(vec3(p.x.mul(9), p.y.mul(26), p.z.mul(9))).mul(0.5).add(0.5);
      c.assign(mix(c, mix(jacket, accent, 0.32), low.mul(mist).mul(0.8)));
      const at = (x: number, y: number) => vec2(p.x.sub(x), p.y.sub(y)) as unknown as V2;
      const flowers = (list: number[][]) => list.map(([x, y, r]) => snowFlower(at(x, y), r, over)).reduce((m, n) => max(m, n) as unknown as F) as unknown as F;
      const behind = flowers([[-0.135, 0.865, 0.050], [0.055, 0.845, 0.034], [0.160, 0.905, 0.042], [-0.045, 0.930, 0.026], [0.095, 0.985, 0.020], [-0.170, 0.985, 0.022]]);
      const before = flowers([[-0.135, 0.880, 0.044], [0.130, 0.855, 0.036], [0.165, 0.965, 0.026], [-0.095, 0.975, 0.020]]);
      c.assign(mix(c, pale, mix(before, behind, back).mul(body)));
      const speck = fract(sin(dot(floor(thread.mul(38)), vec2(12.99, 78.23))).mul(43758.5)), dot_ = over(speck.mul(0.0022).sub(length(fract(thread.mul(38)).sub(0.5)).div(38)) as unknown as F);
      c.assign(mix(c, pale, dot_.mul(step(0.55, speck)).mul(smoothstep(1.35, 0.95, p.y)).mul(fine(0.01))));
      for (const [x, y, size, turn] of [[0.045, 1.095, 0.105, 1], [-0.105, 1.170, 0.075, 1]]) {
        const [white, black, red] = crane(vec2(p.x.sub(x).mul(turn), p.y.sub(y)) as unknown as V2, size, over), on = back.mul(body);
        c.assign(mix(mix(mix(c, pale, white.mul(on)), vec3(0.03, 0.035, 0.05), black.mul(on)), vec3(0.6, 0.05, 0.03), red.mul(on)));
      }
      const crest = at(0, 1.385), ring = over(float(0.0016).sub(abs(length(crest).sub(0.0235))) as unknown as F); // our own: a snow flower in a ring
      c.assign(mix(c, vec3(0.8), max(ring, snowFlower(crest, 0.018, over)).mul(back)));
      sheen.assign(c.mul(0.25).add(0.015));
    }).ElseIf(part.equal(19), () => { // hakama: stiff striped silk
      silk(b, trousers);
      const s = fract(thread.x.mul(46)), wide = smoothstep(0.30, 0.34, s).mul(smoothstep(0.62, 0.58, s)), hair = smoothstep(0.80, 0.82, s).mul(smoothstep(0.88, 0.86, s));
      c.assign(mix(c, mix(trousers, accent, 0.5), wide.mul(0.45).add(hair).mul(fine(0.02)).mul(0.6)));
      rough.assign(0.78);
    }).ElseIf(part.equal(20), () => { // lining: vermilion with rows of pale waves
      const g = vec2(p.x.add(p.z.mul(0.7)), p.y).mul(24).toVar(), row = floor(g.y.mul(2)), cell = vec2(fract(g.x.add(row.mul(0.5))).sub(0.5), fract(g.y.mul(2)).mul(0.5));
      const r = length(cell), rings = smoothstep(0.7, 0.9, abs(sin(r.mul(Math.PI * 6))));
      c.assign(mix(vec3(0.62, 0.075, 0.035), vec3(0.85, 0.62, 0.34), rings.mul(step(r, 0.5)).mul(0.75).mul(fine(0.02)))); rough.assign(0.45); sheen.assign(c.mul(0.6));
    }).ElseIf(part.equal(21), kimono)
      .ElseIf(part.equal(22), () => { silk(b, vec3(0.78, 0.78, 0.76) as unknown as V3); })
      .ElseIf(part.equal(23), () => { // stiff woven sash
        const rib = sin(p.y.mul(2400)).mul(fine(0.003)), motif = smoothstep(0.30, 0.24, max(abs(fract(p.x.add(p.z.mul(0.6)).mul(28)).sub(0.5)), abs(p.y.sub(1.07).mul(28))));
        c.assign(mix(vec3(0.5, 0.42, 0.26), vec3(0.75, 0.7, 0.56), motif).mul(rib.mul(0.12).add(1))); h.addAssign(rib.mul(0.0002)); rough.assign(0.6); sheen.assign(c.mul(0.3));
      }).ElseIf(part.equal(24), () => braid(b, vec3(0.8, 0.79, 0.75) as unknown as V3));
  } };
};

/** Yuki's robe, cut like the haori: thick white wool, blue piping at every edge, blue snow crystals. */
const yuki = (b: Brush) => {
  const { p, part, c, over, rough, sheen, h, thread, wear, fine, jacket, accent, trousers } = b;
  const wool = (dye: V3) => {
    const weave = sin(thread.x.mul(2300)).mul(sin(thread.y.mul(2300))).mul(fine(0.0028)), nap = mx_noise_float(p.mul(420)).mul(fine(0.005));
    c.assign(dye.mul(weave.mul(0.07).add(nap.mul(0.07)).add(wear.mul(0.05)).add(1))); h.addAssign(weave.mul(0.0001).add(nap.mul(0.0001))); rough.assign(0.92); sheen.assign(dye.mul(0.16));
  };
  return { under: () => wool(jacket.mul(0.92) as unknown as V3), own: () => {
    If(part.equal(18), () => {
      wool(jacket);
      const ax = abs(p.x), at = (x: number, y: number) => vec2(ax.sub(x), p.y.sub(y)) as unknown as V2, body = step(ax, 0.245), back = step(0.034, p.z);
      const flowers = (list: number[][]) => list.map(([x, y, r]) => snowFlower(at(x, y), r * 1.3, over, false)).reduce((m, n) => max(m, n) as unknown as F) as unknown as F;
      const crystals = mix(flowers([[0.13, 1.33, 0.03], [0.105, 1.27, 0.015], [0.135, 0.9, 0.034], [0.095, 0.955, 0.016]]), flowers([[0.135, 0.89, 0.042], [0.07, 0.93, 0.02], [0.165, 0.985, 0.018], [0, 0.875, 0.026]]), back).mul(body);
      const along = ax.sub(0.425).mul(0.31).add(p.y.sub(1.045).mul(-0.662)).add(p.z.add(0.25).mul(-0.681)).toVar(), sleeve = smoothstep(0.24, 0.26, ax); // down the forearm, 0 at the wrist
      const piping = (d: Node<'float'>, w: number) => over(float(w).sub(abs(d)) as unknown as F);
      const trim = max(max(piping(along.add(0.05), 0.0055), piping(along.add(0.25), 0.004)).mul(sleeve), piping(p.y.sub(0.825), 0.006).mul(body));
      const arm = snowFlower(vec2(along.add(0.15), p.z.add(p.y.mul(0.6)).sub(0.56)) as unknown as V2, 0.04, over, false).mul(sleeve);
      c.assign(mix(c, accent, max(trim, max(crystals, arm))));
    }).ElseIf(part.equal(19), () => { // pleated trousers, blue as evening snow
      wool(trousers); c.mulAssign(smoothstep(0.3, 0.5, abs(fract(thread.x.mul(26)).sub(0.5))).mul(0.18).add(0.88));
    }).ElseIf(part.equal(20), () => wool(mix(accent, jacket, 0.45) as unknown as V3))
      .ElseIf(part.equal(21), () => wool(jacket))
      .ElseIf(part.equal(22), () => wool(accent))
      .ElseIf(part.equal(23), () => { wool(accent.mul(0.8) as unknown as V3); c.assign(mix(c, jacket, over(float(0.003).sub(abs(p.y.sub(1.07))) as unknown as F))); })
      .ElseIf(part.equal(24), () => braid(b, vec3(0.56, 0.03, 0.045) as unknown as V3));
  } };
};

/** A wanderer's travelling clothes, cut like the haori: indigo cotton washed pale at the folds and hems, striped hakama. */
const drifter = (b: Brush) => {
  const { p, part, c, rough, sheen, h, thread, wear, fine, jacket, trousers } = b;
  const cotton = (dye: V3, worn: F) => {
    const weave = sin(thread.x.mul(2600)).mul(sin(thread.y.mul(2600))).mul(fine(0.0025)), slub = mx_noise_float(vec3(thread.x.mul(40), thread.y.mul(700), 1)).mul(fine(0.004));
    c.assign(mix(dye, vec3(0.3, 0.33, 0.38), worn.mul(0.45)).mul(weave.mul(0.1).add(slub.mul(0.16)).add(wear.mul(0.22)).add(1))); h.addAssign(weave.mul(0.0001).add(slub.mul(0.0001))); rough.assign(0.93); sheen.assign(dye.mul(0.1));
  };
  const old = smoothstep(0.1, 0.75, mx_noise_float(p.mul(7)).add(smoothstep(1.0, 0.78, p.y).mul(0.55))) as unknown as F, none = float(0) as unknown as F;
  return { under: () => cotton(vec3(0.13, 0.14, 0.17) as unknown as V3, none), own: () => {
    If(part.equal(18), () => cotton(jacket, old))
      .ElseIf(part.equal(19), () => { // pale stripes, a wide one and a fine one in turn, and mud from the road at the foot
        const s = fract(thread.x.mul(40)), stripe = smoothstep(0.2, 0.24, s).mul(smoothstep(0.44, 0.4, s)).add(smoothstep(0.7, 0.72, s).mul(smoothstep(0.78, 0.76, s)));
        cotton(mix(trousers.mul(0.42), trousers.mul(1.25), stripe.mul(fine(0.025))) as unknown as V3, none);
        c.assign(mix(c, vec3(0.13, 0.1, 0.07), smoothstep(0.5, 0.22, p.y.add(mx_noise_float(p.mul(14)).mul(0.1))).mul(0.55)));
      }).ElseIf(part.equal(20), () => cotton(vec3(0.035, 0.04, 0.055) as unknown as V3, none))
      .ElseIf(part.equal(21), () => cotton(vec3(0.13, 0.14, 0.17) as unknown as V3, none))
      .ElseIf(part.equal(22), () => cotton(vec3(0.42, 0.4, 0.35) as unknown as V3, none))
      .ElseIf(part.equal(23), () => cotton(vec3(0.05, 0.075, 0.06) as unknown as V3, none))
      .ElseIf(part.equal(24), () => braid(b, vec3(0.45, 0.42, 0.34) as unknown as V3));
  } };
};

const gakuran = (b: Brush) => {
  const { p, part, c, rough, metal, coat, sheen, h, wear, over, fine, thread, jacket, accent, trousers } = b;
  /** Milled wool: matt, a faint twill, lint that catches the light at the edges. */
  const wool = (dye: V3) => {
    const twill = sin(thread.x.add(thread.y).mul(3000)).mul(fine(0.0021)), felt = mx_noise_float(p.mul(620)).mul(fine(0.003));
    c.assign(dye.mul(twill.mul(0.1).add(felt.mul(0.18)).add(wear.mul(0.12)).add(1)));
    h.addAssign(twill.mul(0.00006).add(felt.mul(0.00008))); rough.assign(0.9); sheen.assign(dye.mul(0.8).add(0.012));
  };
  const stitch = (d: F, on: Node<'float'>) => { const k = smoothstep(0.0022, 0.0006, abs(d)).mul(on); c.mulAssign(k.mul(0.6).oneMinus()); h.subAssign(k.mul(0.0008)); };
  return { trousers: () => { // pressed, with a crease down the front
    wool(trousers);
    stitch(abs(p.x).sub(0.125) as unknown as F, step(p.z, -0.02).mul(smoothstep(0.94, 0.86, p.y)));
  }, jacket: () => {
    wool(jacket);
    const front = step(p.z, 0).mul(step(abs(p.x), 0.2));
    stitch(p.x.sub(0.021) as unknown as F, front); // the wearer's left side closes over the right
    const flap = max(abs(abs(p.x).sub(0.105)).sub(0.048), abs(p.y.sub(0.985)).sub(0.02)) as unknown as F, welt = max(abs(p.x.add(0.088)).sub(0.042), abs(p.y.sub(1.315).sub(p.x.add(0.088).mul(0.12))).sub(0.009)) as unknown as F;
    for (const edge of [flap, welt]) { stitch(edge, front); c.mulAssign(over(edge.negate() as unknown as F).mul(front).mul(0.25).add(1)); }
    stitch(p.x as unknown as F, step(0.03, p.z)); // centre back
  }, own: () => {
    If(part.equal(18), () => wool(jacket))
      .ElseIf(part.equal(19), () => { c.assign(vec3(0.82)); rough.assign(0.35); coat.assign(0.4); }) // white celluloid inside the collar
      .ElseIf(part.equal(20), () => { c.assign(mix(vec3(0.95, 0.68, 0.26), accent, 0.25)); metal.assign(1); rough.assign(wear.mul(0.08).add(0.2)); coat.assign(0.4); });
  } };
};

/** Paint of each costume for its own part numbers, 18 and up, as given out in tools/blender/skier_<name>.py, and for the skier's jacket and trousers where they show as something else. */
export const COSTUMES: Record<string, Coat> = {
  santa: { own: santa }, reindeer: { own: reindeer },
  samurai: { hard: true, own: (b) => samurai(b).own(), jacket: (b) => samurai(b).robe(), trousers: (b) => samurai(b).robe() },
  haori: { own: (b) => haori(b).own(), jacket: (b) => haori(b).kimono() },
  drifter: { own: (b) => drifter(b).own(), jacket: (b) => drifter(b).under() },
  yuki: { own: (b) => yuki(b).own(), jacket: (b) => yuki(b).under() },
  gakuran: { own: (b) => gakuran(b).own(), jacket: (b) => gakuran(b).jacket(), trousers: (b) => gakuran(b).trousers() },
  ...AINU,
};
