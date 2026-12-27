import * as THREE from 'three';
import type { FrameCtx } from '../../contracts';
import type { Terrain } from '@snow/sim/terrain';

export const LEN = 32; // metres of descent per strip
export const ROWS = 64;
export const STEPS = [1, 2, 8]; // row stride per level of detail
const NEAR = 3, MID = 6; // strips from the camera drawn at level 0 and 1
export const BEHIND = 11; // strips kept uphill, so the tracks have ground under them for 350 m
const BUDGET_MS = 2;

/** Lateral vertex offsets from the course centre. Every strip and level shares them, so shared edges match exactly. */
export const OFFS: number[] = (() => {
  const half: number[] = [];
  for (let x = 0; x < 26; x += 0.5) half.push(x);
  for (let x = 26; x < 90; x += 1) half.push(x);
  for (let x = 90, d = 4; x < 1150; x += d, d *= 1.22) half.push(x);
  return [...half.slice(1).reverse().map((v) => -v), ...half];
})();
const COLS = OFFS.length;

/** Where strip i begins. A kicker lip too close to the border pushes it uphill, so every lip falls well inside one strip. */
export function edgeOf(terrain: Terrain, i: number): number {
  const s = i * LEN, k = terrain.kickersIn(s - 1.5, s + 1).find((q) => q.s > s - 1.5 && q.s < s + 1);
  return k ? k.s - 2 : s;
}

/** Row positions in one strip: 0.5 m apart, bent so that a kicker lip always sits exactly on a row of every level. */
export function rowsOf(terrain: Terrain, i: number): { s: Float64Array; lip: number } {
  const s0 = edgeOf(terrain, i), s1 = edgeOf(terrain, i + 1), s = new Float64Array(ROWS + 1);
  const k = terrain.kickersIn(s0, s1).find((q) => q.s > s0 && q.s < s1);
  if (!k) { for (let r = 0; r <= ROWS; r++) s[r] = s0 + (r / ROWS) * (s1 - s0); return { s, lip: -1 }; }
  const lip = Math.min(56, Math.max(8, Math.round((k.s - s0) / 4) * 8));
  for (let r = 0; r <= ROWS; r++) {
    s[r] = r <= lip ? s0 + ((k.s - s0) * r) / lip
      : r <= lip + 2 ? k.s + 0.45 * (r - lip)
        : k.s + 0.9 + ((s1 - k.s - 0.9) * (r - lip - 2)) / (ROWS - lip - 2);
  }
  return { s, lip };
}

function indices(step: number, across: number): THREE.BufferAttribute {
  const idx: number[] = [];
  for (let r = 0; r < ROWS / step; r++) for (let c = 0; c < COLS - 1; c += across) {
    const a = r * COLS + c, d = a + COLS;
    idx.push(a, a + across, d, a + across, d + across, d);
  }
  return new THREE.BufferAttribute(new Uint16Array(idx), 1);
}

export interface Arrays { position: Float32Array; aSlope: Float32Array; aMorph: Float32Array; aCourse: Float32Array }

/** Fills one strip a few rows at a time. Heights are the cost, everything else is arithmetic on them. */
export class StripJob {
  readonly rows: number;
  private r = -1;
  private readonly at: Float64Array;
  private readonly h: Float64Array; // one ghost row either side for slopes
  private readonly lip: number;
  readonly x0: number;
  readonly y0: number;

  constructor(private terrain: Terrain, readonly i: number, readonly lod: number, readonly out: Arrays) {
    const step = STEPS[lod], { s, lip } = rowsOf(terrain, i);
    this.rows = ROWS / step;
    this.lip = lip < 0 ? -9 : lip / step;
    this.at = new Float64Array(this.rows + 3);
    for (let r = 0; r <= this.rows; r++) this.at[r + 1] = s[r * step];
    this.at[0] = s[0] - 0.5; this.at[this.rows + 2] = s[ROWS] + 0.5;
    this.h = new Float64Array((this.rows + 3) * COLS);
    this.x0 = terrain.center((i + 0.5) * LEN);
    this.y0 = terrain.profile(i * LEN);
  }

  /** True when the strip is complete. */
  run(until: number): boolean {
    const { terrain, h, at } = this, filled = this.r > this.rows + 1;
    while (this.r <= this.rows + 1) {
      const row = this.r + 1, s = at[row], c = terrain.center(s);
      for (let k = 0, v = row * COLS; k < COLS; k++, v++) h[v] = terrain.height(c + OFFS[k], -s) - this.y0;
      this.r++;
      if (performance.now() > until) return false;
    }
    if (!filled && until !== Infinity) return false; // the final pass gets a frame of its own
    this.finish();
    return true;
  }

