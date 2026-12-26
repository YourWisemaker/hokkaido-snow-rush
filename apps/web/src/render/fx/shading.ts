import { cameraFar, cameraNear, dot, exp, max, min, mix, normalize, perspectiveDepthToViewZ, positionWorld, cameraPosition, select, vec3, viewportDepthTexture } from 'three/tsl';
import type { Node } from 'three/webgpu';
import type { Atmosphere, Quality } from '../../contracts';

export type F = Node<'float'>; export type V2 = Node<'vec2'>; export type V3 = Node<'vec3'>; export type V4 = Node<'vec4'>;

export const KEY = 4.5 / Math.PI; // light on a surface facing the sun per unit of uSunColor, the same as the ground uses

/** Distance along the view to whatever solid thing is behind this pixel. Null where the frame is multisampled and its depth cannot be copied: there only the ground plane softens a sprite. */
export type Behind = F | null;
export const sceneBehind = (q: Quality): Behind => (q.post ? perspectiveDepthToViewZ((viewportDepthTexture() as unknown as V4).r, cameraNear, cameraFar).negate() as unknown as F : null);

/**
 * Light in a cloud of ice crystals. `sun` is the share of sunlight that gets to this spot, `sky` how open it is to the sky.
 * Crystals throw light forwards, so thin powder in front of the sun glows and thick powder stays blue.
 */
export function powder(a: Atmosphere, sun: F, sky: F): V3 {
  const ahead = max(dot(normalize(positionWorld.sub(cameraPosition)), a.uSunDir), 0);
  const phase = ahead.pow(3).mul(0.1).add(ahead.pow(14).mul(1.1)).add(1.05);
  const s = exp(sun.mul(phase).mul(-1.2)).oneMinus().mul(0.92) as unknown as F; // a cloud never gets brighter than so much light allows
  // The key light is tinted so that it makes white together with the blue of the shade. Past that point more of it must stay white, not turn yellow.
  const key = a.uSunColor.mul(KEY), usual = (a.uShadowTint as unknown as V3).add(key.mul(0.42)), third = vec3(1 / 3), extra = max(s.sub(0.42), 0).mul(dot(key, third)).div(dot(usual, third));
  const shade = a.uShadowTint.mul(sky).mul(mix(vec3(0.8, 0.92, 1.06), vec3(1), sky.clamp(0, 1))); // light that has gone deep into snow comes out bluer
  return shade.add(key.mul(min(s, 0.42) as unknown as F)).add(usual.mul(extra as unknown as F)) as unknown as V3;
}

/** Six baked light directions weighed by where the sun is, `l` being the sun in the sprite's own frame. */
export function sixWay(l: V3, side: V4, ends: V2): F {
  const w = l.mul(l);
  return w.x.mul(select(l.x.greaterThan(0), side.x, side.y)).add(w.y.mul(select(l.y.greaterThan(0), side.z, side.w))).add(w.z.mul(select(l.z.greaterThan(0), ends.x, ends.y))) as unknown as F;
}
