import * as THREE from 'three';
import type { SkierState } from '../../contracts';
import { clamp } from '@snow/sim/math';
import type { Shape } from './rig';

/** Links in a chain of hair. */
export const LINKS = 5;
/** Where each chain hangs in the bind pose, from its root down: the braid on her left, the lock on her right, the long hair in three parts, a second braid on the right. Knots are evenly spaced in height. */
const back = (x: number) => ({ top: 1.62, low: 1.0, line: [[x * 0.8, 1.62, 0.1], [x, 1.5, 0.125], [x, 1.36, 0.148], [x, 1.2, 0.168], [x, 1.0, 0.185]] });
const REST = [
  { top: 1.635, low: 1.07, line: [[-0.1, 1.635, -0.022], [-0.126, 1.56, -0.066], [-0.137, 1.47, -0.122], [-0.13, 1.38, -0.156], [-0.122, 1.28, -0.162], [-0.112, 1.07, -0.176]] },
  { top: 1.63, low: 1.35, line: [[0.09, 1.63, -0.045], [0.101, 1.58, -0.066], [0.114, 1.5, -0.1], [0.116, 1.43, -0.135], [0.12, 1.35, -0.142]] },
  back(-0.09), back(0), back(0.09),
  { top: 1.635, low: 1.07, line: [[0.1, 1.635, -0.022], [0.126, 1.56, -0.066], [0.137, 1.47, -0.122], [0.13, 1.38, -0.156], [0.122, 1.28, -0.162], [0.112, 1.07, -0.176]] },
];
/** Middle of a chain at height `y` of the bind pose. */
export function restAt(chain: number, y: number): THREE.Vector3 {
  const { line } = REST[chain];
  let i = 1;
  while (i < line.length - 1 && line[i][1] > y) i++;
  const [a, b] = [line[i - 1], line[i]];
  return new THREE.Vector3(...a).lerp(new THREE.Vector3(...b), clamp((a[1] - y) / (a[1] - b[1]), 0, 1));
}
/** How far down its chain a point at height `y` is, 0 at the root and 1 at the end. */
export const hang = (chain: number, y: number) => clamp((REST[chain].top - y) / (REST[chain].top - REST[chain].low), 0, 0.999);
export const LENGTHS = REST.map(({ top, low }) => top - low);

/** Number of the braid's chain, of the lock's, of the first of the three down the back, and of the right braid's. */
export const BRAID = 0, LOCK = 1, BACK = 2, BRAID_R = 5;
const STEP = 1 / 120, WIND = 1.25, m = new THREE.Matrix4(), a = new THREE.Vector3(), b = new THREE.Vector3(), d = new THREE.Vector3(), pull = new THREE.Vector3(), nape = new THREE.Vector3(), side = new THREE.Vector3(), out = new THREE.Vector3(), up = new THREE.Vector3();

/** Long hair as chains with weight: they hang, trail in the wind, swing out in turns and lie on the back instead of going through it. */
export class Hair {
  /** How far each knot is from where it hangs in the bind pose, as the head sees it. Read by the vertex shader. */
  readonly moved = REST.flatMap(() => Array.from({ length: LINKS + 1 }, () => new THREE.Vector3()));
  private knots = REST.flatMap(({ top, low }, c) => Array.from({ length: LINKS + 1 }, (_, i) => ({ rest: restAt(c, top + ((low - top) * i) / LINKS), at: new THREE.Vector3(), was: new THREE.Vector3(), speed: new THREE.Vector3(), root: i === 0, i, link: 0, lies: false, back: c >= BACK && c < BRAID_R })));
  private v = new THREE.Vector3(); private time = 0; private left = 0; private fresh = true;

  constructor() { this.knots.forEach((k, n) => { if (!k.root) k.link = k.rest.distanceTo(this.knots[n - 1].rest); }); }

  /** Everything is in the skier's own space, which moves down the hill with them but does not turn. */
  update(k: Pick<SkierState, 'vx' | 'vy' | 'vz'>, s: Shape, head: THREE.Matrix4, dt: number): void {
    if (this.fresh) { for (const n of this.knots) n.at.copy(n.rest).applyMatrix4(head); this.v.set(k.vx, k.vy, k.vz); }
    if (dt > 0 || this.fresh) {
      const settle = this.fresh ? 0.5 : 0, real = Math.max(dt, STEP);
      pull.set(clamp((this.v.x - k.vx) / real, -30, 30), clamp((this.v.y - k.vy) / real, -30, 30), clamp((this.v.z - k.vz) / real, -30, 30)); // thrown the other way when the skier brakes or turns
      this.v.set(k.vx, k.vy, k.vz);
      side.set(1, 0, 0).applyQuaternion(s.chest);
      nape.set(0, 0.215, -0.02).applyQuaternion(s.chest).add(s.j.chest);
      this.left = Math.min(this.left + dt, 0.1) + settle;
      for (; this.left >= STEP; this.left -= STEP) this.step(s, head);
      this.fresh = false;
    }
    m.copy(head).invert();
    this.knots.forEach((n, i) => this.moved[i].copy(n.at).applyMatrix4(m).sub(n.rest));
  }

