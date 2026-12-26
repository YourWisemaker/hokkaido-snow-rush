import * as THREE from 'three';
import { JOINTS, REST, type Joint } from '@snow/sim/ragdoll';
import { BONES, PIVOT, TUCK } from './model';

const V3 = THREE.Vector3, Q4 = THREE.Quaternion;
type V = THREE.Vector3;
type Q = THREE.Quaternion;
const v = (a: readonly number[]) => new V3(a[0], a[1], a[2]);

const LIMB_AXES = [0, 1, 2, 3]; // one hinge per limb
/** Everything a figure's shape needs: joint positions (figure space, world aligned) and turns away from the bind pose. */
export interface Shape { j: Record<Joint, V>; pelvis: Q; chest: Q; head: Q; footL: Q; footR: Q; handL: Q; handR: Q; limp: boolean; hinge: V[] }
export const createShape = (): Shape => ({
  j: Object.fromEntries(JOINTS.map((n) => [n, v(REST[n])])) as Record<Joint, V>,
  pelvis: new Q4(), chest: new Q4(), head: new Q4(), footL: new Q4(), footR: new Q4(), handL: new Q4(), handR: new Q4(), limp: false, hinge: LIMB_AXES.map(() => new V3(1, 0, 0)),
});
export const TURNS = ['pelvis', 'chest', 'head', 'footL', 'footR', 'handL', 'handR'] as const;

const bone = Object.fromEntries(BONES.map((b, i) => [b, i]));
export const SIDES = ['L', 'R'] as const;
export type Side = (typeof SIDES)[number];
const BIND = Object.fromEntries(JOINTS.map((n) => [n, v(REST[n])])) as Record<Joint, V>;
const SPINE = BIND.pelvis.clone().lerp(BIND.chest, 0.5);
export const NECK_AT = v(PIVOT.neck);
const HEM_AT = new V3(0, 1.04, 0.06);
/** Things that hang from another bone: name, what they ride on, where they hinge. */
const HUNG: [string, string, V][] = [
  ['zip', 'chest', v(PIVOT.zip)], ['pass', 'hipR', v(PIVOT.pass)], ['tail', 'head', v(PIVOT.tail)],
  ['strapL', 'poleL', v(PIVOT.strapR).multiply(new V3(-1, 1, 1))], ['strapR', 'poleR', v(PIVOT.strapR)],
];
const POM_AT = v(PIVOT.pom).addScaledVector(new V3(0, 1, 0), -0.035);

const m = new THREE.Matrix4(), X = new V3(), Y = new V3(), Z = new V3(), t1 = new V3(), t2 = new V3(), hinge = new V3();
/** Orthonormal turn with y along `up` and x as near `right` as it can be. */
export function basis(up: V, right: V, out: Q): Q {
  Y.copy(up).normalize();
  X.copy(right).addScaledVector(Y, -right.dot(Y));
  if (X.lengthSq() < 1e-8) X.set(1, 0, 0).addScaledVector(Y, -Y.x);
  X.normalize();
  Z.crossVectors(X, Y);
  return out.setFromRotationMatrix(m.makeBasis(X, Y, Z));
}
/** Axis a limb folds about. Points to the figure's right for both knees and elbows. */
function hingeOf(a: V, k: V, b: V, sign: number, fallback: V): V {
  t1.subVectors(k, a).normalize(); t2.subVectors(b, k).normalize();
  return hinge.crossVectors(t1, t2).multiplyScalar(sign).addScaledVector(fallback, 0.22);
}
const RIGHT = new V3(1, 0, 0);
const ARM_RIGHT = { L: new V3(1, -0.8, 0.3), R: new V3(1, 0.8, -0.3) };
interface Limb { i: number; side: Side; a: Joint; k: Joint; b: Joint; sign: number; bones: [string, string, string, string]; bindUp: Q; bindLow: Q }
const inv = (up: V, right: V) => basis(up, right, new Q4()).invert();
const limb = (i: number, side: Side, a: Joint, k: Joint, b: Joint, sign: number, names: string[]): Limb => {
  const h = hingeOf(BIND[a], BIND[k], BIND[b], sign, sign > 0 ? ARM_RIGHT[side] : RIGHT).clone();
  return { i, side, a, k, b, sign, bones: names.map((n) => n + side) as Limb['bones'], bindUp: inv(BIND[a].clone().sub(BIND[k]), h), bindLow: inv(BIND[k].clone().sub(BIND[b]), h) };
};
const LIMBS = SIDES.flatMap((s, i) => [
  limb(i * 2, s, `hip${s}`, `knee${s}`, `foot${s}`, -1, ['hip', 'thigh', 'knee', 'shin']),
  limb(i * 2 + 1, s, `shoulder${s}`, `elbow${s}`, `hand${s}`, 1, ['arm', 'upper', 'elbow', 'fore']),
]);

