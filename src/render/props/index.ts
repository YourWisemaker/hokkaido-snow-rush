import * as THREE from 'three';
import { attribute } from 'three/tsl';
import { MeshStandardNodeMaterial } from 'three/webgpu';
import type { Landmark, VisualFactory } from '../../contracts';
import { hash } from '../../core/math';
import { CHUNK } from '../../sim/worldgen';
import { cabin, houses, onsen, shrine, torii, type Model } from './buildings';
import { GroundDecals, Sprites } from './effects';
import { lump } from './kit';
import { coinMaterial, createMotion, solidMaterial } from './material';
import { chairsIn, coinSize, ropeHeight } from './layout';
import { levelAt, Lod, upload } from './lod';
import { chair, coin, flagPole, LANTERN_Y, paperLantern, ROPE_X, ropeSegment, SEATS, SIGN_H, SIGN_W, SIGN_Y, stoneLantern, tower, TOWER_H, trailMarker, trailSign } from './objects';
import { RIDER_LOOK, riderGeometries, riderLook, riderMaterial } from '../skier/riders';
import { FinishArch } from './finish';
import { coinTexture, S, surfaceTexture } from './textures';

const ROPE_STEPS = 8, CHAIRS_PER_SPAN = 3, LIFT_SPEED = 2.6, LAMPS = 3;
const FAR = 560; // metres past which a chair or lantern is a pixel or two in the haze and not worth its triangles
const CHAIR_NEAR = [60], COIN_NEAR = [30]; // metres where the detailed version hands over to the simple one
const RIDER_RANGES = [25, 90]; // metres where the near and the middle rider end
/** Jacket, trousers, hat: what people actually wear on a hill. */
const OUTFITS = ([
  ['#1f4f8f', '#1c1e26', '#d8d4c8'], ['#b3332b', '#23252d', '#23252d'], ['#d99a1e', '#2d3444', '#1c1e26'], ['#2f5d46', '#3a342c', '#c9552e'],
  ['#e6e2da', '#23252d', '#b3332b'], ['#23262e', '#6b6f78', '#d99a1e'], ['#6a3d7c', '#1c1e26', '#e6e2da'], ['#1d7f8c', '#2a2c33', '#23262e'],
  ['#c9552e', '#4a4f5a', '#1f4f8f'], ['#7d8590', '#1f3152', '#b3332b'], ['#d4708a', '#23252d', '#f0ece4'], ['#3b4a2e', '#1c1e26', '#8a8f98'],
] as const).map((o) => riderLook(o[0], o[1], o[2]));
const SPILL = new THREE.Color('#ffae52').multiplyScalar(0.45), LINE = new THREE.Color('#1763e8');

/** A lumpy snow drift with a skirt that feathers out onto the ground. */
function driftGeometry(far: boolean): THREE.BufferGeometry {
  const g = new THREE.SphereGeometry(1, far ? 7 : 14, far ? 4 : 9), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), low = Math.max(0, 0.55 - y), k = 1 + lump(x * 2.2, y * 2.2, z * 2.2) * 0.2;
    p.setXYZ(i, x * k * (1 + low * 0.45), y * (y > 0 ? k * (0.55 + 0.45 * y) : 0.6), z * k * (1 + low * 0.45));
  }
  g.computeVertexNormals();
  // The same attributes as everything else, so the one material draws it.
  const n = p.count, fx = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) fx[i * 4 + 1] = S.snow;
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).fill(0.96), 3));
  g.setAttribute('aFx', new THREE.BufferAttribute(fx, 4));
  const uv = g.attributes.uv;
  for (let i = 0; i < n; i++) uv.setXY(i, uv.getX(i) * 4, uv.getY(i) * 2);
  return g;
}