  private finish(): void {
    const { terrain, h, at, rows, lip } = this;
    const { position: P, aSlope: G, aMorph: M, aCourse: U } = this.out;
    const s0 = this.i * LEN;
    for (let r = 0, v = 0; r <= rows; r++) {
      const row = r + 1, s = at[row], c = terrain.center(s), hw = terrain.halfWidth(s), cs = terrain.center(s + 0.5) - terrain.center(s - 0.5);
      // Edge rows use the same half metre either side in both neighbours, so the lighting has no seam. The lip keeps a hard crease.
      const edgeA = r === 0 && rows, edgeB = r === rows;
      const a = edgeB ? this.ghostIn(rows, -0.5) : null, b = edgeA ? this.ghostIn(0, 0.5) : null;
      for (let k = 0; k < COLS; k++, v++) {
        const o = row * COLS + k, y = h[o];
        const l = Math.max(0, k - 1), q = Math.min(COLS - 1, k + 1);
        const gx = (h[o - k + q] - h[o - k + l]) / (OFFS[q] - OFFS[l]);
        const y1 = a ? a[k] : h[o - COLS], s1 = a ? s - 0.5 : at[row - 1];
        const y2 = b ? b[k] : h[o + COLS], s2 = b ? s + 0.5 : at[row + 1];
        const gs = r === lip ? (y - y1) / (s - s1) : (y2 - y1) / (s2 - s1);
        P[v * 3] = c + OFFS[k] - this.x0; P[v * 3 + 1] = y; P[v * 3 + 2] = s0 - s;
        G[v * 2] = gx; G[v * 2 + 1] = gx * cs - gs; // d/dx and d/dz of the height
        U[v * 3] = OFFS[k]; U[v * 3 + 1] = hw; U[v * 3 + 2] = cs;
      }
    }
    // Morph target: what the next coarser strip shows at the same spot.
    const up = this.lod < 2 ? STEPS[this.lod + 1] / STEPS[this.lod] : 1;
    for (let r = 0, v = 0; r <= rows; r++) {
      const lo = r - (r % up), hi = Math.min(rows, lo + up), t = r === lo ? 0 : (at[r + 1] - at[lo + 1]) / (at[hi + 1] - at[lo + 1]);
      for (let k = 0; k < COLS; k++, v++) {
        const a = lo * COLS + k, b = hi * COLS + k;
        M[v * 3] = P[a * 3 + 1] + (P[b * 3 + 1] - P[a * 3 + 1]) * t;
        M[v * 3 + 1] = G[a * 2] + (G[b * 2] - G[a * 2]) * t;
        M[v * 3 + 2] = G[a * 2 + 1] + (G[b * 2 + 1] - G[a * 2 + 1]) * t;
      }
    }
  }

  private ghostIn(r: number, ds: number): Float64Array {
    const s = this.at[r + 1] + ds, c = this.terrain.center(s), g = new Float64Array(COLS);
    for (let k = 0; k < COLS; k++) g[k] = this.terrain.height(c + OFFS[k], -s) - this.y0;
    return g;
  }
}

type Strip = THREE.Mesh<THREE.BufferGeometry>;
const lodFor = (d: number) => (d <= NEAR ? 0 : d <= MID ? 1 : 2);

/** The endless hill as strips across the fall line, nearest ones finest, blended so no change is ever seen. */
export class Ground {
  private live = new Map<number, { mesh: Strip; lod: number }>();
  private pools: Strip[][] = STEPS.map(() => []);
  private index: THREE.BufferAttribute[];
  private view = new THREE.Frustum(); private proj = new THREE.Matrix4(); private box = new THREE.Box3();
  private job: { job: StripJob; mesh: Strip } | null = null;
  private last = NaN;
  /** Changes whenever a strip does. */
  version = 0;

  /** coarse: no strip at full detail, every second column left out, and nothing drawn outside the picture. */
  constructor(private scene: THREE.Scene, private terrain: Terrain, private mat: THREE.Material, private coarse = false) { this.index = STEPS.map((step) => indices(step, coarse ? 2 : 1)); }

  private lodAt(d: number): number { return this.coarse ? (d <= NEAR ? 1 : 2) : lodFor(d); }

