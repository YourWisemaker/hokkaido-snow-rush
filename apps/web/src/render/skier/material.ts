import * as THREE from 'three';
import { LAMP } from './mecha';
import { LONG, RIBBON } from './woman';
import { floor,
  Fn, If, Loop, abs, atan, attribute, cameraPosition, cross, dFdx, dFdy, diffuseColor, dot, float, fract, fwidth, int, length, max, min, mix, modelPosition, mx_noise_float, normalLocal, normalView,
  normalWorld, normalize, positionLocal, positionPrevious, positionView, positionWorld, property, reflect, round, sin, smoothstep, step, texture, uniform,
  uniformArray, uv, varying, vec2, vec3, vec4, TBNViewMatrix,
} from 'three/tsl';
import { MeshPhysicalNodeMaterial, type Node, type NodeBuilder } from 'three/webgpu';
import { PRINTS } from '../../config/prints';
import type { Atmosphere, GearLook } from '../../contracts';
import { clothMap, FOLDS, PIVOT, SHADE } from './model';
import { Hair, LENGTHS, LINKS } from './hair';
import { CLIP, LOCKS } from './yukihair';
import { COSTUMES } from './costumes';
import { lettering, paintGear, type GearCanvas } from './gearpaint';
import { PATTERNS, WHOLE } from './patterns';
import { plainColours } from './plain';
import { loadPrint } from './print';

type F = Node<'float'>;
type V2 = Node<'vec2'>;
type V3 = Node<'vec3'>;
export type Outfit = GearLook;
/** Limbs as capsules in figure space, for the shadow the body throws on itself. `w` of the first end is the radius. */
export const CAPSULES = 10;

const v3 = (a: readonly number[]) => new THREE.Vector3(a[0], a[1], a[2]);
const at = (n: string) => { const p = v3(PIVOT[n]); return vec3(p.x, p.y, p.z); };
const along = (a: string, b: string) => { const d = v3(PIVOT[b]).sub(v3(PIVOT[a])).normalize(); return vec3(d.x, d.y, d.z); };

// What the paint pass works out for the lighting: written once in colorNode, read by the other slots.
const kRough = property('float', 'skRough'), kMetal = property('float', 'skMetal'), kSheen = property('vec3', 'skSheen'), kCoat = property('float', 'skCoat');
const kBump = property('float', 'skBump'), kGlow = property('vec3', 'skGlow'), kSnow = property('float', 'skSnow');

export interface SkierUniforms {
  legs: THREE.Vector4; arms: THREE.Vector4; // flex: hip L R, knee L R / elbow L R, waist
  wind: { value: number }; clock: { value: number };
  dust: THREE.Vector2; // snow on the figure: from below, all over
  capA: THREE.Vector4[]; capB: THREE.Vector4[];
  folds: THREE.DataTexture; shade: THREE.DataTexture; // of the costume, filled when it loads
}

class SkierMaterial extends MeshPhysicalNodeMaterial {
  shift: V3 | null = null;
  turn: V3 | null = null; // the normal that goes with it
  /** Cloth moves in the bind pose, before the bones, and by the same amount last frame, so motion vectors stay true. */
  override setupPosition(builder: NodeBuilder) {
    if (this.shift) { positionLocal.addAssign(this.shift); positionPrevious.addAssign(this.shift); }
    if (this.turn) normalLocal.assign(this.turn);
    return super.setupPosition(builder);
  }
}

