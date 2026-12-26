import type { Mood, Topic } from '../config/yukiLines';
import { clamp, smoothstep } from '@snow/sim/math';

/** Targets for the puppet, which eases towards them. Angles, iris, brows and mouth form run -1 to 1, the rest 0 to 1. */
export interface YukiParams {
  headX: number; headY: number; headZ: number; bodyX: number; bodyY: number; bodyZ: number; breath: number;
  eyeL: number; eyeR: number; smile: number; irisX: number; irisY: number; browY: number; browAngle: number;
  mouthOpen: number; mouthForm: number; lean: number;
}
export type Reaction = 'nod' | 'hop' | 'greet' | 'lookOver' | 'think' | 'joy' | 'comfort' | 'startle' | 'scarf' | 'flake';
export interface Point { x: number; y: number } // from her face, -1 to 1, y down
/** Everything she knows. Eyes use the pointer, head and body use slower copies of it, so they arrive in that order. */
export interface YukiState { mood: Mood; letter: string; react: Reaction | null; reactAge: number; eyes: Point; head: Point; body: Point; asleep: boolean }

const REST: YukiParams = { headX: 0, headY: 0, headZ: 0, bodyX: 0, bodyY: 0, bodyZ: 0, breath: 0, eyeL: 1, eyeR: 1, smile: 0, irisX: 0, irisY: 0, browY: 0, browAngle: 0, mouthOpen: 0, mouthForm: 0.3, lean: 0 };
const MOODS: Record<Mood, Partial<YukiParams>> = {
  hello: { mouthForm: 0.6, smile: 0.2, browY: 0.2 },
  happy: { mouthForm: 0.9, smile: 0.6, browY: 0.2 },
  excited: { mouthForm: 1, smile: 0.3, browY: 0.6, bodyY: 0.15 },
  surprised: { mouthForm: -0.1, browY: 1, headY: 0.12 },
  worried: { mouthForm: -0.5, browAngle: -0.8, browY: 0.1, headZ: 0.15 },
  proud: { mouthForm: 0.7, smile: 0.35, browY: -0.1, headY: 0.2 },
  sleepy: { mouthForm: 0.1, eyeL: 0.55, eyeR: 0.55, browY: -0.3, headZ: 0.18 },
};
/** Each reaction swells and fades over its length, so it blends in and out of whatever else she does. */
const REACTIONS: Record<Reaction, { s: number; add(u: number): Partial<YukiParams> }> = {
  nod: { s: 0.9, add: (u) => ({ headY: -0.3 * Math.sin(u * 12.6) }) },
  hop: { s: 1.1, add: (u) => ({ bodyY: 0.8 * Math.abs(Math.sin(u * 6.28)), smile: 0.6, headZ: 0.2 * Math.sin(u * 12.6) }) },
  greet: { s: 2.2, add: (u) => ({ headZ: 0.45 * Math.sin(u * 12.6), headY: 0.1, smile: 0.6 }) },
  lookOver: { s: 2, add: () => ({ lean: 0.7, headZ: 0.2, browY: 0.3 }) },
  think: { s: 3.2, add: () => ({ headZ: -0.25, headY: 0.15, irisY: -0.4 }) },
  joy: { s: 2.6, add: (u) => ({ bodyY: Math.abs(Math.sin(u * 15.7)), smile: 0.8, mouthOpen: 0.5 }) },
  comfort: { s: 2.8, add: () => ({ lean: 0.4, headZ: 0.3, headY: -0.15 }) },
  startle: { s: 0.9, add: () => ({ bodyY: 0.7, browY: 0.6, headY: 0.3, mouthOpen: 0.4 }) },
  scarf: { s: 1.8, add: () => ({ headY: -0.25, smile: 0.4 }) },
  flake: { s: 1.8, add: () => ({ headY: 0.35, irisY: -0.6, browY: 0.4 }) },
};
const FOR_TOPIC: Partial<Record<Topic, Reaction>> = {
  first: 'greet', back: 'greet', morning: 'greet', day: 'greet', evening: 'greet', late: 'startle', shop: 'greet', paused: 'lookOver', tips: 'think', notYet: 'think', beforePull: 'lookOver',
  gotSSR: 'joy', gotSR: 'hop', gotR: 'hop', complete: 'joy', record: 'joy', firstChallenge: 'joy', avalanche: 'startle', wake: 'startle', badRun: 'comfort', streak: 'comfort',
  tap: 'hop', tapHead: 'hop', tapScarf: 'scarf', tapFlake: 'flake', equipped: 'lookOver', bought: 'hop',
  'ski-rental': 'lookOver', 'ski-kitakaze': 'lookOver', 'ski-shirakaba': 'lookOver', 'ski-himawari': 'lookOver', 'ski-carver': 'lookOver', 'ski-powder': 'lookOver', 'ski-park': 'lookOver', 'ski-race': 'lookOver',
};
export const reactionFor = (topic: Topic): Reaction => FOR_TOPIC[topic] ?? 'nod';
/** Where a tap on her picture landed, 0 to 1 from the top left. */
export function tapTopic(x: number, y: number): Topic {
  if (Math.abs(x - 0.5) > 0.36) return 'tapFlake';
  return y < 0.45 ? 'tapHead' : y < 0.66 ? 'tapScarf' : 'tap';
}

