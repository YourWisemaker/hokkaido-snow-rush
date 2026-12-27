import * as THREE from 'three';
import { Fn, If, Loop, attribute, cameraPosition, cos, cross, dot, exp, float, floor, fract, int, interleavedGradientNoise, ivec2, length, max, min, mix, normalize, positionGeometry, positionPrevious, positionView, positionWorld, screenCoordinate, select, sign, sin, smoothstep, sqrt, texture, texture3D, textureLoad, uniform, uv, varying, vec2, vec3, vec4 } from 'three/tsl';
import { MeshStandardNodeMaterial, type MeshBasicNodeMaterial } from 'three/webgpu';
import type { FrameCtx } from '../../contracts';
import { clamp, damp, hash, lerp, smoothstep as ease } from '@snow/sim/math';
import { BOULDERS, rockSkin } from '../forest/textures';
import { powder, type F, type V2, type V3 } from './shading';
import { Ground, puffSprite, quad, veiled, type Kit, type Swarm } from './swarm';

const HALF = 130; // metres the wall reaches either side of the course
const LANES = 33, ROWS = 40, ROW = 7; // ground samples under the wall: every 8 m across, 7 m along
const HEIGHT = 27, DEPTH = 16, TAIL = 62;
const LEAD = 112; // how far the wings race ahead of the middle, so the wall closes in from both sides of the view
const CHUNKS = 72, CURLS = 1100;

/** Extra metres the wing has gained at `off` metres from the course line. Zero across the piste, where the sim decides who is caught. */
const wing = (off: number) => LEAD * ease(20, 56, Math.abs(off));

/** Offset that lies `d` metres along the front from the middle. The front runs mostly downhill at the wings, so equal steps in offset would leave gaps there. */
const PATH = Array.from({ length: 261 }, (_, i) => (i / 260) * HALF).map((off) => off + wing(off));
const LONG = PATH[260];
function offAt(d: number): number {
  const a = Math.abs(d);
  let lo = 0, hi = 260;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (PATH[m] < a) lo = m; else hi = m; }
  return (Math.sign(d) * HALF * (lo + clamp((a - PATH[lo]) / (PATH[hi] - PATH[lo]), 0, 1))) / 260;
}

const FACE = 40.8, ARC = 104.8; // metres from the foot to the crest, and on to the end of the tail
const FLUFF = 9; // metres of torn billows on the outside of the solid cloud

/** Where the front is and how strong. Kept twice, for this frame and the last, so the cloud has true motion vectors. */
const createState = () => ({ front: uniform(-1e4), power: uniform(0), wing: uniform(1), time: uniform(0), roll: uniform(0) });
type State = ReturnType<typeof createState>;
const STATE_KEYS = ['front', 'power', 'wing', 'time', 'roll'] as const;

const gainAt = (off: F) => smoothstep(20, 56, off.abs()).mul(LEAD) as unknown as F;

/** x = height, y = course centre, at lateral offset `off` and distance `s`. */
const groundAt = (grid: THREE.DataTexture) => (off: F, s: F): V2 => {
  const p = vec2(off.div(HALF).mul(0.5).add(0.5).mul(LANES - 1), s.div(ROW)).toVar(), c = floor(p).toVar(), f = p.sub(c).toVar();
  const cell = (dx: number, dy: number) => textureLoad(grid, ivec2(int(c.x.add(dx).clamp(0, LANES - 1)), int(c.y.add(dy).mod(ROWS)))).rg;
  return mix(mix(cell(0, 0), cell(1, 0), f.x), mix(cell(0, 1), cell(1, 1), f.x), f.y) as unknown as V2;
};