/** plain: flat colours and nothing else, for the lowest quality. */
export function createSkierMaterial(look: Outfit, a: Atmosphere, hair?: Hair, plain = false): { mat: THREE.Material; set: SkierUniforms } {
  const color = (c: string) => uniform(new THREE.Color(c)) as unknown as V3;
  // Dyed cloth never reaches the purity of a screen colour, and white cloth stays a little darker than snow.
  const dyed = (c: string) => { const k = new THREE.Color(c), l = k.r * 0.21 + k.g * 0.72 + k.b * 0.07; return uniform(k.lerp(new THREE.Color(l, l, l), 0.07).multiplyScalar(0.8)) as unknown as V3; };
  const jacket = dyed(look.jacket), accent = dyed(look.jacketAccent), trousers = dyed(look.pants), knit = dyed(look.hat);
  const print = look.pattern && PATTERNS[look.pattern], light = color(look.jacketAccent);
  const url = look.pattern && PRINTS[look.pattern], picture = url ? loadPrint(url) : undefined;
  const tint = color(look.goggles), top = color(look.skis), topAccent = color(look.skisAccent);
  const legs = uniform(new THREE.Vector4()), arms = uniform(new THREE.Vector4()), wind = uniform(0), clock = uniform(0), dust = uniform(new THREE.Vector2());
  const capA = Array.from({ length: CAPSULES }, () => new THREE.Vector4(0, 0, 0, 0.01)), capB = Array.from({ length: CAPSULES }, () => new THREE.Vector4());
  const nCapA = uniformArray(capA, 'vec4'), nCapB = uniformArray(capB, 'vec4');

  const costume = look.costume && COSTUMES[look.costume], costumeFolds = costume ? clothMap(128) : FOLDS, costumeShade = costume ? clothMap(255) : SHADE;

  // ---------- vertex ----------
  const bind = attribute('position', 'vec3') as unknown as V3, meta = attribute('aMeta', 'vec4') as unknown as Node<'vec4'>;
  const right = smoothstep(-0.03, 0.03, bind.x), ax = abs(bind.x);
  const isWorn = (id: F) => step(17.5, id).mul(step(id, 39.5)); // the costume's own parts
  const worn = isWorn(meta.x.mul(255) as unknown as F);
  const isJacket = max(step(meta.x.mul(255), 0.5), worn), sleeve = isJacket.mul(smoothstep(0.17, 0.23, ax)).mul(max(step(1.0, bind.y), step(0.3, ax))); // a wide sleeve hangs below the waist
  const hip = mix(legs.x, legs.y, right), knee = mix(legs.z, legs.w, right), elbow = mix(arms.x, arms.y, right);
  // By place alone, never by garment: jacket and trousers must bend together where they touch.
  const body = mix(mix(knee, hip, smoothstep(0.66, 0.78, bind.y)), arms.z, smoothstep(1.0, 1.12, bind.y));
  const bend = mix(body, elbow, sleeve).clamp(0, 1);
  // Free cloth: the jacket's lower edge, sleeves, and trousers from the knee down.
  const loose = mix(smoothstep(0.8, 0.35, bind.y).mul(0.85), mix(smoothstep(1.2, 0.92, bind.y).mul(0.75).add(0.1), float(0.75), sleeve), isJacket).mul(max(meta.w, worn.mul(step(bind.y, 1.45))));
  const ripple = sin(bind.y.mul(46).add(bind.x.mul(21)).sub(clock.mul(31))).mul(sin(bind.z.mul(27).add(bind.y.mul(13)).add(clock.mul(17))))
    .add(sin(bind.y.mul(19).sub(clock.mul(12)).add(bind.z.mul(9))).mul(0.7)).add(1.7).mul(wind).mul(costume?.hard ? 0 : loose).toVar(); // only ever outwards, away from the layer below

  const vBind = varying(bind) as V3, vMeta = varying(meta) as Node<'vec4'>, vBend = varying(bend) as F, vRipple = varying(ripple) as F;

  const mat = new SkierMaterial();
  if (picture) mat.addEventListener('dispose', picture.free);
  mat.shift = (attribute('aTuck', 'vec3') as unknown as V3).mul(bend).add(normalLocal.mul(ripple)) as unknown as V3;

  if (hair) { // each lock follows its chain, on a smooth curve through the knots
    const moved = uniformArray(hair.moved, 'vec3'), lengths = uniformArray(LENGTHS, 'float'), id = meta.x.mul(255), mine = step(LOCKS - 0.5, id).mul(step(id, CLIP + 0.5)).add(step(abs(id.sub(LONG)), 0.5)).add(step(abs(id.sub(RIBBON)), 0.5)).add(step(abs(id.sub(LAMP)), 0.5)), place = uv(), own = place.y;
    const chain = floor(place.x).toVar(), down = fract(place.x).mul(LINKS).toVar(), i = floor(down).toVar(), f = down.sub(i).toVar(), knot = (n: number) => moved.element(int(chain.mul(LINKS + 1).add(i.add(n).clamp(0, LINKS)))) as unknown as V3;
    const [k0, k1, k2, k3] = [-1, 0, 1, 2].map((n) => knot(n).toVar()), slack = own.sub(0.5).mul(0.24).add(1); // no two locks trail alike
    const c1 = k2.sub(k0).mul(0.5), c2 = k0.sub(k1.mul(2.5)).add(k2.mul(2)).sub(k3.mul(0.5)), c3 = k1.sub(k2).mul(1.5).add(k3.sub(k0).mul(0.5));
    const at = k1.add(c1.mul(f)).add(c2.mul(f).mul(f)).add(c3.mul(f).mul(f).mul(f)), slope = c1.add(c2.mul(f).mul(2)).add(c3.mul(f).mul(f).mul(3)).mul(LINKS).div(lengths.element(int(chain)) as unknown as F);
    const flutter = sin(clock.mul(Math.PI * 4).add(own.mul(40)).sub(down.mul(1.6))).mul(down).mul(wind).mul(0.9), way = slope.mul(slack).add(vec3(0, -1, 0)).normalize().toVar();
    mat.shift = (mat.shift as V3).add(at.mul(slack).add(vec3(own.sub(0.5).mul(down).mul(wind).mul(2.4), flutter, 0)).mul(mine)) as unknown as V3;
    // The shortest turn from straight down to the way the lock runs now.
    const n = normalLocal, axis = cross(vec3(0, -1, 0), way), level = way.y.negate();
    mat.turn = mix(n, n.mul(level).add(cross(axis, n)).add(axis.mul(dot(axis, n)).div(level.add(1).max(0.05))), mine).normalize() as unknown as V3;
  }

  const set: SkierUniforms = { legs: legs.value, arms: arms.value, wind, clock, dust: dust.value, capA, capB, folds: costumeFolds, shade: costumeShade };
  if (plain) {
    const colours = uniformArray(plainColours(look), 'vec3');
    mat.colorNode = vec4(varying(colours.element(int(round(meta.x.mul(255))))) as unknown as V3, 1) as unknown as Node<'vec4'>;
    mat.roughnessNode = float(0.8);
    return { mat, set };
  }

  // ---------- paint ----------
  const cloth = vMeta.w, added = isWorn(vMeta.x.mul(255) as unknown as F);
  const map = (base: THREE.Texture, extra: THREE.Texture) => (costume ? mix(texture(base, uv()), texture(extra, uv()), added) : texture(base, uv()));
  const folds = map(FOLDS, costumeFolds), shade = map(SHADE, costumeShade);
  const tuck = vBend.clamp(0, 1);
  const vertexAo = mix(vMeta.y, vMeta.z, tuck);
  // Low on the back a full tuck gathers small deep folds. Half bent they are not there yet, so neither their shade nor their relief may stand out.
  const lowBack = smoothstep(1.2, 1.08, vBind.y).mul(smoothstep(-0.02, 0.06, vBind.z)).mul(step(vMeta.x, 0.002)).mul(cloth);
  const open = mix(mix(vertexAo, min(mix(shade.x, shade.y, tuck), vertexAo.add(0.25)), cloth), float(1), lowBack.mul(0.8));

  const paint = Fn(() => {
    const p = vBind.toVar(), q = vec3(abs(p.x), p.y, p.z).toVar(), part = int(round(vMeta.x.mul(255))).toVar();
    const px = max(length(fwidth(vBind)).mul(0.6), 1e-5).toVar(); // size of a pixel on the figure
    const thread = uv().mul(1.8).toVar(); // metres of cloth
    const over = (d: F) => smoothstep(px.negate(), px, d), band = (d: F, w: number) => over(float(w).sub(abs(d)));
    const fine = (size: number) => smoothstep(size * 0.55, size * 0.2, px); // 1 while a pattern of this size can be resolved
    const c = vec3(0.5).toVar(), rough = float(0.7).toVar(), metal = float(0).toVar(), sheen = vec3(0).toVar(), coat = float(0).toVar(), h = float(0).toVar(), glow = vec3(0).toVar();
    const dark = vec3(0.018, 0.02, 0.026), white = vec3(0.8);
    const weave = sin(thread.x.mul(5200)).mul(sin(thread.y.mul(5200))).mul(fine(0.0012)); // plain weave
    const wear = mx_noise_float(p.mul(9)).mul(0.5).add(mx_noise_float(p.mul(31)).mul(0.25)).toVar();
    /** Metres along the cloth: round the body and up it, or round the sleeve and along it. The seams between the two are real seams. */
    const flat = (sleeve: F, s1: F, s2: F) => {
      const round = (a: string, b: string) => { const d = v3(PIVOT[b]).sub(v3(PIVOT[a])).normalize(), e = new THREE.Vector3(0, 0, 1).cross(d).normalize(), f = d.clone().cross(e), o = q.sub(at(a)); return atan(dot(o, vec3(f.x, f.y, f.z)), dot(o, vec3(e.x, e.y, e.z))); };
      const arm = vec2(mix(round('shoulderR', 'elbowR'), round('elbowR', 'handR'), smoothstep(-0.03, 0.03, s2)).mul(0.07), mix(s1.negate(), s2.negate().sub(v3(PIVOT.elbowR).distanceTo(v3(PIVOT.shoulderR))), step(0, s2)));
      return mix(vec2(atan(p.x.div(0.185), abs(p.z.sub(0.035)).div(0.125)).mul(0.185), p.y), arm, step(0.5, sleeve)).toVar() as unknown as V2;
    };
    const seam = (d: F) => { h.subAssign(smoothstep(0.004, 0, abs(d)).mul(0.0009)); return smoothstep(0.0035, 0, abs(d)).mul(0.35); };

    const brush = () => ({ p, part, px, thread, wear, fine, over, open: open as unknown as F, jacket, accent, trousers, c, rough, metal, sheen, coat, h });

    If(part.equal(0), () => { // shell jacket: coated nylon
      if (costume?.jacket) { costume.jacket(brush()); return; }
      const s1 = dot(q.sub(at('shoulderR')), along('shoulderR', 'elbowR')), s2 = dot(q.sub(at('elbowR')), along('elbowR', 'handR'));
      const sl = over(q.x.sub(0.182).sub(max(float(1.38).sub(q.y), 0).mul(0.16)));
      const back = step(0.03, p.z);
      const yoke = p.y.sub(mix(q.x.mul(0.36).add(1.31), q.x.mul(0.22).add(1.325), back));
      c.assign(jacket);
      const night = smoothstep(0.35, 0.1, dot((a.uSkyZenith as unknown as V3).add(a.uSkyHorizon as unknown as V3), vec3(0.33))) as unknown as F;
      const spread = print && flat(sl as unknown as F, s1 as unknown as F, s2 as unknown as F);
      const made = print?.({ p, flat: spread!, art: picture?.paint(p, spread!, px, sl as unknown as F, jacket) ?? jacket, px, clock: clock as unknown as F, night, jacket, accent, trousers, light, atmos: a });
      if (made) c.assign(made.c);
      c.assign(mix(c, made ? trousers : jacket.mul(0.45), over(float(0.034).sub(abs(p.z.sub(0.035)))).mul(sl.oneMinus()).mul(over(float(1.33).sub(p.y))).mul(over(q.x.sub(0.1))))); // side panel
      if (!made) {
        c.assign(mix(c, accent, over(yoke).mul(over(float(0.13).sub(s1)))));
        c.assign(mix(c, accent, sl.mul(over(float(0.03).sub(abs(s2.sub(0.1)))))));
      }
      c.assign(mix(c, dark, sl.mul(over(s2.sub(0.176)))));
      let line: F = (picture ? float(0) : seam(yoke).mul(over(float(0.14).sub(s1)))) as unknown as F; // a picture is printed on one uncut piece
      line = max(line, seam(s1.sub(0.13)).mul(sl.add(0.3).min(1)), seam(s2.sub(0.13)).mul(sl), seam(s2.sub(0.07)).mul(sl)) as unknown as F;
      if (!picture) line = max(line, seam(p.x).mul(back).mul(over(float(1.31).sub(p.y)))) as unknown as F;
      const front = step(p.z, 0);
      const zip = front.mul(sl.oneMinus());
      c.assign(mix(c, dark, zip.mul(over(float(0.012).sub(q.x)))));
      const teeth = sin(p.y.mul(1600)).mul(fine(0.004));
      c.assign(mix(c, vec3(0.32).add(teeth.mul(0.1)), zip.mul(over(float(0.0035).sub(q.x)))));
      metal.assign(zip.mul(over(float(0.0035).sub(q.x))).mul(0.8));
      // Hand pockets, a chest pocket and their zips.
      const slant = q.x.sub(0.105).sub(p.y.sub(1.04).mul(0.45)), pocket = front.mul(over(float(0.07).sub(abs(p.y.sub(1.04)))));
      c.assign(mix(c, jacket.mul(0.5), pocket.mul(over(float(0.008).sub(abs(slant))))));
      c.assign(mix(c, dark, pocket.mul(over(float(0.0025).sub(abs(slant))))));
      const chest = front.mul(over(float(0.045).sub(abs(p.x.add(0.085)))));
      c.assign(mix(c, dark, chest.mul(over(float(0.003).sub(abs(p.y.sub(1.29)))))));
      // Small mountain mark on the back and the left chest.
      const m1 = p.xy.sub(vec2(0, 1.275)).div(0.034), m2 = p.xy.sub(vec2(0.085, 1.345)).div(0.017);
      const b = mix(m2, m1, back).toVar();
      const peak = over(float(0.55).sub(max(abs(b.x).sub(0.12), 0).mul(1.15)).sub(b.y).mul(0.03)).mul(over(b.y.add(0.55).mul(0.03)));
      const cut = over(abs(b.y.add(0.12).sub(abs(fract(b.x.mul(2)).sub(0.5)).mul(0.35))).sub(0.07).mul(0.03));
      if (!made) c.assign(mix(c, white, peak.mul(cut).mul(step(0.9, p.y))));
      c.assign(mix(c, jacket.mul(0.4), over(float(0.018).sub(p.y.sub(0.885).sub(p.z.sub(0.05).mul(-0.22)))).mul(sl.oneMinus()).mul(step(p.y, 1)))); // bound hem
      c.mulAssign(float(1).sub(line));
      const rip = max(smoothstep(0.92, 1, abs(sin(thread.x.mul(520)))), smoothstep(0.92, 1, abs(sin(thread.y.mul(520))))).mul(fine(0.006));
      c.mulAssign(weave.mul(0.1).add(rip.mul(0.07)).add(wear.mul(0.1)).add(1));
      h.addAssign(rip.mul(0.00012).add(weave.mul(0.00008)));
      rough.assign(float(0.76).add(wear.mul(0.1)));
      sheen.assign(c.mul(0.12).add(0.01));
      if (made?.rough) rough.assign(made.rough);
      if (made?.metal) { metal.assign(max(metal, made.metal)); sheen.mulAssign(made.metal.oneMinus()); }
      if (made?.h) h.addAssign(made.h);
      if (made?.glow) glow.assign(made.glow.mul(open.mul(0.6).add(0.4)).mul(over(float(0.176).sub(s2)))); // not on the dark cuff
    }).ElseIf(part.equal(1), () => { // trousers: matte twill
      if (costume?.trousers) { costume.trousers(brush()); return; }
      const night = smoothstep(0.35, 0.1, dot((a.uSkyZenith as unknown as V3).add(a.uSkyHorizon as unknown as V3), vec3(0.33))) as unknown as F;
      const legs = look.pattern && WHOLE.includes(look.pattern) ? print!({ p, flat: vec2(thread.x, p.y) as unknown as V2, art: trousers, px, clock: clock as unknown as F, night, jacket: trousers, accent, trousers, light, atmos: a, legs: true }) : null;
      c.assign(legs?.c ?? trousers);
      const outer = smoothstep(0, 0.02, q.x.sub(0.115)), front = step(p.z, -0.03), back = step(0.06, p.z);
      const sideSeam = p.z.sub(mix(float(-0.03), float(0.055), smoothstep(0.55, 0.97, p.y)).add(smoothstep(0.55, 0.15, p.y).mul(0.07)));
      let line: F = seam(sideSeam).mul(outer) as unknown as F;
      const knee = abs(p.y.sub(0.565)).sub(0.1);
      const panel = front.mul(over(knee.negate())).mul(over(float(0.06).sub(abs(q.x.sub(0.13)))));
      c.assign(mix(c, c.mul(0.62), panel));
      line = max(line, seam(knee).mul(front), seam(p.x).mul(smoothstep(0.8, 0.84, p.y))) as unknown as F;
      // Seat yoke and back pockets with flaps.
      line = max(line, seam(p.y.sub(1.0).add(q.x.mul(0.12))).mul(back)) as unknown as F;
      const pk = max(abs(q.x.sub(0.085)).sub(0.045), abs(p.y.sub(0.925).add(q.x.sub(0.085).mul(0.15))).sub(0.012)).toVar();
      c.assign(mix(c, c.mul(0.7), back.mul(over(pk.negate()))));
      line = max(line, smoothstep(0.004, 0, abs(pk)).mul(back).mul(0.4)) as unknown as F;
      // Thigh vent zip and cuff guard.
      const vent = outer.mul(over(float(0.1).sub(abs(p.y.sub(0.8)))));
      c.assign(mix(c, dark, vent.mul(over(float(0.003).sub(abs(sideSeam.add(0.022)))))));
      c.assign(mix(c, dark, over(float(0.225).sub(p.y).sub(q.x.sub(0.1).max(0).mul(1.2)))));
      c.mulAssign(float(1).sub(line));
      const twill = sin(thread.x.add(thread.y).mul(3600)).mul(fine(0.0018));
      c.mulAssign(twill.mul(0.12).add(wear.mul(0.16)).add(1));
      h.addAssign(twill.mul(0.0001));
      rough.assign(0.86); sheen.assign(c.mul(0.35).add(0.015));
      if (legs) { rough.assign(legs.rough!); sheen.assign(c.mul(0.1)); glow.assign(legs.glow!.mul(open.mul(0.6).add(0.4)).mul(over(p.y.sub(0.24)))); if (legs.metal) metal.assign(legs.metal); if (legs.h) h.addAssign(legs.h); }
    }).ElseIf(part.equal(2), () => { // boot shell
      const shell = vec3(0.62, 0.64, 0.67), low = p.y.sub(0.088).add(p.z.sub(0.04).mul(0.02));
      c.assign(mix(dark, shell, over(low)));
      c.assign(mix(c, topAccent.mul(0.8), over(float(0.016).sub(abs(p.y.sub(0.2).sub(p.z.sub(0.04).mul(0.45))))).mul(step(0.02, p.z))));
      c.assign(mix(c, dark, over(p.y.sub(0.328).add(p.z.sub(0.04).mul(0.3)))));
      c.mulAssign(wear.mul(0.12).add(1));
      rough.assign(float(0.34).add(wear.mul(0.15))); coat.assign(over(low).mul(0.6));
    }).ElseIf(part.equal(3), () => { c.assign(vec3(0.6, 0.62, 0.65)); rough.assign(0.32); metal.assign(1); }) // steel
      .ElseIf(part.equal(4), () => { // gloves: leather palm, softshell back
        const k = q.sub(at('handR')), f = dot(k, along('elbowR', 'handR')), grain = mx_noise_float(p.mul(420)).mul(fine(0.004));
        c.assign(vec3(0.028, 0.029, 0.033));
        c.assign(mix(c, vec3(0.2, 0.2, 0.21), over(float(0.0025).sub(abs(f.add(0.081)))))); // piping
        c.assign(mix(c, accent, over(float(0.0085).sub(abs(f.add(0.07))))));
        const stitch = smoothstep(0.0016, 0.0008, abs(f.add(0.04))).mul(step(0, sin(p.y.add(p.z).mul(1500)))).mul(fine(0.004));
        c.assign(mix(c, vec3(0.4), stitch));
        h.addAssign(grain.mul(0.0002)); rough.assign(float(0.52).add(grain.mul(0.1))); sheen.assign(vec3(0.03));
      }).ElseIf(part.equal(5), () => { // skin
        const f = p.sub(at('head')).toVar();
        const flush = smoothstep(0.035, 0, length(vec3(q.x.sub(0.036), f.y.add(0.026), f.z.add(0.08)))).add(smoothstep(0.02, 0, length(f.sub(vec3(0, -0.02, -0.115)))));
        c.assign(mix(vec3(0.6, 0.36, 0.25), vec3(0.62, 0.25, 0.19), flush.clamp(0, 1).mul(0.55)));
        const lip = smoothstep(1.1, 0.8, length(vec2(f.x.div(0.025), f.y.add(0.0555).div(0.012)))).mul(step(f.z, -0.08));
        c.assign(mix(c, vec3(0.46, 0.17, 0.15), lip.mul(0.75)));
        if (!look.body && !hair) c.assign(mix(c, vec3(0.3, 0.19, 0.14), smoothstep(-0.05, -0.095, f.y).mul(mx_noise_float(p.mul(700)).mul(0.4).add(0.5)).mul(0.3))); // stubble
        h.addAssign(mx_noise_float(p.mul(900)).mul(0.00006).mul(fine(0.002)));
        rough.assign(0.5); sheen.assign(vec3(0.12, 0.05, 0.03)); // stands in for light scattered under the skin
      }).ElseIf(part.equal(6), () => { // hair
        const f = p.sub(at('head')), strand = mx_noise_float(vec3(f.x.mul(420), f.y.mul(26), f.z.mul(420))).toVar();
        c.assign(vec3(0.045, 0.026, 0.017).mul(strand.mul(0.8).add(1)));
        h.addAssign(strand.mul(0.0006)); rough.assign(0.42); sheen.assign(vec3(0.05, 0.03, 0.02));
      }).ElseIf(part.equal(7).or(part.equal(8)), () => { // ribbed wool and its pom
        const f = p.sub(at('head')).sub(vec3(0, 0.04, 0.014)).toVar(), line = f.y.add(0.032).add(f.z.mul(0.3)).toVar();
        const angle = f.x.atan(f.z), rib = abs(sin(angle.mul(26))), brim = over(float(0.0505).sub(line));
        const v = abs(fract(line.mul(150).add(rib.mul(0.45))).sub(0.5)).mul(2).mul(fine(0.006)); // knitted V stitches
        c.assign(knit);
        const pale = mix(knit, vec3(0.75), 0.75);
        c.assign(mix(c, pale, over(float(0.0085).sub(abs(line.sub(0.086)))).add(over(float(0.004).sub(abs(line.sub(0.106))))).clamp(0, 1)));
        c.assign(mix(c, knit.mul(0.62), brim));
        const inPom = step(7.5, float(part)), fuzz = mx_noise_float(p.mul(520));
        c.assign(mix(c, pale.mul(0.8), inPom));
        c.mulAssign(mix(rib.mul(0.3).add(0.72).add(v.mul(0.16)), fuzz.mul(0.35).add(0.9), inPom));
        h.addAssign(mix(rib.mul(0.0022).add(v.mul(0.0005)).add(fuzz.mul(0.0003)), fuzz.mul(0.002), inPom));
        rough.assign(0.97); sheen.assign(c.mul(1.1).add(0.05));
      }).ElseIf(part.equal(9), () => { // goggle frame and strap
        const y = p.y.sub(at('head').y).sub(0.018).sub(max(p.z.add(0.02), 0).mul(0.1)), strap = step(-0.055, p.z);
        c.assign(mix(vec3(0.03), dark, strap));
        c.assign(mix(c, tint.mul(0.5), strap.mul(over(float(0.005).sub(abs(y))))));
        c.assign(mix(c, vec3(0.5), strap.mul(band(abs(y).sub(0.0135), 0.0008))));
        const elastic = sin(p.y.mul(3000)).mul(fine(0.002)).mul(strap);
        h.addAssign(elastic.mul(0.0001)); rough.assign(mix(float(0.36), float(0.85), strap));
      }).ElseIf(part.equal(10), () => { c.assign(tint.mul(tint).mul(0.5).add(tint.mul(0.28))); rough.assign(0.05); metal.assign(1); coat.assign(1); }) // mirror lens
      .ElseIf(part.equal(11), () => { // neck gaiter
        c.assign(mix(dark, jacket.mul(0.25), 0.5)); c.mulAssign(sin(p.y.mul(900)).mul(0.12).mul(fine(0.007)).add(1));
        rough.assign(0.92); sheen.assign(vec3(0.04));
      }).ElseIf(part.equal(12), () => { // top sheet
        const side = p.x.sign(), w = q.x.sub(0.13).mul(side), z = p.z;
        c.assign(top);
        const wave = w.mul(6).add(sin(z.mul(4.3).add(0.6)).mul(0.5)).add(z.mul(0.9));
        c.assign(mix(c, topAccent, over(wave.sub(0.25).mul(0.12)).mul(step(z, 0.2))));
        c.assign(mix(c, topAccent.mul(0.3), band(wave.sub(0.33), 0.03).mul(step(z, 0.2))));
        // Maker's name along the tail, five by five letters, read from the side the skier is on.
        c.assign(mix(c, mix(topAccent.mul(0.35), vec3(0.85), step(dot(top, vec3(0.33)), 0.35)), lettering('YUKI', z as unknown as F, w as unknown as F, 0.5, 0.0095, px as unknown as F)));
        c.assign(mix(c, topAccent, max(over(float(-0.67).sub(z) as unknown as F), max(band(z.add(0.645), 0.009), band(z.add(0.615), 0.004))))); // the hire shop's plain blue shovel
        const tip = z.add(0.74).div(0.05), ridge = over(float(0.6).sub(abs(w).div(0.03)).add(sin(w.mul(260)).mul(0.12)).add(tip).mul(0.02)).mul(step(tip, 0.55));
        c.assign(mix(c, vec3(0.85), ridge.mul(step(-0.7, tip))));
        c.assign(mix(c, dark, over(float(0.0075).sub(p.y)).mul(step(-0.6, z)))); // sidewall
        c.mulAssign(wear.mul(0.08).add(1));
        rough.assign(0.3); coat.assign(1);
      }).ElseIf(part.equal(13), () => { // base with steel edges
        const edge = over(abs(q.x.sub(0.13)).sub(0.0385));
        c.assign(mix(dark, vec3(0.62, 0.64, 0.66), edge)); metal.assign(edge); rough.assign(mix(float(0.5), float(0.22), edge));
      }).ElseIf(part.equal(14), () => { // binding
        c.assign(mix(vec3(0.04), topAccent.mul(0.8), over(p.y.sub(0.088)).mul(step(0.1, p.z).add(step(p.z, -0.2)).min(1))));
        rough.assign(0.42); coat.assign(0.3);
      }).ElseIf(part.equal(15), () => { // aluminium shaft with printed bands
        c.assign(vec3(0.55, 0.57, 0.6)); metal.assign(0.9); rough.assign(0.28);
        const print = over(float(0.11).sub(abs(p.y.sub(0.5))));
        c.assign(mix(c, accent, print)); metal.mulAssign(print.oneMinus());
      }).ElseIf(part.equal(17), () => { // lift pass
        const y = p.y.sub(at('pass').y).add(0.05), mark = step(abs(y.sub(0.018)), 0.012).add(step(abs(y.add(0.022)), 0.004)).add(step(abs(y.add(0.032)), 0.002)).min(1).mul(step(abs(p.z.sub(at('pass').z)), 0.021));
        c.assign(mix(vec3(0.75), vec3(0.6, 0.06, 0.04), mark)); rough.assign(0.25); coat.assign(1);
      }).ElseIf(part.greaterThanEqual(40), () => paintGear({ part, p, q, px, wear, head: at('head'), top, accent: topAccent, knit, tint, c, rough, metal, sheen, coat, h, glow, clock } as unknown as GearCanvas))
      .ElseIf(part.greaterThan(17), () => costume?.own(brush()))
      .Else(() => { c.assign(vec3(0.03)); rough.assign(0.7); }); // rubber

    // Snow: thrown up from the skis, then everywhere after a fall. It holds on faces that look up and in the folds.
    const low = smoothstep(0.75, 0.1, p.y).add(step(float(part), 1.5).mul(smoothstep(0.1, 0, abs(p.y.sub(0.87)))).mul(0.18));
    const clump = mx_noise_float(p.mul(15)).mul(0.5).add(mx_noise_float(p.mul(41)).mul(0.28)).add(mx_noise_float(p.mul(150)).mul(0.08)).add(0.5);
    const lie = normalWorld.y.mul(0.35).add(0.55);
    const amount = dust.x.mul(low).add(dust.y).mul(lie).add(open.oneMinus().mul(dust.x.add(dust.y)).mul(0.2)).clamp(0, 1);
    const snow = smoothstep(0, 0.3, amount.mul(1.25).sub(clump)).mul(step(0.001, amount)).mul(float(part).equal(10).select(float(0.25), float(1))).toVar();
    c.assign(mix(c, vec3(0.86, 0.89, 0.93), snow));
    h.addAssign(snow.mul(0.002)); rough.assign(mix(rough, float(0.8), snow)); metal.mulAssign(snow.oneMinus()); coat.mulAssign(snow.oneMinus()); sheen.mulAssign(snow.oneMinus());

    // Cloth keeps its own colour in its creases: light that bounces there has been dyed twice.
    c.mulAssign(mix(vec3(0.7), vec3(1), open.add(c.mul(0.25)).clamp(0, 1)));
    kRough.assign(rough); kMetal.assign(metal); kSheen.assign(sheen); kCoat.assign(coat); kBump.assign(h.add(vRipple.mul(0.5))); kGlow.assign(glow); kSnow.assign(snow);
    return vec4(c, 1);
  });
  mat.colorNode = paint() as unknown as Node<'vec4'>;
  mat.roughnessNode = kRough; mat.metalnessNode = kMetal;
  mat.sheenNode = kSheen; mat.sheenRoughnessNode = float(0.42);
  mat.clearcoatNode = kCoat; mat.clearcoatRoughnessNode = float(0.12);

  // ---------- normal: folds of the two bakes cross-faded by how far each joint is bent, then the fine relief ----------
  mat.normalNode = Fn(() => {
    const calm = mix(float(1.35), float(0.5), lowBack.mul(tuck));
    const xy = mix(folds.xy, folds.zw, tuck).mul(2).sub(1).mul(cloth).mul(calm).toVar() as unknown as V2;
    const n = vec3(xy, max(float(1).sub(dot(xy, xy)), 0.04).sqrt());
    const base = mix(normalView, (TBNViewMatrix as unknown as Node<'mat3'>).mul(n), cloth).normalize().toVar();
    const sx = dFdx(positionView), sy = dFdy(positionView), r1 = cross(sy, base), r2 = cross(base, sx), det = dot(sx, r1);
    const g = r1.mul(dFdx(kBump)).add(r2.mul(dFdy(kBump))).mul(det.sign());
    return normalize(base.mul(abs(det)).sub(g));
  })() as unknown as V3;

  // ---------- light ----------
  mat.aoNode = open.pow(1.25).mul(0.94).add(0.06) as unknown as F;
  /** How much of the sun gets past the rider's own arms, legs and head. */
  const selfShadow = Fn(() => {
    const o = positionWorld.sub(modelPosition).add(a.uSunDir.mul(0.03)).toVar(), d = a.uSunDir, lit = float(1).toVar();
    Loop(CAPSULES, ({ i }: { i: Node<'int'> }) => {
      const e = nCapA.element(i) as unknown as Node<'vec4'>, f = nCapB.element(i) as unknown as Node<'vec4'>;
      const ab = f.xyz.sub(e.xyz), ao = o.sub(e.xyz), bd = dot(ab, d), bb = dot(ab, ab), k = bb.sub(bd.mul(bd)).max(1e-5);
      const s = dot(ao, ab).sub(dot(ao, d).mul(bd)).div(k).clamp(0, 1), t = ab.mul(s).sub(ao).dot(d).max(0).toVar();
      const gap = length(o.add(d.mul(t)).sub(e.xyz).sub(ab.mul(s))).sub(e.w);
      const soft = t.mul(0.05).add(0.012); // penumbra widens with distance
      lit.mulAssign(mix(float(1), smoothstep(soft.negate(), soft, gap), smoothstep(0.01, 0.05, t)));
    });
    return lit;
  });
  const own = selfShadow().toVar();
  mat.receivedShadowNode = ((s: V3) => s.mul(own)) as unknown as typeof mat.receivedShadowNode;

  // Reflections of a world we can write down: sky above, treeline, lit snow below, glare round the sun.
  mat.emissiveNode = Fn(() => {
    const V = normalize(cameraPosition.sub(positionWorld)), N = normalWorld, r = reflect(V.negate(), N).toVar(), nv = dot(N, V).clamp(0, 1), edge = float(1).sub(nv).pow(5);
    const env = (rough: F) => {
      const w = rough.mul(0.7).add(0.02), sky = mix(a.uSkyHorizon, a.uSkyZenith, smoothstep(0, rough.mul(0.5).add(0.6), r.y));
      const snow = mix(a.uShadowTint, a.uSunColor, 0.45).mul(0.75);
      const trees = smoothstep(0.1, 0.02, r.y.sub(mx_noise_float(vec2(r.x.atan(r.z).mul(9), 0.5) as unknown as V3).mul(0.05))).mul(float(1).sub(rough.mul(2.5)).max(0)).mul(0.7);
      const world = mix(snow, mix(sky, a.uShadowTint.mul(0.12), trees), smoothstep(w.negate(), w, r.y));
      return world.add(a.uSunColor.mul(dot(r, a.uSunDir).max(0).pow(mix(float(60), float(6), rough)).mul(0.6).mul(rough.oneMinus())));
    };
    const f0 = mix(vec3(0.04), diffuseColor.rgb, kMetal);
    const spec = f0.add(max(vec3(float(1).sub(kRough)), f0).sub(f0).mul(edge)).mul(mix(float(1), float(0.45), kRough));
    const shine = env(kRough).mul(spec).add(env(float(0.1)).mul(kCoat).mul(edge.mul(0.9).add(0.04)));
    // Thin cloth and fibres let the sun through at the outline.
    const through = dot(V, a.uSunDir).negate().max(0).pow(3).mul(float(1).sub(nv).pow(3)).mul(own);
    // Sunlit snow all round lights the shaded side too, in the colour of the sun: without it every dye turns blue.
    const bounce = diffuseColor.rgb.mul(kMetal.oneMinus()).mul(a.uSunColor as unknown as V3).mul(N.y.mul(-0.4).add(0.6)).mul(0.24);
    return shine.add(bounce).mul(open).add(kSheen.mul(a.uSunColor).mul(through).mul(1.6)).add(kGlow);
  })() as unknown as V3;

  return { mat, set };
}
