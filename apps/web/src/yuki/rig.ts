import { clamp, smoothstep } from '@snow/sim/math';

/** What the caller sets. Angles, iris, brows, mouth form and lean run -1 to 1, the rest 0 to 1. +headX is screen right, +headY up, +irisY down. */
export interface YukiPose {
  headX: number; headY: number; headZ: number; bodyX: number; bodyY: number; bodyZ: number; breath: number;
  eyeL: number; eyeR: number; smile: number; irisX: number; irisY: number; browY: number; browAngle: number;
  mouthOpen: number; mouthForm: number; lean: number;
}
const SIGNED = ['headX', 'headY', 'headZ', 'bodyX', 'bodyY', 'bodyZ', 'irisX', 'irisY', 'browY', 'browAngle', 'mouthForm', 'lean'] as const;
const UNSIGNED = ['breath', 'eyeL', 'eyeR', 'smile', 'mouthOpen'] as const;
const FAST = new Set<string>(['eyeL', 'eyeR', 'mouthOpen']);
const KEYS = [...SIGNED, ...UNSIGNED];

export const REST: YukiPose = { headX: 0, headY: 0, headZ: 0, bodyX: 0, bodyY: 0, bodyZ: 0, breath: 0, eyeL: 1, eyeR: 1, smile: 0, irisX: 0, irisY: 0, browY: 0, browAngle: 0, mouthOpen: 0, mouthForm: 0.5, lean: 0 };

/** Copies a pose within its limits. */
export function limit(from: YukiPose, out: YukiPose): void {
  for (const k of SIGNED) out[k] = clamp(from[k], -1, 1);
  for (const k of UNSIGNED) out[k] = clamp(from[k], 0, 1);
}
/** Moves `now` towards `to`. Lids and mouth are quicker than the rest. */
export function ease(now: YukiPose, to: YukiPose, dt: number): void {
  for (const k of KEYS) now[k] += (to[k] - now[k]) * (1 - Math.exp(-(FAST.has(k) ? 40 : 14) * dt));
}

/** Something that hangs from the head: it follows late, swings past and settles. `hz` is how often it swings in a second. */
export interface Spring { hz: number; at: number; speed: number }
export const spring = (hz: number): Spring => ({ hz, at: 0, speed: 0 });
export function swing(s: Spring, to: number, dt: number): void {
  if (dt > 1) { s.at = to; s.speed = 0; return; } // a still picture: already settled
  const w = 2 * Math.PI * s.hz, h = dt / 8; // small steps, so a slow frame cannot make it explode
  for (let i = 0; i < 8; i++) { s.speed += (w * w * (to - s.at) - 0.7 * w * s.speed) * h; s.at += s.speed * h; }
}

export interface Hair { front: Spring; tilt: Spring; back: Spring }
export const hair = (): Hair => ({ front: spring(1.5), tilt: spring(1.3), back: spring(0.9) });

const TURN = 25, NOD = 24, TILT = 18; // degrees
/** Steps the hair and hands every value to the model, in the model's own names and units. */
export function drive(p: YukiPose, h: Hair, time: number, dt: number, set: (id: string, value: number) => void): void {
  const x = p.headX * TURN, z = p.headZ * TILT, wind = Math.sin(time * 1.3) * 2.2 + Math.sin(time * 2.1 + 1) * 1.1;
  swing(h.front, x, dt); swing(h.tilt, z, dt); swing(h.back, x, dt);
  const open = 1 - smoothstep(0.75, 1, p.smile); // a big smile shuts her eyes
  set('ParamAngleX', x); set('ParamAngleY', p.headY * NOD); set('ParamAngleZ', z);
  set('ParamBodyAngleX', p.bodyX * 10); set('ParamBodyAngleY', p.bodyY * 10); set('ParamBodyAngleZ', p.bodyZ * 10);
  set('ParamBreath', p.breath);
  set('ParamEyeLOpen', p.eyeL * open); set('ParamEyeROpen', p.eyeR * open); set('ParamEyeLSmile', p.smile); set('ParamEyeRSmile', p.smile);
  set('ParamEyeBallX', p.irisX * 0.8); set('ParamEyeBallY', p.irisY * -0.7);
  set('ParamBrowLY', p.browY); set('ParamBrowRY', p.browY); set('ParamBrowLAngle', p.browAngle); set('ParamBrowRAngle', p.browAngle);
  set('ParamMouthOpenY', p.mouthOpen); set('ParamMouthForm', p.mouthForm);
  set('ParamHairSwayX', clamp((x - h.front.at) * 0.9 + wind, -18, 18));
  set('ParamHairSwayZ', clamp((z - h.tilt.at) * 0.8, -15, 15));
  set('ParamHairBackSway', clamp((x - h.back.at) * 0.6 + wind * 0.9, -16, 16));
}