const TORSO_BIND = { pelvis: inv(t1.subVectors(BIND.chest, BIND.pelvis).clone(), RIGHT), chest: inv(BIND.chest.clone().sub(BIND.pelvis), RIGHT), head: inv(BIND.head.clone().sub(BIND.chest), RIGHT) };

const q1 = new Q4(), q2 = new Q4(), p1 = new V3(), p2 = new V3(), right = new V3();

/** Fills the turns of a shape from its joint positions alone. Used by the crash body. */
export function turnsFromJoints(s: Shape): void {
  const { j } = s;
  p1.subVectors(j.chest, j.pelvis);
  basis(p1, right.subVectors(j.hipR, j.hipL), s.pelvis).multiply(TORSO_BIND.pelvis);
  basis(p1, right.subVectors(j.shoulderR, j.shoulderL), s.chest).multiply(TORSO_BIND.chest);
  basis(p1.subVectors(j.head, j.chest), right, s.head).multiply(TORSO_BIND.head);
  for (const l of LIMBS) {
    limbTurns(s, l);
    (l.sign > 0 ? s[`hand${l.side}`] : s[`foot${l.side}`]).copy(q2);
  }
}
/** Leaves the upper segment's turn in q1 and the lower one's in q2. */
function limbTurns(s: Shape, l: Limb): void {
  const { j } = s, a = j[l.a], k = j[l.k], b = j[l.b];
  const h = hingeOf(a, k, b, l.sign, right.copy(l.sign > 0 ? ARM_RIGHT[l.side] : RIGHT).applyQuaternion(l.sign > 0 ? s.chest : s.pelvis));
  // A loose limb can pass through straight. Its hinge must not swap ends there: that would spin the hand, and a metre of pole with it, by half a turn.
  if (s.limp) {
    h.normalize();
    const was = s.hinge[l.i];
    if (h.dot(was) < 0) h.negate();
    h.addScaledVector(was, 0.6).normalize();
  }
  s.hinge[l.i].copy(h).normalize();
  basis(p1.subVectors(a, k), h, q1).multiply(l.bindUp);
  basis(p1.subVectors(k, b), h, q2).multiply(l.bindLow);
}

/** Skin matrices for one figure. Bones hold finished "bind to now" transforms, so every inverse bind matrix is identity. */
export class Rig {
  readonly skeleton: THREE.Skeleton;
  /** How far each region is bent on the way to the baked tuck: hip L R, knee L R, elbow L R, waist. */
  readonly flex = [0, 0, 0, 0, 0, 0, 0];
  private mats: THREE.Matrix4[];

  constructor() {
    const bones = BONES.map(() => { const b = new THREE.Bone(); b.matrixAutoUpdate = b.matrixWorldAutoUpdate = false; return b; });
    this.mats = bones.map((b) => b.matrixWorld);
    this.skeleton = new THREE.Skeleton(bones, bones.map(() => new THREE.Matrix4()));
  }

  /** Turn `q` about bind point `from`, which ends up at `to`. */
  set(name: string, q: Q, from: V, to: V): void {
    p2.copy(from).applyQuaternion(q);
    this.mats[bone[name]].makeRotationFromQuaternion(q).setPosition(to.x - p2.x, to.y - p2.y, to.z - p2.z);
  }
  matrix(name: string): THREE.Matrix4 { return this.mats[bone[name]]; }

