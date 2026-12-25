import * as THREE from 'three';
import { Fn, attribute, cross, dFdx, dFdy, dot, float, floor, fwidth, mix, mx_noise_float, normalViewGeometry, normalWorldGeometry, normalize, positionView, property, sin, smoothstep, step, uniform, varying, vec3, vec4 } from 'three/tsl';
import { MeshStandardNodeMaterial } from 'three/webgpu';
import data from '../../assets/yeti.bin?url&inline';
import type { FrameCtx, SkierState } from '../../contracts';
import type { Terrain } from '../../sim/terrain';
import { bounce, createCoat, furred, grow, loadHides, type F, type V3, type V4 } from './fur';
import { Poser } from './pose';
import { createShape, LEN, reach, Rig, SIDES } from './rig';

const SCALE = 1.6; // the bake is built round a 1.75 m skier
const NEAR = 32; // metres from the camera to the lighter model
const SQUAT = 0.13; // short legs: the body rides this much lower than a skier's
const REACH = 1.14; // long arms

let shared: { hide: THREE.BufferGeometry[]; coat: THREE.BufferGeometry[] } | undefined;
/** Near and far geometry, made when the first Yeti is and kept for the life of the page. */
function model() {
  if (shared) return shared;
  const [near, far] = loadHides(data);
  return (shared = { hide: [near.geometry, far.geometry], coat: [grow(near, 13500, 0.027, 2), grow(far, 2500, 0.062, 2)] });
}

/** Darker saddle, forearms and shins, so he does not vanish against the snow. */
const marking = (p: V3) => {
  const patch = mx_noise_float(p.mul(7)).mul(0.3), arm = smoothstep(0.3, 0.42, p.x.abs()).mul(step(1, p.y)), back = smoothstep(0.02, 0.2, p.z).mul(smoothstep(1.0, 1.3, p.y));
  return arm.mul(0.75).max(back.mul(0.85)).max(smoothstep(0.55, 0.25, p.y).mul(0.6)).add(patch).clamp(0, 1) as F;
};
const TIP = vec3(0.65, 0.65, 0.64), ROOT = vec3(0.17, 0.2, 0.27), DARK = vec3(0.27, 0.29, 0.34);