  /** A strip is over two kilometres wide, so the sphere Three culls with always touches the picture. Its box does not. */
  private cull(camera: THREE.Camera): void {
    this.view.setFromProjectionMatrix(this.proj.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse), camera.coordinateSystem);
    for (const { mesh } of this.live.values()) mesh.visible = this.view.intersectsBox(this.box.copy(mesh.geometry.boundingBox!).translate(mesh.position));
  }

  update(c: FrameCtx): void {
    this.build(c);
    if (this.coarse) this.cull(c.camera);
  }

  private build(c: FrameCtx): void {
    const at = Math.floor(-c.camera.position.z / LEN), end = at + Math.ceil(c.quality.viewDistance / LEN);
    const jumped = !(Math.abs(at - this.last) <= 1);
    this.last = at;
    for (const [i, m] of this.live) if (i < at - BEHIND - 1 || i > end + 1) { this.release(m); this.live.delete(i); }
    const until = jumped ? Infinity : performance.now() + BUDGET_MS;
    do {
      if (!this.job && !this.pick(at, end)) return;
      const { job, mesh } = this.job!;
      if (!job.run(until)) return;
      this.job = null;
      this.show(job, mesh);
    } while (performance.now() < until);
  }

  /** Strip i if it is showing at full detail. */
  fine(i: number): Strip | null { const m = this.live.get(i); return m && m.lod === 0 ? m.mesh : null; }

  /** The mesh row at or above s, counted over all strips. NaN while that strip is not there at full detail. */
  rowAt(s: number): number {
    const guess = Math.floor(s / LEN), i = s < edgeOf(this.terrain, guess) ? guess - 1 : s >= edgeOf(this.terrain, guess + 1) ? guess + 1 : guess;
    const m = this.fine(i);
    if (!m) return NaN;
    const P = m.geometry.attributes.position.array, z = -s - m.position.z;
    let r = 0;
    while (r < ROWS - 1 && P[(r + 1) * COLS * 3 + 2] > z) r++;
    return i * ROWS + r;
  }

  /** Holes first, then detail, nearest first. */
  private pick(at: number, end: number): boolean {
    let best = -1, score = Infinity;
    for (let i = at - BEHIND; i <= end; i++) {
      const d = Math.abs(i - at), want = this.lodAt(d), have = this.live.get(i);
      if (have && have.lod === want) continue;
      const q = d + (have ? (want > have.lod ? 200 : 0) : d > MID ? 50 : -100);
      if (q < score) { score = q; best = i; }
    }
    if (score === Infinity) return false;
    const lod = this.lodAt(Math.abs(best - at));
    const mesh = this.pools[lod].pop() ?? this.make(lod);
    const a = mesh.geometry.attributes;
    this.job = { mesh, job: new StripJob(this.terrain, best, lod, Object.fromEntries(Object.entries(a).map(([k, v]) => [k, v.array])) as unknown as Arrays) };
    return true;
  }

  private show(job: StripJob, mesh: Strip): void {
    const old = this.live.get(job.i);
    if (old) this.release(old);
    for (const k in mesh.geometry.attributes) mesh.geometry.attributes[k].needsUpdate = true;
    mesh.position.set(job.x0, job.y0, -job.i * LEN);
    mesh.updateMatrix(); mesh.updateMatrixWorld(true);
    mesh.geometry.computeBoundingSphere();
    if (this.coarse) mesh.geometry.computeBoundingBox();
    mesh.visible = true;
    this.live.set(job.i, { mesh, lod: job.lod });
    this.version++;
  }

  private release(m: { mesh: Strip; lod: number }): void { m.mesh.visible = false; this.pools[m.lod].push(m.mesh); }

  private make(lod: number): Strip {
    const g = new THREE.BufferGeometry(), n = (ROWS / STEPS[lod] + 1) * COLS;
    for (const [k, size] of [['position', 3], ['aSlope', 2], ['aMorph', 3], ['aCourse', 3]] as const) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(n * size), size));
    g.setIndex(this.index[lod]);
    const m = new THREE.Mesh(g, this.mat);
    m.receiveShadow = true; m.matrixAutoUpdate = false; m.visible = false; m.userData.lod = lod;
    this.scene.add(m);
    return m;
  }

  dispose(): void {
    for (const m of [...[...this.live.values()].map((l) => l.mesh), ...this.pools.flat(), ...(this.job ? [this.job.mesh] : [])]) { this.scene.remove(m); m.geometry.dispose(); }
  }
}
