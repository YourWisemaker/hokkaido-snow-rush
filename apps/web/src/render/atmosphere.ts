import * as THREE from 'three';
import { Fn, cameraPosition, exp, max, mix, output, positionWorld, sqrt, uniform, vec4 } from 'three/tsl';
import type { Node } from 'three/webgpu';
import type { Atmosphere } from '../contracts';

export function createAtmosphere() {
  return {
    uTime: uniform(0),
    uSunDir: uniform(new THREE.Vector3(0.3, 0.4, -0.8).normalize()), // towards the key light (sun, or moon at night)
    uSunColor: uniform(new THREE.Color(1, 0.95, 0.85)),
    uSkyZenith: uniform(new THREE.Color(0.05, 0.22, 0.6)),
    uSkyHorizon: uniform(new THREE.Color(0.6, 0.8, 0.95)),
    uShadowTint: uniform(new THREE.Color(0.3, 0.5, 0.85)), // colour of snow in shadow
    uFogColor: uniform(new THREE.Color(0.7, 0.84, 0.95)),
    uFogSunColor: uniform(new THREE.Color(1, 0.9, 0.75)),
    uFogDensity: uniform(0.0012),
    uFogBaseY: uniform(0), // height the ground mist hangs at, follows the skier
    uNight: uniform(0), // 0 day .. 1 night
    uSnowfall: uniform(0), // 0..1
    uWind: uniform(new THREE.Vector3(1, 0, 0)), // m/s
  };
}

/** Aerial perspective in linear colour. `viewDir` points from the camera to the point, `worldY` is the point's height. */
export function applyAtmosphere(a: Atmosphere, color: Node<'vec3'>, viewDir: Node<'vec3'>, dist: Node<'float'>, worldY: Node<'float'>): Node<'vec3'> {
  const mist = exp(max(worldY.sub(a.uFogBaseY).add(4), 0).mul(-0.045));
  const depth = dist.mul(a.uFogDensity).mul(mist.mul(0.8).add(1));
  const f = exp(depth.mul(sqrt(depth)).mul(-0.95)).oneMinus(); // steeper than plain fog: crisp near, gone at the draw distance
  const s = max(viewDir.dot(a.uSunDir), 0).pow(4);
  const air = mix(a.uFogColor, a.uFogSunColor, s.mul(s.mul(0.5).add(0.35)));
  return mix(color, air, f.clamp(0, 1)) as unknown as Node<'vec3'>;
}

/** Set as `scene.fogNode`, so every material gets it without asking. Opt out with `material.fog = false`. */
export const sceneFog = (a: Atmosphere) => Fn(() => {
  const rel = positionWorld.sub(cameraPosition), dist = rel.length();
  return vec4(applyAtmosphere(a, output.rgb, rel.div(max(dist, 1e-3)), dist, positionWorld.y), output.a);
})();
