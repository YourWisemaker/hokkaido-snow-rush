import * as THREE from 'three';
import { Fn, atan, attribute, cameraProjectionMatrix, cameraViewMatrix, cos, dot, exp, fract, length, max, mix, mrt, normalize, positionGeometry, sin, step, varying, vec2, vec3, vec4 } from 'three/tsl';
import { MeshBasicNodeMaterial, type Node } from 'three/webgpu';
import { rng } from '@snow/sim/math';
import { farVelocity, skyAir } from './dome';
import type { SkyUniforms } from './index';
import { KEY } from './timeline';

type Vec2 = Node<'vec2'>; type Vec3 = Node<'vec3'>; type Float = Node<'float'>;
export interface Town { x: number; y: number; r: number; towers?: boolean } // kilometres, as in the landscape
interface Lot { at: number[]; box: number[]; wall: THREE.Color } // x, y, turn, seed; width, height, depth
/** Streets as x, y, x, y in town radii: a main road up to the lifts and the streets that cross it. */
export const STREETS = [[-0.1, -1.1, 0.12, 1.3], [-1.35, -0.42, 1.25, -0.3], [-1.2, 0.12, 1.4, 0.26], [-0.8, 0.62, 0.95, 0.7], [-0.75, -0.9, -0.55, 0.9], [0.72, -0.8, 0.62, 0.9]];
const WALLS = ['#c9b294', '#9c7a60', '#ded6c8', '#8f8a88', '#b47c5c', '#e6e1d6'].map((c) => new THREE.Color(c));
const COUNT = 460, HOTELS = 26;
/** Two pairs of high-rises: a green and a red mosaic beside the village, two dark ones up the valley. x, y from the village, width, height, share of the accent, accent. */
const TOWERS: [number, number, number, number, number, string][] = [[0.04, 0.1, 0.088, 0.36, 0.5, '#2f9a62'], [0.19, 0, 0.088, 0.37, 0.14, '#c8333a'], [-1.42, 0.75, 0.07, 0.29, 0.94, '#2c3a4e'], [-1.33, 0.83, 0.07, 0.29, 0.94, '#2c3a4e']];

/** How far (x, y) in town radii is from the nearest street. */
export const toStreet = (x: number, y: number) => Math.min(...STREETS.map(([ax, ay, bx, by]) => {
  const dx = bx - ax, dy = by - ay, t = Math.min(1, Math.max(0, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(x - ax - dx * t, y - ay - dy * t);
}));

type Land = { u: SkyUniforms; view: { eye: number; haze: number }; uSun: Node<'vec3'>; heightAt: (p: Vec2) => Float; depth: (dist: Float) => Float };
interface Spot { unit: Vec3; p: Vec3; tall: Float; side: Vec3; seed: Float; wall: Vec3 } // unit: place in the shape, p: the same in kilometres

/** Copies of one shape, standing on the landscape's own height map, in one draw. `paint` gives the colour of a wall and how much of it is snow. */
function build({ u, view, uSun, heightAt, depth }: Land, shape: THREE.BufferGeometry, lots: Lot[], paint: (s: Spot) => { color: Vec3; snow: Float }): THREE.Mesh {
  lots.sort((a, b) => b.at[1] - a.at[1]); // the depth buffer is coarse out there, so the near ones are drawn last
  const geo = new THREE.InstancedBufferGeometry();
  geo.setIndex(shape.index); geo.setAttribute('position', shape.attributes.position); geo.setAttribute('normal', shape.attributes.normal);
  const put = (name: string, size: number, data: number[]) => geo.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(data), size));
  put('aAt', 4, lots.flatMap((h) => h.at)); put('aBox', 3, lots.flatMap((h) => h.box)); put('aWall', 3, lots.flatMap((h) => h.wall.toArray()));
  geo.instanceCount = lots.length;

  const at = attribute<'vec4'>('aAt', 'vec4'), box = attribute<'vec3'>('aBox', 'vec3'), n0 = attribute<'vec3'>('normal', 'vec3');
  const spin = (v: Vec3) => vec3(v.x.mul(cos(at.z)).add(v.z.mul(sin(at.z))), v.y, v.z.mul(cos(at.z)).sub(v.x.mul(sin(at.z))));
  const local = positionGeometry.mul(box), rel = varying(spin(local as unknown as Vec3).add(vec3(at.x, heightAt(at.xy as unknown as Vec2).sub(view.eye), at.y.negate())));
  const n = varying(spin(n0)), spot = { unit: varying(positionGeometry), p: varying(local), tall: varying(box.y), side: varying(n0), seed: varying(at.w), wall: varying(attribute<'vec3'>('aWall', 'vec3')) } as unknown as Spot;
  const mat = new MeshBasicNodeMaterial({ fog: false });
  mat.vertexNode = Fn(() => {
    const clip = cameraProjectionMatrix.mul(vec4(cameraViewMatrix.mul(vec4(rel, 0)).xyz, 1)).toVar();
    return vec4(clip.xy, clip.w.mul(depth(length(rel.xz) as unknown as Float)), clip.w);
  })();
  mat.colorNode = Fn(() => {
    const { color, snow } = paint(spot), painted = mix(color, vec3(0.93, 0.95, 0.98), snow);
    const sun = u.uSunColor.mul(1.35 * KEY).mul(max(dot(normalize(n), uSun), 0)), sky = u.uShadowTint.mul(n.y.mul(0.2).add(0.85)).mul(mix(vec3(1.3, 1.08, 0.86), vec3(1), snow)); // sunlit snow all round warms a shaded wall
    const dist = length(rel), d = normalize(rel);
    const thick = exp(max(d.y.mul(dist).mul(0.5).add(view.eye), 0).mul(-0.8)).mul(1.15).add(0.12), clear = exp(dist.mul(-view.haze).mul(thick).mul(u.uHaze));
    return vec4(mix(skyAir(u, normalize(vec3(d.x, max(d.y, 0), d.z))), painted.mul(sun.add(sky)), clear), 1);
  })();
  mat.mrtNode = mrt({ velocity: farVelocity(u, rel) });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false; mesh.renderOrder = 999;
  shape.dispose();
  return mesh;
}

