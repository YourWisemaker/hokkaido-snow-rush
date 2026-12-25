import * as THREE from 'three';
import { Fn, atan, attribute, cameraPosition, cos, cross, float, length, log, max, mix, mrt, normalize, output, positionGeometry, sin, smoothstep, texture3D, uniform, varying, vec3, vec4 } from 'three/tsl';
import type { MeshBasicNodeMaterial } from 'three/webgpu';
import type { FrameCtx } from '../../contracts';
import { clamp, damp, smoothstep as ease } from '../../core/math';
import { KEY, type F, type V2, type V3 } from './shading';
import { quad, still, veiled, type Kit } from './swarm';

const LENGTH = 46; // metres of air the wind lines fill ahead of the camera
const V = new THREE.Vector3();

/** Thin lines of blown ice crystals rushing past at speed. They live in the world, so they converge where the skier is heading. */
export class WindLines {
  readonly mesh: THREE.Mesh<THREE.InstancedBufferGeometry, MeshBasicNodeMaterial>;
  private amount = 0;
  private uDir = uniform(new THREE.Vector3(0, -0.3, -1).normalize()); private uTravel = uniform(0); private uAmount = uniform(0); private uStretch = uniform(1);
  constructor({ atmos }: Kit, count: number) {
    const g = quad(), seeds = new Float32Array(count * 4);
    for (let i = 0; i < seeds.length; i++) seeds[i] = Math.random();
    g.setAttribute('seed', new THREE.InstancedBufferAttribute(seeds, 4)); g.instanceCount = count;
    const mat = veiled(), vL = varying(vec3(0), 'vLine'), { uDir, uTravel, uAmount, uStretch } = this;
    mat.positionNode = Fn(() => {
      const seed = attribute<'vec4'>('seed', 'vec4'), corner = positionGeometry.xy;
      const side = normalize(cross(uDir, vec3(0, 1, 0))), up = cross(side, uDir);
      const ang = seed.x.mul(6.2832), r = seed.y.mul(7.5).add(2.4), z = float(LENGTH).sub(seed.z.mul(LENGTH).add(uTravel.mul(seed.w.mul(0.35).add(0.9))).mod(LENGTH)).toVar();
      const p = cameraPosition.add(side.mul(cos(ang)).add(up.mul(sin(ang))).mul(r)).add(uDir.mul(z.add(corner.y.mul(0.5).add(0.5).mul(seed.w.mul(2.4).add(0.8)).mul(uStretch)))).toVar();
      const out = p.sub(cameraPosition).toVar(), across = normalize(cross(uDir, normalize(out)));
      vL.assign(vec3(corner, uAmount.mul(seed.w.mul(0.65).add(0.35)).mul(smoothstep(LENGTH, 26, z)).mul(smoothstep(1.5, 6, z))));
      return p.add(across.mul(corner.x).mul(max(length(out).mul(0.0011), 0.007)));
    })();
    const fade = cos(vL.y.mul(Math.PI / 2)).mul(vL.x.mul(vL.x).oneMinus());
    mat.colorNode = vec4(atmos.uSkyHorizon.mul(0.6).add(atmos.uSunColor.mul(KEY * 0.7)), fade.mul(vL.z).clamp(0, 1));
    mat.mrtNode = still;
    this.mesh = new THREE.Mesh(g, mat);
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 19;
  }
  update({ skier: k, dt, screen }: FrameCtx): void {
    const riding = screen === 'playing' && k.mode !== 'crash';
    if (dt > 0) this.amount = damp(this.amount, riding ? ease(17, 34, k.speed) * 0.5 + (k.boosting ? 0.5 : 0) : 0, 4, dt);
    this.mesh.visible = this.amount > 0.01;
    this.uAmount.value = this.amount;
    this.uStretch.value = clamp(k.speed / 24, 0.5, 1.6) * (k.boosting ? 1.35 : 1);
    this.uTravel.value = (this.uTravel.value + k.speed * dt) % (LENGTH * 1000);
    if (k.speed > 3 && k.mode !== 'crash') this.uDir.value.lerp(V.set(k.vx, k.vy, k.vz).divideScalar(k.speed), 1 - Math.exp(-6 * dt)).normalize();
  }
  dispose(): void { this.mesh.removeFromParent(); this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}

/** Powder at the edges of the frame while the avalanche closes in, and a white-out inside it. */
export class Whiteout {
  readonly mesh: THREE.Mesh<THREE.PlaneGeometry, MeshBasicNodeMaterial>;
  private uThreat = uniform(0); private uInside = uniform(0); private uFlow = uniform(0); private uAspect = uniform(1.6);
  constructor({ atmos, noise }: Kit) {
    const mat = veiled(), at = varying(positionGeometry.xy), { uThreat, uInside, uFlow, uAspect } = this;
    mat.vertexNode = vec4(positionGeometry.xy, 0, 1);
    mat.depthTest = false; mat.fog = false;
    mat.mrtNode = mrt({ velocity: vec4(0, 0, 0, output.a) }); // it hangs on the lens, so it does not move with the world
    // Rings that shrink towards the vanishing point: dust overtaking the camera from behind.
    const layer = (q: V2, r: F, speed: number, scale: number) =>
      texture3D(noise, vec3(atan(q.x, q.y.negate()).div(Math.PI * 2), log(r.add(0.05)).mul(scale).add(uFlow.mul(speed)), uFlow.mul(0.13).add(scale)), 0).g;
    mat.colorNode = Fn(() => {
      const q = vec3(at.x.mul(mix(1, uAspect, 0.35)), at.y.sub(0.15), 0).xy.toVar() as unknown as V2, r = length(q).toVar() as unknown as F;
      const smoke = layer(q, r, 0.14, 0.22).mul(0.6).add(layer(q, r, 0.23, 0.45).mul(0.4)).toVar();
      const edge = smoothstep(float(1.3), 1.95, r.add(at.y.oneMinus().mul(0.22).mul(uThreat)).add(smoke.mul(0.6))).mul(uThreat);
      const fill = uInside.mul(smoothstep(-0.1, 0.7, smoke.add(uInside.mul(0.8)).add(r.mul(0.15)).sub(0.4)));
      const snow = atmos.uShadowTint.mul(0.95).add(atmos.uSunColor.mul(KEY * 0.55).mul(smoothstep(0.3, 0.75, smoke)).mul(at.y.mul(0.4).add(0.6)));
      return vec4(snow as unknown as V3, edge.mul(0.8).add(fill).clamp(0, 0.97));
    })();
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 50;
  }
  update(c: FrameCtx, threat: number, inside: number, alive: boolean): void {
    const off = c.screen === 'photo';
    this.uThreat.value = off ? 0 : threat;
    this.uInside.value = off ? 0 : alive ? Math.min(inside, 0.45) : inside * (1 - 0.7 * ease(0.7, 1.8, c.skier.crashTime)); // the player can always see enough to ski out
    this.uFlow.value = (this.uFlow.value + c.dt * 0.9) % 100;
    this.uAspect.value = c.camera.aspect;
    this.mesh.visible = !off && threat + inside > 0.01;
  }
  dispose(): void { this.mesh.removeFromParent(); this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}
