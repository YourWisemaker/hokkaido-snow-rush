import * as THREE from 'three';
import type { Charger, FrameCtx, NpcState, SkierState, Snowman, VisualFactory } from '../../contracts';
import { clamp, smoothstep, wrapAngle } from '@snow/sim/math';
import { JOINTS, REST, type Joint, type Ragdoll } from '@snow/sim/ragdoll';
import { createSkier } from '@snow/sim/skier';
import { SNOWMEN } from '@snow/sim/worldgen';
import type { Terrain } from '@snow/sim/terrain';
import { shapeBody, TALL, type Body } from './body';
import { Hair } from './hair';
import { loadCostume, TIED } from './costume';
import { fit } from './woman';
import { dress, skiSize, type SkiSize } from './gear';
import { Loose } from './loose';
import { createSkierMaterial, type Outfit, type SkierUniforms } from './material';
import { FOLDS, LODS, SHADE } from './model';
import { Poser } from './pose';
import { createShape, GRIP_UP, Rig, TURNS, turnsFromJoints } from './rig';
import { BearFigure } from './bear';
import type { Giant } from './giant';
import { OniFigure } from './oni';
import { OnnaFigure } from './onna';
import { HuriFigure } from './huri';
import { idle } from '../../game/lobby';
import { Snowmen } from './snowmen';
import { YetiFigure } from './yeti';
import { ghostly } from './ghost';
import { rivalLook } from './rivals';
import { WOLF } from './wolf';

/** Other people on the hill. None of them dresses like the player's starting outfit. */
const CROWD: Outfit[] = [
  { jacket: '#d9402f', jacketAccent: '#f6efe2', pants: '#232a3a', hat: '#232a3a', skis: '#f2f2f0', skisAccent: '#d9402f', goggles: '#ffb648', shapes: ['carver', 'cuff', 'classic'] },
  { jacket: '#f2b632', jacketAccent: '#2d3550', pants: '#4a5570', hat: '#f4f1e8', skis: '#2d3550', skisAccent: '#f2b632', goggles: '#6fd0ff', shapes: ['powder', 'pom', 'mirror'] },
  { jacket: '#3f8f6b', jacketAccent: '#e9dcae', pants: '#d8cdb4', hat: '#c8553d', skis: '#e9dcae', skisAccent: '#3f8f6b', goggles: '#ff9a4a', shapes: ['allround', 'cuff', 'retro'] },
  { jacket: '#7a5fc0', jacketAccent: '#f7a8c4', pants: '#2c2b45', hat: '#f7a8c4', skis: '#f7a8c4', skisAccent: '#4b3a86', goggles: '#b7a4ff', shapes: ['park', 'pom', 'classic'] },
  { jacket: '#eceff3', jacketAccent: '#2f62b3', pants: '#2f62b3', hat: '#d64545', skis: '#2f62b3', skisAccent: '#eceff3', goggles: '#ff7d6a', shapes: ['race', 'cuff', 'mirror'] },
  { jacket: '#e97a9c', jacketAccent: '#fff4f0', pants: '#8b95ad', hat: '#5a6b92', skis: '#fff4f0', skisAccent: '#e97a9c', goggles: '#ffd36b', shapes: ['allround', 'pom', 'retro'] },
];
/** Who wears them. In this order, so that the quiet maps, which only use the first few, get everybody too. */
const BODIES: Body[] = ['woman', 'boy', 'girl', 'man', 'woman', 'man'];
const CHUNKS = 24; // more than are alive at once
const YETI_RIVAL = 1.15; // a rival in a Yeti's skin is hardly bigger than the others, so nobody takes them for the real one
const NPC_RANGE = 340, NPC_NEAR = 30, NPC_FINE = 2; // no more than this many in full detail
const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

/** [from, to, radius]: the limbs that throw shadow on the rest of the figure. Slimmer than the clothes, so nothing shades itself. */
const LIMBS: [Joint, Joint, number][] = [
  ['pelvis', 'chest', 0.12], ['shoulderL', 'shoulderR', 0.075], ['head', 'head', 0.095],
  ...(['L', 'R'] as const).flatMap((s): [Joint, Joint, number][] => [[`shoulder${s}`, `elbow${s}`, 0.05], [`elbow${s}`, `hand${s}`, 0.042], [`hip${s}`, `knee${s}`, 0.075]]),
  ['kneeL', 'footL', 0.06],
];

