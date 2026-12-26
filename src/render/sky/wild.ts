import { Fn, If, abs, atan, exp, float, int, max, mix, smoothstep, texture, uniform, vec2, vec3 } from 'three/tsl';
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

/** One curtain: turns of the noise round the horizon, how high it hangs, how much its hem wanders, how tall it is, how bright, which way and how fast it drifts. */
const CURTAINS = [
  { turns: 2, base: 0.6, wander: 1.1, tall: 0.6, light: 0.5, drift: -0.0016 },
  { turns: 3, base: 0.34, wander: 0.9, tall: 0.5, light: 0.9, drift: 0.0021 },
  { turns: 2, base: 0.2, wander: 0.6, tall: 0.42, light: 1.15, drift: -0.0027 },
  { turns: 4, base: 0.12, wander: 0.2, tall: 0.16, light: 0.45, drift: 0.0013 },
];
/** Curtains of light hung round the valley: rays that flicker and run along them, a sharp rosy hem, green, then violet tips. Light to add behind the clouds.
 *  Each is worked out where the eye meets it, not marched through: three reads of the noise a curtain. */
export const aurora = (u: SkyUniforms, w: WildUniforms, noise: THREE.Texture, dir: Node<'vec3'>) => Fn(() => {
  const d = dir.toVar(), sum = vec3(0).toVar(), t = u.uTime;
  If(d.y.greaterThan(0.02), () => {
    const round = atan(d.x, d.z.negate()).div(Math.PI * 2).toVar(), rise = d.y.div(max(d.xz.length(), 0.05)).toVar();
    CURTAINS.forEach(({ turns, base, wander, tall, light, drift }, i) => {
      const read = (times: number, speed: number, row: number) => texture(noise, vec2(round.mul(turns * times).add(t.mul(drift * speed)).add(i * 0.37), t.mul(row).add(i * 0.23))).level(int(0)).toVar(); // whole turns, so no seam behind
      const slow = read(1, 1, 0.0022), mid = read(4, 3, 0.006), fine = read(11, 7, 0.013);
      const hem = slow.r.sub(0.5).mul(wander).add(mid.r.sub(0.5).mul(wander * 0.2)).add(base);
      const rays = smoothstep(0.28, 0.74, mid.g).mul(0.75).add(smoothstep(0.25, 0.8, fine.a).mul(mid.g).mul(0.7)).toVar();
      const h = rise.sub(hem).div(rays.mul(0.75).add(0.35).mul(tall)).toVar(); // strong rays reach higher
      const run = smoothstep(0.38, 0.68, slow.g).mul(1.4).add(0.05).mul(smoothstep(0.25, 0.75, mid.b).mul(0.6).add(0.6)); // where it is awake, and the waves along it
      const sheet = smoothstep(-0.1, 0.16, h).mul(exp(max(h, 0).mul(-2.7))).mul(rays.mul(0.95).add(0.12)), glow = exp(abs(h.sub(0.15)).mul(-2.6)).mul(0.13);
      const tint = mix(mix(vec3(0.62, 0.3, 0.45), vec3(0.07, 0.95, 0.42), smoothstep(-0.08, 0.12, h)), vec3(0.5, 0.16, 0.95), smoothstep(0.25, 1.05, h));
      sum.addAssign(tint.mul(sheet).add(vec3(0.03, 0.6, 0.32).mul(glow)).mul(run.mul(light)));
    });
    sum.mulAssign(smoothstep(0.02, 0.14, d.y).mul(smoothstep(0.995, 0.8, d.y)).mul(w.uAurora).mul(0.62));
  });
  return sum;
})() as unknown as Node<'vec3'>;

/** A crooked line from the clouds down to the hills, with one fork, and the cloud lit round its top. Light to add in front of the clouds. */
export const bolt = (w: WildUniforms, noise: THREE.Texture, d: Node<'vec3'>) => Fn(() => {
  const az = atan(d.x, d.z.negate()).sub(w.uBolt), y = d.y;
  const kink = texture(noise, vec2(y.mul(1.7), w.uBolt.mul(3.1))).r.sub(0.5).mul(0.16).add(texture(noise, vec2(y.mul(7), w.uBolt.mul(5.3))).g.sub(0.5).mul(0.035)).toVar();
  const line = abs(az.sub(kink)), fork = abs(az.sub(kink).sub(float(0.17).sub(y).mul(0.55))).add(smoothstep(0.17, 0.175, y));
  const light = exp(line.mul(-420)).mul(14).add(exp(line.mul(-45)).mul(0.7)).add(exp(fork.mul(-600)).mul(5)).mul(smoothstep(0.42, 0.3, y)).mul(smoothstep(-0.02, 0, y)).add(exp(az.mul(az).add(y.sub(0.34).pow(2)).mul(-14)).mul(0.35)).mul(w.uFlash);
  return vec3(0.72, 0.8, 1).mul(light);
})() as unknown as Node<'vec3'>;
