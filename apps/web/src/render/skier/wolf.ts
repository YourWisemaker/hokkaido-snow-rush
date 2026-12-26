import * as THREE from 'three';
import { Fn, attribute, float, floor, mix, mx_noise_float, normalView, positionViewDirection, smoothstep, step, uniform, varying, vec3, vec4 } from 'three/tsl';
import { MeshBasicNodeMaterial } from 'three/webgpu';
import { WOLF as hides } from '../baked';
import type { FrameCtx } from '../../contracts';
import { grow, loadHides, type F, type V3, type V4 } from './fur';
import type { Pelt } from './bear';

let shared: { hide: THREE.BufferGeometry[]; coat: THREE.BufferGeometry[] } | undefined;

/** A wolf made of moonlight on the bear's bones: a bright outline, fur that ends in nothing, legs that fade out, and burning eyes. The hill shows through him. */
export const WOLF: Pelt = {
  warns: 'crouch',
  model() {
    if (shared) return shared;
    const [near, far] = loadHides(hides);
    return (shared = { hide: [near.geometry, far.geometry], coat: [grow(near, 4200, 0.03, 2), grow(far, 1300, 0.07, 2)] });
  },
  materials({ atmos }: FrameCtx) {
    const fade = uniform(0), bind = varying(attribute('position', 'vec3')) as unknown as V3, meta = varying(attribute('aMeta', 'vec4')) as unknown as V4;
    const stands = smoothstep(0.02, 0.75, bind.y).mul(0.8).add(0.2), drift = mx_noise_float(bind.mul(5).sub(vec3(0, 0, atmos.uTime.mul(1.4)))).mul(0.3).add(0.85);
    const see = { transparent: true, depthWrite: false };
    const hide = new MeshBasicNodeMaterial(see), coat = new MeshBasicNodeMaterial({ ...see, side: THREE.DoubleSide });
    hide.colorNode = Fn(() => {
      const part = floor(meta.x.mul(255).add(0.5)), is = (n: number) => step(part.sub(n).abs(), 0.5) as F;
      const rim = float(1).sub(normalView.dot(positionViewDirection).abs()), eye = is(2);
      const c = mix(mix(vec3(0.5, 0.75, 1.1), vec3(1.4, 1.6, 1.85), rim), vec3(0.5, 3.2, 4), eye);
      return vec4(c, mix(rim.pow(1.4).mul(0.6).add(0.32).mul(stands).mul(drift), float(1), eye).mul(fade));
    })() as unknown as V4;
    coat.colorNode = vec4(mix(vec3(0.6, 0.85, 1.2), vec3(1.4, 1.6, 1.85), meta.y), meta.y.oneMinus().mul(0.3).mul(stands).mul(drift).mul(fade)) as unknown as V4;
    return { hide, coat, fade };
  },
};
