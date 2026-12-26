import * as THREE from 'three';
import { cross, dFdx, dFdy, dot, normalViewGeometry, normalize, positionView, uniform } from 'three/tsl';
import type { FrameCtx, SkierState } from '../../contracts';
import { JOINTS, type Ragdoll } from '@snow/sim/ragdoll';
import type { Terrain } from '@snow/sim/terrain';
import { furred, type F, type V3 } from './fur';
import { Poser } from './pose';
import { createShape, Rig, turnsFromJoints } from './rig';

export const SCALE = 1.6; // the bakes are built round a 1.75 m skier
const NEAR = 32; // metres from the camera to the lighter model

/** Near and far geometry of the hide, and of the fur on it. */
export interface GiantModel { hide: THREE.BufferGeometry[]; coat: THREE.BufferGeometry[] }

/** Tilts the normal by a height in metres, worked out in the fragment shader. Call inside Fn. */
export const relief = (bump: F): V3 => {
  const base = normalViewGeometry, sx = dFdx(positionView), sy = dFdy(positionView), r1 = cross(sy, base), r2 = cross(base, sx), det = dot(sx, r1);
  return normalize(base.mul(det.abs()).sub(r1.mul(dFdx(bump)).add(r2.mul(dFdy(bump))).mul(det.sign()).mul(SCALE))) as unknown as V3;
};

/** Snow heights as a small skier would feel them: the pose is worked out at skier size and scaled up afterwards. */
class Shrunk {
  k!: SkierState; terrain!: Terrain;
  constructor(private scale: number) {}
  height(x: number, z: number): number { const { k, scale } = this; return k.y + (this.terrain.height(k.x + (x - k.x) * scale, k.z + (z - k.z) * scale) - k.y) / scale; }
  normal(x: number, z: number, out: { x: number; y: number; z: number }): void { this.terrain.normal(x, z, out); }
}

const CHIN_UP = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), 0.28); // the stance bends the back, so a big head has to look up

/** Somebody out of a legend on skis: the skier's rig and balance under a baked hide and a coat of fur. Two draw calls. */
export abstract class Giant {
  readonly meshes: THREE.Object3D[];
  private skins: [THREE.SkinnedMesh, THREE.SkinnedMesh];
  private rig = new Rig();
  protected poser = new Poser();
  protected shape = createShape();
  private ground: Shrunk;
  private sway = uniform(new THREE.Vector3());

  constructor(private ctx: FrameCtx, private model: GiantModel, paint: (ctx: FrameCtx, sway: V3) => { hide: THREE.Material; coat: THREE.Material }, scale = SCALE) {
    this.ground = new Shrunk(scale);
    const { hide, coat } = paint(ctx, this.sway as unknown as V3);
    this.skins = [furred(model.hide[0], hide, this.rig.skeleton), furred(model.coat[0], coat, this.rig.skeleton)];
    for (const s of this.skins) s.scale.setScalar(scale);
    this.skins[0].castShadow = true; // the hide alone: fur would double the shadow pass and change nothing
    this.meshes = this.skins;
    this.poser.half = 0.08;
    ctx.scene.add(...this.meshes);
  }
  set visible(on: boolean) {
    if (on && !this.skins[0].visible) this.poser.reset();
    for (const m of this.skins) m.visible = on;
  }
  /** 0 near, 1 far. */
  wear(lod: number): void { this.skins[0].geometry = this.model.hide[lod]; this.skins[1].geometry = this.model.coat[lod]; }
  /** Bends the skier's pose to this body. */
  protected abstract build(): void;

  ski(k: SkierState, terrain: Terrain, dt: number, time: number): void {
    const { shape, poser, rig, ground } = this;
    ground.k = k; ground.terrain = terrain;
    if (shape.limp) { shape.limp = false; poser.reset(); }
    poser.update(k, ground as unknown as Terrain, dt, shape);
    this.build();
    shape.head.multiply(CHIN_UP);
    rig.apply(shape, poser.hem, poser.pom, poser.dangle);
    this.place(k, time);
  }
  /** Knocked down: the ragdoll wears the body, skis and all. */
  fall(k: SkierState, body: Ragdoll, time: number): void {
    const { shape, poser, rig } = this;
    shape.limp = true;
    for (const n of JOINTS) { const j = shape.j[n]; body.get(n, j); j.x -= k.x; j.y += 0.14 - k.y; j.z -= k.z; } // thicker than the ragdoll, so he lies a little higher
    turnsFromJoints(shape);
    rig.apply(shape, poser.hem.identity(), poser.pom, poser.dangle.identity());
    this.place(k, time);
  }
  private place(k: SkierState, time: number): void {
    const { skins } = this;
    const { camera } = this.ctx;
    this.wear(Math.hypot(camera.position.x - k.x, camera.position.z - k.z) < NEAR ? 0 : 1);
    for (const m of skins) m.position.set(k.x, k.y, k.z);
    const fast = Math.min(1, k.speed / 28);
    this.sway.value.set(0.006 * Math.sin(time * 2.3), 0.012 * fast + 0.004 * Math.sin(time * 5.1), 0.004 + 0.05 * fast);
  }
  dispose(): void {
    for (const m of this.skins) { m.removeFromParent(); (m.material as THREE.Material).dispose(); }
    this.rig.skeleton.dispose();
  }
}
