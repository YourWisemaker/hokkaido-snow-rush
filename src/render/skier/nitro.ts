import * as THREE from 'three';
import { attribute, float, mix, normalView, positionGeometry, sin, smoothstep, uniform, uv, vec3, vec4 } from 'three/tsl';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { damp } from '../../core/math';
import { still, veiled } from '../fx/swarm';
import type { SkiSize } from './gear';

const LONG = 1.15; // m of flame at full boost
/** x: 0 lamp, 1 flame. y: 1 at its white heart. */
const of = (g: THREE.BufferGeometry, flame: number, heart: number) => g.setAttribute('aKind', new THREE.BufferAttribute(Float32Array.from({ length: g.getAttribute('position').count * 2 }, (_, i) => (i % 2 ? heart : flame)), 2));
/** A closed drop lying on its side: narrow at the nozzle, wide soon after, a long point. */
const drop = (wide: number, long: number) => new THREE.LatheGeometry(Array.from({ length: 13 }, (_, i) => { const t = i / 12; return new THREE.Vector2(Math.max(1e-4, wide * Math.sin(Math.PI * t ** 0.55) ** 0.8 * (1 - t * 0.35)), t * long); }), 12).rotateX(Math.PI / 2);

/** Tail lamps of a pair of skis. On boost each one blows a blue flame. Children of the figure's mesh, so they come and go with it. */
export class Nitro {
  private uPower = uniform(0); private uClock = uniform(0);
  private mat = veiled();
  private geo = mergeGeometries([of(new THREE.SphereGeometry(0.075, 14, 10), 0, 0), of(new THREE.SphereGeometry(0.024, 10, 8), 0, 1), of(drop(0.085, LONG), 1, 0), of(drop(0.036, LONG * 0.55), 1, 1)]);
  private lamps: { mesh: THREE.Mesh; at: THREE.Matrix4; bone: string }[];

  constructor(on: THREE.Object3D, { tail }: SkiSize) {
    const { mat, uPower, uClock } = this, kind = attribute('aKind', 'vec2'), flame = kind.x, heart = kind.y, along = uv().y;
    const flick = sin(uClock.mul(71)).mul(0.07).add(sin(uClock.mul(43).add(1.7)).mul(0.09)).add(1);
    const p = positionGeometry, size = uPower.mul(flick);
    mat.positionNode = mix(p.mul(uPower.mul(0.5).add(1)), vec3(p.x.mul(uPower), p.y.mul(uPower).add(p.z.mul(size).mul(0.13)), p.z.mul(size)), flame); // the flame rises a little, clear of the snow
    const soft = normalView.z.abs().toVar(), lamp = mix(vec3(2.6, 0.3, 0.05), vec3(0.5, 1.5, 3), uPower);
    const jet = mix(vec3(0.12, 0.75, 3), vec3(0.75, 0.2, 2.4), smoothstep(0.45, 1, along)); // blue, violet at the point
    mat.colorNode = vec4(mix(mix(lamp, jet, flame), vec3(3), heart.mul(mix(float(0.45), float(0.8), uPower))), mix(mix(soft.pow(3).mul(0.55), soft, heart), soft.pow(1.3).mul(smoothstep(1, 0.25, along)).mul(uPower).mul(mix(float(0.7), float(0.95), heart)), flame));
    mat.mrtNode = still; mat.fog = false;
    this.lamps = ['skiL', 'skiR'].map((bone, i) => {
      const mesh = new THREE.Mesh(this.geo, mat);
      mesh.matrixAutoUpdate = false; mesh.frustumCulled = false; mesh.renderOrder = 18;
      on.add(mesh);
      return { mesh, bone, at: new THREE.Matrix4().makeTranslation(i ? 0.13 : -0.13, tail[0] + 0.03, tail[1] - 0.01) };
    });
  }
  update(matrix: (bone: string) => THREE.Matrix4, boosting: boolean, dt: number, clock: number): void {
    this.uPower.value = damp(this.uPower.value, boosting ? 1 : 0, boosting ? 14 : 7, dt); this.uClock.value = clock;
    for (const { mesh, bone, at } of this.lamps) { mesh.matrix.multiplyMatrices(matrix(bone), at); mesh.matrixWorldNeedsUpdate = true; }
  }
  dispose(): void { this.geo.dispose(); this.mat.dispose(); }
}