function createMaterials({ atmos: a }: FrameCtx, sway: V3) {
  const bind = varying(attribute('position', 'vec3')) as unknown as V3;
  // Hide, face, wood and straps.
  const hide = new MeshStandardNodeMaterial();
  const meta = varying(attribute('aMeta', 'vec4')) as unknown as V4, rough = property('float', 'ytRough'), bump = property('float', 'ytBump'), tone = property('vec3', 'ytTone');
  hide.colorNode = Fn(() => {
    const part = floor(meta.x.mul(255).add(0.5)), is = (n: number) => step(part.sub(n).abs(), 0.5) as F, p = bind, open = meta.y;
    const px = fwidth(p).length(), fine = smoothstep(0.004, 0.0008, px);
    const mottle = mx_noise_float(p.mul(34)), pore = mx_noise_float(p.mul(330)).mul(fine);
    const lips = smoothstep(0.012, 0, p.y.sub(1.521).sub(p.x.mul(p.x).mul(3.2)).abs()).mul(step(p.z, -0.2)).mul(is(1));
    const skin = mix(vec3(0.05, 0.055, 0.072), vec3(0.115, 0.1, 0.105), mottle.mul(0.5).add(0.5)).add(pore.mul(0.02)).add(vec3(0.07, 0.03, 0.03).mul(lips)).toVar();
    skin.mulAssign(mix(float(0.45), float(1.25), open));
    const e = p.sub(vec3(0, 1.6125, -0.2505)).toVar(), off = vec3(e.x.abs().sub(0.041), e.y.add(0.0005), e.z).toVar(), r = off.xy.length(); // both eyes look straight ahead
    const iris = mix(vec3(0.1, 0.38, 0.62), vec3(0.015, 0.09, 0.22), smoothstep(0.0045, 0.0102, r)), eye = mix(mix(vec3(0.004), iris, smoothstep(0.0036, 0.0042, r)), vec3(0.42, 0.38, 0.33), smoothstep(0.0098, 0.0108, r));
    const grain = sin(p.x.mul(420).add(mx_noise_float(p.mul(vec3(40, 40, 3))).mul(9))).mul(0.5).add(0.5), wood = mix(vec3(0.2, 0.105, 0.05), vec3(0.42, 0.26, 0.14), grain.mul(0.45).add(mx_noise_float(p.mul(vec3(18, 18, 4))).mul(0.4)).add(0.3).clamp(0, 1));
    const rawhide = mix(vec3(0.12, 0.065, 0.035), vec3(0.26, 0.16, 0.09), mx_noise_float(p.mul(60)).mul(0.5).add(0.5));
    const under = mix(ROOT, DARK, marking(p)).mul(mx_noise_float(p.mul(vec3(75, 11, 75))).mul(0.55).add(0.75)); // streaked like the fur over it
    const c = under.mul(is(0)).add(skin.mul(is(1))).add(eye.mul(is(2))).add(vec3(0.72, 0.66, 0.5).mul(mix(float(0.5), float(1), open)).mul(is(3))).add(wood.mul(is(4))).add(rawhide.mul(is(5))).toVar();
    rough.assign(is(0).mul(0.95).add(is(1).mul(float(0.52).add(mottle.mul(0.1)).sub(lips.mul(0.15)))).add(is(2).mul(0.06)).add(is(3).mul(0.3)).add(is(4).mul(0.5)).add(is(5).mul(0.7)));
    bump.assign(is(1).mul(pore.mul(0.0011).add(mx_noise_float(p.mul(90)).mul(0.0007))).add(is(4).mul(grain.mul(0.0008))).add(is(5).mul(mx_noise_float(p.mul(170)).mul(0.0012))));
    // Powder caught on the skis, the straps and the toes.
    const snow = smoothstep(0.1, 1, normalWorldGeometry.y.mul(0.5).add(mx_noise_float(p.mul(11)).mul(0.4)).add(mx_noise_float(p.mul(70)).mul(0.25))).mul(smoothstep(0.24, 0.1, p.y)).mul(step(0.5, part)).mul(step(p.y, 0.3)).mul(0.85);
    c.assign(mix(c, vec3(0.84, 0.88, 0.93), snow)); rough.assign(mix(rough, float(0.85), snow));
    tone.assign(c);
    return vec4(c, 1);
  })() as unknown as V4;
  hide.roughnessNode = rough; hide.metalness = 0;
  hide.aoNode = meta.y.pow(1.2).mul(0.9).add(0.1) as unknown as F;
  hide.normalNode = Fn(() => {
    const base = normalViewGeometry, sx = dFdx(positionView), sy = dFdy(positionView), r1 = cross(sy, base), r2 = cross(base, sx), det = dot(sx, r1);
    return normalize(base.mul(det.abs()).sub(r1.mul(dFdx(bump)).add(r2.mul(dFdy(bump))).mul(det.sign()).mul(SCALE)));
  })() as unknown as V3;
  const eyes = step(meta.x.mul(255).sub(2).abs(), 0.5).mul(a.uNight).mul(tone.b.greaterThan(tone.r.mul(1.5)).select(float(1.1), float(0.1))); // they catch the light in the dark
  hide.emissiveNode = bounce(a, tone as unknown as V3, meta.y as unknown as F, float(0)).add(tone.mul(eyes)) as unknown as V3;

  const coat = createCoat(a, sway, (p, v) => {
    const dark = marking(p), tip = mix(TIP, DARK.mul(1.45), dark.mul(0.8));
    return mix(ROOT.mul(mix(float(1), float(0.6), dark)), tip, smoothstep(-0.05, 0.75, v)) as unknown as V3;
  }, 0.95, 0.9);
  return { hide, coat };
}

