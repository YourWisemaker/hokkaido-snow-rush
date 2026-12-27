import * as THREE from 'three';
import { expect, test } from 'vitest';
import type { FrameCtx } from '../../contracts';
import { LOCATION_IDS, LOCATIONS } from '@snow/sim/locations';
import { Terrain } from '@snow/sim/terrain';
import { Ground, LEN, OFFS, ROWS, STEPS, StripJob, edgeOf, rowsOf, type Arrays } from './ground';
import { Trail } from './tracks';
import { mark, visitors } from './visitors';

const course = new Terrain(LOCATIONS.rusutsu, 5), terrain = course;
const C = OFFS.length;
function strip(i: number, lod: number, terrain = course): { a: Arrays; job: StripJob } {
  const n = (64 / STEPS[lod] + 1) * C;
  const a = { position: new Float32Array(n * 3), aSlope: new Float32Array(n * 2), aMorph: new Float32Array(n * 3), aCourse: new Float32Array(n * 3) };
  const job = new StripJob(terrain, i, lod, a);
  while (!job.run(0));
  return { a, job };
}

test('neighbouring strips share their edge at every level of detail', () => {
  for (const [near, far] of [[0, 0], [0, 1], [1, 2]]) for (const i of [3, 9, 12]) {
    const p = strip(i, near), q = strip(i + 1, far), from = p.a.position.length / 3 - C;
    for (let c = 0; c < C; c++) {
      const v = (from + c) * 3, w = c * 3;
      expect(p.a.position[v] + p.job.x0).toBeCloseTo(q.a.position[w] + q.job.x0, 3);
      expect(p.a.position[v + 1] + p.job.y0).toBeCloseTo(q.a.position[w + 1] + q.job.y0, 3);
      expect(p.a.position[v + 2] - i * LEN).toBeCloseTo(q.a.position[w + 2] - (i + 1) * LEN, 3);
      expect(p.a.aSlope[(from + c) * 2 + 1]).toBeCloseTo(q.a.aSlope[c * 2 + 1], 3);
    }
  }
});

test('the morph target is the coarser strip', () => {
  const fine = strip(9, 0), coarse = strip(9, 1);
  for (let r = 0; r <= 32; r++) for (let c = 0; c < C; c++) expect(fine.a.aMorph[(r * 2 * C + c) * 3]).toBeCloseTo(coarse.a.position[(r * C + c) * 3 + 1], 3);
});

test('a kicker lip lies on a row that every level keeps', () => {
  const lips = terrain.kickersIn(100, 20000);
  expect(lips.length).toBeGreaterThan(5);
  for (const k of lips) {
    const own = [-1, 0, 1].map((d) => Math.floor(k.s / LEN) + d).find((i) => edgeOf(terrain, i) < k.s && edgeOf(terrain, i + 1) > k.s)!;
    const { s, lip } = rowsOf(terrain, own);
    expect(s[lip]).toBeCloseTo(k.s, 6);
    expect(lip % 8).toBe(0);
    for (let r = 1; r < s.length; r++) expect(s[r]).toBeGreaterThan(s[r - 1]);
  }
});

test('tracks break in the air and on teleports, and survive the ring wrapping', () => {
  const size = 20, data = new Float32Array((size + 2) * 12);
  const t = new Trail(data, 0, size, 0.3, () => {});
  const press = (z: number) => t.press(0, z, 0, 0, 1, 0, 0, 0, 0);
  const strokes = () => new Set(Array.from({ length: size }, (_, i) => data[i * 12 + 3]).filter((v) => v > 0)).size;
  for (let i = 0; i < 5; i++) press(-i * 0.4);
  expect(strokes()).toBe(1);
  t.lift(); press(-3); press(-3.4);
  expect(strokes()).toBe(2);
  press(-300); press(-300.4);
  expect(strokes()).toBe(3);
  for (let i = 0; i < 60; i++) press(-301 - i * 0.4);
  expect(strokes()).toBe(1);
  expect(Array.from(data.slice(0, 12))).toEqual(Array.from(data.slice(size * 12, (size + 1) * 12)));
});

