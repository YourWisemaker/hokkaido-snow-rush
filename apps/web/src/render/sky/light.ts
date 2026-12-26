import * as THREE from 'three';
import { Fn, PCFShadowFilter, max, mix, smoothstep } from 'three/tsl';
import type { Node } from 'three/webgpu';
import type { FrameCtx } from '../../contracts';
import { KEY } from './timeline';

const HALF_W = 64, HALF_H = 50, AHEAD = 42; // shadow box in light space, centred down the hill where the player looks
const STEP = 0.002; // radians. The light turns in steps this small so the texel grid only shifts now and then.

/** Shadows fade out over the last stretch of the shadow map, so there is no line on the snow where it ends. */
const fadedShadow = Fn(({ depthTexture, shadowCoord, shadow, depthLayer }: { depthTexture: THREE.DepthTexture; shadowCoord: Node<'vec3'>; shadow: THREE.LightShadow; depthLayer: number }) => {
  const rim = shadowCoord.xy.sub(0.5).abs().mul(2), pcf = PCFShadowFilter as unknown as (o: object) => Node<'float'>;
  return mix(pcf({ depthTexture, shadowCoord, shadow, depthLayer }), 1, smoothstep(0.82, 1, max(rim.x, rim.y)));
});

/** Key light with texel-snapped shadows plus a sky fill that makes a white surface in shadow come out as uShadowTint. */
export function createLight({ scene, atmos, quality }: FrameCtx) {
  const sun = new THREE.DirectionalLight(), hemi = new THREE.HemisphereLight();
  const size = quality.shadowSize;
  sun.castShadow = size > 0;
  sun.shadow.mapSize.setScalar(size || 1);
  Object.assign(sun.shadow.camera, { left: -HALF_W, right: HALF_W, top: HALF_H, bottom: -HALF_H, near: 1, far: 460 });
  sun.shadow.bias = -0.0003; sun.shadow.normalBias = 0.06; sun.shadow.radius = quality.post ? 2 : 1; // the wide filter is grainy without TRAA behind it
  Object.assign(sun.shadow, { filterNode: fadedShadow });
  scene.add(sun, sun.target, hemi);
  const dir = new THREE.Vector3(), right = new THREE.Vector3(), up = new THREE.Vector3(), at = new THREE.Vector3();
  return {
    update({ skier, loc }: FrameCtx) {
      if (dir.angleTo(atmos.uSunDir.value) > STEP) {
        dir.copy(atmos.uSunDir.value);
        right.set(0, 1, 0).cross(dir).normalize(); up.crossVectors(dir, right);
      }
      at.set(skier.x, skier.y - AHEAD * loc.terrain.grade, skier.z - AHEAD);
      if (size) {
        const tx = (HALF_W * 2) / size, ty = (HALF_H * 2) / size, x = at.dot(right), y = at.dot(up);
        at.addScaledVector(right, Math.round(x / tx) * tx - x).addScaledVector(up, Math.round(y / ty) * ty - y);
      }
      sun.target.position.copy(at);
      sun.position.copy(at).addScaledVector(dir, 230);
      sun.color.copy(atmos.uSunColor.value);
      sun.intensity = KEY * Math.PI;
      hemi.color.copy(atmos.uShadowTint.value);
      hemi.groundColor.copy(atmos.uShadowTint.value).lerp(atmos.uSunColor.value, 0.22); // light bounced off the snow
      hemi.intensity = Math.PI;
    },
    dispose() { scene.remove(sun, sun.target, hemi); sun.dispose(); },
  };
}
