import * as THREE from 'three';
import {
  abs, attribute, cameraPosition, cameraProjectionMatrix, cameraViewMatrix, float, length, max, min, mix, modelWorldMatrix, mrt, positionGeometry,
  positionWorld, smoothstep, sin, texture, uv, varying, vec2, vec3, vec4,
} from 'three/tsl';
import { MeshBasicNodeMaterial, type Node } from 'three/webgpu';
import type { Atmosphere } from '../../contracts';
import type { Terrain } from '../../sim/terrain';
import { applyAtmosphere } from '../atmosphere';
import { S } from './textures';

/** Additive light must only be dimmed by fog, never have the fog colour added on top. */
function dimmed(atmos: Atmosphere, col: Node<'vec3'>, rel: Node<'vec3'>, y: Node<'float'>): Node<'vec3'> {
  const d = max(length(rel), 1e-3), dir = rel.div(d);
  return applyAtmosphere(atmos, col, dir, d, y).sub(applyAtmosphere(atmos, vec3(0), dir, d, y));
}

/**
 * Pooled camera-facing sprites. `add` = lantern halos and coin glints, otherwise soft steam and smoke.
 * Positions are relative to the parent group.
 */
export class Sprites {
  readonly mesh: THREE.Mesh<THREE.InstancedBufferGeometry, MeshBasicNodeMaterial>;
  private pos: THREE.InstancedBufferAttribute;
  private col: THREE.InstancedBufferAttribute;
  private n = 0;

  constructor(atmos: Atmosphere, private cap: number, add: boolean, surfaces: THREE.DataArrayTexture) {
    const quad = new THREE.PlaneGeometry(2, 2);
    const g = new THREE.InstancedBufferGeometry();
    g.setIndex(quad.index);
    g.setAttribute('position', quad.attributes.position);
    this.pos = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4).setUsage(THREE.DynamicDrawUsage);
    this.col = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('aPos', this.pos);
    g.setAttribute('aCol', this.col);

    const mat = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, fog: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending });
    mat.mrtNode = mrt({ velocity: vec4(0) }); // keep the motion of whatever is behind
    const at = attribute<'vec4'>('aPos', 'vec4'), tintA = attribute<'vec4'>('aCol', 'vec4');
    const world = modelWorldMatrix.mul(vec4(at.xyz, 1)), view = cameraViewMatrix.mul(world);
    const size = max(at.w, view.z.negate().mul(add ? 0.004 : 0));
    let corner: Node<'vec3'> = view.xyz.add(vec3(positionGeometry.xy.mul(size), 0));
    // Halos are drawn a little towards the camera so the lantern does not cut them in half.
    if (add) corner = corner.mul(min(float(0.5), float(0.45).div(max(view.z.negate(), 1))).oneMinus());
    mat.vertexNode = cameraProjectionMatrix.mul(vec4(corner, 1));

    const tint = varying(tintA), p = varying(positionGeometry.xy), rel = varying(world.xyz.sub(cameraPosition)), y = varying(world.y), seed = varying(at.x.add(at.z));
    const r = length(p);
    if (add) {
      const fall = r.oneMinus().max(0);
      mat.colorNode = vec4(dimmed(atmos, tint.rgb.mul(fall.pow(2.5).add(fall.pow(8).mul(0.35))).mul(tint.a), rel, y), 1);
    } else {
      const lit = tint.rgb.mul(mix(vec3(1, 0.98, 0.96), atmos.uSkyHorizon.mul(1.5).add(0.1), atmos.uNight.mul(0.6).add(0.25))).mul(atmos.uNight.mul(-0.45).add(1));
      // Torn into wisps by drifting noise, so steam does not read as soft balls.
      const wisp = texture(surfaces, p.mul(0.3).add(vec2(seed.mul(0.37), atmos.uTime.mul(-0.05)))).depth(float(S.water).toInt()).gb;
      const d = max(length(rel), 1e-3);
      mat.colorNode = vec4(applyAtmosphere(atmos, lit, rel.div(d), d, y),
        tint.a.mul(smoothstep(1, 0.15, r.add(wisp.x.sub(0.5).mul(0.7)))).mul(smoothstep(0.3, 0.75, wisp.y).add(0.45)).mul(smoothstep(1, 4, d)));
    }
    this.mesh = new THREE.Mesh(g, mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 4;
  }
  clear(): void { this.n = 0; }
  push(x: number, y: number, z: number, size: number, r: number, g: number, b: number, a: number): void {
    if (this.n >= this.cap) return;
    this.pos.setXYZW(this.n, x, y, z, size);
    this.col.setXYZW(this.n++, r, g, b, a);
  }
  flush(): void {
    this.mesh.geometry.instanceCount = this.n;
    this.mesh.visible = this.n > 0;
    this.pos.needsUpdate = this.col.needsUpdate = true;
  }
  dispose(): void { this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}