class Figure {
  readonly mesh: THREE.SkinnedMesh;
  readonly shape = createShape();
  readonly poser = new Poser();
  readonly rig = new Rig();
  private mat: THREE.Material;
  private set: SkierUniforms;
  private hair?: Hair;
  private gone = false;
  readonly dressed: Promise<unknown>; // once the costume is on
  private worn: THREE.BufferGeometry[] = []; // [near, far], put together when first seen, then the costume
  private costume?: THREE.BufferGeometry; // has one level of detail
  private plain: boolean; // the lowest quality: flat colours on the far geometry
  private low = 0; private all = 0; // snow on the clothes: thrown up by the skis, left by a fall

  constructor(private scene: THREE.Scene, private look: Outfit, ctx: FrameCtx, lod: number, private body: Body = 'man') {
    if (look.shapes.includes('yuki') || look.body) this.hair = new Hair();
    this.plain = ctx.quality.bake < 1;
    ({ mat: this.mat, set: this.set } = createSkierMaterial(look, ctx.atmos, this.hair, this.plain));
    this.mesh = new THREE.SkinnedMesh(this.wear(lod), this.mat);
    this.poser.half = skiSize(look.shapes).half + 0.004;
    // Bones stay in figure space: float precision holds however far down the hill we are.
    this.mesh.bindMode = THREE.DetachedBindMode;
    this.mesh.bind(this.rig.skeleton, new THREE.Matrix4());
    this.mesh.frustumCulled = false;
    this.mesh.scale.setScalar(TALL[body]); // from the feet up, so they stay on the snow
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    scene.add(this.mesh);
    // The plain outfit shows until the costume is here.
    this.dressed = !look.costume || (look.body && look.costume === 'gakuran') /* hers is a sailor suit */ ? Promise.resolve() : loadCostume(look.costume, look.body ? this.sew(lod) : this.wear(lod), this.set.folds, this.set.shade).then((g) => { if (look.body) fit(g); if (this.gone) g.dispose(); else { this.worn.push(g); this.mesh.geometry = this.costume = g; } }, (e) => console.warn('costume', e));
  }
  wear(lod: number): THREE.BufferGeometry { if (this.plain) lod = 1; return this.costume ?? (this.worn[lod] ??= this.cut(lod)); }
  /** Whether this level of detail is there already. Putting one together takes up to 10 ms. */
  sewn(lod: number): boolean { return !!(this.costume ?? this.worn[this.plain ? 1 : lod]); }
  private cut(lod: number): THREE.BufferGeometry { const g = this.sew(lod); return this.look.body ? fit(g) : g; }
  /** Before the woman's cut: a costume takes away what it covers by where it lies on the man. */
  private sew(lod: number): THREE.BufferGeometry {
    const g = dress(LODS[lod], lod, this.look.shapes, !!this.look.body, this.look.costume), own = this.body === 'man' ? g : shapeBody(g, this.body, lod);
    // Three widens these to 32 bits at upload. If it has to, the next change of mesh looks like a new layout and it writes the whole shader again, 35 ms in the middle of a run.
    own.setAttribute('skinIndex', new THREE.BufferAttribute(Uint32Array.from(own.getAttribute('skinIndex').array), 4));
    return own;
  }
  ski(k: SkierState, terrain: Terrain, dt: number, time: number): void {
    this.shape.limp = false;
    this.poser.update(k, terrain, dt, this.shape);
    this.rig.apply(this.shape, this.poser.hem, this.poser.pom, this.poser.dangle);
    this.place(k, dt, time);
  }
  place(k: SkierState, dt: number, time: number): void {
    const { set, rig: { flex: f }, shape: { j } } = this, fall = k.mode === 'crash';
    this.mesh.position.set(k.x, k.y, k.z);
    set.wind.value = 0.0045 * smoothstep(6, 32, k.speed) * (k.boosting ? 1.35 : 1);
    set.clock.value = time % 60;
    this.hair?.update(k, this.shape, this.rig.matrix('head'), dt);
    set.legs.set(f[0], f[1], f[2], f[3]); set.arms.set(f[4], f[5], f[6], 0);
    this.low = clamp(this.low + dt * (k.powder * smoothstep(3, 14, k.speed) * 0.22 + k.skid * 0.12 - 0.035), 0.12, 0.85);
    this.all = clamp(this.all + dt * (fall ? 0.9 * smoothstep(0.5, 4, k.speed) : -0.05), 0, 0.75);
    set.dust.set(this.low, this.all);
    LIMBS.forEach(([a, b, r], i) => { const p = j[a], q = j[b]; set.capA[i].set(p.x, p.y, p.z, r); set.capB[i].set(q.x, q.y + 0.001, q.z, 0); });
  }
  dispose(): void {
    this.gone = true;
    this.scene.remove(this.mesh); this.rig.skeleton.dispose(); this.mat.dispose();
    for (const g of this.worn) g?.dispose();
    for (const t of [this.set.folds, this.set.shade]) if (t !== FOLDS && t !== SHADE) t.dispose();
  }
}