const noise = (n: number) => { const v = Math.sin(n * 127.1) * 43758.5453; return v - Math.floor(v); };
/** 1 open, 0 shut. One blink in every stretch of 3.4 s, at a different moment each time, and now and then a double. */
export function blink(t: number): number {
  const i = Math.floor(t / 3.4), at = 0.3 + noise(i) * 2.4, u = t - i * 3.4 - at;
  const shut = (v: number) => (v > 0 && v < 0.16 ? Math.sin((v / 0.16) * Math.PI) : 0);
  return 1 - Math.max(shut(u), noise(i + 50) < 0.2 ? shut(u - 0.26) : 0);
}
/** Where she looks when nobody moves a pointer: now and then to one side, and back to the player. */
export function glance(t: number, out: Point): void {
  const i = Math.floor(t / 2.8), away = noise(i + 9) < 0.5;
  out.x = away ? (noise(i) < 0.5 ? -1 : 1) * (0.5 + noise(i + 30) * 0.4) : 0; out.y = away ? noise(i + 70) * 0.8 - 0.4 : 0;
}
const MOUTH: Record<string, number> = { a: 1, o: 0.8, e: 0.6, i: 0.4, u: 0.45, y: 0.35 };
export const mouth = (letter: string) => (letter ? MOUTH[letter.toLowerCase()] ?? (/[a-z]/i.test(letter) ? 0.2 : 0) : 0);

/** Moves one of the slower copies of the pointer a step closer. */
export function follow(p: Point, to: Point, rate: number, dt: number): void {
  const k = 1 - Math.exp(-rate * dt);
  p.x += (to.x - p.x) * k; p.y += (to.y - p.y) * k;
}

/** Fills `out` and returns it. The result depends on nothing but its arguments. */
export function pose(t: number, s: YukiState, out: YukiParams): YukiParams {
  Object.assign(out, REST, MOODS[s.mood]);
  const slow = Math.sin(t * 0.7), sway = Math.sin(t * 0.43 + 1);
  out.breath = 0.5 + 0.5 * Math.sin(t * (s.asleep ? 1.1 : 1.7));
  out.bodyZ += slow * 0.08; out.bodyX += sway * 0.08; out.headZ += Math.sin(t * 0.9 + 2) * 0.06;
  if (s.asleep) { out.eyeL = out.eyeR = 0; out.headY = -0.35 + out.breath * 0.08; out.headZ = 0.25; out.mouthOpen = out.breath * 0.15; return out; }

  out.irisX += s.eyes.x; out.irisY += s.eyes.y;
  out.headX += s.head.x; out.headY -= s.head.y * 0.8;
  out.bodyX += s.body.x * 0.35;
  const r = s.react && REACTIONS[s.react];
  if (r && s.reactAge < r.s) {
    const u = s.reactAge / r.s, k = smoothstep(0, 0.18, u) * (1 - smoothstep(0.75, 1, u)), add = r.add(u);
    for (const key of Object.keys(add) as (keyof YukiParams)[]) out[key] += add[key]! * k;
  }
  if (s.letter) { out.mouthOpen = Math.max(out.mouthOpen, mouth(s.letter)); out.headY += Math.sin(t * 5.2) * 0.07; }
  const open = blink(t);
  out.eyeL *= open; out.eyeR *= open;
  for (const key of Object.keys(REST) as (keyof YukiParams)[]) out[key] = clamp(out[key], key === 'breath' || key.startsWith('eye') || key === 'smile' || key === 'mouthOpen' ? 0 : -1, 1);
  return out;
}
