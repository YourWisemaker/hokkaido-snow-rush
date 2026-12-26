// Shared contracts. Every module builds against this file; only the integrator edits it.
import type * as THREE from 'three';
import type { WebGPURenderer } from 'three/webgpu';
import type { createAtmosphere } from './render/atmosphere';
import type { Ragdoll } from './sim/ragdoll';
import type { Terrain } from './sim/terrain';
import type { Sim } from './sim/sim';
import type { Emitter } from './core/events';

// World axes: +y up, downhill is -z, +x is the skier's right. s = -z is distance down the hill in metres.

export type LocationId = 'hirafu' | 'furano' | 'rusutsu' | 'midnight' | 'teine';

export interface TerrainParams {
  grade: number; // average fall per metre
  rollerAmp: number; // metres, long rollers along the fall line
  rollerLen: number;
  halfWidth: number; // groomed half width
  widthVar: number;
  meander: number; // metres, lateral swing of the course
  meanderLen: number;
  bump: number; // metres, off-piste pillows
  moguls?: number; // metres, bumps all over the piste
  groom: number; // 0 untouched powder .. 1 corduroy piste
}

export interface LocationDef {
  id: LocationId;
  nameEn: string;
  nameJp: string;
  taglineEn: string;
  taglineJp: string;
  altitudeTop: number;
  altitudeBase: number;
  hour: number; // start time of day, 0..24
  weather: { snow: number; fog: number; wind: number }; // base levels 0..1, weather drifts around these
  terrain: TerrainParams;
  density: { pine: number; birch: number; rock: number; bank: number; npc: number; coin: number; kicker: number; courseTree: number };
  lanterns: boolean;
  wolf?: boolean; // the wolf spirit haunts this hill
  wild?: boolean; // the ghost, the Yuki-onna and the shrine are here
  scoreMul: number;
}

export type ObstacleKind = 'pine' | 'birch' | 'rock' | 'snowbank' | 'prop';
export interface Obstacle { kind: ObstacleKind; x: number; z: number; y: number; r: number; h: number; rot: number; scale: number; variant: number }
export interface Coin { x: number; y: number; z: number; value: number; taken: boolean }
/** Rare finds. A heart is one more fall, a shield keeps the skier up for a while on the piste, a boost fills the bar. */
export type PickupKind = 'heart' | 'shield' | 'boost';
export interface Pickup { kind: PickupKind; x: number; y: number; z: number; taken: boolean }
export type LandmarkKind = 'house' | 'cabin' | 'liftTower' | 'onsen' | 'lantern' | 'sign' | 'shrine' | 'torii';
export interface Landmark { kind: LandmarkKind; x: number; y: number; z: number; rot: number; scale: number; variant: number }
export interface ChunkContent { index: number; obstacles: Obstacle[]; coins: Coin[]; pickups: Pickup[]; landmarks: Landmark[]; snowmen: Snowman[] }
/** Stands on the piste, wakes and hops into the way. hop is 0..1 height off the ground, beat counts its hops. */
export interface Snowman { active: boolean; x: number; y: number; z: number; yaw: number; wake: number; hop: number; r: number; beat: number; home: number }
/** Runs beside his prey (null = the player) and charges at the player `left` more times. lunge 0..1 is how far he has reared up. */
/** They all come three times. The wolf is a spirit one can see through, and Huri comes from the sky. */
export type Charger = 'bear' | 'oni' | 'wolf' | 'huri';
export interface BearState { prey: NpcState | null; kind: Charger; mode: 'off' | 'beside' | 'rear' | 'dash' | 'leaving'; left: number; side: number; time: number; x: number; y: number; z: number; yaw: number; speed: number; lunge: number; toX: number; toZ: number; vx: number; vy: number; vz: number }

export interface InputState { steer: number; accel: boolean; brake: boolean; jump: boolean; boost: boolean }

export type SkierMode = 'ground' | 'air' | 'crash';
export interface SkierState {
  x: number; y: number; z: number;
  vx: number; vy: number; vz: number;
  yaw: number; // ski heading, 0 = straight downhill, + = right
  steer: number; // smoothed -1..1
  lean: number; // radians into the turn, + = right
  nx: number; ny: number; nz: number; // ground normal under the skis
  mode: SkierMode;
  speed: number; // m/s
  tuck: number; // 0..1
  brake: number; // 0..1
  skid: number; // 0..1 how sideways the skis are sliding
  powder: number; // 0..1 depth of snow under the skis
  flip: number; // radians, + = backflip
  spin: number; // radians accumulated this jump
  grab: number; // 0..1
  airTime: number;
  crouch: number; // 0..1 jump preload / landing compression
  boost: number; // energy 0..1
  boosting: boolean;
  invuln: number; // seconds left
  crashTime: number;
}

