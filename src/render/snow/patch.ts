import * as THREE from 'three';
import { Fn, attribute, float, instanceIndex, min, positionGeometry, select, smoothstep, texture } from 'three/tsl';
import type { Node } from 'three/webgpu';
import type { FrameCtx } from '../../contracts';
import { OFFS, ROWS, type Ground } from './ground';
import type { Tracks } from './tracks';

const NS = 60, NU = 32; // cells of the near strip mesh, about 30 m along the hill and 16 m across
const AHEAD = 24; // of those rows, how many lie below the skier
const FLOATS = 32; // per cell: four corners of x y z u | slopeX slopeZ halfWidth centreSlope
const FADE = 5; // cells over which the dents ease out towards the border
const DEPTH = 0.6; // the skis sink 10 cm, so a 20 cm trench is dented about that far and shaded for the rest

type Corner = { position: Node<'vec3'>; u: Node<'float'>; slope: Node<'vec2'>; width: Node<'float'>; bend: Node<'float'> };

/** Reads the four corners of a cell and lays a fine grid exactly on the two triangles the strip mesh would draw there. */
export function corner(): Corner {
  const at = (k: number) => attribute<'vec4'>(`p${k}`, 'vec4'), fu = positionGeometry.x, fs = positionGeometry.y;
  const first = fu.add(fs).lessThanEqual(1);
  const lerp = (o: number) => {
    const a = at(o), b = at(o + 2), d = at(o + 4), e = at(o + 6);
    return select(first, a.add(b.sub(a).mul(fu)).add(d.sub(a).mul(fs)), e.add(d.sub(e).mul(fu.oneMinus())).add(b.sub(e).mul(fs.oneMinus())));
  };
  const p = lerp(0), q = lerp(1);
  return { position: p.xyz, u: p.w, slope: q.xy, width: q.z, bend: q.w };
}

/** How far the tracks push a patch vertex down, fading to nothing at the border so it meets the strips. */
export function dent(tracks: Tracks, xz: Node<'vec2'>): Node<'float'> {
  const { uNear } = tracks.uniforms, cell = float(instanceIndex);
  return Fn(() => {
    const col = cell.mod(NU).add(positionGeometry.x), row = cell.div(NU).floor().add(positionGeometry.y);
    const rim = min(min(col, col.negate().add(NU)), min(row, row.negate().add(NS)));
    const t = texture(tracks.near.texture, xz.sub(uNear.xy).div(uNear.z)).level(float(1));
    return t.g.sub(t.r).mul(DEPTH).mul(smoothstep(0.5, FADE, rim));
  })();
}

/** A finely divided piece of ground around the skier, really dented by the tracks. The strips dip out of sight below it. */
export class Patch {
  readonly mesh: THREE.Mesh;
  private data = new Float32Array(NS * NU * FLOATS);
  private buf = new THREE.InstancedInterleavedBuffer(this.data, FLOATS, 1).setUsage(THREE.DynamicDrawUsage);
  private geo = new THREE.InstancedBufferGeometry();
  private key = '';

  constructor(private scene: THREE.Scene, private ground: Ground, mat: THREE.Material, split: number, private hole: THREE.Vector4) {
    const pos: number[] = [], idx: number[] = [], n = split + 1;
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) pos.push(c / split, r / split, 0);
    for (let r = 0; r < split; r++) for (let c = 0; c < split; c++) { const a = r * n + c, d = a + n; idx.push(a, a + 1, d, a + 1, d + 1, d); }
    this.geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); this.geo.setIndex(idx);
    for (let k = 0; k < 8; k++) this.geo.setAttribute(`p${k}`, new THREE.InterleavedBufferAttribute(this.buf, 4, k * 4));
    this.geo.instanceCount = NS * NU;
    this.mesh = new THREE.Mesh(this.geo, mat);
    this.mesh.receiveShadow = true; this.mesh.frustumCulled = false; this.mesh.matrixAutoUpdate = false; this.mesh.visible = false;
    scene.add(this.mesh);
  }

  update({ skier, terrain }: FrameCtx): void {
    const { ground } = this, s = -skier.z, u = skier.x - terrain.center(s);
    let mid = 0;
    while (mid < OFFS.length - 1 && OFFS[mid + 1] <= u) mid++;
    const c0 = Math.max(0, Math.min(OFFS.length - 1 - NU, mid - NU / 2)), at = ground.rowAt(s), r0 = at - (NS - AHEAD);
    const key = `${c0},${r0},${ground.version}`;
    if (key === this.key) return;
    this.key = key;
    const strips = [Math.floor(r0 / ROWS), Math.floor((r0 + NS) / ROWS)];
    const ready = Number.isFinite(at) && ground.fine(strips[0]) && ground.fine(strips[1]);
    this.mesh.visible = !!ready;
    if (!ready) { this.hole.set(0, 0, 0, 0); return; }
    this.fill(c0, r0);
    // Strictly inside the border: the strips keep their own edge there.
    const from = this.data[2] + this.mesh.position.z, to = this.data[((NS - 1) * NU) * FLOATS + 18] + this.mesh.position.z;
    this.hole.set(OFFS[c0] + 0.1, OFFS[c0 + NU] - 0.1, to + 0.1, from - 0.1);
  }

  private fill(c0: number, r0: number): void {
    const { ground, data } = this, cols = OFFS.length, base = ground.fine(Math.floor(r0 / ROWS))!.position;
    this.mesh.position.copy(base); this.mesh.updateMatrix(); this.mesh.updateMatrixWorld(true);
    for (let r = 0, o = 0; r < NS; r++) {
      const row = r0 + r, i = Math.floor(row / ROWS), m = ground.fine(i)!, a = m.geometry.attributes;
      const P = a.position.array, G = a.aSlope.array, U = a.aCourse.array, dx = m.position.x - base.x, dy = m.position.y - base.y, dz = m.position.z - base.z;
      for (let c = 0; c < NU; c++) for (let k = 0; k < 4; k++, o += 8) {
        const v = (row - i * ROWS + (k >> 1)) * cols + c0 + c + (k & 1);
        data[o] = P[v * 3] + dx; data[o + 1] = P[v * 3 + 1] + dy; data[o + 2] = P[v * 3 + 2] + dz; data[o + 3] = U[v * 3];
        data[o + 4] = G[v * 2]; data[o + 5] = G[v * 2 + 1]; data[o + 6] = U[v * 3 + 1]; data[o + 7] = U[v * 3 + 2];
      }
    }
    this.buf.needsUpdate = true;
  }

  dispose(): void { this.scene.remove(this.mesh); this.geo.dispose(); }
}

/** Drops the strip vertices that the patch covers. */
export const sink = (hole: Node<'vec4'>, u: Node<'float'>, z: Node<'float'>) =>
  select(u.greaterThan(hole.x).and(u.lessThan(hole.y)).and(z.greaterThan(hole.z)).and(z.lessThan(hole.w)), float(-1.5), float(0));