/** Point on the smooth body of the cloud and the way out of it. `arc` runs in metres from the foot over the crest and down the tail. */
function hull(grid: THREE.DataTexture, a: State, off0: F, arc: F, lift: F): { p: V3; n: V3; ground: F } {
  const off = off0.toVar() as unknown as F, ground = groundAt(grid), face = arc.lessThan(FACE);
  const lobe = sin(off.mul(0.071).add(a.time.mul(0.31))).mul(3.5).add(sin(off.mul(0.19).sub(a.time.mul(0.5))).mul(2));
  const front = a.front.add(a.wing.mul(gainAt(off))).add(lobe);
  const tall = a.power.mul(HEIGHT).mul(sin(off.mul(0.053).add(a.time.mul(0.23))).mul(0.22).add(0.78).add(sin(off.mul(0.21).add(a.time.mul(0.4))).mul(0.1)));
  const ang = arc.div(FACE).mul(Math.PI / 2), q = arc.sub(FACE).div(ARC - FACE);
  const back = select(face, cos(ang).oneMinus().mul(DEPTH), q.mul(TAIL).add(DEPTH));
  const h = select(face, sin(ang), q.mul(q).mul(0.75).oneMinus()).mul(tall);
  const n = normalize(vec2(select(face, cos(ang).add(0.15), q.mul(-0.35)), select(face, sin(ang), 1))).toVar();
  // Step back at right angles to the front line, so the wings face the course and not down the hill.
  const q2 = off.abs().sub(20).div(36).clamp(0, 1), slope = a.wing.mul(sign(off)).mul(LEAD * 6 / 36).mul(q2).mul(q2.oneMinus()).toVar();
  const inward = vec2(slope.negate(), 1).div(sqrt(slope.mul(slope).add(1))).toVar(), out = n.x.mul(lift).sub(back);
  const s = front.add(out.mul(inward.y)).toVar() as unknown as F, o = off.add(out.mul(inward.x)).toVar() as unknown as F, g = ground(o, s).toVar();
  return {
    p: vec3(g.y.add(o), g.x.add(max(h.add(n.y.mul(lift)), -1.5)), s.negate()).toVar() as unknown as V3,
    n: vec3(n.x.mul(inward.x), n.y, n.x.mul(inward.y).negate()).toVar() as unknown as V3, ground: g.x as unknown as F,
  };
}

