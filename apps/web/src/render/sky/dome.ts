import * as THREE from 'three';
import { Fn, acos, cameraPosition, cameraViewMatrix, clamp, dot, exp, length, max, min, mix, mrt, normalize, positionWorld, smoothstep, step, texture, vec2, vec3, vec4 } from 'three/tsl';
import { MeshBasicNodeMaterial, type Node } from 'three/webgpu';
import type { Clouds } from './clouds';
import type { SkyUniforms } from './index';
import { KEY } from './timeline';
import { aurora, bolt, type WildUniforms } from './wild';

type Vec3 = Node<'vec3'>;

/** Clear air seen in direction `d`: pale and thick at the horizon, deep overhead, warm and bright around the sun. */
export function skyAir(u: SkyUniforms, d: Vec3): Vec3 {
  const up = max(d.y, 0), facing = max(d.dot(u.uSunDir), 0);
  const thin = vec3(1.3, 1, 0.78); // red is scattered out of the long low paths first, so warm air turns pale and then blue, never mauve
  const thick = exp(thin.mul(up).mul(-9)).mul(0.6).add(exp(thin.mul(up).mul(-2.4)).mul(0.4)); // two scale heights: haze near the ground, clean air above
  const rim = mix(u.uFogColor, u.uSkyHorizon, facing.mul(0.75).add(0.25)); // the horizon only takes the sun's colour on the sun's side
  const sky = mix(u.uSkyZenith.mul(up.mul(0.35).oneMinus()), rim, thick);
  const low = exp(up.mul(-4.5)), haze = facing.pow(6).mul(0.42).mul(low).add(facing.pow(28).mul(0.3)).mul(u.uNight.mul(0.6).oneMinus());
  return sky.mul(haze.mul(0.55).oneMinus()).add(u.uFogSunColor.mul(haze)) as unknown as Vec3; // light added by haze, less blue let through
}

/** Lays the cloud panorama over what is behind it. */
export function overcast(u: SkyUniforms, clouds: Clouds, d: Vec3, behind: Vec3, air: Vec3): Vec3 {
  const c = clouds.sample(d), dim = u.uCover.mul(0.35).oneMinus();
  const sky = mix(u.uSkyZenith, mix(u.uSkyHorizon, u.uShadowTint, 0.35), 0.72).mul(mix(0.95, 0.5, u.uNight));
  const beam = mix(u.uSunColor, vec3(dot(u.uSunColor.rgb, vec3(0.3, 0.5, 0.2))), 0.4); // clouds are white: they scatter all colours alike
  const lit = beam.mul(KEY * 1.15).mul(dim).mul(c.r).add(sky.mul(c.g));
  const clear = exp(c.b.div(max(c.a, 1e-3)).mul(-1.15).mul(u.uHaze.mul(0.5).add(0.5)));
  return behind.mul(c.a.oneMinus()).add(mix(air.mul(c.a), lit, clear)) as unknown as Vec3;
}

/** Motion of something infinitely far away in direction `rel`: only the turning of the camera moves it. */
export function farVelocity(u: SkyUniforms, rel: Vec3) {
  const now = u.uNow.mul(vec4(rel, 0)), was = u.uWas.mul(vec4(rel, 0));
  return vec4(now.xy.div(now.w).sub(was.xy.div(was.w)), 0, 1);
}

/** Radius of the moon in the sky, in radians. Several times the real one, as it feels rather than as it measures. */
export const MOON = 0.031;

