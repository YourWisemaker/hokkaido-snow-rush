import * as THREE from 'three';
import { Fn, attribute, float, floor, mix, mx_noise_float, normalWorldGeometry, property, smoothstep, step, uniform, varying, vec3, vec4 } from 'three/tsl';
import { MeshBasicNodeMaterial, MeshStandardNodeMaterial } from 'three/webgpu';
import { BEAR as hides } from '../baked';
import type { BearState, FrameCtx } from '../../contracts';
import { clamp, lerp, smoothstep as ease } from '@snow/sim/math';
import { DASH } from '@snow/sim/wild';
import type { Terrain } from '@snow/sim/terrain';
import { bounce, createCoat, furred, grow, loadHides, type F, type V3, type V4 } from './fur';
import { basis } from './rig';

const NEAR = 30; // metres from the camera to the lighter model
const BONES = ['rear', 'front', 'neck', 'head', 'jaw', ...['L', 'R'].flatMap((s) => ['foreUp', 'foreLow', 'forePaw', 'hindUp', 'hindLow', 'hindPaw'].map((b) => b + s))];
const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

/** Joints of the right legs as baked by bear.py, and when in the stride each foot lands. */
const JOINTS = { fore: [v(0.2, 0.86, -0.46), v(0.225, 0.5, -0.36), v(0.215, 0.155, -0.44)], hind: [v(0.17, 0.8, 0.52), v(0.235, 0.47, 0.4), v(0.215, 0.2, 0.64)] };
const LEGS = ([['fore', 'L', 0.5], ['fore', 'R', 0.62], ['hind', 'L', 0], ['hind', 'R', 0.12]] as const).map(([kind, side, beat]) => {
  const [hip, knee, foot] = JOINTS[kind].map((p) => p.clone().multiply(v(side === 'L' ? -1 : 1, 1, 1)));
  return { kind, beat, body: kind === 'fore' ? 1 : 0, first: 5 + (side === 'L' ? 0 : 6) + (kind === 'fore' ? 0 : 3), hip, knee, foot, up: knee.clone().sub(hip), low: foot.clone().sub(knee), bend: kind === 'fore' ? 1 : -1 };
});
const STANCE = 0.3; // share of the stride a foot is on the snow
const REAR = v(0, 0.8, 0.45), FRONT = v(0, 0.82, -0.1), NECK = v(0, 0.95, -0.58), HEAD = v(0, 0.97, -0.91), JAW = v(0, 0.89, -0.96);

/** What stands on these bones: near and far geometry, and what they are drawn with. `fade` is there for one who comes and goes. */
export interface Pelt {
  model(): { hide: THREE.BufferGeometry[]; coat: THREE.BufferGeometry[] };
  materials(ctx: FrameCtx, sway: V3): { hide: THREE.Material; coat: THREE.Material; fade?: { value: number } };
  /** How he warns: a bear stands up, a wolf gets low. */
  warns: 'stand' | 'crouch';
}

let shared: { hide: THREE.BufferGeometry[]; coat: THREE.BufferGeometry[] } | undefined;
function model() {
  if (shared) return shared;
  const [near, far] = loadHides(hides);
  return (shared = { hide: [near.geometry, far.geometry], coat: [grow(near, 4700, 0.037, 2), grow(far, 1300, 0.085, 2)] });
}

/** Dark legs and face, lighter tips over the hump and neck. */
const fur = (p: V3) => {
  const gold = smoothstep(0.75, 1.15, p.y).mul(smoothstep(0.4, -0.3, p.z)).mul(0.8).add(mx_noise_float(p.mul(5)).mul(0.35)).clamp(0, 1), leg = smoothstep(0.6, 0.25, p.y);
  return mix(mix(vec3(0.05, 0.029, 0.018), vec3(0.118, 0.074, 0.044), gold), vec3(0.022, 0.014, 0.011), leg) as unknown as V3;
};

