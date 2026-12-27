import * as THREE from 'three';
import type { ChunkContent, FrameCtx, VisualFactory } from '../../contracts';
import { hash, lerp } from '@snow/sim/math';
import { CHUNK } from '@snow/sim/worldgen';
import * as geo from './geometry';
import { bands, lodMask } from './lod';
import { createUniforms, meshMaterial, pictureMaterial, type Shared } from './material';
import { takePictures } from './pictures';

const PINE = 0, BIRCH = 1, ROCK = 2, BANK = 3;
const KIND = { pine: PINE, birch: BIRCH, rock: ROCK, snowbank: BANK } as const;
const ITEM = 10; // kind, variant, x, y, z, rot, scale, height scale, ground slope along x and z
const SHADOW_RANGE = 62;

/** One instanced draw: its shape carries the instance attributes, `count` is how many slots are filled. */
interface Batch { mesh: THREE.Mesh; shape: THREE.InstancedBufferGeometry; place: THREE.InstancedBufferAttribute; spin: THREE.InstancedBufferAttribute; count: number; cap: number }

/** Far-off clumps past the edge of the generated forest, so the valley sides are not bald. Never reachable. */
function clumps(ctx: FrameCtx, index: number, out: number[]): void {
  const { terrain, loc } = ctx;
  const pineShare = loc.density.pine / (loc.density.pine + loc.density.birch);
  for (let c = 0; c < 16; c++) {
    const h = (n: number) => hash(index * 16 + c, n, terrain.seed);
    const s = (index + h(81)) * CHUNK, side = c % 2 ? 1 : -1;
    const u = 108 + h(82) * h(83) * 150, birch = h(84) > pineShare;
    for (let i = 0; i < 4 + h(85) * 8; i++) {
      const q = (n: number) => hash(index * 256 + c * 16 + i, n, terrain.seed);
      const z = -s + (q(86) - 0.5) * 22;
      const off = Math.max(102, u + (q(87) - 0.5) * 24);
      const x = terrain.center(-z) + side * off;
      // Sunk a little: the snow mesh is coarse this far out.
      out.push(birch ? BIRCH : PINE, Math.floor(q(88) * 4), x, terrain.height(x, z) - 0.6, z, q(89) * 6.283, lerp(0.8, 1.6, q(90)), lerp(0.85, 1.15, q(91)), 0, 0);
    }
  }
}

function items(ctx: FrameCtx, chunk: ChunkContent): Float64Array {
  const out: number[] = [];
  for (const o of chunk.obstacles) {
    if (o.kind === 'prop') continue;
    const crag = o.kind === 'rock' && o.h > 1.2 * o.scale; // taller than a boulder, and sunk so its drift does not hang over the slope
    const tall = o.kind === 'pine' || o.kind === 'birch' ? lerp(0.88, 1.14, hash(Math.round(o.x * 10), Math.round(o.z * 10), 92)) : crag ? (o.h / o.scale + 0.6) / 1.1 : 1;
    // Drifts trail downwind, so rocks and banks only wobble about that heading.
    const rot = o.kind === 'rock' || o.kind === 'snowbank' ? (o.rot - Math.PI) * 0.15 : o.rot;
    const rise = (dx: number, dz: number) => (ctx.terrain.height(o.x + dx, o.z + dz) - ctx.terrain.height(o.x - dx, o.z - dz)) / 2;
    out.push(KIND[o.kind], o.variant, o.x, crag ? o.y - 0.6 * o.scale : o.y, o.z, rot, o.scale, tall, rise(1, 0), rise(0, 1));
  }
  clumps(ctx, chunk.index, out);
  return Float64Array.from(out);
}

