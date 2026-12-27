import * as THREE from 'three';
import { Fn, atan, attribute, cameraProjectionMatrix, cameraViewMatrix, cos, dot, exp, float, fract, fwidth, length, max, mix, mrt, normalize, positionGeometry, sin, smoothstep, step, varying, vec2, vec3, vec4 } from 'three/tsl';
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
/** Under the high-rises there is no village, only the road past them. */
export const ROAD = [[-1.5, -0.3, -0.1, -0.22], [-0.1, -0.22, 1.5, -0.42]];
const WALLS = ['#c9b294', '#9c7a60', '#ded6c8', '#8f8a88', '#b47c5c', '#e6e1d6'].map((c) => new THREE.Color(c));
const COUNT = 460, HOTELS = 26;
/** Two pairs of high-rises: a green and a brown mosaic in the clearing, two of brick and blue glass in the woods beside it. x, y from its middle, width, height, 1 for glass, the colour at the foot. */
const TOWERS: [number, number, number, number, number, string][] = [[0.04, 0.1, 0.13, 0.5, 0, '#4a941a'], [0.24, 0, 0.135, 0.52, 0, '#54433d'], [-0.62, 0.02, 0.095, 0.36, 1, '#5b3d33'], [-0.4, 0.1, 0.095, 0.36, 1, '#5b3d33']];
/** The low lodges round them, and the lift station on the summit: x, y, width, height, depth, colour. */
const LODGES: [number, number, number, number, number, string][] = [
  [0.13, 0, 0.17, 0.022, 0.05, '#7d3b2a'], [0.05, -0.03, 0.05, 0.034, 0.04, '#d9dcde'], [0, -0.02, 0.05, 0.028, 0.04, '#6d7678'],
  [0.6, 0.1, 0.06, 0.03, 0.04, '#7d3b2a'], [0.67, 0.12, 0.08, 0.022, 0.03, '#8a4a34'], [0.64, 0.05, 0.05, 0.018, 0.03, '#7d3b2a'], [0.76, 0.1, 0.04, 0.034, 0.04, '#8a4a34'],
  [-0.2, -0.02, 0.09, 0.03, 0.05, '#d9dcde'], [-0.31, 0.03, 0.07, 0.036, 0.05, '#c9b294'], [-0.12, -0.05, 0.05, 0.016, 0.03, '#6d7678'], [0.4, -0.02, 0.03, 0.014, 0.02, '#8a4a34'],
  [-0.25, 5.6, 0.11, 0.035, 0.06, '#7d3b2a']];
/** The ice village in front of them: pastel domes, a white hall between two spires, and the rink. x, y, width, height, colour. */
const ICE: [number, number, number, number, string][] = [
  [-0.3, -0.2, 0.062, 0.03, '#b9c4f2'], [-0.22, -0.16, 0.056, 0.028, '#efb4e0'], [-0.21, -0.24, 0.066, 0.032, '#a9bdf0'], [0.02, -0.16, 0.056, 0.028, '#cfa8f0'], [0.03, -0.24, 0.066, 0.032, '#8fe3bd'], [0.12, -0.19, 0.066, 0.032, '#f3cf9f'],
  [-0.095, -0.13, 0.08, 0.026, '#f4f9ff'], [-0.15, -0.135, 0.014, 0.05, '#f4f9ff'], [-0.04, -0.135, 0.014, 0.05, '#f4f9ff'], [-0.09, -0.36, 0.24, 0.001, '#7fc4ea']];
const FLOORS = 34, BAYS = 24;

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
  const n = varying(spin(normalize(n0.div(box)) as unknown as Vec3)), spot = { unit: varying(positionGeometry), p: varying(local), tall: varying(box.y), side: varying(n0), seed: varying(at.w), wall: varying(attribute<'vec3'>('aWall', 'vec3')) } as unknown as Spot;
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

