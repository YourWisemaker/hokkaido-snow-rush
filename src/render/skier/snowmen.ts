import * as THREE from 'three';
import { Fn, attribute, cos, cross, dFdx, dFdy, dot, float, fract, mix, mx_noise_float, normalViewGeometry, normalWorldGeometry, normalize, positionView, property, sin, smoothstep, step, varying, vec2, vec3, vec4 } from 'three/tsl';
import type { FrameCtx } from '../../contracts';
import { bounce, CoatMaterial, type F, type V3 } from './fur';

const SIZE = 0.75; // the radius this shape was drawn for
const JUMP = 0.9; // metres a full hop lifts one of that size
const SHOULDER = [0.4, 1.2] as const, HEAD_Y = 1.62;
const SNOW = 0, WOOD = 1, EYE = 2, TIN = 3, CARROT = 4, COAL = 5;

/** One snowman, asleep, facing -z with its base on the ground. aKind: what a corner is made of, and which arm it belongs to (-1, 0, 1). */
function shape(): THREE.BufferGeometry {
  const pos: number[] = [], nor: number[] = [], kind: number[] = [], at = new THREE.Vector3(), n = new THREE.Vector3();
  const put = (g: THREE.BufferGeometry, m: THREE.Matrix4, what: number, arm = 0) => {
    const flat = g.index ? g.toNonIndexed() : g, p = flat.getAttribute('position'), q = flat.getAttribute('normal'), turn = new THREE.Matrix3().getNormalMatrix(m);
    for (let i = 0; i < p.count; i++) {
      at.fromBufferAttribute(p, i).applyMatrix4(m); n.fromBufferAttribute(q, i).applyMatrix3(turn).normalize();
      pos.push(at.x, at.y, at.z); nor.push(n.x, n.y, n.z); kind.push(what, arm);
    }
    flat.dispose(); g.dispose();
  };
  const place = (x: number, y: number, z: number, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz));
  // Balls rolled and patted by hand: lumps, flats, and normals taken from the lumpy surface itself.
  const lump = (r: number, seed: number, d: THREE.Vector3) => r * (1 + 0.045 * Math.sin(d.x * 5 + seed) * Math.sin(d.y * 4 + seed * 2) + 0.035 * Math.sin(d.z * 7 + seed * 3 + d.x * 4) + 0.018 * Math.sin(d.y * 13 + d.x * 11 + seed) * Math.sin(d.z * 12));
  const ball = (r: number, detail: number, seed: number, flat: number) => {
    const g = new THREE.IcosahedronGeometry(1, detail), p = g.getAttribute('position'), q = g.getAttribute('normal'), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), t = new THREE.Vector3(), u = new THREE.Vector3();
    const spot = (d: THREE.Vector3, out: THREE.Vector3) => { out.copy(d).normalize(); out.multiplyScalar(lump(r, seed, out)); out.y = Math.max(out.y, -r * flat); return out; };
    for (let i = 0; i < p.count; i++) {
      a.fromBufferAttribute(p, i).normalize();
      t.set(a.y, a.z, a.x).cross(a).normalize(); u.crossVectors(a, t);
      spot(b.copy(a).addScaledVector(t, 0.02), b); spot(c.copy(a).addScaledVector(u, 0.02), c); spot(a, at);
      n.crossVectors(b.sub(at), c.sub(at)).normalize(); if (n.dot(a) < 0) n.negate();
      p.setXYZ(i, at.x, at.y, at.z); q.setXYZ(i, n.x, n.y, n.z);
    }
    return g;
  };
  put(ball(0.66, 7, 1, 0.8), place(0, 0.5, 0), SNOW);
  put(ball(0.49, 6, 4, 0.9), place(0.02, 1.14, -0.02), SNOW);
  put(ball(0.37, 7, 8, 0.95), place(-0.01, HEAD_Y, -0.05), SNOW);
  for (const s of [-1, 1]) {
    put(new THREE.IcosahedronGeometry(1, 1), place(0.145 * s - 0.01, HEAD_Y + 0.075, -0.385, 0, 0, 0.42 * s, 0.082, 0.052, 0.05), EYE); // slanted in: he is not pleased
    const stick = (x0: number, y0: number, x1: number, y1: number, z1: number, a: number, b: number) => {
      const from = new THREE.Vector3(x0 * s, y0, 0), to = new THREE.Vector3(x1 * s, y1, z1), dir = to.clone().sub(from);
      put(new THREE.CylinderGeometry(b, a, dir.length(), 6, 1), new THREE.Matrix4().compose(from.clone().add(to).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize()), new THREE.Vector3(1, 1, 1)), WOOD, s);
    };
    const [sx, sy] = SHOULDER;
    stick(sx - 0.12, sy, sx + 0.36, sy + 0.05, 0, 0.036, 0.028); stick(sx + 0.35, sy + 0.05, sx + 0.74, sy + 0.0, 0, 0.029, 0.02);
    for (const [x, y, z] of [[0.98, 0.17, -0.05], [1.05, 0.03, -0.1], [1.0, -0.13, -0.04], [0.82, 0.18, 0.1]]) stick(sx + 0.72, sy, sx + x, sy + y, z, 0.018, 0.004);
    stick(sx + 0.3, sy + 0.045, sx + 0.44, sy + 0.2, 0.05, 0.016, 0.004);
  }
  put(new THREE.ConeGeometry(0.052, 0.4, 9, 2), place(-0.01, HEAD_Y - 0.01, -0.56, -Math.PI / 2 - 0.12, 0, 0.1), CARROT);
  for (const [y, z, r] of [[1.3, -0.47, 0.04], [1.13, -0.505, 0.046], [0.95, -0.49, 0.042]]) put(new THREE.IcosahedronGeometry(r, 0), place(0.02, y, z), COAL);
  // A dented bucket, worn at an angle.
  const hat = place(0.05, HEAD_Y + 0.42, 0.02, 0.1, 0, -0.2), rim = hat.clone().multiply(place(0, -0.15, 0, Math.PI / 2));
  put(new THREE.CylinderGeometry(0.19, 0.27, 0.32, 20, 1, true), hat, TIN); put(new THREE.CircleGeometry(0.19, 20), hat.clone().multiply(place(0, 0.158, 0, -Math.PI / 2)), TIN);
  put(new THREE.TorusGeometry(0.272, 0.013, 5, 20), rim, TIN); put(new THREE.TorusGeometry(0.262, 0.008, 4, 16, Math.PI), hat.clone().multiply(place(0, -0.12, 0, 0.5 + Math.PI / 2)), TIN);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('aKind', new THREE.Float32BufferAttribute(kind, 2));
  return g;
}