/** Snow heights as a small skier would feel them: the pose is worked out at skier size and scaled up afterwards. */
class Shrunk {
  k!: SkierState; terrain!: Terrain;
  height(x: number, z: number): number { const { k } = this; return k.y + (this.terrain.height(k.x + (x - k.x) * SCALE, k.z + (z - k.z) * SCALE) - k.y) / SCALE; }
  normal(x: number, z: number, out: { x: number; y: number; z: number }): void { this.terrain.normal(x, z, out); }
}

const CHIN_UP = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), 0.28); // his head hangs low, so he has to look up
const out = new THREE.Vector3(), knee = new THREE.Vector3(), away = new THREE.Vector3();

/** The Yeti on skis: the skier's rig and balance under a big hide and a coat of fur. Two draw calls. */
export class YetiFigure {
  readonly meshes: THREE.Object3D[];
  private skins: [THREE.SkinnedMesh, THREE.SkinnedMesh];
  private rig = new Rig();
  private poser = new Poser();
  private shape = createShape();
  private ground = new Shrunk();
  private sway = uniform(new THREE.Vector3());

  constructor(private ctx: FrameCtx) {
    const { hide, coat } = createMaterials(ctx, this.sway as unknown as V3), set = model();
    this.skins = [furred(set.hide[0], hide, this.rig.skeleton), furred(set.coat[0], coat, this.rig.skeleton)];
    for (const s of this.skins) s.scale.setScalar(SCALE);
    this.skins[0].castShadow = true; // the hide alone: fur would double the shadow pass and change nothing
    this.meshes = this.skins;
    this.poser.half = 0.08;
    ctx.scene.add(...this.meshes);
  }
  set visible(on: boolean) {
    if (on && !this.skins[0].visible) this.poser.reset();
    for (const m of this.skins) m.visible = on;
  }

  ski(k: SkierState, terrain: Terrain, dt: number, time: number): void {
    const { shape, poser, rig, ground, skins } = this;
    ground.k = k; ground.terrain = terrain;
    poser.update(k, ground as unknown as Terrain, dt, shape);
    this.build();
    shape.head.multiply(CHIN_UP);
    rig.apply(shape, poser.hem, poser.pom, poser.dangle);
    const { camera } = this.ctx, lod = Math.hypot(camera.position.x - k.x, camera.position.z - k.z) < NEAR ? 0 : 1, set = model();
    skins[0].geometry = set.hide[lod]; skins[1].geometry = set.coat[lod];
    for (const m of skins) m.position.set(k.x, k.y, k.z);
    const fast = Math.min(1, k.speed / 28);
    this.sway.value.set(0.006 * Math.sin(time * 2.3), 0.012 * fast + 0.004 * Math.sin(time * 5.1), 0.004 + 0.05 * fast);
  }
  /** Shorter legs and longer arms than the skier the rig was made for. */
  private build(): void {
    const { shape: { j, chest }, poser } = this;
    out.set(0, -SQUAT, 0).applyQuaternion(poser.root);
    for (const n of ['pelvis', 'chest', 'head', 'hipL', 'hipR', 'shoulderL', 'shoulderR', 'elbowL', 'elbowR', 'handL', 'handR'] as const) j[n].add(out);
    for (const s of SIDES) {
      const sign = s === 'R' ? 1 : -1, sho = j[`shoulder${s}`], elb = j[`elbow${s}`], hand = j[`hand${s}`];
      // Knees out, round the belly.
      away.set(sign * 0.75, 0.25, -1).applyQuaternion(poser.root);
      reach(j[`hip${s}`], j[`foot${s}`], LEN.thigh, LEN.shin, away, j[`knee${s}`]);
      elb.sub(sho).multiplyScalar(REACH); hand.sub(sho).multiplyScalar(REACH);
      sho.add(knee.set(sign * 0.07, 0, 0).applyQuaternion(chest));
      elb.add(sho); hand.add(sho);
      elb.add(knee.set(sign * 0.03, 0, 0).applyQuaternion(chest));
    }
  }
  dispose(): void {
    for (const m of this.skins) { m.removeFromParent(); (m.material as THREE.Material).dispose(); }
    this.rig.skeleton.dispose();
  }
}