/** The resort at the foot of the hill by day: hotels and houses with snow on the roofs, or a few lodges between high-rises. */
export function createTown(land: Land, { x, y, r, towers }: Town): THREE.Mesh {
  const next = rng(31), houses: Lot[] = towers ? LODGES.map(([dx, dy, w, h, d, c]): Lot => ({ at: [x + dx, y + dy, 0.1, 0.5], box: [w, h, d], wall: new THREE.Color(c) })) : [], count = towers ? 0 : COUNT;
  for (let i = 0; i < count * 6 && houses.length < count; i++) {
    const hotel = houses.length < HOTELS, turn = next() * Math.PI * 2, out = Math.pow(next(), hotel ? 0.8 : 0.6) * (hotel ? 0.8 : 1.35), tx = Math.cos(turn) * out, ty = Math.sin(turn) * out * 0.8, road = toStreet(tx, ty) * r;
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

/** Tomamu's high-rises: folded walls, a window in every panel, white at the top and coloured at the foot, under a pointed roof. */
export function createTowers(land: Land, { x, y }: Town): THREE.Mesh {
  const profile = [[0.5, -0.2], [0.5, 0.945], [0.53, 0.945], [0.53, 0.958], [0.1, 1], [0, 1]].map(([a, b]) => new THREE.Vector2(a, b));
  const lathe = new THREE.LatheGeometry(profile, BAYS * 2), at = lathe.attributes.position;
  for (let i = 0; i < at.count; i++) { // every bay folds outwards
    const k = Math.floor(i / profile.length) % 2 && i % profile.length < 2 ? 0.94 : 1;
    at.setXYZ(i, at.getX(i) * k, at.getY(i), at.getZ(i) * k);
  }
  const shape = lathe.toNonIndexed(); shape.computeVertexNormals(); lathe.dispose();
  return build(land, shape, TOWERS.map(([dx, dy, w, h, glass, foot]) => ({ at: [x + dx, y + dy, 0.2, glass], box: [w, h, w], wall: new THREE.Color(foot) })), ({ unit, side, seed, wall }) => {
    const turn = atan(unit.x, unit.z).div(2 * Math.PI).add(0.5), grid = vec2(turn.mul(BAYS), unit.y.mul(FLOORS)), cell = grid.floor(), inside = fract(grid);
    const roll = (k: number) => fract(sin(dot(cell, vec2(12.99 + k, 78.23 - k))).mul(4375.85));
    // Far away a panel is smaller than a pixel: its window melts into the wall instead of flickering.
    const near = smoothstep(0.9, 0.35, fwidth(grid.y)), white = vec3(0.86, 0.87, 0.85);
    const low = unit.y.oneMinus().add(roll(0).sub(0.5).mul(0.55)), pale = mix(wall.mul(1.9), white, 0.25);
    const tile = mix(mix(mix(white, pale, smoothstep(0.3, 0.45, low)), wall.mul(1.5), smoothstep(0.5, 0.62, low)), wall.mul(roll(3).mul(0.5).add(0.7)), smoothstep(0.7, 0.85, low));
    const mosaic = mix(tile, vec3(0.78, 0.16, 0.07), step(0.93, roll(9)));
    // The other pair: brick corners, and a band of blue glass up the middle of each of eight faces.
    const band = step(fract(turn.mul(8)).sub(0.5).abs(), 0.24), brick = mix(wall, white, step(0.8, roll(5)).mul(0.25)), glass = mix(vec3(0.07, 0.2, 0.42), vec3(0.25, 0.5, 0.78), roll(7));
    const panel = mix(mosaic, mix(brick, glass, band), seed);
    const pane = step(inside.x.sub(0.5).abs(), 0.33).mul(step(inside.y.sub(0.52).abs(), 0.22)).mul(near).mul(seed.oneMinus()), line = step(inside.y, 0.12).mul(near).mul(0.35);
    const face = mix(panel.mul(line.oneMinus()), mix(vec3(0.3, 0.39, 0.45), vec3(0.62, 0.72, 0.78), roll(11)), pane);
    return { color: mix(face, vec3(0.13, 0.15, 0.14), step(0.945, unit.y)) as unknown as Vec3, snow: step(0.5, side.y).mul(0.8) as unknown as Float };
  });
}

/** Tomamu's ice village. Its domes are lit from inside, so they keep their colour in the shade. */
export function createIce(land: Land, { x, y }: Town): THREE.Mesh {
  const shape = new THREE.SphereGeometry(0.5, 14, 5, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 2, 1).toNonIndexed(); shape.computeVertexNormals();
  return build(land, shape, ICE.map(([dx, dy, w, h, c]) => ({ at: [x + dx, y + dy, 0, 0], box: [w, h, w], wall: new THREE.Color(c) })), ({ wall, unit }) => ({ color: wall.mul(mix(1.25, 0.95, unit.y)) as unknown as Vec3, snow: float(0) as unknown as Float }));
}