  private step(s: Shape, head: THREE.Matrix4): void {
    this.time += STEP;
    const fast = this.v.length(), t = this.time;
    for (const n of this.knots) {
      n.was.copy(n.at);
      if (n.root) { n.at.copy(n.rest).applyMatrix4(head); continue; }
      const gust = 1 + 0.22 * Math.sin(t * 9.1 - n.i * 1.1) + 0.14 * Math.sin(t * 14.7 - n.i * 1.7);
      d.copy(this.v).multiplyScalar(-gust); d.x += fast * 0.13 * Math.sin(t * 6.3 - n.i * 0.9); d.y += fast * 0.1 * Math.sin(t * 8.2 - n.i * 1.3);
      n.speed.addScaledVector(d.sub(n.speed), WIND * STEP).addScaledVector(pull, STEP * 0.6); n.speed.y -= 9.8 * STEP;
      n.speed.multiplyScalar(1 - 2.2 * STEP);
      n.at.addScaledVector(n.speed, STEP);
      a.copy(n.rest).applyMatrix4(head); n.at.lerp(a, n.i === 1 ? 0.12 : 0.0025 / n.i); // roots point the way they grow
    }
    for (let pass = 0; pass < 4; pass++) this.knots.forEach((n, i) => {
      if (n.root) return;
      const last = this.knots[i - 1], across = d.subVectors(n.at, s.j.chest).dot(side);
      n.at.addScaledVector(side, (n.rest.x - across) * 0.012); // it keeps to its own side of the back
      if (n.i > 1) { // no sharper bend than this, or it would fold up
        const two = this.knots[i - 2].at, far = d.subVectors(n.at, two).length(), least = 1.75 * n.link;
        if (far < least) n.at.addScaledVector(d.lengthSq() > 1e-8 ? d : side, least / (far || 1) - 1);
      }
      d.subVectors(n.at, last.at);
      n.at.copy(last.at).addScaledVector(d, n.link / (d.length() || 1));
      n.lies = this.lay(n.at, n.was, s, n.back ? 1 : -1);
      this.clear(n.at, s.j.shoulderL, s.j.elbowL, 0.08); this.clear(n.at, s.j.shoulderR, s.j.elbowR, 0.08);
    });
    for (const n of this.knots) n.speed.subVectors(n.at, n.was).divideScalar(STEP).clampLength(0, n.lies ? 1.5 : 12); // cloth holds what lies on it
  }
  /** Keeps a point on its own side of the trunk, behind the back (1) or before the breast (-1), and tells whether it touches. */
  private lay(p: THREE.Vector3, was: THREE.Vector3, s: Shape, way: 1 | -1): boolean {
    const thick = 0.145 + 0.06 * (1 - up.set(0, 1, 0).applyQuaternion(s.chest).y); // bent forward, the robe stands off the back
    let deep = false;
    for (const [one, two, turn, from, to] of [[s.j.pelvis, s.j.chest, s.pelvis, thick, thick], [s.j.chest, nape, s.chest, thick, 0.12]] as const) {
      b.subVectors(two, one);
      const t = d.subVectors(p, one).dot(b) / b.lengthSq();
      if (t < 0 || t > 1) continue; // past the end of this part of the trunk
      out.set(0, 0, way).applyQuaternion(turn).addScaledVector(b, -out.dot(b) / b.lengthSq()).normalize();
      const short = from + (to - from) * t - d.dot(out);
      if (short > 0) { p.addScaledVector(out, short); was.addScaledVector(out, short); deep = true; } // moved, not thrown
    }
    return deep;
  }
  /** Moves a point out of a limb of radius `r`. */
  private clear(p: THREE.Vector3, one: THREE.Vector3, two: THREE.Vector3, r: number): void {
    b.subVectors(two, one);
    const far = d.subVectors(p, one).addScaledVector(b, -clamp(d.dot(b) / b.lengthSq(), 0, 1)).length();
    if (far < r && far > 1e-5) p.addScaledVector(d, r / far - 1);
  }
}
