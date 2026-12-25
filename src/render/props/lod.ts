import * as THREE from 'three';

/** Index of the level that draws something `d` metres away, ranges being where each level ends. */
export function levelAt(ranges: number[], d: number): number {
  let i = 0;
  while (i < ranges.length && d >= ranges[i]) i++;
  return i;
}

/**
 * Things that stand still, drawn by the level their distance from the camera calls for.
 * One range per level ends it; past the last level's range, if it has one, nothing is drawn.
 */
export class Lod {
  private at: Float32Array;
  private n = 0;
  constructor(readonly levels: THREE.InstancedMesh[], private ranges: number[]) {
    this.at = new Float32Array(levels[0].instanceMatrix.count * 16);
  }
  clear(): void { this.n = 0; }
  add(m: THREE.Matrix4): void {
    if (this.n * 16 < this.at.length) m.toArray(this.at, this.n++ * 16);
  }
  /** Sort the instances into levels. `x`, `z` are the camera in the meshes' own space. */
  split(x: number, z: number): void {
    for (const m of this.levels) m.count = 0;
    for (let i = 0; i < this.n; i++) {
      const o = i * 16, m = this.levels[levelAt(this.ranges, Math.hypot(this.at[o + 12] - x, this.at[o + 14] - z))];
      if (!m) continue;
      const to = m.instanceMatrix.array, t = m.count++ * 16;
      for (let k = 0; k < 16; k++) to[t + k] = this.at[o + k];
    }
    for (const m of this.levels) { m.instanceMatrix.needsUpdate = true; m.computeBoundingSphere(); m.frustumCulled = true; }
  }
}
