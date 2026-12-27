import * as THREE from 'three';
import { Fn, attribute, clamp as clampNode, distance, exp, float, length, max, min, mix, mod, positionGeometry, select, smoothstep, texture, uniform, varying, vec2, vec4 } from 'three/tsl';
import { NodeMaterial, type Node } from 'three/webgpu';
import type { FrameCtx, NpcState } from '../../contracts';
import { clamp } from '@snow/sim/math';
import { Decals } from './decals';
import type { SnowNoise } from './noise';
import { Visitors } from './visitors';

export const STRIDE = 12; // floats per node: x z u alive | acrossX acrossZ powder skid | edge body press centreSlope
export const TAPER = -1.6; // press value that makes a node weightless
const BREAK = 4; // metres between samples that can only be a teleport

/** Ring buffer of track nodes. One slice per skier inside a shared vertex buffer. */
export class Trail {
  private head = 0; // next slot
  private stroke = 1;
  private down = false;
  private lx = 0; private lz = 0; // last committed node
  constructor(private data: Float32Array, private from: number, private size: number, private gap: number, private touched: (first: number, count: number) => void) {}

  /** Ends the stroke where the skis left the snow, tapering out. */
  lift(): void {
    if (!this.down) return;
    this.down = false;
    this.data[this.slot(this.head - 1) * STRIDE + 10] = TAPER;
    this.mirror(this.head - 1);
  }

  /** Moves the pen. The newest node rides along with the skier until it is `gap` metres from the one before. */
  press(x: number, z: number, u: number, centreSlope: number, powder: number, skid: number, edge: number, body: number, press: number): void {
    const dx = x - this.lx, dz = z - this.lz, d = Math.hypot(dx, dz);
    if (!this.down || d > BREAK) {
      this.down = true;
      this.stroke++;
      this.write(this.head, x, z, u, 1, 0, powder, skid, edge, body, TAPER, centreSlope);
      this.commit(x, z);
      return;
    }
    if (d < 0.02) return;
    this.write(this.head, x, z, u, -dz / d, dx / d, powder, skid, edge, body, TAPER, centreSlope); // the open end slopes up to the surface
    // The joint before turns to face both of its neighbours, so bends stay closed.
    const prev = this.slot(this.head - 1) * STRIDE, pp = this.slot(this.head - 2) * STRIDE, D = this.data;
    const same = D[pp + 3] === D[prev + 3];
    const bx = x - (same ? D[pp] : D[prev]), bz = z - (same ? D[pp + 1] : D[prev + 1]), b = Math.hypot(bx, bz) || 1;
    D[prev + 4] = -bz / b; D[prev + 5] = bx / b;
    if (same) D[prev + 10] = press;
    this.mirror(this.head - 1);
    if (d >= this.gap) this.commit(x, z);
  }

  private commit(x: number, z: number): void {
    this.lx = x; this.lz = z;
    this.head = (this.head + 1) % this.size;
    this.data[this.slot(this.head) * STRIDE + 3] = 0; // the oldest node falls off the end
    this.mirror(this.head);
  }
  private slot(i: number): number { return this.from + ((i + this.size) % this.size); }
  private write(i: number, x: number, z: number, u: number, ax: number, az: number, powder: number, skid: number, edge: number, body: number, press: number, cs: number): void {
    const o = this.slot(i) * STRIDE, D = this.data;
    D[o] = x; D[o + 1] = z; D[o + 2] = u; D[o + 3] = this.stroke; D[o + 4] = ax; D[o + 5] = az;
    D[o + 6] = powder; D[o + 7] = skid; D[o + 8] = edge; D[o + 9] = body; D[o + 10] = press; D[o + 11] = cs;
    this.mirror(i);
  }
  /** Slot 0 is repeated after the end, so the segment across the wrap finds both its nodes. */
  private mirror(i: number): void {
    const o = this.slot(i);
    this.touched(o, 1);
    if (o !== this.from) return;
    this.data.copyWithin((this.from + this.size) * STRIDE, o * STRIDE, (o + 1) * STRIDE);
    this.touched(this.from + this.size, 1);
  }
}

/** The long map is 8 bit: depths are stored times four, so 25 cm fills the range. */
export const FAR_GAIN = 4;

export type MapUniforms = Tracks['uniforms'];
/** Clip position of a world point in one of the maps. y is negated because row 0 of a render target is its top. */
export const place = (m: MapUniforms, far: boolean, xz: Node<'vec2'>, u: Node<'float'>) => {
  const p = far ? vec2(u.div(m.uFar.x), xz.y.negate().sub(m.uFar.y).div(m.uFar.z).mul(2).sub(1)) : xz.sub(m.uNear.xy).div(m.uNear.z).mul(2).sub(1);
  return vec4(p.x, p.y.negate(), 0, 1);
};

