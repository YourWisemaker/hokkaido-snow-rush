import { expect, test } from 'vitest';
import * as THREE from 'three';
import type { FrameCtx } from '../src/contracts';
import { createAtmosphere } from '../src/render/atmosphere';
import { BearFigure } from '../src/render/skier/bear';
import { WOLF } from '../src/render/skier/wolf';
import type { Terrain } from '@snow/sim/terrain';

const flat = { height: () => 0, normal: (_x: number, _z: number, n: { x: number; y: number; z: number }) => Object.assign(n, { x: 0, y: 1, z: 0 }) } as unknown as Terrain;
/** Where a bone's bind point is after a second of the given mode. */
const posed = (pelt: typeof WOLF | undefined, mode: 'beside' | 'rear' | 'dash', seconds = 1) => {
  const ctx = { scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera(), atmos: createAtmosphere() } as unknown as FrameCtx;
  const f = new BearFigure(ctx, pelt); f.visible = true;
  for (let i = 0; i < seconds * 60; i++) f.update({ mode, x: 0, y: 0, z: 0, yaw: 0, speed: 12, side: 1 }, flat, 1 / 60, i / 60);
  const bones = (f as unknown as { bones: THREE.Bone[] }).bones;
  return (i: number, x: number, y: number, z: number) => new THREE.Vector3(x, y, z).applyMatrix4(bones[i].matrixWorld);
};
const HEAD = 3, HIND = 10, at = [0, 0.97, -0.91] as const, foot = [-0.215, 0.2, 0.64] as const;

test('the bear stands up to warn, with the head over the feet', () => {
  const b = posed(undefined, 'rear'), head = b(HEAD, ...at), paw = b(HIND, ...foot);
  expect(head.y).toBeGreaterThan(1.9);
  expect(Math.abs(head.z - paw.z)).toBeLessThan(0.8);
  expect(paw.y).toBeLessThan(0.3);
});
test('the wolf never stands: he gets low, then leaps', () => {
  expect(posed(WOLF, 'rear')(HEAD, ...at).y).toBeLessThan(posed(WOLF, 'beside')(HEAD, ...at).y);
  expect(posed(WOLF, 'rear')(HEAD, ...at).y).toBeGreaterThan(0.2);
  expect(posed(WOLF, 'dash', 0.35)(HEAD, ...at).y).toBeGreaterThan(1.1);
});