/** A crash, the player's or a rival's: the ragdoll wears the figure, and the kit scatters. */
class Crash {
  private from = createShape(); // the pose at the moment of impact, joints relative to the pelvis
  private time = -1;
  private off = v(0, 0, 0);
  private kit: { bone: string; after: number; loose: Loose; kick: number[] }[];
  constructor(private size: SkiSize, tied: boolean) { // tied: headgear that does not fly off
    this.kit = [
      { bone: 'skiR', after: 0.03, loose: this.ski(1, 0.3), kick: [1.6, 2.6, 0.5, 2.2] },
      { bone: 'skiL', after: 0.22, loose: this.ski(-1, 0.36), kick: [-1.9, 3.1, -0.4, -2.8] },
      { bone: 'poleL', after: 0.12, loose: this.pole(-1), kick: [-2.4, 3.4, 0.6, 3.5] },
      { bone: 'poleR', after: 0.24, loose: this.pole(1), kick: [2.2, 2.7, -0.6, -4] },
      { bone: 'hat', after: 0.16, loose: new Loose([v(-0.09, 1.63, 0.09), v(0.09, 1.63, 0.09), v(0, 1.71, -0.11)], 0.75, 0.05), kick: [0.3, 3.6, 1.6, 2.4] },
    ].slice(0, tied ? -1 : undefined);
  }
  private ski(s: number, grip: number): Loose { // both ends, and a point to the side
    const { tip, tail } = this.size;
    return new Loose([v(0.13 * s, tip[0], tip[1] + 0.03), v(0.13 * s, tail[0] + 0.008, tail[1] - 0.03), v(0.27 * s, 0.02, 0)], grip, 0.015);
  }
  private pole(s: number): Loose { // grip, basket, and a point to the side of the shaft
    const g = v(...REST.handR), up = GRIP_UP.clone();
    g.x *= s; up.x *= s;
    return new Loose([g.clone().addScaledVector(up, 0.09), g.clone().addScaledVector(up, -1), g.clone().add(v(0.06 * s, 0, 0.03))], 0.45, 0.014);
  }

  get running(): boolean { return this.time >= 0; }
  stop(): void { this.time = -1; for (const i of this.kit) i.loose.live = false; }

  update(fig: Figure, k: SkierState, raw: SkierState, body: Ragdoll, { terrain, dt, time }: FrameCtx): void {
    const { shape: s, rig } = fig, { from } = this;
    if (!this.running) {
      this.time = 0;
      for (const n of JOINTS) from.j[n].subVectors(s.j[n], s.j.pelvis);
      for (const t of TURNS) from[t].copy(s[t]);
    }
    this.time += dt;
    // The body is raw simulation, the figure is interpolated: measure from the raw pelvis.
    s.limp = true;
    const fade = 1 - smoothstep(0, 0.26, this.time);
    for (const n of JOINTS) { body.get(n, s.j[n]); s.j[n].x -= raw.x; s.j[n].y -= k.y; s.j[n].z -= raw.z; }
    if (fade > 0) for (const n of JOINTS) s.j[n].lerp(this.off.addVectors(from.j[n], s.j.pelvis), fade); // pelvis comes first and stays put
    turnsFromJoints(s);
    if (fade > 0) for (const t of TURNS) s[t].slerp(from[t], fade);
    rig.apply(s, fig.poser.hem.identity(), fig.poser.pom, fig.poser.dangle.identity());
    for (const { bone, after, loose, kick } of this.kit) {
      if (this.time < after) continue;
      const m = rig.matrix(bone);
      const sy = Math.sin(k.yaw), cy = Math.cos(k.yaw);
      if (!loose.live) loose.release(m, k.x, k.y, k.z, raw.vx * 0.75 + kick[0] * cy - kick[2] * sy, kick[1], raw.vz * 0.75 + kick[0] * sy + kick[2] * cy, kick[3]);
      loose.step(dt, terrain);
      loose.matrix(m, k.x, k.y, k.z);
    }
    rig.hang(fig.poser.pom, fig.poser.dangle);
    fig.place(k, dt, time);
  }
}