/** The body: a hull that is only the way in to a layer of torn billows, marched through in the pixel shader. */
function bodyMaterial({ atmos, noise, behind }: Kit, grid: THREE.DataTexture, now: State, was: State) {
  const mat = veiled(), vN = varying(vec3(0), 'vHullN'), vT = varying(vec3(0), 'vHullT'), vAt = varying(vec4(0), 'vHullAt');
  mat.positionNode = Fn(() => {
    const off = positionGeometry.x as unknown as F, arc = positionGeometry.y as unknown as F, lift = float(FLUFF * 0.35) as unknown as F;
    const at = hull(grid, now, off, arc, lift), beside = hull(grid, now, off.add(1.5) as unknown as F, arc, lift);
    vN.assign(at.n); vT.assign(normalize(beside.p.sub(at.p)));
    vAt.assign(vec4(off.add(sign(off).mul(gainAt(off)).mul(0.6)), arc, at.p.y.sub(at.ground), off));
    positionPrevious.assign(hull(grid, was, off, arc, lift).p);
    return at.p;
  })();
  const n3 = (p: V3) => texture3D(noise, p, 0);
  mat.colorNode = Fn(() => {
    const N = normalize(vN).toVar(), T = normalize(vT.sub(N.mul(dot(vT, N)))).toVar(), B = cross(N, T).toVar();
    const rel = positionWorld.sub(cameraPosition).toVar(), dist = length(rel).toVar(), dir = rel.div(dist).toVar();
    const local = (v: V3) => vec3(dot(v, T), dot(v, B), dot(v, N)) as unknown as V3;
    const d = local(dir as unknown as V3).toVar(), l = local(atmos.uSunDir as unknown as V3).toVar();
    d.z.assign(d.z.abs().negate()); // seen from inside it is just as deep
    l.z.assign(max(l.z, 0.25)); // no light comes through a cloud this thick, it reaches round
    const start = vec3(vAt.x, vAt.y.sub(now.roll), 0).toVar();
    // Billows slide back over the ones under them: the outer layer is torn off by the air it runs into.
    const dens = (at: V3, fine: boolean): F => {
      const deep = at.z.negate().div(FLUFF), bend = n3(at.div(27).add(0.6) as unknown as V3).g.sub(0.5), p = at.add(vec3(bend.mul(17), bend.mul(-13), bend.mul(9))).toVar(), big = n3(p.div(44) as unknown as V3).r;
      const mid = n3(vec3(p.x, p.y.add(now.roll.mul(-0.3)), p.z).div(17).add(0.3) as unknown as V3).r;
      const v = fine ? big.mul(0.5).add(mid.mul(0.33)).add(n3(p.div(6.1) as unknown as V3).r.mul(0.17)) : big.mul(0.58).add(mid.mul(0.42));
      return deep.mul(1.15).add(v.sub(0.82).mul(3.2)).sub(now.power.oneMinus().mul(0.7)).mul(1.6).clamp(0, 1) as unknown as F;
    };
    const STEPS = 9, span = min(float(FLUFF * 1.25).div(max(d.z.negate(), 0.2)), 26).div(STEPS).toVar();
    const jitter = interleavedGradientNoise(screenCoordinate.xy), through = float(1).toVar(), sun = float(0).toVar(), sky = float(0).toVar();
    Loop(STEPS, ({ i }) => {
      const p = start.add(d.mul(span).mul(float(i).add(jitter))).toVar() as unknown as V3, v = dens(p, true).toVar();
      If(v.greaterThan(0.01).and(through.greaterThan(0.02)), () => {
        const gain = exp(v.mul(span).mul(-0.75)).oneMinus().mul(through).toVar();
        const shade = dens(p.add(l.mul(2.2)) as unknown as V3, false).mul(2.2).add(dens(p.add(l.mul(6)) as unknown as V3, false).mul(3.5)).mul(0.24).toVar();
        const buried = p.z.negate().div(FLUFF).clamp(0, 1); // in the folds, out of sight of sun and sky
        sun.addAssign(gain.mul(exp(shade.negate()).mul(0.7).add(exp(shade.mul(-0.25)).mul(0.3))).mul(buried.oneMinus().pow(1.6).mul(0.9).add(0.1)));
        sky.addAssign(gain.mul(buried.mul(0.6).oneMinus()));
        through.subAssign(gain);
      });
    });
    const a = through.oneMinus().toVar(), high = smoothstep(-2, HEIGHT * 0.7, vAt.z);
    sun.divAssign(max(a, 1e-3)); sky.divAssign(max(a, 1e-3));
    // The foot is in the shade of everything rolling above it.
    const col = powder(atmos, sun.mul(high.mul(0.65).add(0.35)).mul(dot(N, atmos.uSunDir).mul(0.5).add(0.75).clamp(0.25, 1.1)) as unknown as F, sky.mul(0.8).add(0.3).mul(N.y.mul(0.15).add(0.85)) as unknown as F);
    let alpha = smoothstep(0.02, 0.9, a).mul(smoothstep(2, 14, dist)).mul(smoothstep(-1, 3, vAt.z)).mul(smoothstep(HALF, HALF * 0.86, vAt.w.abs())).mul(smoothstep(ARC, ARC * 0.8, vAt.y));
    alpha = alpha.mul(smoothstep(0.03, 0.3, d.z.abs()));
    if (behind) alpha = alpha.mul(smoothstep(0, 5, behind.add(positionView.z)));
    return vec4(col, alpha);
  })();
  return mat;
}

