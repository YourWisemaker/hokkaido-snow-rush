import * as THREE from 'three';
import { attribute, fract, mix, sin, smoothstep, vec3 } from 'three/tsl';
import type { Node } from 'three/webgpu';
import { rng } from '../../core/math';
import type { Clouds } from './clouds';
import { MOON } from './dome';
import { createDots } from './dots';
import type { SkyUniforms } from './index';

const COUNT = 3400;

/** A night sky with a believable spread of brightness: a handful of bright stars, thousands at the edge of sight, thicker along the Milky Way. */
export function createStars(u: SkyUniforms, clouds: Clouds, moon: boolean): THREE.Mesh {
  const next = rng(1994), data = new Float32Array(COUNT * 4), v = new THREE.Vector3(), pole = new THREE.Vector3(0.71, 0.48, 0.34).normalize();
  for (let i = 0; i < COUNT; i++) {
    do v.set(next() * 2 - 1, next(), next() * 2 - 1); while (v.lengthSq() > 1 || v.lengthSq() < 0.01);
    v.normalize();
    if (i % 5 < 2) { v.addScaledVector(pole, -v.dot(pole) * (0.75 + 0.25 * next())).normalize(); v.y = Math.abs(v.y); }
    const magnitude = 6.3 + Math.log10(next() + 1e-5) / 0.5; // ten times as many stars for every two magnitudes fainter
    data.set([v.x, v.y, v.z, Math.pow(10, -0.4 * Math.max(magnitude, -1.2))], i * 4);
  }
  const star = attribute<'vec4'>('dot', 'vec4'), dir = star.xyz as unknown as Node<'vec3'>;
  // Air near the horizon dims and shakes them, clouds hide them, and none shines through the moon.
  const air = smoothstep(0.02, 0.35, dir.y), shake = sin(u.uTime.mul(star.x.mul(9).add(11)).add(star.z.mul(90))).mul(air.oneMinus().mul(0.35).add(0.08)).add(1);
  const seen = clouds.sample(dir).a.mul(1.6).oneMinus().max(0), glare = moon ? smoothstep(MOON * 1.12, 0.5, dir.sub(u.uSunDir).length()) : 1;
  const heat = fract(star.x.mul(917.3)), tint = mix(mix(vec3(1, 0.77, 0.52), vec3(1, 0.96, 0.9), smoothstep(0, 0.35, heat)), vec3(0.7, 0.8, 1), smoothstep(0.55, 1, heat)); // cool orange to hot blue
  return createDots(data, { dir, size: star.w.mul(14).pow(0.32).mul(1.1).add(1.1), color: tint.mul(star.w.mul(10).min(3.4)).mul(air).mul(shake).mul(seen).mul(glare), depth: 0.999998 });
}
