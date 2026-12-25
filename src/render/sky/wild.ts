import { Fn, Loop, abs, atan, exp, float, max, mix, smoothstep, texture, uniform, vec2, vec3 } from 'three/tsl';
import type { Node } from 'three/webgpu';
import type * as THREE from 'three';
import { hash, smoothstep as ease } from '../../core/math';
import type { SkyUniforms } from './index';

const ROUND = 100; // seconds: a quiet aurora, then a thunderstorm under it, and again
const SLOT = 6; // seconds in which one bolt falls

export interface Wild { storm: number; flash: number; strike: number; az: number }
/** What the night does `t` seconds into a run. `flash` 0..1 is the light of the bolt, `strike` counts bolts, `az` is where it falls. Pure. */
export function wildAt(t: number, seed: number, out: Wild): Wild {
  const phase = t % ROUND, slot = Math.floor(t / SLOT), since = t - slot * SLOT - 3 * hash(slot, 111, seed);
  out.storm = ease(42, 52, phase) * (1 - ease(84, 94, phase));
  const lit = out.storm > 0.6 && since >= 0;
  // Two quick pulses, the second weaker, then dark for seconds: well under three flashes a second.
  out.flash = lit ? Math.min(1, Math.exp(-since * 7) + (since > 0.4 ? 0.55 * Math.exp(-(since - 0.4) * 5) : 0)) : 0;
  out.strike = lit ? slot : -1;
  out.az = (hash(slot, 112, seed) - 0.5) * 1.1;
  return out;
}

export const wildUniforms = () => ({ uAurora: uniform(0), uFlash: uniform(0), uBolt: uniform(0) });
export type WildUniforms = ReturnType<typeof wildUniforms>;

/** Curtains of green light with violet tops, hung over the valley. Light to add behind the clouds. */
export const aurora = (u: SkyUniforms, w: WildUniforms, noise: THREE.Texture, dir: Node<'vec3'>) => Fn(() => {
  const d = dir.toVar(), sum = vec3(0).toVar(), up = max(d.y, 0).toVar();
  const t = u.uTime;
  Loop(10, ({ i }: { i: Node<'int'> }) => {
    const h = float(i).div(9), at = d.xz.div(up.add(0.16)).mul(h.mul(0.55).add(1)).mul(0.055).toVar();
    const bend = texture(noise, at.mul(0.7).add(vec2(t.mul(0.0011), t.mul(-0.0007)))).r;
    const fold = texture(noise, at.add(vec2(bend.mul(0.35).add(t.mul(0.0016)), bend.mul(0.2)))).r;
    const ray = texture(noise, vec2(at.x.mul(7).add(bend), t.mul(0.004))).g.mul(0.7).add(0.45);
    const sheet = exp(abs(fold.sub(0.5)).mul(-34)).mul(ray);
    sum.addAssign(mix(vec3(0.05, 0.95, 0.42), vec3(0.42, 0.14, 0.8), h.mul(h)).mul(sheet).mul(h.mul(-2.1).exp()));
  });
  return sum.mul(0.17).mul(smoothstep(0.02, 0.16, d.y)).mul(w.uAurora);
})() as unknown as Node<'vec3'>;

/** A crooked line from the clouds down to the hills, with one fork, and the cloud lit round its top. Light to add in front of the clouds. */
export const bolt = (w: WildUniforms, noise: THREE.Texture, d: Node<'vec3'>) => Fn(() => {
  const az = atan(d.x, d.z.negate()).sub(w.uBolt), y = d.y;
  const kink = texture(noise, vec2(y.mul(1.7), w.uBolt.mul(3.1))).r.sub(0.5).mul(0.16).add(texture(noise, vec2(y.mul(7), w.uBolt.mul(5.3))).g.sub(0.5).mul(0.035)).toVar();
  const line = abs(az.sub(kink)), fork = abs(az.sub(kink).sub(float(0.17).sub(y).mul(0.55))).add(smoothstep(0.17, 0.175, y));
  const light = exp(line.mul(-420)).mul(14).add(exp(line.mul(-45)).mul(0.7)).add(exp(fork.mul(-600)).mul(5)).mul(smoothstep(0.42, 0.3, y)).mul(smoothstep(-0.02, 0, y)).add(exp(az.mul(az).add(y.sub(0.34).pow(2)).mul(-14)).mul(0.35)).mul(w.uFlash);
  return vec3(0.72, 0.8, 1).mul(light);
})() as unknown as Node<'vec3'>;