/** Curls riding on the body: born at the foot, carried up the face and over the crest, torn apart on the tail. They are what breaks the outline. */
function curlMaterial(kit: Kit, grid: THREE.DataTexture, now: State, was: State) {
  const mat = veiled(), sprite = puffSprite(kit, { drift: 0.8, thick: true });
  mat.positionNode = Fn(() => {
    const a = attribute<'vec4'>('curl', 'vec4'), seed = a.z as unknown as F; // offset, phase, seed, size
    const pace = fract(seed.mul(7.7)).mul(0.5).add(0.9);
    const trip = a.y.add(now.roll.mul(pace).div(ARC)), age = trip.fract().pow(1.35).toVar() as unknown as F, k = trip.floor().toVar(); // a new shape and place every trip
    const id = fract(seed.add(k.mul(0.618))).toVar() as unknown as F, off = a.x.add(fract(id.mul(91)).sub(0.5).mul(9)).toVar() as unknown as F;
    const size = a.w.mul(smoothstep(0, 0.35, age).mul(0.65).add(age.mul(0.5)).add(0.55)).mul(now.power.mul(0.6).add(0.4)).toVar() as unknown as F;
    const lift = size.mul(fract(id.mul(23)).mul(0.75).sub(0.2)).toVar() as unknown as F;
    const at = hull(grid, now, off, age.mul(ARC) as unknown as F, lift);
    const before = hull(grid, was, off, max(trip.sub(now.roll.sub(was.roll).mul(pace).div(ARC)).sub(k), 0).pow(1.35).mul(ARC) as unknown as F, lift);
    const p = at.p, dist = p.sub(cameraPosition).length();
    const alpha = smoothstep(0, 0.05, age).mul(smoothstep(1, 0.6, age)).mul(smoothstep(0.05, 0.5, now.power)).mul(smoothstep(size.mul(0.3).add(1), size.mul(0.9).add(4), dist)).toVar() as unknown as F;
    const above = p.y.sub(at.ground).toVar() as unknown as F;
    const open = smoothstep(-3, HEIGHT * 0.7, above).mul(0.62).add(0.2).mul(dot(at.n, kit.atmos.uSunDir).mul(0.45).add(0.8).clamp(0.3, 1.1)) as unknown as F;
    return sprite.place(p, before.p, select(alpha.greaterThan(0.004), size, 0) as unknown as F, id, age.mul(0.85).add(0.05) as unknown as F, alpha, above, open, float(1) as unknown as F, id.mul(40).add(age.mul(fract(id.mul(17)).sub(0.5)).mul(3)) as unknown as F);
  })();
  mat.colorNode = sprite.color;
  return mat;
}

/** The baked boulder from beside the piste, centred and about 1 m in radius so it can roll. */
function boulder(): THREE.BufferGeometry {
  const { verts, index } = BOULDERS[0], g = new THREE.BufferGeometry(), all = new THREE.InterleavedBuffer(verts, 5);
  g.setAttribute('position', new THREE.InterleavedBufferAttribute(all, 3, 0).clone()); g.setAttribute('uv', new THREE.InterleavedBufferAttribute(all, 2, 3).clone());
  g.setIndex(new THREE.BufferAttribute(index, 1));
  g.computeBoundingBox();
  const box = g.boundingBox!, size = box.getSize(new THREE.Vector3());
  g.center().scale(2 / size.x, 2 / size.y, 2 / size.z);
  g.computeVertexNormals();
  return g;
}
/** Its baked skin: alpha holds where snow lies and how deep the cracks are. */
function boulderMaterial(): MeshStandardNodeMaterial {
  const skin = texture(rockSkin, uv()), snow = smoothstep(0.44, 0.54, skin.a), crack = mix(skin.a.mul(2), skin.a.mul(2).sub(1), snow);
  // Packed snow on two opposite sides as well, so some always shows while it rolls.
  const caked = max(snow, smoothstep(0.36, 0.6, positionGeometry.y.abs().add(crack.sub(0.5).mul(0.7))));
  const mat = new MeshStandardNodeMaterial({ roughness: 0.95 });
  mat.colorNode = mix(mix(vec3(0.05, 0.05, 0.056), vec3(0.27, 0.25, 0.24), crack), vec3(0.9, 0.93, 0.97), caked);
  return mat;
}