export const createForest: VisualFactory = (ctx) => {
  const { scene, atmos, quality, loc } = ctx;
  const b = bands(quality.tier, quality.viewDistance, loc.density.pine + loc.density.birch, quality.bake < 1 ? 0.35 : 1), always: [number, number] = [-2, -1];
  const shared: Shared = { atmos, u: createUniforms() }, { u } = shared;
  const group = new THREE.Group();
  scene.add(group);
  const shadows = quality.shadowSize > 0, detail = quality.tier !== 'low';

  const four = <T>(f: (v: number) => T) => [0, 1, 2, 3].map(f);
  const nearShapes = [four(geo.pineNear), four((v) => geo.birch(v, true))];
  const pics = takePictures(ctx.renderer, nearShapes.flat(), (detail ? 256 : 128) * quality.bake);
  const mats = {
    near: meshMaterial(shared, { in: always, out: b.near, pieces: 'out' }, detail),
    mid: meshMaterial(shared, { in: b.near, out: b.mid, pieces: 'in' }, false),
    ground: meshMaterial(shared, { in: always, out: b.end }, detail, true),
    pineFar: pictureMaterial(shared, { in: b.mid, out: b.end }, pics, 0),
    birchFar: pictureMaterial(shared, { in: b.mid, out: b.end }, pics, 1),
    pineShade: pictureMaterial(shared, null, pics, 0),
    birchShade: pictureMaterial(shared, null, pics, 1),
  };

  const batches: Batch[] = [];
  const make = (shape: THREE.InstancedBufferGeometry, mat: THREE.Material, cap: number): Batch => {
    const place = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4), spin = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4);
    shape.setAttribute('iPlace', place); shape.setAttribute('iSpin', spin);
    shape.instanceCount = 0;
    const mesh = new THREE.Mesh(shape, mat);
    mesh.frustumCulled = false; mesh.receiveShadow = true; mesh.matrixAutoUpdate = false;
    group.add(mesh);
    const batch = { mesh, shape, place, spin, count: 0, cap };
    batches.push(batch);
    return batch;
  };
  const near = nearShapes.map((shapes) => shapes.map((g) => make(g, mats.near, 200)));
  const mid = [four((v) => make(geo.pineMid(v), mats.mid, 500)), four((v) => make(geo.birch(v, false), mats.mid, 500))];
  const far = [make(geo.card(), mats.pineFar, 7000), make(geo.card(), mats.birchFar, 7000)];
  const solid = [[0, 1].map((v) => make(geo.rock(v), mats.ground, 100)), [0, 1].map((v) => make(geo.snowbank(v), mats.ground, 100))];
  for (const { mesh } of solid.flat()) mesh.castShadow = shadows;

  // Trees cast through cards turned to the sun that only exist in the shadow pass: true outlines for two triangles each.
  const proxy = [make(geo.card(), mats.pineShade, 800), make(geo.card(), mats.birchShade, 800)];
  for (const p of proxy) {
    p.mesh.castShadow = shadows; p.mesh.receiveShadow = false; p.mesh.visible = shadows;
    p.mesh.onBeforeShadow = () => { p.shape.instanceCount = p.count; };
    p.mesh.onAfterShadow = () => { p.shape.instanceCount = 0; };
  }

  const cache = new Map<number, Float64Array>();
  const frustum = new THREE.Frustum(), proj = new THREE.Matrix4(), sphere = new THREE.Sphere();
  const lastEye = new THREE.Vector3(Infinity, 0, 0), lastDir = new THREE.Vector3(), dir = new THREE.Vector3(), eye = u.uEye.value, origin = u.uOrigin.value;
  let lastLens = 0, lastChunks = NaN, lastFar = NaN, waited = 0;

  const push = (t: Batch, x: number, y: number, z: number, variant: number, rot: number, scale: number, tall: number, dx: number, dz: number) => {
    if (t.count >= t.cap) return;
    const i = t.count++ * 4, p = t.place.array, q = t.spin.array;
    p[i] = x; p[i + 1] = y; p[i + 2] = z; p[i + 3] = variant * 2 + tall;
    q[i] = Math.cos(rot) * scale; q[i + 1] = Math.sin(rot) * scale; q[i + 2] = dx; q[i + 3] = dz;
  };

  function bucket(skierX: number, skierZ: number): void {
    // Instance positions are relative to a nearby origin: the endless hill outgrows float precision otherwise.
    u.uShift.value.copy(origin);
    origin.copy(eye).divideScalar(256).round().multiplyScalar(256);
    u.uShift.value.subVectors(origin, u.uShift.value);
    const { x: ox, y: oy, z: oz } = origin;
    group.position.copy(origin);
    group.updateMatrixWorld(true);
    for (const t of batches) t.count = 0;
    for (const data of cache.values()) {
      for (let i = 0; i < data.length; i += ITEM) {
        const kind = data[i], x = data[i + 2], y = data[i + 3], z = data[i + 4], scale = data[i + 6];
        const d = Math.hypot(x - eye.x, z - eye.z);
        const mask = lodMask(d, b);
        if (!mask) continue;
        const tree = kind <= BIRCH;
        const casts = tree && shadows && Math.abs(x - skierX) < SHADOW_RANGE && Math.abs(z - skierZ + 15) < SHADOW_RANGE;
        sphere.center.set(x, y + 4.5 * scale, z);
        sphere.radius = 6 * scale + 5 + d * 0.07; // the slack covers turning between rebuckets
        const seen = frustum.intersectsSphere(sphere);
        if (!seen && !casts) continue;
        const v = data[i + 1], add = (t: Batch) => push(t, x - ox, y - oy, z - oz, v, data[i + 5], scale, data[i + 7], data[i + 8], data[i + 9]);
        if (casts) add(proxy[kind]);
        if (!seen) continue;
        if (!tree) { add(solid[kind - ROCK][v & 1]); continue; }
        if (mask & 1) add(near[kind][v]);
        if (mask & 2) add(mid[kind][v]);
        if (mask & 4) add(far[kind]);
      }
    }
    for (const t of batches) {
      if (!proxy.includes(t)) t.shape.instanceCount = t.count;
      if (t.count) for (const a of [t.place, t.spin]) { a.clearUpdateRanges(); a.addUpdateRange(0, t.count * 4); a.needsUpdate = true; }
    }
  }

  return {
    update(c) {
      const { camera, sim, skier } = c;
      u.uLastTime.value = c.time - c.dt; u.uShift.value.set(0, 0, 0);
      // The white a plain slope shows: the snow material uses the same sum.
      const grade = loc.terrain.grade, up = Math.hypot(1, grade), L = atmos.uSunDir.value, sun = atmos.uSunColor.value, tint = atmos.uShadowTint.value;
      const plain = u.uPlain.value = Math.max((L.y - L.z * grade) / up, 0.25);
      const w = u.uWhiten.value.set(sun.r * plain + tint.r, sun.g * plain + tint.g, sun.b * plain + tint.b);
      w.multiplyScalar((sun.r + sun.g + sun.b) / (w.x + w.y + w.z)).set(w.x / sun.r, w.y / sun.g, w.z / sun.b);
      if (quality.post) u.uJitter.value = (u.uJitter.value + 1) % 64;
      // Chunk set changes: build the newcomers, drop the old.
      let key = 0, far = 0;
      for (const i of sim.chunks.keys()) { key += i * 31 + 1; far = Math.max(far, i); }
      // One new chunk can wait two frames, so that it is not built in the same frame as the ground. After a jump there is no time to wait.
      const changed = key !== lastChunks && (far !== lastFar + 1 || ++waited > 2);
      if (changed) {
        lastChunks = key; lastFar = far; waited = 0;
        for (const i of cache.keys()) if (!sim.chunks.has(i)) cache.delete(i);
        for (const [i, chunk] of sim.chunks) if (!cache.has(i)) cache.set(i, items(c, chunk));
      }
      u.uSkier.value.set(skier.x, skier.y + 1, skier.z);
      eye.setFromMatrixPosition(camera.matrixWorld);
      camera.getWorldDirection(dir);
      const lens = camera.projectionMatrix.elements[0] + camera.projectionMatrix.elements[5];
      if (!changed && eye.distanceToSquared(lastEye) < 9 && dir.dot(lastDir) > 0.998 && Math.abs(lens - lastLens) < 0.03) return;
      lastEye.copy(eye); lastDir.copy(dir); lastLens = lens;
      frustum.setFromProjectionMatrix(proj.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
      bucket(skier.x, skier.z);
    },
    dispose() {
      scene.remove(group);
      for (const { shape } of batches) shape.dispose();
      for (const m of Object.values(mats)) m.dispose();
    },
  };
};