/** Village, trail markers, lift, onsen, lanterns, coins and kicker dressing. */
export const createProps: VisualFactory = (ctx) => {
  const { scene, atmos, loc, terrain } = ctx;
  const arch = ctx.sim.finish ? new FinishArch(ctx) : null;
  const root = new THREE.Group();
  scene.add(root);
  const surfaces = surfaceTexture(), faces = coinTexture();
  const motion = createMotion();
  const mat = solidMaterial(atmos, surfaces, motion), gold = coinMaterial(atmos, faces, motion), lift = solidMaterial(atmos, surfaces, motion, true);

  const owned: { dispose(): void }[] = [mat, gold, lift, surfaces, faces];
  const inst = (geo: THREE.BufferGeometry, cap: number, shadow = false, material: THREE.Material = mat) => {
    const m = new THREE.InstancedMesh(geo, material, cap);
    m.castShadow = shadow; m.receiveShadow = true; m.frustumCulled = false; m.count = 0;
    root.add(m);
    owned.push(m, geo);
    return m;
  };

  /** A still thing in two levels of detail: `ranges` as for Lod. Only shadows that can be seen are cast. */
  const lods: Lod[] = [];
  const still = (near: THREE.BufferGeometry, far: THREE.BufferGeometry, cap: number, ranges: number[], shadow = false, farShadow = false) => {
    const l = new Lod([inst(near, cap, shadow), inst(far, cap, farShadow)], ranges);
    lods.push(l);
    return l;
  };

  const shapes = (far: boolean): Record<string, Model> => ({
    cabin: cabin(far), onsen: onsen(far), shrine: shrine(far), torii: torii(far), ...Object.fromEntries(houses(far).map((h, i) => [`house${i}`, h])),
  });
  const models = shapes(false), coarse = shapes(true);
  const built: Record<string, Lod> = {};
  // Distant houses still cast: the shadow map reaches past the point where they turn simple.
  for (const [key, m] of Object.entries(models)) built[key] = still(m.geo, coarse[key].geo, 16, [62], true, true);
  const markers = ([-1, 1] as const).map((side) => {
    const map = trailSign(side), face = new MeshStandardNodeMaterial({ map, roughness: 0.45, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: 0.12 });
    face.mrtNode = motion.velocity();
    owned.push(map, face);
    return [still(trailMarker(side), trailMarker(side, true), 8, [60], true), inst(new THREE.PlaneGeometry(SIGN_W, SIGN_H).translate(0, SIGN_Y, 0.125), 8, false, face)] as const;
  });
  const towers = still(tower(), tower(true), 24, [60], true, true);
  const rope = inst(ropeSegment(), 24 * ROPE_STEPS * 2);
  const paper = still(paperLantern(), paperLantern(true), 200, [30, FAR]), stone = still(stoneLantern(), stoneLantern(true), 200, [30, FAR]);
  const poles = [still(flagPole('#e8372c'), flagPole('#e8372c', true), 200, [45, 420]), still(flagPole('#1f6fe0'), flagPole('#1f6fe0', true), 100, [45, 420])];
  const drifts = still(driftGeometry(false), driftGeometry(true), 300, [45, 300]);
  // [empty or occupied][near or far]
  const chairs = [false, true].map((taken) => [false, true].map((far) => inst(chair(taken, far), 120, false, lift)));
  // [person][detail level], coloured per instance. Riders cast no shadow: they hang far over the snow.
  const riderMat = riderMaterial(atmos);
  riderMat.mrtNode = motion.velocity(attribute<'vec3'>('aMove', 'vec3'));
  owned.push(riderMat);
  const riders = riderGeometries().map((levels) => levels.map((g) => {
    g.setAttribute(RIDER_LOOK, new THREE.InstancedBufferAttribute(new Float32Array(160 * 3), 3));
    return inst(g, 160, false, riderMat);
  }));
  const seats = SEATS.map(([x, y, z]) => new THREE.Matrix4().makeRotationY(Math.PI).setPosition(x, y, z));
  // [common or rare][near or far]
  const coins = [false, true].map((big) => [false, true].map((far) => inst(coin(big, far), big ? 160 : 500, false, gold)));
  // How far each moving instance went since the last frame, for the motion vectors.
  const moves = new Map<THREE.InstancedMesh, THREE.InstancedBufferAttribute>([...chairs.flat(), ...riders.flat(), ...coins.flat()].map((m) => {
    const a = new THREE.InstancedBufferAttribute(new Float32Array(m.instanceMatrix.count * 3), 3);
    m.geometry.setAttribute('aMove', a);
    return [m, a] as const;
  }));
  const moved = (m: THREE.InstancedMesh, x: number, y: number, z: number) => { moves.get(m)!.setXYZ(m.count - 1, x, y, z); };
  const wasAt = new WeakMap<object, THREE.Vector3>(); // one small vector per coin ever seen

  const halos = new Sprites(atmos, 420, true, surfaces), glints = new Sprites(atmos, 660, true, surfaces), puffs = new Sprites(atmos, 320, false, surfaces);
  const pools = new GroundDecals(atmos, 24 * 384, 'glow'), paint = new GroundDecals(atmos, 6000, 'line'), shade = new GroundDecals(atmos, 96000, 'shade');
  for (const e of [halos, glints, puffs, pools, paint, shade]) { root.add(e.mesh); owned.push(e); }

  // A constant count of pooled lights, so shaders never recompile mid-run.
  const lamps = loc.lanterns ? Array.from({ length: LAMPS }, () => new THREE.PointLight('#ffa24a', 0, 19, 1.5)) : [];
  if (lamps.length) root.add(...lamps);
  const near = new Float64Array(LAMPS);

  const hip = new THREE.Matrix4();
  const o = new THREE.Object3D(), v = new THREE.Vector3(), from = new THREE.Vector3();
  const put = (m: THREE.InstancedMesh | Lod, x: number, y: number, z: number, ry = 0, scale = 1, rx = 0, sz = scale) => {
    if (!(m instanceof Lod) && m.count >= m.instanceMatrix.count) return;
    o.position.set(x - root.position.x, y - root.position.y, z - root.position.z);
    o.rotation.set(rx, ry, 0, 'YXZ');
    o.scale.set(scale, scale, sz);
    o.updateMatrix();
    if (m instanceof Lod) m.add(o.matrix);
    else m.setMatrixAt(m.count++, o.matrix);
  };
  const flush = (m: THREE.InstancedMesh) => {
    upload(m.instanceMatrix, m.count);
    const a = moves.get(m);
    if (a) upload(a, m.count);
  };
  // Things that stand still can be culled, which pays for their detail.
  const settle = (m: THREE.InstancedMesh) => { flush(m); m.computeBoundingSphere(); m.frustumCulled = true; };
  const occlude = (x: number, z: number, w: number, d: number, key?: object) => shade.patch(terrain, x, z, w, d, w > 4 ? 6 : 2, d > 4 ? 6 : 2, SPILL, key); // the shade layer takes no colour from here

  const lanterns: THREE.Vector3[] = [], smokes: { x: number; y: number; z: number; steam: boolean }[] = [];
  const towerAt: (Landmark | undefined)[] = [];
  let firstSpan = 0, endSpan = 0, key = NaN, waited = 0, anchor = 0;

  const ropePoint = (span: number, side: number, t: number, out: THREE.Vector3) => {
    const a = towerAt[span]!, b = towerAt[span + 1]!;
    return out.set(a.x + (b.x - a.x) * t + side * ROPE_X, ropeHeight(a.y + TOWER_H - 0.05, b.y + TOWER_H - 0.05, t, 0.9), a.z + (b.z - a.z) * t);
  };

  /** A mound of snow half sunk into the real ground. */
  const drift = (x: number, z: number, rx: number, ry: number, rz: number, turn: number) => {
    o.position.set(x - root.position.x, terrain.height(x, z) - ry * 0.35 - root.position.y, z - root.position.z);
    o.rotation.set(0, turn, 0);
    o.scale.set(rx, ry, rz);
    o.updateMatrix();
    drifts.add(o.matrix);
  };

  /** The onsen pool must sit above the highest ground under it, or the hill cuts through the water. */
  function poolHeight(l: Landmark): number {
    const c = Math.cos(l.rot), s = Math.sin(l.rot);
    let top = -Infinity;
    for (let i = 0; i < 12; i++) {
      const x = Math.cos((i / 12) * Math.PI * 2) * 3.6, z = 1.3 + Math.sin((i / 12) * Math.PI * 2) * 2.6;
      top = Math.max(top, terrain.height(l.x + x * c + z * s, l.z - x * s + z * c));
    }
    return top;
  }

  function building(l: Landmark): void {
    const name = l.kind === 'house' ? `house${l.variant}` : l.kind;
    const model = models[name];
    if (!model) return;
    // Lifted so the uphill corner is not buried; the plinth covers the downhill side.
    const y = l.kind === 'onsen' ? poolHeight(l) : l.y + 0.45;
    put(built[name], l.x, y, l.z, l.rot, l.scale);
    const c = Math.cos(l.rot), s = Math.sin(l.rot);
    occlude(l.x, l.z, 13, 13, l);
    for (const [dx, dz, rx, ry, rz] of model.drifts ?? []) drift(l.x + (dx * c + dz * s) * l.scale, l.z + (dz * c - dx * s) * l.scale, rx * l.scale, ry * l.scale, rz * l.scale, l.rot);
    if (model.smoke) {
      const [mx, my, mz] = model.smoke;
      smokes.push({ x: l.x + mx * c + mz * s, y: y + my, z: l.z - mx * s + mz * c, steam: l.kind === 'onsen' });
    }
    // Window light spilling onto the snow in front.
    pools.patch(terrain, l.x + s * 5.2, l.z + c * 5.2, 11, 11, 8, 8, SPILL, l);
  }

  function lantern(l: Landmark): void {
    const isPaper = l.variant < 2;
    // The paper lantern's arm reaches in towards the course.
    const ry = l.x > terrain.center(-l.z) ? Math.PI : 0;
    put(isPaper ? paper : stone, l.x, l.y, l.z, ry);
    const lx = l.x + (isPaper ? (ry ? -0.42 : 0.42) : 0), ly = l.y + (isPaper ? LANTERN_Y : 1.47);
    // The snow paints each lantern's pool itself, so none is added here.
    lanterns.push(new THREE.Vector3(lx, ly, l.z));
    occlude(l.x, l.z, 1.6, 1.6, l);
  }

  function marker(l: Landmark): void {
    const [post, face] = markers[l.variant ? 1 : 0];
    put(post, l.x, l.y, l.z, l.rot, l.scale);
    put(face, l.x, l.y, l.z, l.rot, l.scale);
    occlude(l.x, l.z, 1.4, 1.4, l);
    drift(l.x, l.z - 0.1, 0.55, 0.35, 0.5, l.rot);
  }

  function dressKickers(from: number, to: number): void {
    for (const k of terrain.kickersIn(from, to)) {
      paint.patch(terrain, terrain.jumpX(k, k.s - 0.2), -(k.s - 0.2), k.w * 2 - 0.4, 0.65, 12, 1, LINE);
      paint.patch(terrain, terrain.jumpX(k, k.s - 1.3), -(k.s - 1.3), k.w * 2 - 1.6, 0.25, 10, 1, LINE);
      for (const side of [-1, 1]) {
        for (let i = 0; i < 3; i++) {
          const s = k.s - (i * k.len) / 3, x = terrain.jumpX(k, s) + side * (k.w + 1.3);
          put(poles[i ? 1 : 0], x, terrain.height(x, -s), -s, side < 0 ? Math.PI : 0, i ? 1.1 : 1.8);
        }
      }
    }
  }

  function edgePoles(from: number, to: number): void {
    if (loc.lanterns || loc.terrain.groom <= 0.5) return;
    for (let s = Math.max(24, Math.ceil(from / 24) * 24); s < to; s += 24) {
      for (const side of [-1, 1]) {
        const x = terrain.center(s) + side * (terrain.halfWidth(s) + 0.7);
        if (terrain.offPiste(x, s) > 0.4) put(poles[side < 0 ? 0 : 1], x, terrain.height(x, -s), -s, side < 0 ? Math.PI : 0, 0.8);
      }
    }
  }

  // Timing hook for the profiler: performance.getEntriesByName('props-rebuild').
  function rebuild(chunks: Parameters<VisualFactory>[0]['sim']['chunks'], lo: number, hi: number): void {
    // Instances are stored relative to a nearby anchor to keep float precision far down the hill.
    anchor = (lo + 2) * CHUNK;
    root.position.set(0, terrain.profile(anchor), -anchor);
    const statics = [rope, ...markers.map((m) => m[1])];
    for (const m of statics) m.count = 0;
    for (const l of lods) l.clear();
    lanterns.length = smokes.length = towerAt.length = 0;
    pools.begin(root.position);
    paint.begin(root.position);
    shade.begin(root.position);
    firstSpan = Infinity; endSpan = -Infinity;

    for (let i = lo; i <= hi; i++) for (const l of chunks.get(i)?.landmarks ?? []) {
      if (l.kind === 'sign') marker(l);
      else if (l.kind === 'liftTower') {
        towerAt[i] = l;
        put(towers, l.x, l.y, l.z);
        occlude(l.x, l.z, 3.4, 3.4, l);
      } else if (l.kind === 'torii') {
        put(built.torii, l.x, l.y, l.z, l.rot, l.scale);
        for (const side of [-1, 1]) occlude(l.x + side * 3.1 * l.scale, l.z, 1.6, 1.6);
      } else if (l.kind === 'lantern') lantern(l);
      else building(l);
    }

    for (let i = lo; i < hi; i++) {
      if (!towerAt[i] || !towerAt[i + 1]) continue;
      firstSpan = Math.min(firstSpan, i); endSpan = Math.max(endSpan, i + 1);
      for (const side of [-1, 1]) for (let j = 0; j < ROPE_STEPS; j++) {
        const a = ropePoint(i, side, j / ROPE_STEPS, from), b = ropePoint(i, side, (j + 1) / ROPE_STEPS, v);
        const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z;
        put(rope, a.x, a.y, a.z, Math.atan2(dx, dz), 1, -Math.atan2(dy, Math.hypot(dx, dz)), Math.hypot(dx, dy, dz));
      }
    }

    dressKickers(lo * CHUNK, (hi + 1) * CHUNK);
    edgePoles(lo * CHUNK, (hi + 1) * CHUNK);
    pools.end();
    paint.end();
    shade.end();
    for (const m of statics) settle(m);
    sorted.set(Infinity, 0, 0);
  }
  const sorted = new THREE.Vector3(Infinity, 0, 0); // where the camera was when the levels were last sorted

  return {
    update({ sim, time, camera, skier, dt }) {
      motion.update(camera, dt);
      arch?.update(ctx);
      let lo = Infinity, hi = -Infinity;
      for (const i of sim.chunks.keys()) { if (i < lo) lo = i; if (i > hi) hi = i; }
      // One new chunk waits four frames: the ground and the trees come first, each in a frame of its own.
      if (hi * 4096 + lo !== key && (hi !== Math.floor(key / 4096) + 1 || ++waited > 4)) { waited = 0; key = hi * 4096 + lo; const t0 = performance.now(); rebuild(sim.chunks, lo, hi); performance.measure('props-rebuild', { start: t0 }); }
      const ox = root.position.x, oy = root.position.y, oz = root.position.z;
      const night = atmos.uNight.value;
      if (sorted.distanceToSquared(camera.position) > 9) {
        sorted.copy(camera.position);
        for (const l of lods) l.split(camera.position.x - ox, camera.position.z - oz);
      }

      // Lift chairs: the near rope climbs, the far one comes down.
      for (const m of [...chairs.flat(), ...riders.flat()]) m.count = 0;
      if (endSpan > firstSpan) for (const side of [-1, 1]) {
        chairsIn(firstSpan, endSpan, CHAIRS_PER_SPAN, (-side * time * LIFT_SPEED) / CHUNK, (c, span, t) => {
          if (!towerAt[span] || !towerAt[span + 1]) return;
          const p = ropePoint(span, side, t, v), a = towerAt[span]!, b = towerAt[span + 1]!;
          const d = Math.hypot(p.x - camera.position.x, p.z - camera.position.z);
          if (d > FAR) return;
          const heading = Math.atan2(b.x - a.x, b.z - a.z) + (side > 0 ? Math.PI : 0);
          // Only the climbing side carries people: a third of those chairs are empty, a quarter hold one.
          const who = side > 0 ? hash(c, 81, 3) : 0, sat = who < 0.35 ? 0 : who < 0.6 ? 1 : 2;
          const m = chairs[sat ? 1 : 0][levelAt(CHAIR_NEAR, d)];
          put(m, p.x, p.y, p.z, heading, 1, Math.sin(time * 1.3 + c) * 0.03);
          const step = (-side * LIFT_SPEED * dt) / CHUNK; // share of the span covered this frame
          const mx = (b.x - a.x) * step, my = (b.y - a.y) * step, mz = (b.z - a.z) * step;
          moved(m, mx, my, mz);
          const level = levelAt(RIDER_RANGES, d), first = hash(c, 82, 3) < 0.5 ? 0 : 1;
          for (let n = 0; n < sat; n++) {
            // Person and outfit belong to the seat, so nobody changes as the detail level does.
            const seat = (first + n) % 2, r = riders[Math.floor(hash(c, 83 + seat, 3) * 3)][level];
            if (r.count >= r.instanceMatrix.count) continue;
            r.setMatrixAt(r.count++, hip.multiplyMatrices(o.matrix, seats[seat]));
            moved(r, mx, my, mz);
            const look = OUTFITS[Math.floor(hash(c, 85 + seat, 3) * OUTFITS.length)];
            (r.geometry.attributes[RIDER_LOOK] as THREE.InstancedBufferAttribute).setXYZ(r.count - 1, look[0], look[1], look[2]);
          }
        });
      }
      for (const m of chairs.flat()) flush(m);
      for (const m of riders.flat()) {
        flush(m);
        m.geometry.attributes[RIDER_LOOK].needsUpdate = true;
      }

      // Coins spin and bob; far ones swell a little so they still read.
      for (const m of coins.flat()) m.count = 0;
      glints.clear();
      for (const c of sim.chunks.values()) for (const k of c.coins) {
        if (k.taken || k.z > camera.position.z + 8 || k.z < camera.position.z - 260) continue;
        const dist = Math.hypot(k.x - camera.position.x, k.z - camera.position.z);
        const pulled = skier.mode === 'air' && Math.hypot(k.x - skier.x, k.z - skier.z) < 8; // the sim's magnet reach
        const size = coinSize(k.z - skier.z, pulled);
        if (size === 0) continue;
        const grow = Math.min(2.4, Math.max(1, dist / 30)) * size;
        const y = k.y + Math.sin(time * 3 - k.z * 0.4) * 0.09;
        const m = coins[k.value >= 300 ? 1 : 0][levelAt(COIN_NEAR, dist)]; // the rare high value coin
        put(m, k.x, y, k.z, time * 2.6 - k.z * 0.25, grow);
        let was = wasAt.get(k);
        if (!was) wasAt.set(k, (was = new THREE.Vector3(k.x, y, k.z)));
        moved(m, k.x - was.x, y - was.y, k.z - was.z);
        was.set(k.x, y, k.z);
        const spark = Math.pow(Math.max(0, Math.sin(time * 2.4 + k.z * 1.7)), 12);
        glints.push(k.x - ox, y - oy, k.z - oz, (0.45 + spark * 0.3) * grow, 1, 0.58, 0.08, (0.07 + spark * 0.45 + night * 0.22) * size);
      }
      for (const m of coins.flat()) flush(m);
      glints.flush();

      // Lantern halos, and the pooled lights on the ones closest to the skier.
      halos.clear();
      near.fill(Infinity);
      const bright = 0.04 + night * 0.96;
      for (let i = 0; i < lanterns.length; i++) {
        const l = lanterns[i];
        const flicker = 1 + Math.sin(time * 7 + i * 2.1) * 0.04 + Math.sin(time * 13 + i) * 0.03;
        halos.push(l.x - ox, l.y - oy, l.z - oz, 1.9 * flicker, 1, 0.52, 0.14, 0.75 * bright);
        if (!lamps.length) continue;
        const d = (l.x - skier.x) ** 2 + (l.z - skier.z + 4) ** 2;
        for (let j = 0; j < LAMPS; j++) if (d < near[j]) {
          for (let k = LAMPS - 1; k > j; k--) { near[k] = near[k - 1]; lamps[k].position.copy(lamps[k - 1].position); }
          near[j] = d;
          lamps[j].position.set(l.x - ox, l.y - oy + 0.2, l.z - oz);
          break;
        }
      }
      // Fade with distance so a light never pops as it jumps to the next lantern.
      lamps.forEach((l, j) => { l.intensity = night * 12 * Math.max(0, 1 - Math.sqrt(near[j]) / 22); });
      halos.flush();

      // Onsen steam and chimney smoke: each source recycles a few puffs.
      puffs.clear();
      for (let i = 0; i < smokes.length; i++) {
        const s = smokes[i];
        if (Math.abs(s.z - camera.position.z) > 380) continue;
        const n = s.steam ? 22 : 7;
        for (let j = 0; j < n; j++) {
          const age = (time * (s.steam ? 0.16 : 0.12) + j / n + hash(j, i, 5) * 0.05) % 1;
          const drift = age * age * (s.steam ? 1.4 : 3.2);
          const sx = s.steam ? (hash(j, 82, 1) - 0.5) * 5.2 : 0, sz = s.steam ? (hash(j, 83, 1) - 0.5) * 3 : 0;
          puffs.push(s.x - ox + sx + drift * atmos.uWind.value.x * 0.5 + Math.sin(age * 5 + j) * 0.25, s.y - oy + age * (s.steam ? 3 : 4.2), s.z - oz + sz,
            (s.steam ? 0.5 : 0.3) + age * (s.steam ? 1.3 : 1.2), 1, 1, 1, Math.sin(Math.PI * Math.min(1, age * 1.15)) * (s.steam ? 0.3 : 0.5));
        }
      }
      puffs.flush();
    },
    dispose() {
      arch?.dispose();
      scene.remove(root);
      for (const l of lamps) l.dispose();
      for (const d of owned) d.dispose();
    },
  };
};