/** Keeps the deepest value where strokes cross. */
export const MAX_BLEND = {
  depthTest: false, depthWrite: false, fog: false, side: THREE.DoubleSide, forceSinglePass: true, transparent: true, blending: THREE.CustomBlending,
  blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendEquationAlpha: THREE.MaxEquation, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor,
} as const;

const groove = (q: Node<'float'>, c: Node<'float'>, w: Node<'float'>) => smoothstep(w.mul(0.15), w, q.sub(c).abs()).oneMinus();
const ridge = (d: Node<'float'>, w: Node<'float'>) => exp(d.div(w).pow2().negate());

function strokeMaterial(m: MapUniforms, noise: SnowNoise, far: boolean): NodeMaterial {
  const mat = new NodeMaterial();
  Object.assign(mat, MAX_BLEND);
  const at = (k: number) => mix(attribute<'vec4'>(`a${k}`, 'vec4'), attribute<'vec4'>(`b${k}`, 'vec4'), positionGeometry.y);
  const n0 = at(0), n1 = at(1), n2 = at(2), a0 = attribute<'vec4'>('a0', 'vec4'), b0 = attribute<'vec4'>('b0', 'vec4');
  const across = n1.xy, side = positionGeometry.x.mul(clampNode(n1.z.mul(0.35).add(n1.w.mul(1.1)).add(n2.y).add(0.5), 0, 1.5)), // no wider than what gets drawn
     off = across.mul(side), xz = n0.xy.add(off);
  const on = a0.w.greaterThan(0.5).and(a0.w.equal(b0.w)).and(distance(a0.xy, b0.xy).lessThan(5));
  mat.vertexNode = select(on, place(m, far, xz, n0.z.add(off.x).add(n2.w.mul(off.y))), vec4(2, 2, 2, 1));

  const vQ = varying(side), vA = varying(vec4(n1.zw, n2.xy)), vPress = varying(n2.z), vAcross = varying(across), vW = varying(xz);
  mat.fragmentNode = Fn(() => {
    const powder = vA.x, skid = vA.y, edge = vA.z, body = vA.w, press = vPress.mul(0.6).add(1);
    // Width of one texel measured across the track: nothing narrower than two of them can be drawn cleanly.
    const texel = far ? length(vAcross.mul(vec2(m.uFar.w, m.uFarRow))) : m.uNear.w;
    const wrapped = mod(vW, 512);
    const rag = texture(noise.waves, wrapped.div(1.6)).ba.sub(0.5).toVar();
    const open = smoothstep(0.35, 0.75, press.add(rag.y.mul(0.7)).add(rag.x.mul(0.5))).toVar(); // strokes begin and end ragged
    // Clods thrown out by the edge.
    const turned = vec2(wrapped.x.mul(0.31).add(wrapped.y.mul(0.5625)), wrapped.y.mul(0.3125).sub(wrapped.x.mul(0.56)));
    const clod = far ? float(0.4) : max(texture(noise.grain, wrapped.div(1.6)).a, texture(noise.grain, turned).a.mul(0.8)).toVar();
    const wander = texture(noise.waves, wrapped.div(8)).b.sub(0.5).toVar(); // no two metres of a track are alike
    const q = vQ.add(rag.x.mul(0.07).add(wander.mul(0.12)).mul(powder)).toVar(), a = q.abs().toVar();
    const gap = mix(0.15, 0.19, powder), w = max(mix(0.055, 0.17, powder).mul(wander.mul(0.7).add(1)), texel.mul(far ? 1.4 : 2)).toVar();
    // The outside ski carries the weight, so it cuts deeper.
    const left = groove(q, gap.negate(), w).mul(clampNode(edge.add(1), 0.55, 1.5)), right = groove(q, gap, w).mul(clampNode(edge.oneMinus(), 0.55, 1.5));
    const cut = max(left, right).toVar();
    const crumble = clampNode(rag.y.add(0.5), 0, 1).mul(1.3).add(0.35).toVar();
    // Sideways skis scrape one broad path and push a windrow to its rim.
    const sw = skid.mul(0.8).add(0.24).add(rag.x.mul(0.18)), smear = smoothstep(0.08, 0.4, skid).mul(smoothstep(sw.sub(0.14), sw, a).oneMinus()).mul(open).toVar();
    const combed = texture(noise.waves, vec2(vQ.mul(0.8), rag.y.mul(0.02).add(0.37))).b; // the edge drags lines along the way it slid
    // A fall leaves a ragged trough.
    const bw = rag.x.mul(0.5).add(0.5), trough = body.mul(smoothstep(bw.sub(0.25), bw, a).oneMinus()).mul(open).toVar();
    const depth = max(
      max(cut.mul(mix(0.04, 0.2, powder)).mul(press).mul(skid.mul(0.6).oneMinus()), powder.mul(press).mul(0.05).mul(smoothstep(0.2, 0.46, a).oneMinus())),
      max(smear.mul(mix(0.028, 0.13, powder).add(combed.sub(0.5).mul(0.14))), trough.mul(mix(0.07, 0.24, powder)).mul(crumble)),
    );
    const rim = max(
      mix(0.016, 0.075, powder).mul(ridge(a.sub(gap).sub(w).sub(0.05), mix(0.04, 0.1, powder))).mul(min(press, 1)),
      max(smoothstep(0.08, 0.5, skid).mul(mix(0.055, 0.1, powder)).mul(ridge(a.sub(sw).sub(0.07), float(0.1))), body.mul(0.09).mul(ridge(a.sub(bw).sub(0.1), float(0.16)))).mul(open),
    );
    // Loose crumbs roll further than the windrow itself, more of them the harder the snow was pushed.
    const spill = smoothstep(0.03, 0.5, skid.add(body).add(powder.mul(0.25))).mul(ridge(a.sub(max(sw, gap.add(w))).sub(0.16), mix(0.16, 0.26, skid)));
    const berm = max(rim.mul(crumble).mul(clod.mul(0.35).add(0.8)), clod.mul(spill).mul(mix(0.03, 0.04, powder)).mul(crumble).mul(min(press, 1)));
    return far ? vec4(depth, berm, 0, 0).mul(FAR_GAIN) : vec4(depth, berm, max(max(cut, smear), trough), max(smear, trough.mul(0.6)));
  })();
  return mat;
}

