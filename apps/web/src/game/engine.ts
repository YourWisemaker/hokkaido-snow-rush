import * as THREE from 'three';
import { WebGPURenderer } from 'three/webgpu';
import { createAudio } from '../audio';
import { GEAR, gearById } from '../config/gear';
import { CHALLENGES } from '../config/challenges';
import { LOCATIONS, LOCATION_IDS } from '@snow/sim/locations';
import type { FrameCtx, GameApi, GameEvents, InputState, LocationId, PickupKind, PostStack, Quality, RivalNews, RunSetup, SkierState, VisualFactory, VisualModule } from '../contracts';
import { Emitter } from '@snow/sim/events';
import { lerp, wrapAngle } from '@snow/sim/math';
import { createAtmosphere, sceneFog } from '../render/atmosphere';
import { CameraRig } from '../render/camera';
import { createForest } from '../render/forest';
import { createFx } from '../render/fx';
import { createPost, uBright } from '../render/post';
import { createProps } from '../render/props';
import { createSkiers } from '../render/skier';
import { createSky } from '../render/sky';
import { createSnow } from '../render/snow';
import { autopilot } from '@snow/sim/autopilot';
import { MARKS, follow, MAX_FALLS, outran, ranked, type Seen, type Standing } from '@snow/sim/race';
import { DT, SHIELD_TIME, Sim } from '@snow/sim/sim';
import { createSkier } from '@snow/sim/skier';
import { YETI_TIME } from '@snow/sim/yeti';
import { room, say, trails, type Race } from '../net/room';
import { game, toast } from '../state/game';
import { addPlayTime, gearLook, isOpen, lookOf, profile, recordRace, recordRun, skiStats, updateChallenges } from '../state/profile';
import { gpuName, isSoftware, strongGpu } from './gpu';
import { Sharpness, evenly } from './pace';
import { Input } from './input';
import { frameLobby, idle, isClose, place, placesFor } from './lobby';

// Sky first: it sets the shared atmosphere the other modules read while building.
const MODULES: Record<string, VisualFactory> = { sky: createSky, snow: createSnow, forest: createForest, props: createProps, skiers: createSkiers, fx: createFx };

// `?webgl` forces the WebGL2 backend.
const query = new URLSearchParams(location.search);

const TIERS: Record<Quality['tier'], Omit<Quality, 'tier' | 'bake'>> = {
  low: { pixelRatio: 1, shadowSize: 1024, viewDistance: 560, particles: 0.4, post: false },
  medium: { pixelRatio: 1, shadowSize: 1536, viewDistance: 800, particles: 0.7, post: true },
  high: { pixelRatio: 1.25, shadowSize: 2048, viewDistance: 980, particles: 1, post: true },
};
/** For a computer without a graphics card, where the processor draws. bake: at full size the pictures painted at the start take it minutes. */
const LOWEST: Quality = { tier: 'low', pixelRatio: 0.3, shadowSize: 0, viewDistance: 300, particles: 0.1, post: false, bake: 0.25 };
let card: string | undefined, autoPick: Quality['tier'] | undefined; // the card does not change while the page is open
const sharp = new Sharpness();
/** The tiers are tuned at 1280x720. A bigger window is drawn a little softer, so that it does not cost more frames. */
const pixels = (ratio: number, w: number, h: number) => Math.min(ratio, Math.max(0.7, ratio * Math.sqrt((1280 * 720) / (w * h))));
const autoTier = () => (autoPick ??= !matchMedia('(pointer: coarse)').matches && strongGpu(card!) ? 'medium' : 'low'); // High is only for who asks for it
function pickQuality(): Quality {
  const want = profile.get().settings.quality;
  if (isSoftware(card ??= gpuName()) || want === 'lowest') return LOWEST; // without a card whatever the settings say
  const tier = want !== 'auto' ? want : autoTier();
  return { tier, bake: 1, ...TIERS[tier] };
}

const ALONE: RunSetup = { finish: false, rivals: 0 };
const SEND = 66; // ms between two positions sent to friends

export interface GameHandle { api: GameApi; rig: CameraRig; dispose(): void }