test('the near mesh stays within a few centimetres of the real ground wherever the skier can go', () => {
  for (const id of LOCATION_IDS) {
    const t = new Terrain(LOCATIONS[id], 5), errors: number[] = [];
    let middle = 0;
    for (let s = 500; s < 6000; s += 5) { const q = t.shortcutAt(s); if (q && Math.abs(q.t - 0.5) < 0.02) { middle = s; break; } }
    const i = Math.floor(middle / LEN), { a, job } = strip(i, 0, t), P = a.position;
    for (let r = 0; r < 64; r++) for (let c = 0; c < C - 1; c++) {
      if (Math.abs(OFFS[c]) > 88) continue;
      const v = (r * C + c) * 3, w = v + 3, d = v + C * 3; // centre of the first triangle of each quad
      const at = (k: number) => (P[v + k] + P[w + k] + P[d + k]) / 3;
      errors.push(Math.abs(at(1) + job.y0 - t.height(at(0) + job.x0, at(2) - i * LEN)));
    }
    errors.sort((x, y) => x - y);
    expect(errors[Math.floor(errors.length * 0.99)], id).toBeLessThan(0.06);
  }
});

test('the patch finds the mesh row under the skier, also where a kicker bends the rows', () => {
  const ground = new Ground(new THREE.Scene(), course, new THREE.Material()), kicker = course.kickersIn(100, 20000)[0];
  ground.update({ camera: { position: { z: -kicker.s } }, quality: { viewDistance: 100 } } as unknown as FrameCtx);
  for (let s = kicker.s - 40; s < kicker.s + 40; s += 0.37) {
    const at = ground.rowAt(s), rows = rowsOf(course, Math.floor(at / ROWS)).s, r = at % ROWS;
    expect(rows[r]).toBeLessThanOrEqual(s + 1e-3);
    expect(rows[r + 1]).toBeGreaterThan(s - 1e-3);
  }
  expect(ground.rowAt(kicker.s + 5000)).toBeNaN();
});

test('old tracks run on smoothly, stay on the piste and change from run to run', () => {
  const m = { u: 0, skid: 0, press: 0 }, again = { ...m };
  let drawn = 0;
  for (let j = 0; j < 40; j++) for (let s = 100; s < 1500; s += 0.4) {
    if (!mark(course, j, s, m)) continue;
    drawn++;
    expect(Math.abs(m.u)).toBeLessThanOrEqual(course.halfWidth(s) + 1);
    const next = mark(course, j, s + 0.01, again);
    if (next && next.press === m.press) expect(Math.abs(next.u - m.u)).toBeLessThan(0.05); // no sideways jumps
  }
  expect(drawn).toBeGreaterThan(20000);
  expect(visitors(LOCATIONS.rusutsu)).toBeGreaterThan(visitors(LOCATIONS.hirafu));
});

test('at the lowest quality the snow in front is drawn and the snow behind is not', () => {
  const scene = new THREE.Scene(), ground = new Ground(scene, course, new THREE.Material(), true), camera = new THREE.PerspectiveCamera(60, 16 / 9, 0.1, 6000);
  const s = 1000, x = course.center(s);
  camera.position.set(x, course.height(x, -s) + 3, -s);
  camera.lookAt(x, course.height(x, -s - 30), -s - 30);
  camera.updateMatrixWorld();
  ground.update({ camera, quality: { viewDistance: 300 } } as unknown as FrameCtx);
  const shown = scene.children.filter((m) => m.visible).map((m) => -m.position.z);
  expect(Math.min(...shown)).toBeGreaterThan(s - 2 * LEN);
  for (let i = Math.floor(s / LEN); i * LEN < s + 200; i++) expect(shown).toContain(i * LEN);
});
