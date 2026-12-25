import { expect, test } from 'vitest';
import * as THREE from 'three';
import { chairsIn, coinSize, ropeHeight } from './layout';
import { Lod } from './lod';

test('rope meets both towers and sags between them', () => {
  expect(ropeHeight(10, 20, 0, 1)).toBe(10);
  expect(ropeHeight(10, 20, 1, 1)).toBe(20);
  expect(ropeHeight(10, 20, 0.5, 1)).toBe(14);
});

test('chairs keep their number as the window slides and as they travel', () => {
  const at = (first: number, end: number, travel: number) => {
    const out = new Map<number, number>();
    chairsIn(first, end, 3, travel, (c, span, t) => out.set(c, span + t));
    return out;
  };
  const a = at(2, 8, 0.4), b = at(3, 9, 0.5);
  expect(a.size).toBe(18);
  for (const [c, p] of b) if (a.has(c)) expect(p - a.get(c)!).toBeCloseTo(0.1);
});

test('a still thing is drawn by the level its distance calls for, and not at all past the last', () => {
  const mesh = () => new THREE.InstancedMesh(new THREE.BufferGeometry(), new THREE.Material(), 4);
  const near = mesh(), far = mesh(), lod = new Lod([near, far], [50, 200]);
  for (const x of [10, 120, 900]) lod.add(new THREE.Matrix4().makeTranslation(x, 0, 0));
  lod.split(0, 0);
  expect([near.count, far.count]).toEqual([1, 1]);
  lod.split(880, 0);
  expect([near.count, far.count, near.instanceMatrix.array[12]]).toEqual([1, 0, 900]);
});

test('a passed coin shrinks to nothing, coins ahead and coins being pulled do not', () => {
  expect([coinSize(-30, false), coinSize(0, false), coinSize(2, false), coinSize(4, true)]).toEqual([1, 1, 0, 1]);
  expect(coinSize(1, false)).toBeGreaterThan(0.3);
  expect(coinSize(1, false)).toBeLessThan(0.7);
});