export interface NpcState { x: number; y: number; z: number; yaw: number; lean: number; speed: number; variant: number; phase: number; laneBias: number; active: boolean; rival?: Rival }
/** Somebody the player races. Skill 1 is a clean run. time is when they crossed the line, 0 = still skiing. fell is seconds since they went down, 0 = on their skis. Without hearts they stay down. shield, boost and invuln are seconds left, facing says they are in the danger of the moment. yeti: looks like one, skis like the rest. */
export interface Rival { name: string; yeti: boolean; skill: number; time: number; hearts: number; fell: number; body: Ragdoll; coins: number; shield: number; boost: number; invuln: number; facing: boolean }
/** What the player hears about a rival nearby: something taken, knocked down by a danger, or a race against the Yeti (or the Yuki-onna). */
export type RivalNews = PickupKind | 'coin' | 'down' | 'yeti' | 'onna' | 'won' | 'lost';
/** Chosen before a run: down to a finish line or without end, alone or against up to five. */
export interface RunSetup { finish: boolean; rivals: number }
/** He storms past, has to be overtaken before `left` runs out, and then drops back or gets away. */
/** Rides along for a few seconds, through trees and all. fade is 0..1 how much of them is there. */
export interface GhostState extends NpcState { time: number; fade: number }
/** Santa's sleigh in the sky. time 0 = not here, side 1 = flying to the right, aim = the middle of his path. */
export interface SantaState { time: number; side: number; aim: number; x: number; y: number; z: number; yaw: number }
/** who = the rival he races, null = the player. */
export interface YetiState extends NpcState { who: NpcState | null; onna: boolean; mode: 'off' | 'coming' | 'chase' | 'beaten' | 'won'; left: number }
export interface AvalancheState { active: boolean; s: number; speed: number; intensity: number; time: number; blocks: SnowBlock[] }
/** A slab thrown over the skier by the avalanche. It lands ahead of them and knocks them down on touch. */
export interface SnowBlock { active: boolean; landed: boolean; x: number; y: number; z: number; vx: number; vy: number; vz: number; r: number }

export interface GameEvents {
  jump: { power: number };
  takeoff: { speed: number };
  land: { impact: number; airTime: number; clean: boolean };
  trick: { nameEn: string; nameJp: string; points: number };
  coin: { value: number; x: number; y: number; z: number };
  pickup: { kind: PickupKind; x: number; y: number; z: number };
  rival: { name: string; what: RivalNews; x: number; y: number; z: number };
  shieldEnd: Record<string, never>;
  blockLand: { x: number; y: number; z: number; r: number };
  nearMiss: { points: number };
  crash: { speed: number; kind: string };
  respawn: Record<string, never>;
  shortcut: { points: number };
  avalancheStart: Record<string, never>;
  avalancheEnd: { survived: boolean };
  yetiStart: { onna: boolean }; // the Yuki-onna races just like the Yeti
  yetiEnd: { passed: boolean; onna: boolean };
  bearStart: { kind: Charger };
  snowmenStart: Record<string, never>;
  snowmenEnd: { dodged: boolean };
  thunder: { near: number }; // 0..1, sent by the sky: it is the only one who knows
  bearRoar: { kind: Charger };
  bearEnd: { escaped: boolean; kind: Charger };
  santaStart: Record<string, never>;
  finish: { place: number; prize: number };
  boost: { on: boolean };
  challenge: { id: string };
  runEnd: { reason: 'falls' | 'quit' | 'finish' };
}

export interface Quality {
  tier: 'low' | 'medium' | 'high';
  pixelRatio: number;
  shadowSize: number; // 0 = no shadows
  viewDistance: number; // metres
  particles: number; // multiplier 0..1
  post: boolean;
}

/** Shared TSL uniform nodes: use them directly in node materials, write `.value` from JS. Defined in render/atmosphere.ts. */
export type Atmosphere = ReturnType<typeof createAtmosphere>;

