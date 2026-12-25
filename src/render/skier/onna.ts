import { Fn, attribute, atan, cos, float, floor, fract, fwidth, mix, mx_noise_float, normalView, positionViewDirection, property, sin, smoothstep, step, varying, vec2, vec3, vec4 } from 'three/tsl';
import data from '../../assets/onna.bin?url&inline';
import type { FrameCtx } from '../../contracts';
import { bounce, CoatMaterial, createCoat, grow, loadHides, type F, type V3, type V4 } from './fur';
import { Giant, type GiantModel } from './giant';

const TALL = 1.2; // a head taller than the skier, so she reads from behind at racing distance
const FACE = vec3(0, 1.64, -0.03); // middle of the head, as in onna.py

let shared: GiantModel | undefined;
function model(): GiantModel {
  if (shared) return shared;
  const [near, far] = loadHides(data);
  return (shared = { hide: [near.geometry, far.geometry], coat: [grow(near, 4600, 0.022, 3, 0.14), grow(far, 900, 0.05, 2, 0.14)] });
}

function createMaterials({ atmos: a }: FrameCtx, sway: V3) {
  const p = varying(attribute('position', 'vec3')) as unknown as V3, meta = varying(attribute('aMeta', 'vec4')) as unknown as V4;
  const tone = property('vec3', 'onnaTone'), rough = property('float', 'onnaRough'), eyes = property('float', 'onnaEyes');
  const hide = new CoatMaterial({ transparent: true }); // writes depth all the same, or her far sleeve would show through her
  // Silk ripples more the further it hangs.
  const b = attribute('position', 'vec3') as unknown as V3, arm = step(0.0304, attribute('aMeta', 'vec4').x), loose = mix(smoothstep(0.8, 0.15, b.y), smoothstep(0.98, 0.6, b.y), arm), t = a.uTime;
  hide.shift = vec3(sin(t.mul(5.3).add(b.y.mul(9)).add(b.x.mul(6))).mul(0.022), sin(t.mul(7.1).add(b.z.mul(8))).mul(0.008), sin(t.mul(6.1).add(b.y.mul(7))).mul(0.018).add(0.05)).mul(loose).mul(step(0.0216, attribute('aMeta', 'vec4').x)) as unknown as V3;
  hide.colorNode = Fn(() => {
    const part = floor(meta.x.mul(255).add(0.5)), is = (n: number) => step(part.sub(n).abs(), 0.5) as F, open = meta.y;
    const px = fwidth(p).length(), over = (d: F) => smoothstep(px.negate(), px, d) as F;
    // Face: narrow eyes with a glow in them, thin brows, red lips.
    const f = p.sub(FACE).toVar(), x = f.x.abs(), front = step(f.z, -0.045), e = vec2(x.sub(0.03), f.y.sub(0.008).sub(x.sub(0.03).mul(0.22))).toVar();
    const lid = float(1).sub(e.x.div(0.0155).pow(2)).max(0).mul(0.0062), white = over(lid.sub(e.y.abs()) as unknown as F), iris = over(float(0.0056).sub(e.length()) as unknown as F).mul(white).mul(front);
    const lash = over(float(0.0015).sub(e.y.sub(lid).abs()) as unknown as F).mul(step(e.x.abs(), 0.0175)).mul(front);
    const brow = over(float(0.0014).sub(f.y.sub(0.031).sub(x.sub(0.03).mul(0.12)).add(x.sub(0.032).pow(2).mul(9)).abs()) as unknown as F).mul(step(x.sub(0.032).abs(), 0.015)).mul(front);
    const lips = smoothstep(1.15, 0.85, vec2(f.x.div(0.0135), f.y.add(0.0462).div(0.0062)).length()).mul(front);
    const skin = vec3(0.74, 0.76, 0.82).mul(mix(float(0.55), float(1), open)).toVar();
    skin.assign(mix(skin, vec3(0.86, 0.9, 0.95), white.mul(front))); skin.assign(mix(skin, vec3(0.1, 0.5, 0.85), iris));
    skin.assign(mix(skin, vec3(0.015, 0.015, 0.03), lash.max(brow.mul(0.8)))); skin.assign(mix(skin, vec3(0.5, 0.03, 0.06), lips.mul(0.85)));
    eyes.assign(iris.mul(is(1)));
    // White silk with snow crystals scattered over it, thicker and bluer towards the hem and the ends of the sleeves.
    const low = smoothstep(1.15, 0.45, p.y), at = vec2(p.x.add(p.z.mul(0.8)), p.y).mul(12).toVar(), cell = floor(at), seed = fract(cell.x.mul(12.99).add(cell.y.mul(78.2)).sin().mul(4375.5));
    const o = fract(at).sub(0.5).toVar(), r = o.length(), turn = atan(o.y, o.x).add(seed.mul(6)), arm = cos(turn.mul(6)).mul(0.5).add(0.5);
    const crystal = smoothstep(0, 0.09, arm.pow(5).mul(0.38).add(0.04).sub(r)).mul(step(float(0.8).sub(low.mul(0.55)), seed));
    const silk = mix(vec3(0.62, 0.67, 0.77), vec3(0.34, 0.52, 0.8), low.mul(0.7)).toVar();
    silk.assign(mix(silk, vec3(0.93, 0.96, 1), crystal));
    const sash = mix(vec3(0.05, 0.16, 0.42), vec3(0.55, 0.75, 0.95), smoothstep(0.35, 0.5, fract(p.y.mul(34)).sub(0.5).abs()).mul(0.6));
    const ice = mix(vec3(0.42, 0.62, 0.8), vec3(0.85, 0.93, 1), mx_noise_float(p.mul(vec3(40, 40, 9))).mul(0.5).add(0.5));
    const strands = mx_noise_float(p.mul(vec3(190, 6, 190))).mul(0.5).add(0.6);
    const c = vec3(0.016, 0.019, 0.034).mul(strands).mul(is(0)).add(skin.mul(is(1))).add(ice.mul(is(4))).add(silk.mul(is(6).add(is(8)))).add(sash.mul(is(7))).add(vec3(0.12, 0.26, 0.55).mul(is(9))).toVar();
    rough.assign(is(1).mul(0.45).add(is(4).mul(0.12)).add(is(0).mul(0.5)).add(is(6).add(is(8)).add(is(9)).mul(0.6)).add(is(7).mul(0.4)));
    tone.assign(c);
    // Hem and sleeve ends thin out to nothing, raggedly.
    const wisp = mx_noise_float(p.mul(vec3(13, 5, 13)).sub(vec3(0, a.uTime.mul(-0.9), 0))).mul(0.16);
    const hem = smoothstep(0.1, 0.5, p.y.add(wisp)), end = smoothstep(0.54, 0.7, p.y.add(wisp));
    return vec4(c, is(6).mul(hem).add(is(8).mul(end)).add(is(4).mul(0.85)).add(is(0).add(is(1)).add(is(7)).add(is(9))));
  })() as unknown as V4;
  hide.roughnessNode = rough;
  hide.aoNode = meta.y.mul(0.7).add(0.3) as unknown as F;
  const rim = float(1).sub(normalView.dot(positionViewDirection).abs()).pow(2.2);
  const glow = tone.mul(0.42).add(vec3(0.25, 0.5, 0.9).mul(rim).mul(0.8).mul(step(0.002, meta.x))).mul(a.uNight.mul(0.75).add(0.25)); // cold light of her own
  hide.emissiveNode = bounce(a, tone as unknown as V3, meta.y as unknown as F, float(0)).add(glow).add(vec3(0.12, 0.55, 1).mul(eyes)) as unknown as V3;
  const coat = createCoat(a, sway, (_, along) => mix(vec3(0.006, 0.007, 0.012), vec3(0.03, 0.038, 0.07), smoothstep(0.1, 0.9, along)) as unknown as V3, 0.3, 0.42);
  return { hide, coat };
}

/** The Yuki-onna: a snow ghost on skis, who moves just as the skier does. */
export class OnnaFigure extends Giant {
  constructor(ctx: FrameCtx) { super(ctx, model(), createMaterials, TALL); this.meshes[0].castShadow = false; }
  protected build(): void { /* the skier's own pose fits her */ }
}