/** The resort at the foot of the hill by day: hotels and houses with snow on the roofs. */
export function createTown(land: Land, { x, y, r, towers }: Town): THREE.Mesh {
  const next = rng(31), houses: Lot[] = [], hotels = towers ? 0 : HOTELS, count = towers ? 130 : COUNT;
  for (let i = 0; i < count * 6 && houses.length < count; i++) {
    const hotel = houses.length < hotels, turn = next() * Math.PI * 2, out = Math.pow(next(), hotel ? 0.8 : 0.6) * (hotel ? 0.8 : 1.35), tx = Math.cos(turn) * out, ty = Math.sin(turn) * out * 0.8, road = toStreet(tx, ty) * r;
    // Drawn larger than life, or it would be lost at this distance.
    const w = hotel ? 0.06 + next() * 0.07 : 0.016 + next() * 0.016, d = hotel ? 0.022 + next() * 0.01 : 0.014 + next() * 0.01, h = hotel ? 0.022 + next() * 0.024 : 0.009 + next() * 0.007;
    if (road < d * 0.7 + 0.008 || road > (hotel ? 0.13 : 0.1) || houses.some((o) => Math.hypot(o.at[0] - x - tx * r, o.at[1] - y - ty * r) < (o.box[0] + w) * 0.55)) continue;
    houses.push({ at: [x + tx * r, y + ty * r, (next() - 0.5) * 0.3 + (next() < 0.25 ? Math.PI / 2 : 0), next()], box: [w, h, d], wall: WALLS[Math.floor(next() * WALLS.length)] });
  }
  return build(land, new THREE.BoxGeometry(1, 1.6, 1).translate(0, 0.2, 0), houses, ({ p, tall, side, seed, wall }) => { // sunk, so none floats on a slope
    // A house has a pitched roof, so from the side the upper part of it is snow too.
    const snow = max(step(0.5, side.y), step(tall.mul(0.62), p.y).mul(step(tall, 0.0165))), along = mix(p.x, p.z, step(0.5, side.x.abs()));
    const pane = step(0.42, fract(p.y.mul(125))).mul(step(0.45, fract(along.mul(95).add(seed)))).mul(0.35);
    return { color: wall.mul(pane.oneMinus()) as unknown as Vec3, snow: snow as unknown as Float };
  });
}

/** Tomamu's high-rises: eight sides in a mosaic of panels under a dark crown. */
export function createTowers(land: Land, { x, y }: Town): THREE.Mesh {
  const profile = [[0.5, -0.2], [0.5, 0.955], [0.54, 0.955], [0.54, 1], [0, 1]].map(([a, b]) => new THREE.Vector2(a, b));
  const lathe = new THREE.LatheGeometry(profile, 8), shape = lathe.toNonIndexed(); shape.computeVertexNormals(); lathe.dispose();
  return build(land, shape, TOWERS.map(([dx, dy, w, h, share, accent]) => ({ at: [x + dx, y + dy, 0.2, share], box: [w, h, w], wall: new THREE.Color(accent) })), ({ unit, side, seed, wall }) => {
    const cell = vec2(atan(unit.z, unit.x).mul(32 / (2 * Math.PI)), unit.y.mul(24)).floor(), roll = (k: number) => fract(sin(dot(cell, vec2(12.99 + k, 78.23 - k))).mul(4375.85));
    const grey = mix(mix(vec3(0.2, 0.22, 0.25), vec3(0.45, 0.47, 0.5), step(0.25, roll(0))), vec3(0.84, 0.86, 0.88), step(0.55, roll(0)));
    const panel = mix(grey, wall.mul(roll(5).mul(0.7).add(0.65)), step(roll(9), seed));
    return { color: mix(panel, vec3(0.13, 0.14, 0.16), step(0.955, unit.y)) as unknown as Vec3, snow: step(0.5, side.y) as unknown as Float };
  });
}