function material({ atmos: a }: FrameCtx): THREE.Material {
  const mat = new CoatMaterial({ side: THREE.DoubleSide });
  const at = attribute('position', 'vec3') as unknown as V3, kind = attribute('aKind', 'vec2'), live = attribute('aLive', 'vec2'); // wake, seed
  // Arms swing up round the shoulder, and claw at the air once they are up.
  const s = kind.y, wake = live.x, beat = sin(a.uTime.mul(7).add(live.y.mul(20)).add(s)).mul(0.14).mul(wake), lift = mix(float(-0.85), float(0.72), wake).add(beat).mul(s), hub = vec3(s.mul(SHOULDER[0]), SHOULDER[1], 0);
  const r = at.sub(hub), c = cos(lift), z = sin(lift), up = vec3(r.x.mul(c).sub(r.y.mul(z)), r.x.mul(z).add(r.y.mul(c)), r.z.sub(r.x.abs().mul(wake).mul(0.45)));
  mat.shift = up.add(hub).sub(at).mul(s.abs()) as unknown as V3;

  const p = varying(at) as unknown as V3, vKind = varying(kind.x) as unknown as F, vWake = varying(live.x) as unknown as F, vSeed = varying(live.y) as unknown as F;
  const rough = property('float', 'smRough'), metal = property('float', 'smMetal'), bump = property('float', 'smBump'), glow = property('vec3', 'smGlow'), tone = property('vec3', 'smTone');
  const cold = vec3(0.16, 0.62, 1);
  mat.colorNode = Fn(() => {
    const is = (n: number) => step(vKind.sub(n).abs(), 0.5) as F, q = p.add(vSeed.mul(9)), face = p.sub(vec3(-0.01, HEAD_Y, 0)).toVar();
    const grit = mx_noise_float(q.mul(26)), fine = mx_noise_float(q.mul(75)), dirt = smoothstep(0.25, 0.75, mx_noise_float(q.mul(4.5)).add(grit.mul(0.35)));
    const seam = smoothstep(0.1, 0, p.y.sub(0.86).abs()).add(smoothstep(0.08, 0, p.y.sub(1.4).abs())).clamp(0, 1); // the balls sink into each other
    const snow = mix(vec3(0.8, 0.84, 0.9), vec3(0.6, 0.64, 0.68), dirt.mul(0.6)).mul(seam.mul(-0.35).add(1)).mul(grit.mul(0.07).add(0.97));
    // A grin cut into the head, wider and more ragged the more awake he is.
    const x = face.x, wide = x.div(0.25), open = vWake.mul(0.115).add(0.022).mul(wide.mul(wide).oneMinus().max(0).sqrt()), mid = x.mul(x).mul(1.9).sub(0.155);
    const fang = fract(x.mul(13).add(0.5)).sub(0.5).abs().mul(2), bite = mix(float(1), float(0.12), vWake);
    const top = mid.add(open.mul(mix(bite, float(1), fang))), low = mid.sub(open.mul(mix(float(1), bite, fang)));
    const mouth = smoothstep(-0.005, 0.005, top.sub(face.y)).mul(smoothstep(-0.005, 0.005, face.y.sub(low))).mul(step(p.z, -0.15)).mul(is(SNOW)).mul(step(wide.abs(), 1)).toVar();
    const bark = mix(vec3(0.05, 0.03, 0.02), vec3(0.15, 0.1, 0.065), mx_noise_float(q.mul(vec3(20, 70, 70))).mul(0.5).add(0.5));
    const rust = smoothstep(0.05, 0.5, mx_noise_float(q.mul(9)).add(grit.mul(0.4))), tin = mix(vec3(0.33, 0.36, 0.38), vec3(0.2, 0.085, 0.035), rust);
    const cap = is(TIN).add(is(WOOD)).mul(smoothstep(0.35, 0.8, normalWorldGeometry.y.add(grit.mul(0.5)))); // snow lying on the bucket and arms
    const col = mix(snow, vec3(0.006, 0.012, 0.025), mouth).mul(is(SNOW)).add(bark.mul(is(WOOD))).add(vec3(0.01, 0.014, 0.02).mul(is(EYE).add(is(COAL)))).add(tin.mul(is(TIN))).add(vec3(0.62, 0.2, 0.035).mul(fine.mul(0.15).add(0.85)).mul(is(CARROT))).toVar();
    col.assign(mix(col, vec3(0.84, 0.88, 0.93), cap));
    rough.assign(mix(is(SNOW).mul(0.9).add(is(WOOD).mul(0.85)).add(is(EYE).mul(0.15)).add(is(TIN).mul(mix(float(0.38), float(0.9), rust))).add(is(CARROT).mul(0.55)).add(is(COAL).mul(0.4)), float(0.9), cap));
    metal.assign(is(TIN).mul(rust.oneMinus()).mul(cap.oneMinus()).mul(0.8));
    bump.assign(is(SNOW).mul(grit.mul(0.009).add(fine.mul(0.0035)).add(mx_noise_float(q.mul(11)).mul(0.014))).sub(mouth.mul(0.03)).add(is(WOOD).mul(grit.mul(0.004))));
    // Eyes burn, and light the snow round them and the throat below.
    const eye = vec2(face.x.abs().sub(0.145), face.y.sub(0.075)).length(), front = step(p.z, -0.05).mul(is(SNOW)), flick = sin(a.uTime.mul(11).add(vSeed.mul(40))).mul(0.12).add(0.94);
    const lit = vWake.mul(vWake).mul(flick);
    glow.assign(mix(cold, vec3(0.75, 0.95, 1), 0.45).mul(is(EYE)).mul(5).add(cold.mul(front).mul(smoothstep(0.24, 0.05, eye).pow(2)).mul(mouth.oneMinus()).mul(0.55)).add(cold.mul(mouth).mul(smoothstep(-0.3, 0, face.y)).mul(0.07)).mul(lit));
    tone.assign(col);
    return vec4(col, 1);
  })() as unknown as typeof mat.colorNode;
  mat.roughnessNode = rough; mat.metalnessNode = metal;
  mat.normalNode = Fn(() => {
    const base = normalViewGeometry, sx = dFdx(positionView), sy = dFdy(positionView), r1 = cross(sy, base), r2 = cross(base, sx), det = dot(sx, r1);
    return normalize(base.mul(det.abs()).sub(r1.mul(dFdx(bump)).add(r2.mul(dFdy(bump))).mul(det.sign())));
  })() as unknown as V3;
  mat.emissiveNode = bounce(a, tone as unknown as V3, float(0.6) as unknown as F, float(0)).add(glow) as unknown as V3;
  return mat;
}