/** What every visual module gets. One object, mutated by the engine each frame. */
export interface FrameCtx {
  renderer: WebGPURenderer; // WebGPU, or its WebGL2 backend where WebGPU is missing
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  loc: LocationDef;
  terrain: Terrain;
  sim: Sim;
  skier: SkierState; // interpolated for rendering
  atmos: Atmosphere;
  quality: Quality;
  events: Emitter<GameEvents>;
  gear: GearLook;
  time: number;
  dt: number; // render delta in seconds, 0 while paused
  screen: 'menu' | 'playing' | 'paused' | 'over' | 'photo';
  compile(o: THREE.Object3D): Promise<void>; // readies the shaders of a hidden object without holding up a frame
}

export interface GearLook { jacket: string; jacketAccent: string; pants: string; hat: string; skis: string; skisAccent: string; goggles: string; pattern?: OutfitPattern; shapes: GearShape[]; costume?: Costume }
/** 3D shapes of skis, hats and goggles. The first of each kind is baked with the body, the rest are in gear.bin, and the pumpkin, the topknot, the kasa and the headband are built in code. */
export type GearShape = 'oni' | 'mecha' | 'yaregasa' | 'allround' | 'carver' | 'sakura' | 'reindeer' | 'powder' | 'park' | 'race' | 'pom' | 'cuff' | 'fox' | 'bear' | 'pumpkin' | 'chonmage' | 'kasa' | 'snowflake' | 'enaga' | 'deer' | 'salmon' | 'owl' | 'matanpushi' | 'classic' | 'mirror' | 'retro' | 'night' | 'ballistic' | 'hero' | 'coin' | 'lily' | 'dusk' | 'frost' | 'cyber' | 'yuki';
/** A full costume replaces the clothes, and mostly the hat, on the skier's own body. Loaded when worn: src/render/skier/costume.ts. */
export type Costume = 'santa' | 'samurai' | 'reindeer' | 'haori' | 'gakuran' | 'attus' | 'ruunpe' | 'kaparamip' | 'chikarkarpe' | 'yuki' | 'drifter';
/** Print or effect on the jacket: accent colour over jacket colour. The last four are the SSR ones and may glow. */
export type OutfitPattern = 'stripes' | 'petals' | 'happi' | 'fizz' | 'beans' | 'furrows' | 'waves' | 'leaf' | 'check' | 'arrow' | 'koi' | 'aurora' | 'kintsugi' | 'meteor' | 'diamond' | 'manga' | 'chibi' | 'neon' | 'huri' | 'circuit';

/** A visual module owns its own Three objects. It is rebuilt whenever the location or seed changes. */
export interface VisualModule {
  update(ctx: FrameCtx): void;
  /** Puts on ctx.gear, for the module that draws the player. */
  dress?(ctx: FrameCtx): void;
  /** Gets the shaders of an outfit ready, so that trying it on later is instant. */
  prepare?(ctx: FrameCtx, look: GearLook): Promise<void>;
  /** False while it still gets things ready that would hold up a frame. */
  settled?(): boolean;
  dispose(): void;
}
export type VisualFactory = (ctx: FrameCtx) => VisualModule;

/** Post stack. The engine calls render() once per frame instead of renderer.render(). */
export interface PostStack { render(ctx: FrameCtx): void; compile(o: THREE.Object3D): Promise<void>; resize(w: number, h: number): void; dispose(): void }

export interface AudioEngine {
  unlock(): void; // call from a user gesture
  setVolumes(music: number, sfx: number): void; // 0..1
  update(ctx: FrameCtx): void;
  dispose(): void;
}

/** Everything the React UI may ask the game to do. */
export interface GameApi {
  start(loc: LocationId, setup?: RunSetup): void; // without a setup: the one chosen on the menu
  preview(loc: LocationId): void; // change the live menu backdrop
  tryOn(id?: string): void; // menu only: show an item without saving it, no id shows the saved gear again
  pause(): void;
  resume(): void;
  restart(): void;
  quitRun(): void; // bank the score and show results
  toMenu(): void;
  enterPhoto(): void; // from paused
  exitPhoto(): void; // back to paused
  capture(): Promise<{ url: string; santa: boolean }>; // santa: his sleigh is in the picture
  // PNG data URL of the current frame, without UI
  touch: { steer: number; accel: boolean; brake: boolean; jump: boolean; boost: boolean };
}