function createMaterials({ atmos: a }: FrameCtx, sway: V3) {
  const bind = varying(attribute('position', 'vec3')) as unknown as V3, meta = varying(attribute('aMeta', 'vec4')) as unknown as V4;
  const rough = property('float', 'brRough'), tone = property('vec3', 'brTone');
  const hide = new MeshStandardNodeMaterial();
  hide.colorNode = Fn(() => {
    const part = floor(meta.x.mul(255).add(0.5)), is = (n: number) => step(part.sub(n).abs(), 0.5) as F, open = meta.y;
    const muzzle = smoothstep(-1.19, -1.33, bind.z).mul(0.5), lips = smoothstep(0.935, 0.915, bind.y).mul(step(bind.z, -1.12)).mul(smoothstep(0.78, 0.83, bind.y)).mul(0.75);
    const pelt = fur(bind).mul(mx_noise_float(bind.mul(vec3(90, 90, 14))).mul(0.5).add(0.72)).mul(muzzle.oneMinus()).mul(lips.oneMinus());
    const mouth = mix(vec3(0.06, 0.008, 0.01), vec3(0.42, 0.13, 0.13), open.mul(1.4).clamp(0, 1));
    const c = pelt.mul(is(0)).add(vec3(0.012, 0.011, 0.012).mul(is(1))).add(vec3(0.03, 0.012, 0.005).mul(is(2))).add(vec3(0.7, 0.63, 0.45).mul(open.mul(0.7).add(0.3)).mul(is(3))).add(mouth.mul(is(4))).add(vec3(0.045, 0.038, 0.03).mul(is(5))).toVar();
    rough.assign(is(0).mul(0.7).add(is(1).mul(0.3)).add(is(2).mul(0.05)).add(is(3).mul(0.25)).add(is(4).mul(0.3)).add(is(5).mul(0.35)));
    const snow = smoothstep(0.35, 0.75, normalWorldGeometry.y.mul(0.5).add(mx_noise_float(bind.mul(17)).mul(0.6))).mul(smoothstep(0.35, 0.05, bind.y)).mul(is(0));
    c.assign(mix(c, vec3(0.84, 0.88, 0.93), snow));
    tone.assign(c);
    return vec4(c, 1);
  })() as unknown as V4;
  hide.roughnessNode = rough; hide.metalness = 0;
  hide.aoNode = meta.y.pow(1.2).mul(0.85).add(0.15) as unknown as F;
  const eyes = step(meta.x.mul(255).sub(2).abs(), 0.5).mul(a.uNight).mul(0.9); // eyeshine in the dark
  hide.emissiveNode = bounce(a, tone as unknown as V3, meta.y as unknown as F, float(0)).add(vec3(0.9, 0.55, 0.15).mul(eyes)) as unknown as V3;
  // Wet fur: dark at the root, with a sheen.
  const coat = createCoat(a, sway, (p, along) => fur(p).mul(mix(float(0.42), float(1.35), smoothstep(-0.05, 0.9, along))) as unknown as V3, 0.5, 0.5);
  return { hide, coat };
}

const BEAR: Pelt = { model, materials: createMaterials, warns: 'stand' };

const q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), m = new THREE.Matrix4(), up = v(0, 1, 0), right = v(1, 0, 0), X = v(1, 0, 0), n = { x: 0, y: 1, z: 0 };
const hip = v(0, 0, 0), foot = v(0, 0, 0), knee = v(0, 0, 0), dir = v(0, 0, 0), side = v(0, 0, 0), off = v(0, 0, 0);

/** A brown bear at a gallop. Two draw calls, three for a ghost. The stride is worked out from the speed, so the paws stay where they land. */
export class BearFigure {
  readonly meshes: THREE.Object3D[];
  private skins: THREE.SkinnedMesh[];
  private bones = BONES.map(() => { const b = new THREE.Bone(); b.matrixAutoUpdate = b.matrixWorldAutoUpdate = false; return b; });
  private skeleton = new THREE.Skeleton(this.bones, BONES.map(() => new THREE.Matrix4()));
  private sway = uniform(new THREE.Vector3());
  private stride = 0; // 0..1 through one gallop
  private tilt = v(0, 1, 0);
  private fresh = true;
  private warn = 0; // 0..1 into the warning
  private air = 0; // seconds into the leap
  private leap = 0; // 0..1 stretched out in it

  private fade?: { value: number };

  constructor(private ctx: FrameCtx, private pelt = BEAR) {
    const { hide, coat, fade } = pelt.materials(ctx, this.sway as unknown as V3), set = pelt.model();
    this.fade = fade;
    this.skins = [furred(set.hide[0], hide, this.skeleton), furred(set.coat[0], coat, this.skeleton)];
    this.skins[0].castShadow = !fade; // the hide alone, as with the Yeti
    if (fade) { // depth first, so that only his outside is seen and not the joints within
      const depth = new MeshBasicNodeMaterial({ transparent: true, colorWrite: false, polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 8 }), shape = furred(set.hide[0], depth, this.skeleton);
      shape.renderOrder = -1; shape.castShadow = false;
      this.skins.push(shape);
    }
    this.meshes = this.skins;
    ctx.scene.add(...this.meshes);
  }
  set visible(on: boolean) {
    if (on && !this.skins[0].visible) this.fresh = true;
    for (const s of this.skins) s.visible = on;
  }