const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'YXZ'), at = new THREE.Vector3(), size = new THREE.Vector3();

/** Snowmen that wake up. All of them are one instanced draw call, and one more for the shadow. */
export class Snowmen {
  readonly meshes: THREE.Object3D[];
  private mesh: THREE.InstancedMesh;
  private live: THREE.InstancedBufferAttribute;
  private was: Float32Array; private flat: Float32Array; // last hop, and how squashed the landing left him
  private then = 0;
  private warm = 3; // frames he is drawn in at the start, so his shader is ready

  constructor(ctx: FrameCtx, cap: number) {
    const g = shape();
    this.live = new THREE.InstancedBufferAttribute(new Float32Array(cap * 2), 2);
    g.setAttribute('aLive', this.live);
    this.mesh = new THREE.InstancedMesh(g, material(ctx), cap);
    this.mesh.instanceMatrix.array.fill(0);
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false;
    this.was = new Float32Array(cap); this.flat = new Float32Array(cap);
    this.meshes = [this.mesh];
    ctx.scene.add(this.mesh);
  }

  /** `list` is read by index, up to the cap given at the start. */
  update(list: readonly { active: boolean; x: number; y: number; z: number; yaw: number; wake: number; hop: number; r: number }[], time: number): void {
    const { mesh, live, was, flat } = this, dt = Math.min(0.05, Math.max(0, time - this.then));
    this.then = time;
    let n = 0; // only those who are awake are drawn
    for (let i = 0; i < was.length; i++) {
      const b = list[i];
      if (!b?.active) { was[i] = flat[i] = 0; continue; }
      const k = b.r / SIZE, rate = dt > 0 ? (b.hop - was[i]) / dt : 0;
      if (b.hop <= 0 && was[i] > 0) flat[i] = 1;
      flat[i] *= Math.exp(-9 * dt);
      was[i] = b.hop;
      // Long while he flies, broad when he lands, and always the same amount of snow.
      const tall = 1 + Math.min(0.2, Math.abs(rate) * 0.045) * (b.hop > 0 ? 1 : 0) - 0.26 * flat[i] * Math.cos((1 - flat[i]) * 5), broad = 1 / Math.sqrt(tall), sway = 0.06 * b.wake * Math.sin(time * 5.3 + i * 2);
      q.setFromEuler(e.set(-0.16 * b.wake * (b.hop > 0 ? 1 : 0.4), -b.yaw, sway));
      mesh.setMatrixAt(n, m.compose(at.set(b.x, b.y + b.hop * JUMP * k, b.z), q, size.set(broad * k, tall * k, broad * k)));
      live.setXY(n++, b.wake, (i * 0.618) % 1);
    }
    if (n === 0 && this.warm > 0) { this.warm--; mesh.setMatrixAt(n++, m.makeScale(0, 0, 0)); }
    mesh.count = n;
    mesh.instanceMatrix.needsUpdate = live.needsUpdate = true;
  }
  dispose(): void { this.mesh.removeFromParent(); this.mesh.geometry.dispose(); (this.mesh.material as THREE.Material).dispose(); this.mesh.dispose(); }
}