/** The avalanche: a rolling shell for the body, powder at its foot and crest, tumbling blocks, and dust that outruns it. */
export class Avalanche {
  /** 0..1: how strongly the player should feel it. */
  threat = 0;
  /** 0..1: how much of the cloud the camera is inside. */
  inside = 0;
  readonly body: THREE.Mesh<THREE.BufferGeometry, MeshBasicNodeMaterial>;
  readonly curls: THREE.Mesh<THREE.InstancedBufferGeometry, MeshBasicNodeMaterial>;
  readonly blocks: THREE.InstancedMesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
  /** The ones that knock the skier down: dark boulders caked in snow, so they stand out from the loose white lumps. Placed by the sim. */
  readonly slabs: THREE.InstancedMesh<THREE.BufferGeometry, MeshStandardNodeMaterial>;
  private power = 0; private front = 0; private speed = 0; private wings = 1; private live = false;
  private cells = new Float32Array(LANES * ROWS * 2);
  private rows = new Int32Array(ROWS).fill(-1e9);
  private grid = new THREE.DataTexture(this.cells, LANES, ROWS, THREE.RGFormat, THREE.FloatType);
  private now = createState(); private was = createState();
  private lumps = new Float32Array(CHUNKS * 8); // x y z vx vy vz size spin
  private pose = new THREE.Object3D();
  private ground: Ground;
  private dustOwed = 0;

  constructor(private c: FrameCtx, kit: Kit, private puffs: Swarm, private grains: Swarm) {
    this.ground = new Ground(c.terrain);
    const cols = 120, rows = 40, pos: number[] = [], idx: number[] = [];
    for (let r = 0; r <= rows; r++) for (let i = 0; i <= cols; i++) pos.push(offAt(((i / cols) * 2 - 1) * LONG), (r / rows) * ARC, 0);
    for (let r = 0; r < rows; r++) for (let i = 0; i < cols; i++) { const a = r * (cols + 1) + i, b = a + cols + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
    this.body = new THREE.Mesh(g, bodyMaterial(kit, this.grid, this.now, this.was));

    // Furthest down the hill first: the wings lead, and they are what a camera looking downhill sees.
    const n = Math.round(CURLS * c.quality.particles), curl = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) curl.set([offAt((i % 2 ? 1 : -1) * (1 - i / n) * LONG * 0.96), hash(i, 1), hash(i, 2), 4.5 + 8.5 * hash(i, 3) ** 1.8], i * 4);
    const cg = quad();
    cg.setAttribute('curl', new THREE.InstancedBufferAttribute(curl, 4)); cg.instanceCount = n;
    this.curls = new THREE.Mesh(cg, curlMaterial(kit, this.grid, this.now, this.was));
    for (const m of [this.body, this.curls]) { m.frustumCulled = false; m.visible = false; }
    this.body.renderOrder = 13; this.curls.renderOrder = 15;

    const lump = new THREE.IcosahedronGeometry(1, 2), v = lump.attributes.position as THREE.BufferAttribute, w = new THREE.Vector3();
    for (let i = 0; i < v.count; i++) {
      w.fromBufferAttribute(v, i);
      const k = 0.66 + 0.3 * hash(Math.round(w.x * 2), Math.round(w.y * 2), Math.round(w.z * 2)) + 0.16 * hash(Math.round(w.x * 50), Math.round(w.y * 50), Math.round(w.z * 50));
      v.setXYZ(i, w.x * k, w.y * k * 0.85, w.z * k);
    }
    lump.computeVertexNormals();
    const mat = new THREE.MeshStandardMaterial({ color: '#f6f9ff', roughness: 1 });
    this.blocks = new THREE.InstancedMesh(lump, mat, Math.max(8, Math.round(CHUNKS * c.quality.particles)));
    this.blocks.instanceMatrix.array.fill(0); // nothing to see until they are thrown
    this.blocks.frustumCulled = false; this.blocks.visible = false;
    this.slabs = new THREE.InstancedMesh(boulder(), boulderMaterial(), c.sim.avalanche.blocks.length);
    this.slabs.instanceMatrix.array.fill(0);
    this.slabs.castShadow = true; this.slabs.frustumCulled = false; this.slabs.visible = false;
  }