const RACK = 5;

/** Player and other skiers. One skinned mesh, one draw call each. */
export const createSkiers: VisualFactory = (ctx) => {
  const { scene, sim } = ctx;
  const outfit = (c: FrameCtx) => ({ player: new Figure(scene, c.gear, c, 0), crash: new Crash(skiSize(c.gear.shapes), TIED.has(c.gear.costume)) });
  let { player, crash } = outfit(ctx);
  const looks = sim.npcs.map((p, i) => (p.rival?.friend ? ctx.friends[i] : p.rival && rivalLook(p.variant, sim.terrain.seed)) || CROWD[p.variant % CROWD.length]);
  // Everybody starts in plain clothes of the right colours, which share one shader. See changeRivals.
  const others = sim.npcs.map((p, i) => (p.rival?.yeti ? new YetiFigure(ctx, YETI_RIVAL) : new Figure(scene, { ...looks[i], pattern: undefined, costume: undefined }, ctx, 1, p.rival ? 'man' : BODIES[p.variant % BODIES.length])));
  const falls = looks.map((l) => new Crash(skiSize(l.shapes), TIED.has(l.costume)));
  const yeti = new YetiFigure(ctx), bear = new BearFigure(ctx), wolf = ctx.loc.wolf && !sim.finish ? new BearFigure(ctx, WOLF) : null;
  const wild = ctx.loc.wild ? { onna: new OnnaFigure(ctx), ghost: new Figure(scene, CROWD[4], ctx, 0), veil: ghostly() } : null;
  const oni = sim.finish ? null : new OniFigure(ctx), huri = sim.finish ? new HuriFigure(ctx) : null; // he only comes to endless runs, she only to races
  const beasts: [BearFigure, Charger][] = wolf ? [[bear, 'bear'], [wolf, 'wolf']] : [[bear, 'bear']];
  const men = new Snowmen(ctx, CHUNKS * SNOWMEN), pack: Snowman[] = [];
  if (wild) { wild.ghost.mesh.material = wild.veil.mat; wild.ghost.mesh.castShadow = false; }
  let tick = 0;
  let warm = 3; // frames they are drawn before they are needed, so their shaders are ready
  const state = createSkier(), npc = createSkier(), n = { x: 0, y: 1, z: 0 };
  const charge = { x: 0, y: 0, z: 0, yaw: 0, lean: 0, speed: 0 };
  let lx = NaN, lz = NaN, turn = 0; // counts changes of outfit: only the last one asked for is put on

  /** Gets a figure ready off stage: in the scene, a run that starts meanwhile would draw it and wait for it. */
  const ready = (c: FrameCtx, f: Figure) => { scene.remove(f.mesh); return f.dressed.then(() => c.compile(f.mesh)).catch((e) => console.warn('outfit', e)); };

  /** The friends in the lobby. up: ready to be drawn. */
  const line = new Map<number, { f: Figure; up: boolean; at: Pick<NpcState, 'x' | 'y' | 'z' | 'yaw' | 'lean' | 'speed'> }>();
  let gone = false;
  /** The last few outfits tried on, ready to wear again. */
  const rack = new Map<string, ReturnType<typeof outfit>>();
  let worn = JSON.stringify(ctx.gear);
  const hang = (key: string, o: ReturnType<typeof outfit>) => {
    rack.get(key)?.player.dispose();
    if (gone) { o.player.dispose(); return; }
    rack.set(key, o);
    if (rack.size > RACK) { const [oldest, { player: p }] = rack.entries().next().value!; p.dispose(); rack.delete(oldest); }
  };

  /** Rivals put on their prints and costumes one by one, each as soon as it can be drawn without holding up a frame. */
  let changed = false;
  const changeRivals = async () => {
    for (const [i, look] of looks.entries()) {
      const old = others[i];
      if (old instanceof YetiFigure || !(look.pattern || look.costume)) continue;
      const f = new Figure(scene, look, ctx, 1);
      await ready(ctx, f);
      if (gone) { f.dispose(); return; }
      f.mesh.visible = false; // the next update shows it
      scene.add(f.mesh);
      old.dispose(); others[i] = f;
    }
  };
  void Promise.allSettled([changeRivals(), player.dressed]).then(() => { changed = true; });

  const updatePlayer = (c: FrameCtx) => {
    Object.assign(state, c.skier);
    // Landing resets flip and wraps yaw in a single step. Interpolating across that would show half a turn for one frame.
    const { prev, skier: raw } = c.sim;
    if (Math.abs(prev.yaw - raw.yaw) > 1) state.yaw = raw.yaw;
    if (prev.mode !== raw.mode) state.flip = raw.flip;
    if (state.mode === 'crash' && raw.crashTime < 0.02) { state.x = raw.x; state.y = raw.y; state.z = raw.z; } // the sim's origin moves from feet to pelvis here
    if (state.mode === 'crash') { crash.update(player, state, raw, c.sim.ragdoll, c); lx = NaN; return; }
    if (crash.running || Math.hypot(state.x - lx, state.z - lz) > 6 || Number.isNaN(lx)) { crash.stop(); player.poser.reset(); }
    lx = state.x; lz = state.z;
    player.ski(state, c.terrain, c.dt, c.time);
  };

  /** Somebody who follows a line, as a skier for the poser. */
  const pose = (c: FrameCtx, p: Pick<NpcState, 'x' | 'y' | 'z' | 'yaw' | 'lean' | 'speed' | 'rival'>): SkierState => {
    c.terrain.normal(p.x, p.z, n);
    const vx = Math.sin(p.yaw) * p.speed, vz = -Math.cos(p.yaw) * p.speed;
    return Object.assign(npc, { x: p.x, y: p.y, z: p.z, vx, vz, vy: -(vx * n.x + vz * n.z) / n.y, yaw: wrapAngle(p.yaw), lean: p.lean, steer: clamp(p.lean * 1.5, -1, 1), nx: n.x, ny: n.y, nz: n.z, speed: p.speed, powder: c.terrain.powder(p.x, p.z), mode: p.rival?.fell ? 'crash' : 'ground' });
  };

  const updateNpcs = (c: FrameCtx) => {
    let fine = 0, sewing = !(tick++ & 1); // one skier every other frame gets their fine clothes ready: all in one frame would hold it up
    c.sim.npcs.forEach((p, i) => {
      const f = others[i], ahead = c.camera.position.z - p.z, far = Math.hypot(p.x - c.camera.position.x, ahead);
      const seen = p.active && far < Math.min(NPC_RANGE, c.quality.viewDistance) && (ahead > -4 || c.screen === 'photo');
      const down = !!p.rival?.fell;
      if (f instanceof YetiFigure) {
        f.visible = seen;
        if (warm > 0) f.wear(warm & 1);
        if (seen && down) f.fall(pose(c, p), p.rival!.body, c.time); else if (seen) f.ski(pose(c, p), c.terrain, c.dt, c.time);
        return;
      }
      if ((seen && !f.mesh.visible) || (!down && falls[i].running)) { f.poser.reset(); falls[i].stop(); }
      f.mesh.visible = seen;
      if (sewing && !f.sewn(0)) { f.wear(0); sewing = false; }
      if (!seen) return;
      f.mesh.geometry = f.wear(far < NPC_NEAR && f.sewn(0) && fine++ < NPC_FINE ? 0 : 1);
      f.mesh.castShadow = far < 60;
      const k = pose(c, p);
      if (down) falls[i].update(f, k, k, p.rival!.body, c);
      else f.ski(k, c.terrain, c.dt, c.time + i * 3);
    });
  };

  const race = (c: FrameCtx, f: Giant, out: boolean) => {
    f.visible = out || warm > 0;
    if (out || warm > 0) f.ski(pose(c, c.sim.yeti), c.terrain, c.dt, c.time);
  };

  return {
    update(c) {
      updatePlayer(c); updateNpcs(c);
      for (const [id, { f, up, at }] of line) if (up) { at.lean = idle(id, c.time); f.ski(pose(c, at), c.terrain, c.dt, c.time + id * 3); }
      const y = c.sim.yeti;
      race(c, yeti, y.active && !y.onna);
      if (wild) race(c, wild.onna, y.active && y.onna);
      const b = c.sim.bear;
      if (oni) {
        const out = (b.mode !== 'off' && b.kind === 'oni') || warm > 0;
        oni.visible = out;
        if (out) { oni.aim(b); oni.ski(pose(c, Object.assign(charge, { x: b.x, y: b.y, z: b.z, yaw: b.yaw, lean: clamp(b.yaw * 0.5, -0.4, 0.4), speed: b.speed })), c.terrain, c.dt, c.time); }
      }
      if (huri) {
        const flies = (b.mode !== 'off' && b.kind === 'huri') || warm > 0;
        huri.visible = flies;
        if (flies) huri.update(b, state, c.terrain, c.dt, c.time);
      }
      for (const [beast, kind] of beasts) {
        const prowls = (b.mode !== 'off' && b.kind === kind) || warm > 0;
        beast.visible = prowls;
        if (prowls) beast.update(b, c.terrain, c.dt, c.time);
      }
      if (wild) {
        const g = c.sim.phantom, near = g.active || warm > 0;
        if (near && !wild.ghost.mesh.visible) wild.ghost.poser.reset();
        wild.ghost.mesh.visible = near;
        wild.veil.fade.value = g.fade;
        if (near) wild.ghost.ski(pose(c, g), c.terrain, c.dt, c.time);
      }
      pack.length = 0;
      for (const [i, chunk] of c.sim.chunks) for (let n = 0; n < SNOWMEN; n++) pack[(i % CHUNKS) * SNOWMEN + n] = chunk.snowmen[n]; // each keeps his slot
      men.update(pack, c.time);
      if (warm > 0) for (const f of [yeti, bear, wolf, oni, wild?.onna]) f?.wear(warm & 1);
      if (warm > 0) warm--;
    },
    lineup(c, people) {
      for (const [id, { f }] of line) if (!people.some((p) => p.id === id)) { f.dispose(); line.delete(id); }
      for (const { id, look, x, z, yaw } of people) {
        const at = { x, y: c.terrain.height(x, z), z, yaw, lean: 0, speed: 0 }, here = line.get(id);
        if (here) { here.at = at; continue; }
        const one = { f: new Figure(scene, look, c, 0), up: false, at };
        line.set(id, one);
        void ready(c, one.f).then(() => { if (line.get(id) === one) { scene.add(one.f.mesh); one.f.mesh.visible = one.up = true; } });
      }
    },
    settled: () => changed && others.every((f) => f instanceof YetiFigure || f.sewn(0)),
    /** The old outfit stays on until the new one can be drawn. */
    dress(c) {
      const key = JSON.stringify(c.gear), next = rack.get(key) ?? outfit(c), mine = ++turn, tried = rack.delete(key);
      (tried ? Promise.resolve() : ready(c, next.player)).then(() => {
        if (mine !== turn) { hang(key, next); return; }
        scene.remove(player.mesh); hang(worn, { player, crash });
        ({ player, crash } = next); worn = key; lx = NaN;
        scene.add(player.mesh); player.mesh.visible = true;
      });
    },
    async prepare(c, look) { const f = new Figure(scene, look, c, 1); /* the shaders are the same as up close */ await ready(c, f); f.dispose(); },
    dispose() { gone = true; turn++; for (const { f } of line.values()) f.dispose(); line.clear(); player.dispose(); for (const { player: p } of rack.values()) p.dispose(); rack.clear(); yeti.dispose(); oni?.dispose(); huri?.dispose(); bear.dispose(); wolf?.dispose(); men.dispose(); wild?.onna.dispose(); wild?.ghost.dispose(); wild?.veil.mat.dispose(); for (const f of others) f.dispose(); },
  };
};
