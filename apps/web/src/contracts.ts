// Shared contracts. Every module builds against this file; only the integrator edits it.
import type * as THREE from 'three';
import type { WebGPURenderer } from 'three/webgpu';
import type { createAtmosphere } from './render/atmosphere';
import type { Terrain } from '@snow/sim/terrain';
import type { Sim } from '@snow/sim/sim';
import type { Emitter } from '@snow/sim/events';
import type { GameEvents, LocationDef, LocationId, RunSetup, SkierState } from '@snow/sim/types';

import type { Race } from './net/room';

export type * from '@snow/sim/types';

export interface Quality {
  tier: 'low' | 'medium' | 'high';
  bake: number; // share of the usual size for the pictures painted before the first frame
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
  friends: GearLook[]; // what the friends in this race wear, in the order of sim.npcs
  time: number;
  dt: number; // render delta in seconds, 0 while paused
  screen: 'menu' | 'playing' | 'paused' | 'over' | 'photo';
  compile(o: THREE.Object3D): Promise<void>; // readies the shaders of a hidden object without holding up a frame
}

export interface GearLook { jacket: string; jacketAccent: string; pants: string; hat: string; skis: string; skisAccent: string; goggles: string; pattern?: OutfitPattern; shapes: GearShape[]; costume?: Costume; body?: 'woman' }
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
  /** Who else stands in the lobby, and where. Nobody: an empty list. */
  lineup?(ctx: FrameCtx, people: { id: number; look: GearLook; x: number; z: number; yaw: number }[]): void;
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
  race(race: Race): void; // against friends, see net/room.ts
  preview(loc: LocationId): void; // change the live menu backdrop
  lobby(on: boolean): void; // menu only: everybody in the room stands side by side on its mountain
  tryOn(id?: string): void; // menu only: show an item without saving it, no id shows the saved gear again
  pause(): void; // a race against friends goes on, so there it asks whether to leave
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