  /** Terrain under the wall, sampled one row at a time as it moves. */
  private survey(): void {
    const { terrain } = this.c, from = Math.floor((this.front - DEPTH - TAIL - 14) / ROW);
    let changed = false;
    for (let r = from; r < from + ROWS; r++) {
      const slot = ((r % ROWS) + ROWS) % ROWS;
      if (this.rows[slot] === r) continue;
      this.rows[slot] = r; changed = true;
      const s = r * ROW, cx = terrain.center(s);
      for (let l = 0; l < LANES; l++) {
        const i = (slot * LANES + l) * 2;
        this.cells[i] = terrain.height(cx + ((l / (LANES - 1)) * 2 - 1) * HALF, -s); this.cells[i + 1] = cx;
      }
    }
    if (changed) this.grid.needsUpdate = true;
  }

  private roll({ sim, time }: FrameCtx): void {
    const o = this.pose;
    let any = false;
    sim.avalanche.blocks.forEach((b, i) => {
      any ||= b.active;
      o.position.set(b.x, b.y, b.z); o.rotation.set(-time * 5 - i, i * 2, 0); o.scale.setScalar(b.active ? b.r : 0);
      o.updateMatrix(); this.slabs.setMatrixAt(i, o.matrix);
    });
    this.slabs.visible = any;
    this.slabs.instanceMatrix.needsUpdate = true;
  }

  update(c: FrameCtx): void {
    const { dt, sim, skier: k, camera } = c, a = sim.avalanche;
    this.roll(c);
    if (a.active && !a.storm && c.screen !== 'menu' && c.screen !== 'over') {
      this.front = a.s; this.speed = a.speed;
      if (!this.live) { this.live = true; this.wings = 1; for (let i = 0; i < this.blocks.count; i++) this.launch(i, true); }
      this.power = damp(this.power, a.intensity, 3, dt);
    } else {
      // The sim drops it the moment it catches someone. The cloud itself rolls on over them and settles.
      this.live = false;
      this.speed = damp(this.speed, 3, 0.7, dt); this.front += this.speed * dt;
      this.power = Math.max(0, this.power - dt * 0.24);
    }
    const on = this.power > 0.01;
    this.body.visible = this.curls.visible = this.blocks.visible = on;
    if (!on) { this.threat = this.inside = 0; return; }
    if (dt === 0) { for (const key of STATE_KEYS) this.was[key].value = this.now[key].value; return; }
    this.survey();
    // On a hidden trail the skier is out where the wing would be, so it folds back to stay fair.
    this.wings = damp(this.wings, 1 - ease(16, 34, Math.abs(k.x - c.terrain.center(-k.z))), 1.2, dt);
    const { now, was } = this;
    for (const key of STATE_KEYS) was[key].value = now[key].value;
    now.front.value = this.front; now.power.value = this.power; now.wing.value = this.wings; now.time.value = c.time;
    now.roll.value += (4 + this.speed * 0.45) * dt;
    if (Math.abs(now.front.value - was.front.value) > 5) for (const key of STATE_KEYS) was[key].value = now[key].value; // it has just been placed, not moved
    const cs = -camera.position.z, edge = this.front + this.wings * wing(camera.position.x - c.terrain.center(cs));
    this.inside = ease(-10, 9, edge - cs) * Math.min(1, this.power * 1.6);
    this.threat = this.power * (1 - clamp((-k.z - this.front - 6) / 85, 0, 1));
    this.dust(c); this.tumble(dt);
  }

  /** Loose snow that outruns the wall and streams past the player on both sides. */
  private dust(c: FrameCtx): void {
    const { dt, quality, skier: k, camera, time } = c, near = this.threat * this.threat;
    for (this.dustOwed += (30 + 260 * near) * this.threat * quality.particles * dt; this.dustOwed >= 1; this.dustOwed--) {
      const side = Math.random() < 0.5 ? -1 : 1, off = side * (2.6 + Math.random() ** 1.5 * 13), behind = Math.random() * 7;
      const v = k.speed + 5 + Math.random() * 12, dx = k.vx / (k.speed || 1), dz = k.vz / (k.speed || 1);
      const x = camera.position.x - dz * off - dx * behind, z = camera.position.z + dx * off - dz * behind, g = this.ground.at(x, z);
      g.lit = 0.7;
      const fall = (g.gx * dx + g.gz * dz) * v;
      const big = Math.random() < 0.4;
      if (big) this.puffs.spawn(x, g.y + Math.random() * 1.6, z, dx * v * 1.5, fall * 1.5 + 0.4 + Math.random(), dz * v * 1.5, time, 1 + Math.random() * 1.1, 1.4, 2.6 + Math.random() * 2.8, 0.34 * this.threat, 0.5, g);
      else for (let i = 0; i < 3; i++) this.grains.spawn(x + Math.random(), g.y + 0.1 + Math.random() * 3.2, z + Math.random() * 2, dx * v * 1.3, fall * 1.3 + Math.random() * 2, dz * v * 1.3, time, 0.7 + Math.random() * 0.7, 0.006 + 0.014 * Math.random() ** 3, 0, 1, 5, g);
    }
  }

