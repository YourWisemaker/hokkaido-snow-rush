// Types of the simulation, with no Three, React or DOM.
import type { Ragdoll } from './ragdoll';

// World axes: +y up, downhill is -z, +x is the skier's right. s = -z is distance down the hill in metres.

export type LocationId = 'hirafu' | 'furano' | 'tomamu' | 'rusutsu' | 'midnight' | 'teine' | 'kurodake';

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
  alpine?: boolean; // crags beside the piste, and the snow storm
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
/** Somebody the player races. Skill 1 is a clean run. time is when they crossed the line, 0 = still skiing. fell is seconds since they went down, 0 = on their skis. Without hearts they stay down. shield, boost and invuln are seconds left, facing says they are in the danger of the moment. yeti: looks like one, skis like the rest. friend: a person on another machine, who is only shown here. */
export interface Rival { name: string; yeti: boolean; skill: number; time: number; hearts: number; fell: number; body: Ragdoll; coins: number; shield: number; boost: number; invuln: number; facing: boolean; friend?: boolean }
/** What the player hears about a rival nearby: something taken, knocked down by a danger, or a race against the Yeti (or the Yuki-onna). */
export type RivalNews = PickupKind | 'coin' | 'down' | 'yeti' | 'onna' | 'won' | 'lost';
/** Chosen before a run: down to a finish line or without end, alone or against up to five. */
export interface RunSetup { finish: boolean; rivals: number; friends?: Friends }
/** Everybody in a race over the network, in the order of the room, and which of them plays here. */
export interface Friends { names: string[]; you: number }
/** He storms past, has to be overtaken before `left` runs out, and then drops back or gets away. */
/** Rides along for a few seconds, through trees and all. fade is 0..1 how much of them is there. */
export interface GhostState extends NpcState { time: number; fade: number }
/** Santa's sleigh in the sky. time 0 = not here, side 1 = flying to the right, aim = the middle of his path. */
export interface SantaState { time: number; side: number; aim: number; x: number; y: number; z: number; yaw: number }
/** who = the rival he races, null = the player. */
export interface YetiState extends NpcState { who: NpcState | null; onna: boolean; mode: 'off' | 'coming' | 'chase' | 'beaten' | 'won'; left: number }
/** storm: a snow storm instead. It hunts the same way, throws no slabs, and its gusts push the skier sideways: gust is that push in m/s, + = right. */
export interface AvalancheState { active: boolean; storm: boolean; gust: number; s: number; speed: number; intensity: number; time: number; blocks: SnowBlock[] }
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
  avalancheStart: { storm: boolean };
  avalancheEnd: { survived: boolean; storm: boolean };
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