export function createGame(canvas: HTMLCanvasElement): GameHandle {
  // The post stack does its own anti-aliasing. Falls back to WebGL2 by itself where WebGPU is missing.
  const renderer = new WebGPURenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance', forceWebGL: query.has('webgl') });
  renderer.info.autoReset = false;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const events = new Emitter<GameEvents>();
  const audio = createAudio(events);
  const rig = new CameraRig();
  const input = new Input(onEscape, () => game.get().screen === 'playing');
  const wish: InputState = { steer: 0, accel: false, brake: false, jump: false, boost: false };

  let modules: [string, VisualModule][] = [];
  let post: PostStack;
  let posing = false; // trying on gear: the camera circles the skier like photo mode
  let lobby = false, places = 0, close = false, framed = 0; // friends stand side by side at the top. framed: for this shape of window, 0 = not yet
  let builtFor = ''; // the quality setting the scene was built with
  let auto = false; // test hook: let the autopilot drive a real run
  let manual = false; // test hook: frames advance only through step()
  let warm = 24; // frames drawn behind the loading screen: the first ones are slow and the camera is still settling
  let prime = 0; // frames left that draw everything, see primed()
  let weaving: typeof modules | null = null; // the scene whose shaders are being built in the background: nothing is drawn meanwhile
  const aimed = new THREE.Vector3();
  let acc = 0, last = performance.now(), hudAt = 0, challengeAt = 0, raf = 0, frames = 0, fpsAt = last, busy = 0; // busy: milliseconds spent on the frames since fpsAt

  const skier = createSkier();
  const ctx = {
    renderer, scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera(60, 1, 0.1, 6000), atmos: createAtmosphere(), quality: pickQuality(),
    skier, events, gear: gearLook(profile.get()), friends: [], time: 0, dt: 0, screen: 'menu', compile: (o: THREE.Object3D) => post.compile(o),
  } as unknown as FrameCtx;

  let setup = ALONE; // of the run on screen, so Retry repeats it
  /** Raises a new scene, one kind of thing at a time, so that whoever has time can let the page breathe in between. */
  function* raise(id: LocationId, seed: number, how = ALONE): Generator<void> {
    for (const [, m] of modules) m.dispose();
    ctx.quality = pickQuality();
    const { quality } = profile.get().settings;
    if (builtFor !== quality) sharp.reset(); else sharp.next();
    builtFor = quality;
    ctx.loc = LOCATIONS[id];
    posing = lobby = false;
    ctx.gear = gearLook(profile.get());
    ctx.sim = new Sim(ctx.loc, seed, events, skiStats(profile.get()), how);
    ctx.terrain = ctx.sim.terrain;
    Object.assign(skier, ctx.sim.skier);
    rig.reset();
    acc = 0;
    ctx.dt = 1 / 60;
    rig.update(ctx);
    ctx.scene.fogNode = sceneFog(ctx.atmos);
    modules = [];
    for (const [name, make] of Object.entries(MODULES)) { modules.push([name, make(ctx)]); yield; }
    post?.dispose();
    post = createPost(ctx);
    prime = 3; weaving = null; game.set({ built: false });
    if (warm === 24) resize(); // later only once there is something new to draw, because a new size clears the picture
    game.set({ loc: id, stands: [] });
  }

  const build = (id: LocationId, seed: number, how?: RunSetup): void => { for (const _ of raise(id, seed, how)); };

  const newSeed = () => (Date.now() ^ (performance.now() * 1000)) & 0xffffff;
  let banked = 0; // seconds of this run already added to the play time
  const setScreen = (screen: FrameCtx['screen']) => {
    if (ctx.screen === 'playing') { addPlayTime(ctx.sim.stats.time - banked); banked = ctx.sim.stats.time; }
    ctx.screen = screen; input.clear(); game.set({ screen });
  };

  /** Redress the menu skier. Nobody else is rebuilt. */
  function dress(id?: string): void {
    const p = profile.get(), g = id ? gearById(id) : undefined;
    const look = gearLook(g ? { ...p, equipped: { ...p.equipped, [g.slot]: g.id } } : p);
    if (JSON.stringify(look) === JSON.stringify(ctx.gear)) return;
    ctx.gear = look;
    for (const [, m] of modules) m.dress?.(ctx);
  }

  const known = new Set<string>(); // kinds of outfit whose shaders are ready. Colours do not matter
  let tailoring = false, fitted = 0; // fitted: when somebody last put something on
  /** While somebody is in the shop, gets the outfits they have not tried yet ready one by one. */
  async function tailor(): Promise<void> {
    if (tailoring) return;
    tailoring = true;
    for (const g of GEAR) {
      if (g.slot !== 'outfit' || known.has(`${g.pattern}|${g.costume}`)) continue;
      do await new Promise((done) => setTimeout(done, 250)); while (posing && performance.now() - fitted < 2500); // what they picked comes first
      if (!posing) break;
      if (known.has(`${g.pattern}|${g.costume}`)) continue; // they tried it on meanwhile
      const p = profile.get(), look = gearLook({ ...p, equipped: { ...p.equipped, outfit: g.id } });
      for (const [, m] of modules) await m.prepare?.(ctx, look);
      known.add(`${g.pattern}|${g.costume}`);
    }
    tailoring = false;
  }

  let flags: Record<string, string | undefined> = {}; // regions in this race, by the mark of the arrow, '' for the player
  let ids: number[] = []; // the friends in this race, in the order of sim.npcs
  let me = 0, sentAt = 0, told = false, cut = false; // told: the server knows our hill is up. cut: the line broke
  const seen: Seen = { x: 0, y: 0, z: 0, yaw: 0, lean: 0, speed: 0, hearts: MAX_FALLS, down: false };
  const tellPose = (hearts: number) => {
    const k = ctx.sim.skier, r = (v: number) => Math.round(v * 100) / 100;
    say({ t: 'at', at: [Math.round(ctx.sim.stats.time * 1000), r(k.x), r(k.y), r(k.z), r(wrapAngle(k.yaw)), r(k.lean), hearts, k.mode === 'crash' ? 1 : 0] });
  };
  /** Everybody down the hill. The server's clock counts, also for the player. */
  const table = (): Standing[] => {
    const list = ctx.sim.standings(), mine = room.get().times[me];
    if (!setup.friends) return list;
    for (const r of list) r.country = flags[r.mark];
    if (!mine) return list;
    for (const r of list) if (r.you) r.time = mine / 1000;
    return ranked(list);
  };
  /** The part of a frame that friends need: they move, and they hear where the player is. False until the start signal. */
  function together(now: number): boolean {
    const net = room.get(), { sim } = ctx;
    if (!told) { told = true; say({ t: 'ready' }); }
    if (net.stage !== 'in' && !cut) { cut = true; toast({ kind: 'info', en: 'Connection lost. Ski on alone', jp: '接続が切れました' }); }
    ids.forEach((id, i) => {
      const p = sim.npcs[i], r = p.rival!, time = (net.times[id] ?? 0) / 1000;
      if (time && !r.time) { r.time = time; if (ctx.screen === 'playing') toast({ kind: 'info', en: `${r.name} is over the line`, jp: `${r.name} ゴール！` }); }
      if (trails.get(id)?.at(now, seen)) follow(p, seen, ctx.terrain);
      if (r.hearts && !r.time && (cut || !net.players.some((q) => q.id === id))) r.hearts = 0; // gone home
    });
    const go = cut || (net.goAt > 0 && now >= net.goAt), count = go ? 0 : net.goAt ? Math.ceil((net.goAt - now) / 1000) : -1;
    if (count !== game.get().count) game.set({ count });
    if (go && !sim.over && now - sentAt >= SEND) { sentAt = now; tellPose(Math.max(0, sim.lives - sim.stats.falls)); }
    if (ctx.screen === 'over' && now - hudAt > 250) { // the others are still coming in
      hudAt = now;
      const { result } = game.get(), standings = table();
      if (result?.race) game.set({ result: { ...result, race: { ...result.race, standings, place: result.race.place && standings.findIndex((s) => s.you) + 1 } } });
    }
    return go;
  }

  function simulate(dt: number): void {
    const demo = ctx.screen === 'menu';
    if (!demo && game.get().covered) { acc = 0; return; } // nobody can see the hill yet
    if (!demo && setup.friends && !together(performance.now())) { acc = 0; return; }
    if ((demo && !lobby) || ctx.screen === 'playing') {
      acc = Math.min(acc + dt, 0.1);
      while (acc > DT - 1e-6) {
        if (demo || auto) autopilot(ctx.sim, wish); else input.read(wish);
        if (demo) wish.accel = wish.boost = false;
        ctx.sim.step(wish);
        acc -= DT;
        if (demo) { ctx.sim.stats.falls = 0; ctx.sim.avalanche.active = ctx.sim.yeti.active = false; ctx.sim.shield = 0; ctx.sim.yeti.mode = ctx.sim.bear.mode = 'off'; }
      }
    }
    // Interpolate between fixed steps so motion stays smooth at any refresh rate.
    const a = ctx.sim.prev, b = ctx.sim.skier, t = Math.max(0, acc / DT);
    Object.assign(skier, b);
    for (const key of ['x', 'y', 'z', 'lean', 'nx', 'ny', 'nz'] as const satisfies (keyof SkierState)[]) skier[key] = lerp(a[key], b[key], t);
    // Landing resets these by whole turns, so take the short way round.
    for (const key of ['yaw', 'flip'] as const) skier[key] = b[key] - wrapAngle(b[key] - a[key]) * (1 - t);
  }

  const turnTo = (yaw: number) => { skier.yaw = ctx.sim.prev.yaw = ctx.sim.skier.yaw = yaw; };
  /** Everybody in the room to their place, you first, and the camera in front of them. */
  function lineUp(): void {
    const { players, you } = room.get(), { x, z } = ctx.sim.skier;
    framed = ctx.camera.aspect;
    places = placesFor(players.length, framed); close = isClose(places, framed);
    const { photo, face } = frameLobby(framed, places);
    rig.photo = photo; turnTo(face);
    const people = players.filter((p) => p.id !== you).map((p, i) => { const at = place(i + 1, close); return { id: p.id, look: lookOf(p.gear), x: x + at.x, z: z + at.z, yaw: face }; });
    for (const [, m] of modules) m.lineup?.(ctx, people);
  }
  /** A point of the lobby in percent of the window. */
  function spot(i: number, up: number): { x: number; y: number } {
    const at = place(i, close), x = ctx.sim.skier.x + at.x, z = ctx.sim.skier.z + at.z;
    aimed.set(x, ctx.terrain.height(x, z) + up, z).project(ctx.camera);
    return { x: (aimed.x + 1) * 50, y: (1 - aimed.y) * 50 };
  }

  function frame(dt: number): void {
    const live = ctx.screen === 'menu' || ctx.screen === 'playing' || ctx.screen === 'over';
    ctx.dt = live ? dt : 0;
    ctx.time += ctx.dt;
    ctx.atmos.uTime.value = ctx.time;
    simulate(dt);
    const shown = ctx.screen;
    if (lobby) skier.lean = idle(0, ctx.time);
    const line = lobby && framed !== ctx.camera.aspect;
    if (line) lineUp();
    if ((posing || lobby) && shown === 'menu') ctx.screen = 'photo';
    rig.update(ctx);
    ctx.screen = shown;
    ctx.camera.updateMatrixWorld();
    if (line) game.set({ stands: Array.from({ length: places }, (_, i) => { const at = spot(i, 1.85); return { x: at.x, top: at.y, mid: spot(i, 1).y, foot: spot(i, 0).y }; }) });
    for (const [, m] of modules) m.update(ctx);
    audio.update(ctx);
    if (weaving === modules) return;
    if (prime === 3 && !weaving && !manual) return weave();
    if (prime === 3) resize();
    renderer.info.reset(); // several passes a frame, but info should describe the whole frame
    if (prime) { primed(() => post.render(ctx)); if (--prime === 0) game.set({ built: true }); } else post.render(ctx);
    hud();
  }

  /** Has the driver build the shaders of a new scene a few at a time. All in one frame they block the page until the browser calls it unresponsive. */
  function weave(): void {
    const mine = weaving = modules, done = () => { if (weaving === mine) weaving = []; }; // another map may have been built since
    primed(() => { ctx.compile(ctx.scene).then(done, (e: unknown) => { console.warn('shaders', e); done(); }); });
    setTimeout(done, 20_000); // a driver that never answers must not keep the player waiting: then they are built while drawing
  }

  /** Draws with nothing hidden or culled, so every shader is ready behind the wipe and none is built in the middle of a run. */
  function primed(draw: () => void): void {
    const undo: (() => void)[] = [];
    ctx.scene.traverse((o) => {
      if ((o as THREE.Light).isLight) return;
      const { visible, frustumCulled } = o;
      undo.push(() => { o.visible = visible; o.frustumCulled = frustumCulled; });
      o.visible = true; o.frustumCulled = false;
    });
    draw();
    for (const f of undo) f();
  }

  function hud(): void {
    if (ctx.screen !== 'playing' || ctx.time - hudAt < 0.08 && ctx.time >= hudAt) return;
    hudAt = ctx.time;
    const { sim } = ctx, st = sim.stats, av = sim.avalanche, y = sim.yeti, standings = setup.rivals || setup.friends ? table() : [];
    game.set({
      kmh: Math.round(sim.skier.speed * 3.6), altitude: Math.round(sim.terrain.altitude(sim.skier.y)), distance: Math.round(st.distance), score: Math.round(st.score),
      coins: st.coins, boost: sim.skier.boost, fallsLeft: Math.max(0, sim.lives - st.falls), shield: Math.ceil(sim.shield), combo: st.combo, comboTime: st.comboTime / 6,
      airborne: sim.skier.mode === 'air', avalanche: av.active ? Math.min(1, Math.max(0.05, 1 - (sim.s - av.s) / 110)) : 0, storm: av.storm,
      yeti: !y.who && (y.mode === 'chase' || y.mode === 'coming') ? Math.max(0.01, y.left / YETI_TIME) : 0, yetis: st.yetisBeaten, onna: y.onna, onnas: st.onnasBeaten, bear: sim.bear.left, bears: st.bearsDodged, charger: sim.bear.kind, onis: st.onisDodged, wolves: st.wolvesDodged, huris: st.hurisDodged, santa: sim.santa.time > 0, toGo: sim.finish ? Math.max(0, Math.ceil(sim.finish - sim.s)) : 0,
      standings, place: (!setup.friends && sim.place) || standings.findIndex((r) => r.you) + 1,
    });
    if (ctx.time - challengeAt > 0.5 || ctx.time < challengeAt) { challengeAt = ctx.time; checkChallenges(); }
  }
  /** shortcut: a tree in front of the sleigh is not noticed, a ray test would do if that ever feels unfair. */
  function santaInFrame(): boolean {
    const f = ctx.sim.santa;
    aimed.set(f.x, f.y, f.z).project(ctx.camera);
    return f.time > 0 && Math.max(Math.abs(aimed.x), Math.abs(aimed.y)) < 0.92 && aimed.z < 1;
  }
  function checkChallenges(): void {
    for (const id of updateChallenges(ctx.sim.stats, ctx.loc.id)) {
      const c = CHALLENGES.find((x) => x.id === id)!;
      toast({ kind: 'challenge', en: c.nameEn, jp: c.nameJp, points: c.coins });
      events.emit('challenge', { id });
    }
  }

  function loop(now: number): void {
    raf = requestAnimationFrame(loop);
    const dt = evenly(Math.min((now - last) / 1000, 0.1));
    last = now;
    if (manual) return;
    const from = performance.now();
    // Before the frame is drawn: a new size clears the canvas.
    if (now - fpsAt > 500) {
      const fps = (frames * 1000) / (now - fpsAt);
      game.set({ fps: Math.round(fps) });
      if (ctx.screen === 'playing' && !document.hidden && !game.get().covered && sharp.look(fps, busy / frames)) resize();
      frames = busy = 0; fpsAt = now;
    }
    frame(dt);
    busy += performance.now() - from;
    const settled = prime === 0 && modules.every(([, m]) => m.settled?.() ?? true);
    if (settled !== game.get().settled) game.set({ settled });
    frames++;
    if (!prime && warm > 0 && --warm === 0) game.set({ ready: true });
  }
  function resize(): void {
    const w = canvas.clientWidth || innerWidth, h = canvas.clientHeight || innerHeight;
    renderer.setPixelRatio(Math.min(devicePixelRatio, pixels(ctx.quality.pixelRatio, w, h) * sharp.share));
    renderer.setSize(w, h, false);
    ctx.camera.aspect = w / h;
    ctx.camera.updateProjectionMatrix();
    post?.resize(w, h);
  }
  function onEscape(): void {
    const s = game.get().screen;
    if (s === 'playing') { if (game.get().leaving) api.resume(); else api.pause(); } else if (s === 'paused') api.resume(); else if (s === 'photo') api.exitPhoto();
  }

  events.on('trick', (e) => toast({ kind: 'trick', en: e.nameEn, jp: e.nameJp, points: e.points }));
  events.on('nearMiss', (e) => toast({ kind: 'near', en: 'Close!', jp: '紙一重', points: e.points }));
  events.on('shortcut', (e) => toast({ kind: 'shortcut', en: 'Hidden trail', jp: '隠しコース', points: e.points }));
  const FOUND = { heart: { en: 'Extra life!', jp: 'ライフ＋1' }, shield: { en: `${SHIELD_TIME} s shield! Stay on the piste`, jp: `シールド${SHIELD_TIME}秒！コース内なら転ばない` }, boost: { en: 'Boost full!', jp: 'ブースト満タン！' } };
  events.on('pickup', ({ kind }) => toast({ kind: 'info', ...FOUND[kind] }));
  const NEWS: Partial<Record<RivalNews, { en: string; jp: string }>> = {
    heart: { en: 'found a heart', jp: 'がライフ獲得' }, shield: { en: 'has a shield', jp: 'がシールド獲得' }, boost: { en: 'got a boost', jp: 'がブースト獲得' }, down: { en: 'is down!', jp: 'が転倒！' },
    yeti: { en: 'races the Yeti', jp: ' vs イエティ' }, onna: { en: 'races the Yuki-onna', jp: ' vs 雪女' }, won: { en: 'won the duel', jp: 'が勝負に勝った' }, lost: { en: 'lost the duel', jp: 'が勝負に負けた' },
  };
  events.on('rival', ({ name, what }) => { const say = NEWS[what]; if (say) toast({ kind: 'info', en: `${name} ${say.en}`, jp: name + say.jp }); });
  events.on('shieldEnd', () => toast({ kind: 'info', en: 'Shield lost', jp: 'シールド消滅' }));
  events.on('avalancheStart', ({ storm }) => toast({ kind: 'avalanche', ...(storm ? { en: 'Snow storm! Hold your line', jp: '猛吹雪だ！風に負けるな！' } : { en: 'Avalanche! Go!', jp: '雪崩だ！逃げろ！' }) }));
  events.on('avalancheEnd', (e) => { if (e.survived) toast({ kind: 'avalanche', en: e.storm ? 'You came through the storm' : 'You outran it', jp: e.storm ? '猛吹雪を抜けた！' : '生還！' }); });
  events.on('yetiStart', ({ onna }) => toast({ kind: 'avalanche', ...(onna ? { en: 'Yuki-onna! Overtake her', jp: '雪女だ！追い抜け！' } : { en: 'Yeti challenge! Overtake him', jp: 'イエティ勝負！追い抜け！' }) }));
  const RACED = { yeti: { won: { en: 'You beat the Yeti!', jp: 'イエティに勝った！' }, lost: { en: 'The Yeti got away', jp: 'イエティの勝ち' } }, onna: { won: { en: 'You beat the Yuki-onna!', jp: '雪女に勝った！' }, lost: { en: 'She vanished into the snow', jp: '雪女は雪に消えた' } } };
  events.on('yetiEnd', (e) => { const say = RACED[e.onna ? 'onna' : 'yeti']; toast(e.passed ? { kind: 'avalanche', ...say.won } : { kind: 'info', ...say.lost }); });
  events.on('bearStart', ({ kind }) => toast({ kind: 'avalanche', ...CHARGERS[kind].comes }));
  events.on('santaStart', () => toast({ kind: 'info', en: 'Santa! Pause and take his photo', jp: 'サンタだ！一時停止して撮影しよう' }));
  events.on('snowmenStart', () => toast({ kind: 'avalanche', en: 'Snowmen! They jump at you', jp: '雪だるまだ！飛んでくるぞ！' }));
  events.on('snowmenEnd', (e) => { if (e.dodged) toast({ kind: 'avalanche', en: 'You dodged the snowmen!', jp: '雪だるまをかわした！' }); });
  const CHARGERS = { huri: { comes: { en: 'Huri! Leave her shadow when she dives', jp: 'フリだ！急降下の影から逃げろ！' }, won: { en: 'Huri flies home. You escaped!', jp: 'フリから逃げ切った！' }, lost: { en: 'Huri flies away', jp: 'フリは飛び去った' } }, wolf: { comes: { en: 'A wolf spirit! Dodge its charges', jp: '狼の霊だ！突進をかわせ！' }, won: { en: 'The wolf spirit bows to you', jp: '狼の霊に認められた！' }, lost: { en: 'The wolf spirit fades away', jp: '狼の霊は闇に消えた' } }, bear: { comes: { en: 'Bear! Dodge its charges', jp: '熊だ！突進をかわせ！' }, won: { en: 'You shook off the bear!', jp: '熊をまいた！' }, lost: { en: 'The bear lost interest', jp: '熊は去った' } }, oni: { comes: { en: 'An oni! Dodge his charges', jp: '鬼だ！突進をかわせ！' }, won: { en: 'You escaped the oni!', jp: '鬼から逃げ切った！' }, lost: { en: 'The oni goes home, laughing', jp: '鬼は笑って去った' } } };
  events.on('bearEnd', (e) => { const say = CHARGERS[e.kind]; toast(e.escaped ? { kind: 'avalanche', ...say.won } : { kind: 'info', ...say.lost }); });
  events.on('land', (e) => rig.kick(Math.min(0.6, e.impact / 18)));
  events.on('crash', () => rig.kick(1));
  events.on('runEnd', ({ reason }) => {
    if (ctx.screen === 'menu') return;
    checkChallenges();
    const stats = { ...ctx.sim.stats };
    const { place: at, prize, finish } = ctx.sim;
    const { friends } = setup;
    if (friends && !at) tellPose(0);
    const standings = table(), race = finish ? { place: at && standings.findIndex((r) => r.you) + 1, prize, standings, friends: !!friends } : null, won = !race && outran(standings, stats.distance);
    const shut = LOCATION_IDS.filter((id) => !isOpen(profile.get(), id));
    if (race) recordRace(stats, ctx.loc.id, prize, at ? { time: standings.find((r) => r.you)!.time, ...(friends ? { place: 1, of: 1 } : { place: at, of: standings.length }), at: Date.now() } : null); // wins are for beating the computer
    const place = race ? -1 : recordRun(stats, ctx.loc.id, Date.now(), won);
    checkChallenges(); // once more: this run may be the last one the tour of every track was waiting for
    hudAt = 0;
    game.set({ leaving: false, result: { stats, place, reason, race, opened: shut.find((id) => isOpen(profile.get(), id)), won } });
    setScreen('over');
  });

  const begin = (id: LocationId, seed = newSeed(), how = setup) => {
    if (!game.get().ready) return;
    setup = how; banked = 0;
    build(id, seed, setup);
    game.set({ count: setup.friends ? -1 : 0, leaving: false, result: null, toasts: [], kmh: 0, distance: 0, score: 0, coins: 0, fallsLeft: MAX_FALLS, shield: 0, combo: 1, avalanche: 0, yeti: 0, yetis: 0, onna: false, onnas: 0, bear: 0, bears: 0, charger: 'bear', onis: 0, wolves: 0, huris: 0, santa: false, toGo: ctx.sim.finish, place: 0, standings: [] });
    setScreen('playing');
  };
  const api: GameApi = {
    start: (id, how = profile.get().setup) => { audio.unlock(); begin(id, undefined, how); },
    race: ({ seed, loc, you, players }: Race) => {
      audio.unlock();
      const others = players.filter((p) => p.id !== you);
      ids = others.map((p) => p.id); me = you; told = cut = false; sentAt = 0;
      ctx.friends = others.map((p) => lookOf(p.gear));
      flags = Object.fromEntries(others.map((p, i) => [MARKS[i], p.country]));
      flags[''] = players.find((p) => p.id === you)?.country;
      begin(loc, seed, { finish: true, rivals: 0, friends: { names: players.map((p) => p.name), you: players.findIndex((p) => p.id === you) } });
      room.set({ call: null });
    },
    preview: (id) => { if (!game.get().ready) return; build(id, 7); setScreen('menu'); },
    tryOn: (id) => {
      if (ctx.screen !== 'menu' || !game.get().ready) return;
      if (posing && !id) rig.reset();
      posing = !!id;
      fitted = performance.now();
      const worn = id ? gearById(id) : undefined;
      if (worn?.slot === 'outfit') known.add(`${worn.pattern}|${worn.costume}`);
      dress(id);
      if (posing) void tailor();
    },
    pause: () => { if (ctx.screen !== 'playing') return; if (setup.friends) game.set({ leaving: true }); else setScreen('paused'); },
    resume: () => { game.set({ leaving: false }); if (ctx.screen === 'paused') setScreen('playing'); },
    restart: () => begin(ctx.loc.id),
    quitRun: () => { if (ctx.screen === 'paused' || ctx.screen === 'playing') ctx.sim.end('quit'); },
    toMenu: () => {
      const { stage, loc } = room.get(), stay = stage === 'in';
      api.preview(stay ? loc : ctx.loc.id);
      if (stay) { lobby = true; framed = 0; }
    },
    lobby: (on) => {
      if (ctx.screen !== 'menu' || !game.get().ready || (!on && !lobby)) return;
      const { loc } = room.get();
      if (on && (!lobby || loc !== ctx.loc.id)) build(loc, 7);
      lobby = on; framed = 0;
      if (on) return;
      for (const [, m] of modules) m.lineup?.(ctx, []);
      turnTo(0); rig.reset(); game.set({ stands: [] });
    },
    enterPhoto: () => { if (ctx.screen === 'paused') { rig.photo = { yaw: skier.yaw + 2.4, pitch: 0.12, dist: 5.5, fov: 45 }; setScreen('photo'); } },
    exitPhoto: () => { if (ctx.screen === 'photo') setScreen('paused'); },
    capture: async () => {
      post.render(ctx);
      const url = canvas.toDataURL('image/png'), santa = santaInFrame();
      if (santa) { ctx.sim.stats.santaPhotos++; checkChallenges(); }
      return { url, santa };
    },
    touch: input.touch,
  };

  const offProfile = profile.subscribe(() => {
    const p = profile.get();
    audio.setVolumes(p.settings.music, p.settings.sfx);
    uBright.value = p.settings.bright;
    if (ctx.screen !== 'menu' || !game.get().ready) return;
    if (p.settings.quality !== builtFor) build(ctx.loc.id, 7); else dress();
  });
  audio.setVolumes(profile.get().settings.music, profile.get().settings.sfx);
  uBright.value = profile.get().settings.bright;

  // Browsers only allow sound after a gesture, so the first one anywhere starts the menu music.
  const unlock = () => audio.unlock();
  addEventListener('pointerdown', unlock, { once: true }); addEventListener('keydown', unlock, { once: true });
  const doze = () => { if (!setup.friends) api.pause(); }; // friends do not wait
  const hide = () => { if (document.hidden) doze(); };
  addEventListener('resize', resize);
  addEventListener('blur', doze);
  document.addEventListener('visibilitychange', hide);
  let gone = false;
  const light = isSoftware(card!), { onDeviceLost } = renderer;
  game.set({ light });
  // The browser may give up on a drawing that takes too long. Without this the loading screen would stay for ever.
  renderer.onDeviceLost = (info) => { onDeviceLost.call(renderer, info); if (!gone && !game.get().ready) game.set({ failed: true }); };
  renderer.init().then(() => light && new Promise((done) => setTimeout(done, 200))).then(async () => { // the wait lets the loading screen say why it takes long
    if (gone) return;
    for (const _ of raise(game.get().loc, 7)) { await new Promise((next) => setTimeout(next)); if (gone) return; }
    last = performance.now();
    raf = requestAnimationFrame(loop);
  }, (e: unknown) => { console.error(e); game.set({ failed: true }); });

  // Test and screenshot hooks. See AGENTS.md.
  Object.assign(window, {
    __game: {
      ctx, api, rig, events,
      state: () => game.get(),
      start: (id: LocationId, seed = 5, how = ALONE) => begin(id, seed, how),
      auto: (on: boolean) => { auto = on; },
      /** Freeze real time; frames then advance only through step(). */
      manual: (on: boolean) => { manual = on; },
      /** Advance n frames of 1/60 s. Only the last few are drawn unless draw is true. */
      step: (n = 1, draw = false) => {
        for (let i = 0; i < n; i++) {
          if (draw || i >= n - 40) frame(1 / 60);
          else { ctx.time += 1 / 60; simulate(1 / 60); }
        }
        return { s: ctx.sim.s, kmh: skier.speed * 3.6, mode: skier.mode };
      },
      input: (p: Partial<InputState>) => Object.assign(input.touch, p),
      crash: () => ctx.sim.crash('test'),
      avalanche: () => ctx.sim.startAvalanche(),
      storm: () => ctx.sim.startStorm(),
      yeti: () => ctx.sim.startYeti(),
      onna: () => ctx.sim.startOnna(),
      bear: () => ctx.sim.startBear(),
      oni: () => ctx.sim.startOni(),
      wolf: () => ctx.sim.startWolf(),
      huri: () => ctx.sim.startHuri(),
      santa: () => ctx.sim.startSanta(),
      snowmen: () => ctx.sim.startSnowmen(),
      /** Puts a find on the skier's line, some metres ahead. */
      drop: (kind: PickupKind, ahead = 40) => {
        const { sim } = ctx, z = sim.skier.z - ahead, x = sim.skier.x;
        sim.chunks.get(Math.floor(-z / 64))!.pickups.push({ kind, x, y: sim.terrain.height(x, z) + 1.2, z, taken: false });
      },
      gl: () => ('isWebGPUBackend' in renderer.backend ? 'webgpu' : 'webgl2'),
      info: () => ({ ...renderer.info.render, ...renderer.info.memory }),
    },
  });

  return {
    api, rig,
    dispose() {
      gone = true;
      cancelAnimationFrame(raf);
      game.set({ ready: false });
      removeEventListener('resize', resize); removeEventListener('blur', doze); document.removeEventListener('visibilitychange', hide);
      removeEventListener('pointerdown', unlock); removeEventListener('keydown', unlock);
      offProfile(); input.dispose(); audio.dispose();
      for (const [, m] of modules) m.dispose();
      post?.dispose(); void renderer.dispose();
    },
  };
}