  private launch(i: number, scatter: boolean): void {
    const { terrain, skier: k } = this.c, b = this.lumps, j = i * 8;
    const off = offAt((Math.random() * 2 - 1) * 170), s = this.front + this.wings * wing(off) + (scatter ? Math.random() * 20 : -4);
    const x = terrain.center(s) + off, runner = i % 3 === 0; // every third block is quick enough to pass the player
    b[j] = x; b[j + 1] = terrain.height(x, -s) + 0.3 + Math.random() * 1.5; b[j + 2] = -s;
    b[j + 3] = (Math.random() - 0.5) * 3; b[j + 5] = -(runner ? k.speed * 1.12 + 5 : this.speed * 1.1) - Math.random() * 4; b[j + 4] = b[j + 5] * terrain.loc.terrain.grade + Math.random() * 3;
    b[j + 6] = 0.14 + 0.3 * Math.random() ** 3; b[j + 7] = Math.random() * 6;
  }

  private tumble(dt: number): void {
    const { terrain, skier: k, time } = this.c, b = this.lumps, o = this.pose;
    for (let i = 0; i < this.blocks.count; i++) {
      const j = i * 8, r = b[j + 6];
      b[j + 4] -= 9.81 * dt;
      b[j] += b[j + 3] * dt; b[j + 1] += b[j + 4] * dt; b[j + 2] += b[j + 5] * dt;
      const h = terrain.height(b[j], b[j + 2]) + r * 0.6, dx = b[j] - k.x, dz = b[j + 2] - k.z;
      if (Math.abs(dx) < 3.4 && dz > -4 && dz < 14) b[j + 3] += (dx < 0 ? -1 : 1) * 40 * dt; // they frighten, they do not hit
      if (b[j + 1] < h) {
        b[j + 1] = h;
        if (b[j + 4] < -3) {
          const g = this.ground.at(b[j], b[j + 2]);
          g.lit = 0.3; // in the shade of the wall behind it
          this.puffs.spawn(b[j] + Math.random() - 0.5, h, b[j + 2] + Math.random() * 2, b[j + 3] + (Math.random() - 0.5) * 3, 1 + Math.random(), b[j + 5] * (0.4 + 0.4 * Math.random()), time, 1 + Math.random() * 0.8, 0.8, 2.4 + r * 3, 0.24, 1, g);
        }
        b[j + 4] = b[j + 5] * terrain.loc.terrain.grade + lerp(1.5, 5.5, Math.random()); // follow the fall of the slope, then hop
        b[j + 3] *= 0.8;
      }
      const s = -b[j + 2];
      if (this.live && (s < this.front - 12 || s > -k.z + 75)) this.launch(i, false);
      o.position.set(b[j], b[j + 1], b[j + 2]); o.rotation.set(b[j + 7] + s * 0.5 / r, b[j + 7] * 2, 0); o.scale.setScalar(r * Math.min(1, this.power * 3));
      o.updateMatrix(); this.blocks.setMatrixAt(i, o.matrix);
    }
    this.blocks.instanceMatrix.needsUpdate = true;
  }

  dispose(): void {
    for (const m of [this.body, this.curls, this.blocks, this.slabs]) { m.removeFromParent(); m.geometry.dispose(); m.material.dispose(); }
    this.blocks.dispose(); this.slabs.dispose(); this.grid.dispose();
  }
}
