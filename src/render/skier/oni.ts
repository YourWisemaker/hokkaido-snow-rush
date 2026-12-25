import * as THREE from 'three';
import { Fn, attribute, float, floor, fract, fwidth, mix, mx_noise_float, normalWorldGeometry, property, sin, smoothstep, step, varying, vec3, vec4 } from 'three/tsl';
import { MeshStandardNodeMaterial } from 'three/webgpu';
import data from '../../assets/oni.bin?url&inline';
import type { BearState, FrameCtx } from '../../contracts';
import { smoothstep as ease } from '../../core/math';
import { DASH } from '../../sim/wild';
import { bounce, createCoat, grow, loadHides, type F, type V3, type V4 } from './fur';
import { Giant, relief, type GiantModel } from './giant';
import { basis, HAND_BIND, LEN, reach, SIDES } from './rig';

const FACE = vec3(0, 1.655, -0.06); // middle of the head, as in oni.py

let shared: GiantModel | undefined;
function model(): GiantModel {
  if (shared) return shared;
  const [near, far] = loadHides(data);
  return (shared = { hide: [near.geometry, far.geometry], coat: [grow(near, 5200, 0.017, 2), grow(far, 900, 0.045, 2)] });
}

function createMaterials({ atmos: a }: FrameCtx, sway: V3) {
  const bind = varying(attribute('position', 'vec3')) as unknown as V3, meta = varying(attribute('aMeta', 'vec4')) as unknown as V4;
  const rough = property('float', 'onRough'), bump = property('float', 'onBump'), tone = property('vec3', 'onTone'), metal = property('float', 'onMetal');
  const hide = new MeshStandardNodeMaterial();
  hide.colorNode = Fn(() => {
    const part = floor(meta.x.mul(255).add(0.5)), is = (n: number) => step(part.sub(n).abs(), 0.5) as F, p = bind, open = meta.y;
    const fine = smoothstep(0.004, 0.0008, fwidth(p).length()), mottle = mx_noise_float(p.mul(17)), pore = mx_noise_float(p.mul(300)).mul(fine);
    // Blue skin, darker in the folds, a little violet on the lips, nose and ears.
    const f = p.sub(FACE), mouth = smoothstep(0.05, 0.028, f.xy.sub(vec3(0, -0.075, 0).xy).length()).mul(step(f.z, -0.06)), flush = smoothstep(0.03, 0.012, f.xy.sub(vec3(0, -0.018, 0).xy).length()).mul(step(f.z, -0.1)).max(smoothstep(0.12, 0.17, f.x.abs()).mul(step(-0.05, f.y))).mul(0.5);
    const skin = mix(vec3(0.006, 0.075, 0.25), vec3(0.016, 0.2, 0.52), mottle.mul(0.3).add(0.55)).mul(mix(float(0.4), float(1.12), open)).add(pore.mul(0.012)).toVar();
    skin.assign(mix(skin, vec3(0.06, 0.075, 0.27), flush)); skin.assign(mix(skin, vec3(0.13, 0.03, 0.09).mul(open.mul(0.8).add(0.2)), mouth.mul(0.75)));
    const e = f.sub(vec3(0, 0.0115, -0.1005)), r = vec3(e.x.abs().sub(0.0415), e.y, 0).length();
    const eye = mix(mix(vec3(0.004), vec3(0.75, 0.36, 0.03), smoothstep(0.0028, 0.0034, r)), vec3(0.74, 0.7, 0.6), smoothstep(0.0066, 0.0074, r)); // small gold irises in white
    const bone = vec3(0.72, 0.64, 0.46).mul(mix(float(0.4), float(1), open)), horn = mix(vec3(0.62, 0.52, 0.34), vec3(0.09, 0.06, 0.04), smoothstep(0.17, 0.235, f.y)).mul(sin(f.y.mul(420)).mul(0.1).add(0.9));
    const grain = sin(p.x.mul(420).add(mx_noise_float(p.mul(vec3(40, 40, 3))).mul(9))).mul(0.5).add(0.5), wood = mix(vec3(0.2, 0.105, 0.05), vec3(0.42, 0.26, 0.14), grain.mul(0.5).add(0.25));
    // Tiger skin: ragged black bars round each leg.
    const bar = sin(p.y.mul(105).add(mx_noise_float(p.mul(vec3(13, 7, 13))).mul(5)).add(p.x.abs().mul(24))), tiger = mix(mix(vec3(0.66, 0.29, 0.045), vec3(0.8, 0.5, 0.17), mx_noise_float(p.mul(9)).mul(0.5).add(0.5)), vec3(0.018, 0.012, 0.01), smoothstep(0.25, 0.5, bar.add(mx_noise_float(p.mul(60)).mul(0.35)))).mul(open.mul(0.4).add(0.6));
    const weave = sin(p.y.mul(150).add(p.x.mul(22))), sash = vec3(0.68, 0.64, 0.55).mul(weave.mul(0.1).add(0.85));
    const rust = smoothstep(0.1, 0.55, mx_noise_float(p.mul(14)).add(mx_noise_float(p.mul(48)).mul(0.5))), iron = mix(vec3(0.13, 0.135, 0.15), vec3(0.2, 0.085, 0.04), rust.mul(0.75));
    const c = vec3(0.012, 0.01, 0.011).mul(is(0)).add(skin.mul(is(1))).add(eye.mul(is(2))).add(bone.mul(is(3))).add(wood.mul(is(4))).add(mix(vec3(0.1, 0.055, 0.03), vec3(0.22, 0.13, 0.07), mottle.mul(0.5).add(0.5)).mul(is(5))).add(horn.mul(is(6))).add(tiger.mul(is(7))).add(sash.mul(is(8))).add(iron.mul(is(9))).toVar();
    rough.assign(is(0).mul(0.9).add(is(1).mul(float(0.43).add(mottle.mul(0.08)))).add(is(2).mul(0.06)).add(is(3).mul(0.3)).add(is(4).mul(0.5)).add(is(5).mul(0.7)).add(is(6).mul(0.38)).add(is(7).mul(0.85)).add(is(8).mul(0.9)).add(is(9).mul(rust.mul(0.35).add(0.42))));
    metal.assign(is(9).mul(rust.oneMinus()).mul(0.8));
    bump.assign(is(1).mul(pore.mul(0.0007).add(mx_noise_float(p.mul(80)).mul(0.0005))).add(is(4).mul(grain.mul(0.0008))).add(is(9).mul(mx_noise_float(p.mul(70)).mul(0.0014))).add(is(7).mul(mx_noise_float(p.mul(vec3(260, 60, 260))).mul(fine).mul(0.0012))));
    // Powder caught on the skis, the toes and the club.
    const snow = smoothstep(0.1, 1, normalWorldGeometry.y.mul(0.5).add(mx_noise_float(p.mul(11)).mul(0.4)).add(mx_noise_float(p.mul(70)).mul(0.25))).mul(smoothstep(0.24, 0.1, p.y)).mul(0.85);
    c.assign(mix(c, vec3(0.84, 0.88, 0.93), snow)); rough.assign(mix(rough, float(0.85), snow));
    tone.assign(c);
    return vec4(c, 1);
  })() as unknown as V4;
  hide.roughnessNode = rough; hide.metalnessNode = metal;
  hide.aoNode = meta.y.pow(1.2).mul(0.85).add(0.15) as unknown as F;
  hide.normalNode = Fn(() => relief(bump as unknown as F))() as unknown as V3;
  const eyes = step(meta.x.mul(255).sub(2).abs(), 0.5).mul(a.uNight.mul(0.9).add(0.12)); // he glares, most of all in the dark
  hide.emissiveNode = bounce(a, tone as unknown as V3, meta.y as unknown as F, float(0)).add(tone.mul(eyes)) as unknown as V3;
  const coat = createCoat(a, sway, (p, along) => mix(vec3(0.008, 0.007, 0.009), vec3(0.05, 0.043, 0.05), smoothstep(0.2, 1, along).mul(fract(p.x.mul(91)).mul(0.4).add(0.6))) as unknown as V3, 0.3, 0.55);
  return { hide, coat };
}