  apply(s: Shape, hem: Q, pom: Q, dangle: Q): void {
    const { j } = s;
    this.flex[6] = s.pelvis.angleTo(s.chest) / TUCK.waist;
    this.set('pelvis', s.pelvis, BIND.pelvis, j.pelvis);
    this.set('spine', q1.copy(s.pelvis).slerp(s.chest, 0.5), SPINE, p1.copy(j.pelvis).lerp(j.chest, 0.5));
    this.set('chest', s.chest, BIND.chest, j.chest);
    this.set('neck', q1.copy(s.chest).slerp(s.head, 0.5), NECK_AT, p1.copy(NECK_AT).applyMatrix4(this.matrix('chest')));
    this.set('head', s.head, BIND.head, j.head);
    this.matrix('hat').copy(this.matrix('head'));
    this.set('hem', q1.copy(s.pelvis).multiply(hem), HEM_AT, p1.copy(HEM_AT).applyMatrix4(this.matrix('pelvis')));
    for (const l of LIMBS) {
      limbTurns(s, l);
      const [root, up, mid, low] = l.bones;
      const arm = l.sign > 0, slot = (arm ? 4 : 2) + (l.side === 'R' ? 1 : 0);
      this.flex[slot] = q1.angleTo(q2) / (arm ? TUCK.elbow : TUCK.knee);
      if (!arm) this.flex[slot - 2] = q1.angleTo(s.pelvis) / TUCK.hip;
      this.set(up, q1, BIND[l.a], j[l.a]);
      this.set(low, q2, BIND[l.k], j[l.k]);
      this.set(mid, q2.slerp(q1, 0.5), BIND[l.k], j[l.k]);
      this.set(root, q1.slerp(l.sign > 0 ? s.chest : s.pelvis, 0.5), BIND[l.a], j[l.a]);
      const end = l.sign > 0 ? `hand${l.side}` as const : `foot${l.side}` as const;
      const [b1, b2] = l.sign > 0 ? ['hand', 'pole'] : ['boot', 'ski'];
      this.set(b1 + l.side, s[end], BIND[l.b], j[l.b]);
      this.matrix(b2 + l.side).copy(this.matrix(b1 + l.side));
    }
    this.hang(pom, dangle);
  }
  /** Loose bits ride whatever they are fixed to. Run again after a crash has moved the hat or poles. */
  hang(pom: Q, dangle: Q): void {
    this.swing('pom', 'hat', POM_AT, pom);
    for (const [name, on, at] of HUNG) this.swing(name, on, at, dangle);
  }
  private swing(name: string, on: string, at: V, q: Q): void {
    this.matrix(name).copy(this.matrix(on)).multiply(m.makeRotationFromQuaternion(q).setPosition(p1.copy(at).sub(p2.copy(at).applyQuaternion(q))));
  }
}

/** Two-bone reach. Moves `end` back inside the limb's reach when needed and writes the middle joint. */
export function reach(a: V, end: V, l1: number, l2: number, pole: V, mid: V): void {
  t1.subVectors(end, a);
  let d = t1.length() || 1e-4;
  const max = (l1 + l2) * 0.995, min = Math.abs(l1 - l2) + 0.14;
  if (d > max || d < min) { t1.multiplyScalar((d > max ? max : min) / d); d = d > max ? max : min; end.addVectors(a, t1); }
  t1.divideScalar(d);
  const along = (l1 * l1 - l2 * l2 + d * d) / (2 * d), out = Math.sqrt(Math.max(0, l1 * l1 - along * along));
  t2.copy(pole).addScaledVector(t1, -pole.dot(t1)).normalize();
  mid.copy(a).addScaledVector(t1, along).addScaledVector(t2, out);
}
export const LEN = {
  thigh: BIND.hipR.distanceTo(BIND.kneeR), shin: BIND.kneeR.distanceTo(BIND.footR), upper: BIND.shoulderR.distanceTo(BIND.elbowR), fore: BIND.elbowR.distanceTo(BIND.handR),
};
/** Pole direction at the grip in the bind pose, pointing up the shaft. */
export const GRIP_UP = (() => { const f = BIND.handR.clone().sub(BIND.elbowR).normalize(); return new V3(0, 1, 0).addScaledVector(f, -f.y).normalize(); })();
export const HAND_BIND = Object.fromEntries(SIDES.map((s) => [s, inv(GRIP_UP.clone().multiply(new V3(s === 'L' ? -1 : 1, 1, 1)), RIGHT)])) as Record<Side, Q>;