const PLAYER = 1700, NPC = 900;
export const FAR_HALF = 72, FAR_BACK = 350, FAR_LEN = 700, NEAR_SIZE = 48;

/**
 * Everything pressed into or painted on the snow, drawn top-down into two textures the ground shader reads:
 * a sharp square around the camera, and a long course-shaped map for the tail, distant tree shadows and lantern pools.
 */
export class Tracks {
  readonly near: THREE.RenderTarget;
  readonly far: THREE.RenderTarget;
  readonly uniforms;
  private scenes = { near: new THREE.Scene(), far: new THREE.Scene() };
  private cam = new THREE.OrthographicCamera();
  private geo = new THREE.InstancedBufferGeometry();
  private mats: NodeMaterial[];
  private trails: Trail[] = [];
  private decals: Decals;
  private visitors: Visitors;
  private frame = 0;
  private clear = new THREE.Color();

  constructor(ctx: FrameCtx, noise: SnowNoise) {
    const res = ctx.quality.tier === 'high' ? 2048 : ctx.quality.tier === 'medium' ? 1536 : 1024 * ctx.quality.bake;
    const target = (w: number, h: number, type: THREE.TextureDataType) => new THREE.RenderTarget(w, h, {
      type, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, anisotropy: 8,
    });
    this.near = target(res, res, THREE.HalfFloatType); this.far = target(res, res * 2, THREE.UnsignedByteType);
    this.uniforms = {
      uNear: uniform(new THREE.Vector4(0, 0, NEAR_SIZE, NEAR_SIZE / res)), // origin x, z, size, texel
      uFar: uniform(new THREE.Vector4(FAR_HALF, 0, FAR_LEN, (FAR_HALF * 2) / res)), // half width in u, start s, length, texel in u
      uFarRow: uniform(FAR_LEN / (res * 2)), // metres per row
    };
    this.others = [...ctx.sim.npcs, ctx.sim.yeti];
    const n = this.others.length, total = PLAYER + 1 + n * (NPC + 1), data = new Float32Array((total + 1) * STRIDE);
    // Each instance reads its own node and the next one: two views of one array, because WebGPU attributes may not reach past their stride.
    const views = [data, data.subarray(STRIDE)].map((d) => new THREE.InstancedInterleavedBuffer(d, STRIDE, 1));
    const touched = (first: number, count: number) => {
      views[0].addUpdateRange(first * STRIDE, count * STRIDE); views[0].needsUpdate = true;
      if (first > 0) { views[1].addUpdateRange((first - 1) * STRIDE, count * STRIDE); views[1].needsUpdate = true; }
    };
    this.trails.push(new Trail(data, 0, PLAYER, 0.3, touched));
    for (let i = 0; i < n; i++) this.trails.push(new Trail(data, PLAYER + 1 + i * (NPC + 1), NPC, 0.5, touched));
    this.geo.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, -1, 1, 0, 1, 1, 0], 3));
    this.geo.setIndex([0, 1, 2, 1, 3, 2]);
    this.geo.instanceCount = total;
    views.forEach((v, i) => { for (let k = 0; k < 3; k++) this.geo.setAttribute(`${'ab'[i]}${k}`, new THREE.InterleavedBufferAttribute(v, 4, k * 4)); });
    this.mats = [false, true].map((far) => strokeMaterial(this.uniforms, noise, far));
    this.decals = new Decals(ctx, this.uniforms);
    const strokes = this.mats.map((m) => { const mesh = new THREE.Mesh(this.geo, m); mesh.frustumCulled = false; return mesh; });
    this.scenes.near.add(strokes[0]);
    this.scenes.far.add(strokes[1], this.decals.mesh);
    this.visitors = new Visitors(ctx, this.geo, this.mats, [this.scenes.near, this.scenes.far]);
  }

  private record(c: FrameCtx): void {
    const { skier: k, terrain } = c;
    const me = this.trails[0];
    const body = k.mode === 'crash' && k.speed > 0.4 ? 1 : 0;
    if (this.fallen && k.mode !== 'crash') me.lift(); // back on the feet somewhere else
    this.fallen = k.mode === 'crash';
    if (k.mode === 'air' || (k.mode === 'crash' && !this.pelvisLow(c))) me.lift();
    else {
      const s = -k.z;
      me.press(k.x, k.z, k.x - terrain.center(s), terrain.center(s + 0.5) - terrain.center(s - 0.5), terrain.powder(k.x, k.z), body ? 0 : k.skid, clamp(k.lean * 0.7, -0.5, 0.5), body, k.crouch);
    }
    this.others.forEach((p, i) => {
      const t = this.trails[i + 1];
      if (!p.active || p.rival?.fell) { t.lift(); return; }
      const s = -p.z;
      t.press(p.x, p.z, p.x - terrain.center(s), terrain.center(s + 0.5) - terrain.center(s - 0.5), terrain.powder(p.x, p.z), clamp(Math.abs(p.lean) - 0.3, 0, 0.5), clamp(p.lean * 0.7, -0.5, 0.5), 0, 0);
    });
  }
  private fallen = false;
  private others: NpcState[];
  private pelvis = { x: 0, y: 0, z: 0 };
  private pelvisLow(c: FrameCtx): boolean {
    c.sim.ragdoll.get('pelvis', this.pelvis);
    return this.pelvis.y - c.terrain.height(this.pelvis.x, this.pelvis.z) < 0.55;
  }

  update(c: FrameCtx): void {
    if (c.quality.bake < 1 && this.frame) return; // thousands of small pieces: a processor paints them once and skis on without new ones
    if (c.dt > 0) this.record(c);
    const { uNear, uFar } = this.uniforms, r = c.renderer, p = c.camera.position;
    const grid = uNear.value.w * 16; // whole coarse texels, so the picture never swims
    uNear.value.x = Math.round(p.x / grid) * grid - NEAR_SIZE / 2;
    uNear.value.y = Math.round((p.z - 6) / grid) * grid - NEAR_SIZE / 2;
    const decals = this.decals.update(c), visitors = this.visitors.update(c);
    const oldTarget = r.getRenderTarget(), oldAlpha = r.getClearAlpha();
    r.getClearColor(this.clear);
    r.setClearColor(0x000000, 0);
    r.setRenderTarget(this.near);
    r.render(this.scenes.near, this.cam);
    // The long map changes slowly: a few times a second is plenty.
    if (this.frame++ % 6 === 0 || decals || visitors || Math.abs(-p.z - FAR_BACK - uFar.value.y) > 12) {
      const row = FAR_LEN / this.far.height * 16;
      uFar.value.y = Math.round((-p.z - FAR_BACK) / row) * row;
      r.setRenderTarget(this.far);
      r.render(this.scenes.far, this.cam);
    }
    r.setRenderTarget(oldTarget);
    r.setClearColor(this.clear, oldAlpha);
  }

  dispose(): void { this.near.dispose(); this.far.dispose(); this.geo.dispose(); this.mats.forEach((m) => m.dispose()); this.decals.dispose(); this.visitors.dispose(); }
}