const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
/** Where the right hand is from the shoulder and which way the club points: resting on the shoulder, wound up, and brought down. */
const REST = { hand: v(0.1, -0.13, -0.27), club: v(0.3, 0.72, 0.62) }, HIGH = { hand: v(0.12, 0.36, -0.1), club: v(0.12, 0.62, 0.78) }, DOWN = { hand: v(-0.1, -0.12, -0.46), club: v(-0.35, -0.2, -0.9) };
const WIDE = 0.035, elbow = v(0, 0, 0), club = v(0, 0, 0), side = v(0, 0, 0), RIGHT = v(1, 0, 0);

/** The blue oni: all muscle, and an iron club he winds up before he charges. */
export class OniFigure extends Giant {
  private raise = 0;
  private swing = 0;
  constructor(ctx: FrameCtx) { super(ctx, model(), createMaterials); }
  aim(b: BearState): void {
    this.swing = b.mode === 'dash' ? ease(0.25, 0.8, b.time / DASH) : 0;
    this.raise = b.lunge;
  }
  protected build(): void {
    const { shape: { j, chest, handR }, poser: { root }, raise, swing } = this;
    for (const s of SIDES) { // the shoulders are wider than the skier's
      side.set(s === 'R' ? WIDE : -WIDE, 0, 0).applyQuaternion(chest);
      for (const n of [`shoulder${s}`, `elbow${s}`, `hand${s}`] as const) j[n].add(side);
    }
    j.handR.lerpVectors(REST.hand, HIGH.hand, raise).lerp(DOWN.hand, swing).applyQuaternion(root).add(j.shoulderR);
    club.lerpVectors(REST.club, HIGH.club, raise).lerp(DOWN.club, swing).applyQuaternion(root).normalize();
    reach(j.shoulderR, j.handR, LEN.upper, LEN.fore, elbow.set(0.9, -0.5, 0.3).applyQuaternion(root), j.elbowR);
    basis(club, side.copy(RIGHT).applyQuaternion(root), handR).multiply(HAND_BIND.R);
  }
}