  /** Bone `i` follows bone `on`, turned by `pitch` (+ lifts the nose) about bind point `about`, then moved. */
  private hang(i: number, on: number, about: THREE.Vector3, pitch: number, lift = 0): void {
    off.copy(about).applyQuaternion(q.setFromAxisAngle(X, pitch));
    m.makeRotationFromQuaternion(q).setPosition(about.x - off.x, about.y - off.y + lift, about.z - off.z);
    const at = this.bones[i].matrixWorld;
    if (on < 0) at.copy(m); else at.multiplyMatrices(this.bones[on].matrixWorld, m);
  }
  /** Bone `i` turned so that bind direction `from` points along `to`, with bind point `about` landing on `at`. */
  private aim(i: number, from: THREE.Vector3, to: THREE.Vector3, about: THREE.Vector3, at: THREE.Vector3): void {
    q.setFromUnitVectors(dir.copy(from).normalize(), side.copy(to).normalize());
    off.copy(about).applyQuaternion(q);
    this.bones[i].matrixWorld.makeRotationFromQuaternion(q).setPosition(at.x - off.x, at.y - off.y, at.z - off.z);
  }

  /** 0 near, 1 far. */
  wear(lod: number): void { const set = this.pelt.model(); this.skins.forEach((s, i) => { s.geometry = i === 1 ? set.coat[lod] : set.hide[lod]; }); }
  update(b: { mode: BearState['mode']; x: number; y: number; z: number; yaw: number; speed: number; side: number }, terrain: Terrain, dt: number, time: number): void {
    const { skins, stride: t } = this, run = ease(0.5, 5, b.speed), dash = b.mode === 'dash', long = 1.5 + 0.13 * b.speed; // metres a stride covers
    this.warn = lerp(this.warn, b.mode === 'rear' ? 1 : 0, 1 - Math.exp(-(dash ? 14 : 7) * dt));
    this.air = dash ? this.air + dt : 0;
    this.leap = lerp(this.leap, dash && this.air < DASH * 0.85 ? 1 : 0, 1 - Math.exp(-13 * dt));
    const { leap } = this, stands = this.pelt.warns === 'stand', stand = stands ? ease(0, 1, this.warn) : 0, low = stands ? 0 : ease(0, 1, this.warn), calm = (1 - stand) * (1 - leap), roar = Math.max(stand, low, leap);
    const fly = clamp(this.air / DASH, 0, 1), high = Math.sin(fly * Math.PI) * leap; // off with the nose up, down on the front paws
    this.stride = (this.stride + (Math.min(3.2, b.speed / long) * dt)) % 1;
    if (this.fade) this.fade.value = clamp(this.fade.value + dt * (b.mode === 'leaving' ? -0.7 : 1), 0, b.mode === 'off' ? 0 : 1);
    terrain.normal(b.x, b.z, n);
    this.tilt.lerp(up.set(n.x, n.y, n.z), this.fresh ? 1 : 1 - Math.exp(-10 * dt)).normalize();
    this.fresh = false;
    basis(this.tilt, right.set(Math.cos(b.yaw - b.side * 0.7 * stand), 0, Math.sin(b.yaw - b.side * 0.7 * stand)), q2);

    // The back folds as the hind legs swing through and opens as they drive.
    const wave = Math.PI * 2, rock = Math.sin((t - 0.02) * wave), gather = Math.cos((t - 0.86) * wave) * run, breath = Math.sin(time * 2.2) * 0.008;
    const bob = (0.06 * Math.cos((t - 0.9) * wave * 1) + 0.02) * run + breath, lift = bob * calm + 0.1 * stand - 0.17 * low + 0.4 * high;
    // Standing, the hips stay over the feet and the back goes up from there.
    this.hang(0, -1, REAR, (0.05 * rock * run - 0.09 * gather) * calm + 1.12 * stand - 0.05 * low + lerp(0.42, -0.22, fly) * leap, lift);
    this.hang(1, 0, FRONT, 0.17 * gather * calm + 0.16 * stand + 0.1 * leap);
    this.hang(2, 1, NECK, (-0.1 * rock * run + 0.04 * run) * calm - 0.5 * stand - 0.3 * low - 0.1 * leap + (stands ? 0 : 0.28 * calm));
    this.hang(3, 2, HEAD, 0.05 * rock * run * calm + 0.1 - 0.62 * stand + 0.45 * low + 0.05 * leap);
    this.hang(4, 3, JAW, -0.02 + 0.1 * run * Math.sin(t * wave) * calm - (stands ? 0.36 : 0.26) * roar);

    const span = Math.min(0.46, long * STANCE * 0.5);
    for (const l of LEGS) {
      hip.copy(l.hip).applyMatrix4(this.bones[l.body].matrixWorld);
      const at = (t - l.beat + 1) % 1, down = at < STANCE, s = down ? at / STANCE : (at - STANCE) / (1 - STANCE), swing = down ? 0 : Math.sin(s * Math.PI);
      const along = down ? lerp(-span, span, s) : lerp(span, -span, ease(0.05, 0.92, s)) - 0.14 * swing * (l.kind === 'fore' ? 1 : 0.6);
      foot.copy(l.foot);
      foot.z += along * run - (l.kind === 'hind' ? 0.1 * run : 0.04 * run);
      foot.y += (0.3 * swing + (down ? 0 : 0.03)) * run;
      foot.x *= 1 - 0.25 * run;
      let paw = (down ? 0.25 * ease(0.65, 1, s) * -1 : -1.15 * Math.sin(Math.min(1, s * 1.15) * Math.PI)) * run;
      const out2 = Math.sign(l.hip.x), front = l.kind === 'fore';
      if (stand > 0) { // arms up and wide, one paw higher than the other
        if (front) foot.lerp(off.set(hip.x + out2 * 0.34, hip.y + 0.12 + out2 * 0.14 + 0.07 * Math.sin(time * 7 + l.beat * 9), hip.z - 0.46), stand);
        else foot.lerp(off.set(l.foot.x * 1.35, l.foot.y, l.foot.z - 0.08), stand);
        paw = lerp(paw, front ? 1.15 : 0, stand);
      }
      if (leap > 0) { // paws reach for him, the hind legs trail and then swing under
        if (front) foot.lerp(off.set(hip.x + out2 * 0.1, hip.y - lerp(-0.04, 0.42, fly) + out2 * 0.05, hip.z - 0.7), leap);
        else foot.lerp(off.set(hip.x + out2 * 0.05, hip.y - lerp(0.42, 0.5, fly), hip.z + lerp(0.6, -0.3, ease(0.35, 1, fly))), leap);
        paw = lerp(paw, front ? lerp(0.85, 0.1, fly) : lerp(-1.25, 0, fly), leap);
      }
      // Two bones to the foot, bending in the plane the leg swings in.
      dir.subVectors(foot, hip);
      const l1 = l.up.length(), l2 = l.low.length(), far = (l1 + l2) * 0.985, d = clamp(dir.length(), 0.2, far);
      dir.normalize();
      foot.copy(hip).addScaledVector(dir, d);
      const a = (l1 * l1 - l2 * l2 + d * d) / (2 * d), out = Math.sqrt(Math.max(0, l1 * l1 - a * a));
      side.set(0.12 * Math.sign(l.hip.x), 0, l.bend).addScaledVector(dir, -(l.bend * dir.z + 0.12 * Math.sign(l.hip.x) * dir.x)).normalize();
      knee.copy(hip).addScaledVector(dir, a).addScaledVector(side, out);
      this.aim(l.first, l.up, right.subVectors(knee, hip), l.hip, hip);
      this.aim(l.first + 1, l.low, right.subVectors(foot, knee), l.knee, knee);
      off.copy(l.foot).applyQuaternion(q.setFromAxisAngle(X, paw));
      this.bones[l.first + 2].matrixWorld.makeRotationFromQuaternion(q).setPosition(foot.x - off.x, foot.y - off.y, foot.z - off.z);
    }
    const { camera } = this.ctx, lod = Math.hypot(camera.position.x - b.x, camera.position.z - b.z) < NEAR ? 0 : 1;
    this.wear(lod);
    for (const s of skins) { s.position.set(b.x, b.y, b.z); s.quaternion.copy(q2); }
    this.sway.value.set(0, 0.012 * rock * run, 0.006 + 0.016 * run + 0.014 * gather);
  }
  dispose(): void {
    for (const s of this.skins) { s.removeFromParent(); (s.material as THREE.Material).dispose(); }
    this.skeleton.dispose();
  }
}