export type DecalStyle = 'glow' | 'line' | 'shade';

/**
 * Flat layers over the real ground: warm window light (additive), sprayed kicker lines and contact shade.
 * One merged buffer each, refilled when the chunk window changes.
 */
export class GroundDecals {
  readonly mesh: THREE.Mesh<THREE.BufferGeometry, MeshBasicNodeMaterial>;
  private pos: Float32Array;
  private col: Float32Array;
  private uv: Float32Array;
  private v = 0;
  private origin = new THREE.Vector3();
  private heights = new WeakMap<object, Float32Array>();

  constructor(atmos: Atmosphere, private cap: number, style: DecalStyle) {
    const g = new THREE.BufferGeometry();
    this.pos = new Float32Array(cap * 3);
    this.col = new Float32Array(cap * 3);
    this.uv = new Float32Array(cap * 2);
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(this.col, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(this.uv, 2));
    const mat = new MeshBasicNodeMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4,
      blending: style === 'glow' ? THREE.AdditiveBlending : THREE.NormalBlending, fog: style !== 'glow',
    });
    mat.mrtNode = mrt({ velocity: vec4(0) });
    const tint = attribute<'vec3'>('color', 'vec3'), at = uv();
    const r = length(at);
    if (style === 'glow') {
      const a = r.oneMinus().max(0).pow(1.7).mul(atmos.uNight);
      mat.colorNode = vec4(dimmed(atmos, tint.mul(a), positionWorld.sub(cameraPosition), positionWorld.y), 1);
    } else if (style === 'line') {
      const lit = tint.mul(atmos.uSunColor.mul(atmos.uNight.oneMinus().mul(0.55)).add(atmos.uShadowTint.mul(0.7)).add(0.12));
      mat.colorNode = vec4(lit, smoothstep(1, 0.55, abs(at.y)).mul(sin(at.x.mul(40)).mul(0.15).add(0.85)).mul(0.92));
    } else {
      // Blue occlusion where walls and posts meet the snow.
      mat.colorNode = vec4(atmos.uShadowTint.mul(0.42), r.oneMinus().max(0).pow(1.2).mul(0.7));
    }
    this.mesh = new THREE.Mesh(g, mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = style === 'shade' ? 0 : 1;
  }
  begin(origin: THREE.Vector3): void { this.v = 0; this.origin.copy(origin); }
  /**
   * A grid of `nx` by `nz` cells centred on (x, z), draped on the terrain. uv runs -1..1.
   * Give a `key` that lives as long as the patch to sample the ground only once.
   */
  patch(t: Terrain, x: number, z: number, w: number, d: number, nx: number, nz: number, color: THREE.Color, key?: object): void {
    if (this.v + nx * nz * 6 > this.cap) return;
    let ys = key && this.heights.get(key);
    if (!ys) {
      ys = new Float32Array((nx + 1) * (nz + 1));
      for (let i = 0; i <= nx; i++) for (let j = 0; j <= nz; j++) ys[i * (nz + 1) + j] = t.height(x + (i / nx - 0.5) * w, z + (j / nz - 0.5) * d);
      if (key) this.heights.set(key, ys);
    }
    const vert = (i: number, j: number) => {
      const u = (i / nx) * 2 - 1, q = (j / nz) * 2 - 1;
      this.pos.set([x + (u * w) / 2 - this.origin.x, ys[i * (nz + 1) + j] + 0.11 - this.origin.y, z + (q * d) / 2 - this.origin.z], this.v * 3);
      this.col.set([color.r, color.g, color.b], this.v * 3);
      this.uv.set([u, q], this.v * 2);
      this.v++;
    };
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
      vert(i, j); vert(i, j + 1); vert(i + 1, j);
      vert(i + 1, j); vert(i, j + 1); vert(i + 1, j + 1);
    }
  }
  end(): void {
    const g = this.mesh.geometry;
    g.setDrawRange(0, this.v);
    this.mesh.visible = this.v > 0;
    for (const a of Object.values(g.attributes)) (a as THREE.BufferAttribute).needsUpdate = true;
  }
  dispose(): void { this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}