export function createDome(u: SkyUniforms, clouds: Clouds, noise: THREE.Texture, moon: THREE.Texture | null, wild: WildUniforms | null): THREE.Mesh {
  const mat = new MeshBasicNodeMaterial({ side: THREE.BackSide, depthWrite: false, fog: false });
  mat.colorNode = Fn(() => {
    const d = normalize(positionWorld.sub(cameraPosition)).toVar(), air = skyAir(u, d).toVar(), behind = vec3(air).toVar();
    if (!moon && !wild) {
      // The sun burns out the film: a hard small core, then light scattered in the lens and in the ice of the air. No drawn rays.
      const off = d.sub(u.uSunDir).length(), glow = u.uSunColor.div(max(max(u.uSunColor.r, u.uSunColor.g), 1e-3)), burn = mix(glow, vec3(1), 0.55);
      behind.addAssign(burn.mul(smoothstep(0.0125, 0.0085, off).mul(60).add(exp(off.mul(-70)).mul(3.2)).add(exp(off.mul(-19)).mul(0.6))));
      behind.addAssign(glow.mul(exp(off.mul(-6)).mul(0.16)));
    } else {
      // Milky Way, washed out by the moon.
      const lane = dot(d, vec3(0.71, 0.48, 0.34).normalize()), flat = vec2(dot(d, vec3(0.5, -0.8, 0)), dot(d, vec3(-0.3, 0, 0.9)));
      const dust = texture(noise, flat.mul(0.9)).r, fine = texture(noise, flat.mul(2.3)).g;
      const band = exp(lane.mul(lane).mul(-18)).mul(smoothstep(0.3, 0.8, dust.mul(0.65).add(fine.mul(0.45)))).mul(exp(lane.mul(lane).mul(-220)).mul(smoothstep(0.4, 0.65, fine)).mul(0.7).oneMinus());
      if (wild) behind.addAssign(aurora(u, wild, noise, d as unknown as Vec3));
      const off = acos(clamp(dot(d, u.uSunDir), -1, 1)).toVar();
      behind.addAssign(vec3(0.05, 0.065, 0.1).mul(band).mul(smoothstep(0.02, 0.3, d.y)).mul(moon ? smoothstep(0.1, 0.9, off) : 1));
      if (moon) {
        // Light scattered round the disc: a tight corona, a wide glow, and the faint 22 degree ring of ice crystals.
        behind.addAssign(vec3(0.62, 0.72, 0.9).mul(exp(off.sub(MOON).max(0).mul(-34)).mul(0.2).add(exp(off.mul(-7)).mul(0.07))));
        behind.addAssign(vec3(0.7, 0.78, 0.9).mul(smoothstep(0.375, 0.386, off).mul(exp(off.sub(0.386).max(0).mul(-38)))).mul(0.016));
        // Measured on the flat of the image, so the disc stays round where a wide lens would stretch it.
        const view = (v: Vec3) => { const e = cameraViewMatrix.mul(vec4(v, 0)).xyz.toVar(); return vec3(e.xy.div(e.z.negate()), e.z.negate()); };
        const here = view(d as unknown as Vec3).toVar(), there = view(u.uSunDir as unknown as Vec3).toVar(), above = view(u.uSunDir.add(vec3(0, 0.02, 0)) as unknown as Vec3);
        const up = normalize(above.xy.sub(there.xy)).toVar(), q = here.xy.sub(there.xy).div(MOON * 1.08).toVar();
        const disc = texture(moon, vec2(q.x.mul(up.y).sub(q.y.mul(up.x)), q.dot(up)).mul(vec2(0.5, -0.5)).add(0.5)).toVar();
        const on = disc.a.mul(step(length(q), 1)).mul(step(0, here.z)).mul(step(0, there.z));
        behind.addAssign(disc.rgb.mul(disc.rgb).mul(on)); // the air in front of it glows as well, so the dark limb melts into the sky
      }
    }
    const sky = overcast(u, clouds, d, behind as unknown as Vec3, air as unknown as Vec3);
    return vec4(min(wild ? sky.add(bolt(wild, noise, d as unknown as Vec3)) : sky, 60), 1);
  })();
  mat.mrtNode = mrt({ velocity: farVelocity(u, positionWorld.sub(cameraPosition)) });
  const m = new THREE.Mesh(new THREE.IcosahedronGeometry(5500, 4), mat);
  m.frustumCulled = false;
  m.renderOrder = 1000; // last of the opaques, so only pixels nobody else drew get shaded
  return m;
}
