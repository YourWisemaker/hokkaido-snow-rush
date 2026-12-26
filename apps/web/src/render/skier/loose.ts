import * as THREE from 'three';
import type { Terrain } from '@snow/sim/terrain';

const G = 9.81;
const STEP = 1 / 90;
/** Kit that comes off in a crash. Three linked points per item, dropped on the snow; `points` are in bind space. */
export class Loose {
  live = false;
  private pos = new Float64Array(9);
  private prev = new Float64Array(9);
  private len: number[];
  private rest: THREE.Matrix4;
  private acc = 0;

  constructor(private points: [THREE.Vector3, THREE.Vector3, THREE.Vector3], private grip: number, private radius: number) {
    const [a, b, c] = points;
    this.len = [a.distanceTo(b), b.distanceTo(c), c.distanceTo(a)];
    this.rest = frame(a, b, c, new THREE.Matrix4()).invert();
  }

  /** Let go of the body: `m` is the item's current figure-space matrix, origin the figure in the world. */
  release(m: THREE.Matrix4, ox: number, oy: number, oz: number, vx: number, vy: number, vz: number, spin: number): void {
    this.live = true; this.acc = 0;
    this.points.forEach((p, i) => {
      A.copy(p).applyMatrix4(m);
      const o = i * 3;
      this.pos[o] = A.x + ox; this.pos[o + 1] = A.y + oy; this.pos[o + 2] = A.z + oz;
      const k = (i - 1) * spin; // ends leave at different speeds, so it tumbles
      this.prev[o] = this.pos[o] - (vx + k * 0.6) * STEP; this.prev[o + 1] = this.pos[o + 1] - (vy + k) * STEP; this.prev[o + 2] = this.pos[o + 2] - (vz - k * 0.5) * STEP;
    });
  }

  step(dt: number, terrain: Terrain): void {
    const { pos, prev } = this;
    for (this.acc = Math.min(this.acc + dt, 0.1); this.acc >= STEP; this.acc -= STEP) {
      for (let o = 0; o < 9; o++) {
        const d = (pos[o] - prev[o]) * 0.998;
        prev[o] = pos[o];
        pos[o] += d - (o % 3 === 1 ? G * STEP * STEP : 0);
      }
      for (let it = 0; it < 5; it++) for (let i = 0; i < 3; i++) {
        const a = i * 3, b = ((i + 1) % 3) * 3;
        const dx = pos[b] - pos[a], dy = pos[b + 1] - pos[a + 1], dz = pos[b + 2] - pos[a + 2], d = Math.hypot(dx, dy, dz) || 1e-6, f = ((d - this.len[i]) / d) * 0.5;
        pos[a] += dx * f; pos[a + 1] += dy * f; pos[a + 2] += dz * f;
        pos[b] -= dx * f; pos[b + 1] -= dy * f; pos[b + 2] -= dz * f;
      }
      for (let o = 0; o < 9; o += 3) {
        const floor = terrain.height(pos[o], pos[o + 2]) + this.radius;
        if (pos[o + 1] >= floor) continue;
        pos[o + 1] = floor;
        const dx = pos[o] - prev[o], dz = pos[o + 2] - prev[o + 2], v = Math.hypot(dx, dz) || 1e-9;
        const keep = Math.max(0, 1 - 0.8 * STEP - (this.grip * G * STEP * STEP) / v);
        prev[o] = pos[o] - dx * keep; prev[o + 2] = pos[o + 2] - dz * keep;
        prev[o + 1] = floor + (prev[o + 1] - floor) * -0.25;
      }
    }
  }

  matrix(out: THREE.Matrix4, ox: number, oy: number, oz: number): void {
    const p = this.pos;
    frame(A.set(p[0] - ox, p[1] - oy, p[2] - oz), B.set(p[3] - ox, p[4] - oy, p[5] - oz), C.set(p[6] - ox, p[7] - oy, p[8] - oz), out).multiply(this.rest);
  }
}
const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3();
function frame(a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, out: THREE.Matrix4): THREE.Matrix4 {
  X.subVectors(b, a).normalize();
  Y.subVectors(c, a); Y.addScaledVector(X, -Y.dot(X)).normalize();
  Z.crossVectors(X, Y);
  return out.makeBasis(X, Y, Z).setPosition(a);
}
